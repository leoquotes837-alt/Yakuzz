const fs = require("fs");
const os = require("os");
const path = require("path");
const P = require("pino");
const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason,
    fetchLatestBaileysVersion,
    Browsers,
} = require("@whiskeysockets/baileys");

const logger = P({ level: "silent" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const MAX_CONCURRENT = 5;
const JOB_TIMEOUT = 3 * 60 * 1000;
const IP_LIMIT = 6;
const IP_WINDOW = 10 * 60 * 1000;

const jobs = new Map();
const ipHits = new Map();

function rateLimited(ip) {
    const now = Date.now();
    const hits = (ipHits.get(ip) || []).filter((t) => now - t < IP_WINDOW);
    hits.push(now);
    ipHits.set(ip, hits);
    return hits.length > IP_LIMIT;
}
setInterval(() => {
    const now = Date.now();
    for (const [ip, hits] of ipHits) {
        if (!hits.some((t) => now - t < IP_WINDOW)) ipHits.delete(ip);
    }
}, 5 * 60 * 1000).unref();

const activeJobs = () => [...jobs.values()].filter((j) => !j.closed).length;

async function startPairing(number, { Session, MY_APP_ID }, mode = "code") {
    const dir = path.join(os.tmpdir(), `pair_${number}_${Date.now()}`);
    fs.mkdirSync(dir, { recursive: true });

    const job = { number, mode, qr: null, state: "waiting", message: "", code: null, closed: false, saving: false, sock: null, dir };
    jobs.set(number, job);

    const finish = (state, message) => {
        if (job.closed) return;
        job.closed = true;
        job.state = state;
        job.message = message;
        clearTimeout(job.timer);
        try { job.sock && job.sock.end(undefined); } catch (e) {}
        setTimeout(() => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {} }, 3000);
        setTimeout(() => { if (jobs.get(number) === job) jobs.delete(number); }, 10 * 60 * 1000);
    };
    job.timer = setTimeout(() => finish("failed", "Time is up. Please request a new code."), JOB_TIMEOUT);

    const connect = async () => {
        const { state, saveCreds } = await useMultiFileAuthState(dir);
        const { version } = await fetchLatestBaileysVersion();

        const sock = makeWASocket({
            version,
            logger,
            printQRInTerminal: false,
            auth: state,
            browser: Browsers.ubuntu("Chrome"),
            syncFullHistory: false,
            markOnlineOnConnect: false,
        });
        job.sock = sock;
        sock.ev.on("creds.update", saveCreds);

        sock.ev.on("connection.update", async (u) => {
            if (job.closed || job.saving || job.sock !== sock) return;
            const { connection, lastDisconnect } = u;

            if (u.qr && mode === "qr") {
                job.qr = u.qr;
                if (job.state === "waiting" || job.state === "qr_ready") job.state = "qr_ready";
            }

            if (connection === "close") {
                const status = lastDisconnect?.error?.output?.statusCode;
                if (status === DisconnectReason.restartRequired) {
                    job.state = "linking";
                    try { await connect(); } catch (e) { finish("failed", "Linking failed. Try again."); }
                } else {
                    finish("failed", "Connection closed. Please try again.");
                }
                return;
            }

            if (connection === "open") {
                job.saving = true;
                job.state = "saving";
                try {
                    await sleep(5000);
                    await saveCreds();
                    try { sock.end(undefined); } catch (e) {}
                    await sleep(1500);

                    const creds = JSON.parse(fs.readFileSync(path.join(dir, "creds.json"), "utf8"));
                    const linkedNumber = String(creds?.me?.id || "").split("@")[0].split(":")[0].replace(/\D/g, "") || number;

                    await Session.findOneAndUpdate(
                        { number: linkedNumber },
                        { number: linkedNumber, creds, APP_ID: MY_APP_ID },
                        { upsert: true, new: true, setDefaultsOnInsert: true }
                    );
                    console.log(`🔗 [PAIR-WEB] ${linkedNumber} linked and saved (APP_ID ${MY_APP_ID}).`);
                    job.saving = false;
                    finish("linked", "Linked successfully!");
                } catch (e) {
                    console.error("[PAIR-WEB] save error:", e.message);
                    job.saving = false;
                    finish("failed", "Could not save the session. Try again.");
                }
            }
        });

        return { sock, state };
    };

    try {
        const { sock, state } = await connect();
        if (state.creds.registered) throw new Error("already registered");
        if (mode === "qr") { job.state = "waiting"; return null; }
        await sleep(3000);
        const raw = await sock.requestPairingCode(number);
        job.code = (raw || "").match(/.{1,4}/g)?.join("-") || raw;
        job.state = "code_sent";
        return job.code;
    } catch (e) {
        finish("failed", "Could not generate a code.");
        throw e;
    }
}

module.exports = function mountPairWeb(app, ctx) {
    app.set("trust proxy", 1);

    app.use("/assets", require("express").static(path.join(__dirname, "web", "assets"), { maxAge: "7d" }));
    app.get("/", (req, res) => res.sendFile(path.join(__dirname, "web", "index.html")));
    app.get("/pair", (req, res) => res.sendFile(path.join(__dirname, "web", "pair.html")));

    app.get("/api/site-config", (req, res) => {
        res.json({
            name: ctx.botName || "ZANTA LEAKED BY ANONYMOUS",
            servers: [
                { name: process.env.SERVER1_NAME || "Server 1", url: process.env.SERVER1_URL || "/pair" },
                { name: process.env.SERVER2_NAME || "Server 2", url: process.env.SERVER2_URL || "/pair" },
            ],
            settingsUrl: process.env.SETTINGS_URL || "/login",
            reactUrl: process.env.REACT_URL || "",
        });
    });
    app.get("/health", (req, res) => res.send("OK"));
    app.get("/info", (req, res) => res.json({ name: ctx.botName || "WhatsApp Bot" }));

    app.get("/code", async (req, res) => {
        const number = String(req.query.number || "").replace(/\D/g, "");
        if (number.length < 9 || number.length > 15) {
            return res.status(400).json({ error: "Enter a valid number with country code (e.g. 94771234567)." });
        }

        if (ctx.extras && ctx.extras.isBanned(number)) {
            return res.status(403).json({ error: "This number is banned." });
        }

        const isLocal = ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.ip);
        if (!isLocal && rateLimited(req.ip)) {
            return res.status(429).json({ error: "Too many requests. Please wait a few minutes." });
        }

        const existing = jobs.get(number);
        if (existing && !existing.closed) {
            if (existing.code && existing.state === "code_sent") return res.json({ code: existing.code, number });
            return res.status(429).json({ error: "This number is already being linked. Wait a moment." });
        }
        if (existing) jobs.delete(number);

        if (activeJobs() >= MAX_CONCURRENT) {
            return res.status(503).json({ error: "Server is busy. Try again in a minute." });
        }

        try {
            const code = await startPairing(number, ctx);
            res.json({ code, number });
        } catch (e) {
            console.error("[PAIR-WEB] code error:", e.message);
            res.status(500).json({ error: "Could not get a code. Check the number and try again." });
        }
    });

    app.get("/qr/start", async (req, res) => {
        const isLocal = ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.ip);
        if (!isLocal && rateLimited(req.ip)) return res.status(429).json({ error: "Too many requests. Please wait a few minutes." });
        if (activeJobs() >= MAX_CONCURRENT) return res.status(503).json({ error: "Server is busy. Try again in a minute." });
        const id = "qr" + require("crypto").randomBytes(8).toString("hex");
        try {
            await startPairing(id, ctx, "qr");
            res.json({ id });
        } catch (e) {
            console.error("[PAIR-WEB] qr error:", e.message);
            res.status(500).json({ error: "Could not start a QR session. Try again." });
        }
    });

    app.get("/qr/status", (req, res) => {
        const job = jobs.get(String(req.query.id || ""));
        if (!job) return res.json({ state: "none" });
        res.json({ state: job.state, qr: job.state === "qr_ready" || job.state === "waiting" ? job.qr : null, message: job.message });
    });

    app.get("/status", (req, res) => {
        const number = String(req.query.number || "").replace(/\D/g, "");
        const job = jobs.get(number);
        if (!job) return res.json({ state: "none" });
        res.json({ state: job.state, message: job.message });
    });
};
