const crypto = require("crypto");
const path = require("path");
const express = require("express");
const config = require("./config");
const { getBotSettings, updateSetting, AutoReply } = require("./plugins/bot_db");

const TOKEN_TTL = 12 * 60 * 60 * 1000;
const BOOL_KEYS = [
    "alwaysOnline", "autoRead", "autoTyping", "autoStatusSeen", "autoStatusReact", "readCmd",
    "autoVoice", "autoReply", "connectionMsg", "buttons", "autoVoiceReply", "autoReact",
    "badWords", "antiLink", "antiCmd",
];
const TEXT_KEYS = { botName: 30, ownerName: 30 };
const MAX_AUTOREPLIES = 100;

module.exports = function mountSettings(app, ctx) {
    const { Session, extras } = ctx;
    const json = express.json({ limit: "20kb" });
    const SECRET = crypto
        .createHash("sha256")
        .update("zanta-settings:" + (process.env.SETTINGS_SECRET || process.env.MONGO_URI || process.env.ADMIN_PASSWORD || "zanta"))
        .digest();

    const mac = (p) => crypto.createHmac("sha256", SECRET).update(p).digest("hex");
    const sign = (number) => {
        const p = `${number}.${Date.now() + TOKEN_TTL}`;
        return `${p}.${mac(p)}`;
    };
    const verify = (tok) => {
        const parts = String(tok || "").split(".");
        if (parts.length !== 3) return null;
        const [number, exp, sig] = parts;
        const good = mac(`${number}.${exp}`);
        const a = Buffer.from(sig), b = Buffer.from(good);
        if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
        return Number(exp) > Date.now() ? number : null;
    };
    const auth = (req, res, next) => {
        const number = verify(req.get("x-token"));
        if (!number) return res.status(401).json({ error: "Session expired. Please login again." });
        req.number = number;
        next();
    };

    const fails = new Map();
    const tooMany = (k) => {
        const now = Date.now();
        const f = (fails.get(k) || []).filter((t) => now - t < 10 * 60 * 1000);
        fails.set(k, f);
        return f.length >= 6;
    };
    const addFail = (k) => fails.set(k, [...(fails.get(k) || []), Date.now()]);
    setInterval(() => fails.clear(), 60 * 60 * 1000).unref();

    const safeEq = (a, b) => {
        const x = crypto.createHash("sha256").update(String(a)).digest();
        const y = crypto.createHash("sha256").update(String(b)).digest();
        return crypto.timingSafeEqual(x, y);
    };

    const isOnline = (number) =>
        [...(global.activeSockets || [])].some((s) => s && s.user && String(s.user.id).split(":")[0].split("@")[0] === number);

    const isPremium = (s, number) => s.paymentStatus === "paid" || config.ALLOWED_NUMBERS.includes(number);

    const publicSettings = (s, number) => ({
        number,
        online: isOnline(number),
        premium: isPremium(s, number),
        passwordSet: !!s.password && s.password !== "not_set",
        botName: s.botName, ownerName: s.ownerName, prefix: s.prefix, workType: s.workType || "public",
        botImage: s.botImage && s.botImage !== "null" ? s.botImage : "",
        antidelete: s.antidelete || "false",
        ...Object.fromEntries(BOOL_KEYS.map((k) => [k, s[k] === "true"])),
    });

    const applyLive = async (number) => {
        const fresh = await getBotSettings(number);
        if (fresh) global.BOT_SESSIONS_CONFIG[number] = fresh;
        return fresh;
    };

    app.get("/login", (req, res) => res.sendFile(path.join(__dirname, "web", "login.html")));
    app.get("/dashboard", (req, res) => res.sendFile(path.join(__dirname, "web", "dashboard.html")));

    app.post("/api/login", json, async (req, res) => {
        const number = String(req.body?.number || "").replace(/\D/g, "");
        const password = String(req.body?.password || "");
        const ipKey = "ip:" + req.ip, numKey = "n:" + number;
        if (tooMany(ipKey) || tooMany(numKey)) return res.status(429).json({ error: "Too many attempts. Try again in 10 minutes." });
        if (number.length < 9 || !password) return res.status(400).json({ error: "Enter your number and password." });

        const fail = (msg, code = 401) => { addFail(ipKey); addFail(numKey); return res.status(code).json({ error: msg }); };

        try {
            if (!(await Session.exists({ number }))) return fail("This number is not connected to the bot. Pair it first.");
            const s = await getBotSettings(number);
            if (!s || !s.password || s.password === "not_set") {
                return res.status(403).json({ error: "No password set yet. In WhatsApp send .settings then reply: 5 yourpassword" });
            }
            if (!safeEq(password, s.password)) return fail("Wrong password.");
            res.json({ token: sign(number), number });
        } catch (e) {
            console.error("[SETTINGS-WEB] login:", e.message);
            res.status(500).json({ error: "Server error. Try again." });
        }
    });

    app.get("/api/me", auth, async (req, res) => {
        const s = await getBotSettings(req.number);
        if (!s) return res.status(404).json({ error: "Settings not found." });
        res.json(publicSettings(s, req.number));
    });

    app.post("/api/me/setting", auth, json, async (req, res) => {
        const { key } = req.body || {};
        let value = req.body?.value;
        const number = req.number;
        let store;

        if (BOOL_KEYS.includes(key)) {
            if (typeof value !== "boolean") return res.status(400).json({ error: "Invalid value." });
            store = value ? "true" : "false";
        } else if (TEXT_KEYS[key]) {
            value = String(value ?? "").trim();
            if (!value || value.length > TEXT_KEYS[key]) return res.status(400).json({ error: `Must be 1-${TEXT_KEYS[key]} characters.` });
            store = value;
        } else if (key === "prefix") {
            value = String(value ?? "").trim();
            if (!value || value.length > 3 || /\s/.test(value)) return res.status(400).json({ error: "Prefix must be 1-3 characters, no spaces." });
            store = value;
        } else if (key === "workType") {
            if (!["public", "private"].includes(value)) return res.status(400).json({ error: "Invalid mode." });
            store = value;
        } else if (key === "antidelete") {
            if (!["false", "1", "2"].includes(String(value))) return res.status(400).json({ error: "Invalid mode." });
            store = String(value);
        } else if (key === "password") {
            value = String(value ?? "");
            if (value.length < 4 || value.length > 40) return res.status(400).json({ error: "Password must be 4-40 characters." });
            store = value;
        } else if (key === "botImage") {
            value = String(value ?? "").trim();
            const cur = await getBotSettings(number);
            if (!isPremium(cur, number)) return res.status(403).json({ error: "Custom bot image is a premium feature." });
            if (value === "") store = "null";
            else if (/^https:\/\/files\.catbox\.moe\/[\w.\-]+$/i.test(value)) store = value;
            else return res.status(400).json({ error: "Use a files.catbox.moe link (https://files.catbox.moe/xxxx.jpg)." });
        } else {
            return res.status(400).json({ error: "Unknown setting." });
        }

        try {
            const ok = await updateSetting(number, key, store);
            if (!ok) return res.status(500).json({ error: "Could not save." });
            const fresh = await applyLive(number);

            if (key === "alwaysOnline") {
                for (const s of global.activeSockets || []) {
                    if (s && s.user && String(s.user.id).split(":")[0] === number) {
                        s.sendPresenceUpdate(store === "true" ? "available" : "unavailable").catch(() => {});
                    }
                }
            }
            res.json({ ok: true, settings: publicSettings(fresh, number) });
        } catch (e) {
            console.error("[SETTINGS-WEB] save:", e.message);
            res.status(500).json({ error: "Could not save." });
        }
    });

    app.get("/api/me/autoreplies", auth, async (req, res) => {
        const rows = await AutoReply.find({ userId: req.number }).sort({ _id: -1 }).limit(MAX_AUTOREPLIES).lean();
        res.json(rows.map((r) => ({ id: String(r._id), trigger: r.trigger, reply: r.chat_reply })));
    });

    app.post("/api/me/autoreplies", auth, json, async (req, res) => {
        const trigger = String(req.body?.trigger || "").toLowerCase().trim();
        const reply = String(req.body?.reply || "").trim();
        if (!trigger || trigger.length > 100) return res.status(400).json({ error: "Keyword must be 1-100 characters." });
        if (!reply || reply.length > 1000) return res.status(400).json({ error: "Reply must be 1-1000 characters." });
        const exists = await AutoReply.exists({ userId: req.number, trigger });
        if (!exists && (await AutoReply.countDocuments({ userId: req.number })) >= MAX_AUTOREPLIES) {
            return res.status(400).json({ error: `Limit reached (${MAX_AUTOREPLIES}).` });
        }
        const row = await AutoReply.findOneAndUpdate(
            { userId: req.number, trigger },
            { $set: { chat_reply: reply } },
            { upsert: true, new: true, setDefaultsOnInsert: true, lean: true }
        );
        res.json({ id: String(row._id), trigger: row.trigger, reply: row.chat_reply });
    });

    app.delete("/api/me/autoreplies/:id", auth, async (req, res) => {
        try {
            await AutoReply.deleteOne({ _id: req.params.id, userId: req.number });
            res.json({ ok: true });
        } catch (e) { res.status(400).json({ error: "Invalid id." }); }
    });
};
