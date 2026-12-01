const crypto = require("crypto");
const path = require("path");
const express = require("express");
const { commands } = require("./command");

module.exports = function mountAdmin(app, ctx) {
    const { Session, MY_APP_ID, extras, botName } = ctx;
    const json = express.json({ limit: "10kb" });
    const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";
    const SECRET = crypto.createHash("sha256").update("zanta-admin:" + ADMIN_PASSWORD).digest();

    const sign = (exp) => {
        const p = String(exp);
        return `${p}.${crypto.createHmac("sha256", SECRET).update(p).digest("hex")}`;
    };
    const verify = (tok) => {
        if (!tok || !ADMIN_PASSWORD) return false;
        const [p, sig] = String(tok).split(".");
        if (!p || !sig) return false;
        const exp = crypto.createHmac("sha256", SECRET).update(p).digest("hex");
        const a = Buffer.from(sig), b = Buffer.from(exp);
        if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
        return Number(p) > Date.now();
    };
    const auth = (req, res, next) =>
        verify(req.get("x-admin-token")) ? next() : res.status(401).json({ error: "Unauthorized" });

    const fails = new Map();
    const tooManyFails = (ip) => {
        const now = Date.now();
        const f = (fails.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
        fails.set(ip, f);
        return f.length >= 5;
    };

    const numOf = (id) => String(id || "").split(":")[0].split("@")[0];
    const liveSockets = () => [...(global.activeSockets || [])].filter((s) => s && s.user);
    const onlineNumbers = () => new Set(liveSockets().map((s) => numOf(s.user.id)));

    let sessCountCache = { n: 0, at: 0 };
    const sessionCount = async () => {
        if (Date.now() - sessCountCache.at > 30000) {
            try { sessCountCache = { n: await Session.countDocuments({}), at: Date.now() }; } catch (e) {}
        }
        return sessCountCache.n;
    };

    const publicStats = async () => {
        const totals = await extras.getTotals();
        return {
            name: botName || "WhatsApp Bot",
            totalSessions: await sessionCount(),
            onlineBots: liveSockets().length,
            uptimeSec: Math.floor(process.uptime()),
            messages: totals.messages,
            commandsRun: totals.commands,
            commandsAvailable: commands.length,
            since: totals.since,
        };
    };

    app.get("/stats", (req, res) => res.sendFile(path.join(__dirname, "web", "stats.html")));
    app.get("/api/stats", async (req, res) => res.json(await publicStats()));
    app.get("/admin", (req, res) => res.sendFile(path.join(__dirname, "web", "admin.html")));

    app.post("/admin/api/login", json, (req, res) => {
        if (!ADMIN_PASSWORD) return res.status(503).json({ error: "ADMIN_PASSWORD is not set on the server." });
        if (tooManyFails(req.ip)) return res.status(429).json({ error: "Too many attempts. Try again in 10 minutes." });

        const pw = String(req.body?.password || "");
        const a = crypto.createHash("sha256").update(pw).digest();
        const b = crypto.createHash("sha256").update(ADMIN_PASSWORD).digest();
        if (!crypto.timingSafeEqual(a, b)) {
            fails.get(req.ip).push(Date.now());
            return res.status(401).json({ error: "Wrong password." });
        }
        res.json({ token: sign(Date.now() + 12 * 60 * 60 * 1000) });
    });

    app.get("/admin/api/overview", auth, async (req, res) => {
        const s = await publicStats();
        res.json({ ...s, memoryMB: Math.round(process.memoryUsage().rss / 1048576), node: process.version, appId: MY_APP_ID, bannedUsers: extras.banCount() });
    });

    app.get("/admin/api/sessions", auth, async (req, res) => {
        try {
            const docs = await Session.find({}).select("number APP_ID").lean();
            const online = onlineNumbers();
            res.json({
                total: docs.length,
                sessions: docs.map((d) => {
                    const n = numOf(d.number);
                    return { number: n, appId: d.APP_ID, online: online.has(n), banned: extras.isBanned(n) };
                }),
            });
        } catch (e) { res.status(500).json({ error: "Database error." }); }
    });

    app.delete("/admin/api/sessions/:number", auth, async (req, res) => {
        const number = String(req.params.number).replace(/\D/g, "");
        if (number.length < 6) return res.status(400).json({ error: "Invalid number." });
        try {
            for (const s of liveSockets()) {
                if (numOf(s.user.id) === number) {
                    try { await s.logout(); } catch (e) { try { s.end(undefined); } catch (_) {} }
                    global.activeSockets.delete(s);
                }
            }
            const r = await Session.deleteMany({ number: { $in: [number, `${number}@s.whatsapp.net`] } });
            res.json({ ok: true, deleted: r.deletedCount });
        } catch (e) { res.status(500).json({ error: "Could not remove the session." }); }
    });

    app.get("/admin/api/bans", auth, async (req, res) => {
        const list = await extras.listBans();
        res.json({ bans: list.map((b) => ({ number: b.number, reason: b.reason, createdAt: b.createdAt })) });
    });

    app.post("/admin/api/bans", auth, json, async (req, res) => {
        const number = String(req.body?.number || "").replace(/\D/g, "");
        if (number.length < 6 || number.length > 20) return res.status(400).json({ error: "Invalid number." });
        await extras.addBan(number, String(req.body?.reason || "").slice(0, 120));
        res.json({ ok: true });
    });

    app.delete("/admin/api/bans/:number", auth, async (req, res) => {
        const ok = await extras.removeBan(req.params.number);
        res.json({ ok });
    });
};
