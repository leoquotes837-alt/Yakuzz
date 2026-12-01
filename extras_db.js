const mongoose = require("mongoose");

const GroupFeature = mongoose.models.GroupFeature || mongoose.model("GroupFeature", new mongoose.Schema({
    key: { type: String, required: true, unique: true },
    welcome: { type: Boolean, default: false },
    goodbye: { type: Boolean, default: false },
    welcomeMsg: { type: String, default: "" },
    goodbyeMsg: { type: String, default: "" },
    antispam: { type: Boolean, default: false },
    antibot: { type: Boolean, default: false },
}));

const Ban = mongoose.models.Ban || mongoose.model("Ban", new mongoose.Schema({
    number: { type: String, required: true, unique: true },
    reason: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now },
}));

const Stat = mongoose.models.Stat || mongoose.model("Stat", new mongoose.Schema({
    key: { type: String, unique: true },
    messages: { type: Number, default: 0 },
    commands: { type: Number, default: 0 },
    since: { type: Date, default: Date.now },
}));

const DEFAULT_WELCOME = "👋 *Welcome* {user}\n\nto *{group}*!\n👥 Members: {count}\n\nPlease be respectful & enjoy 🌟";
const DEFAULT_GOODBYE = "😢 {user} left *{group}*.\n👥 Members: {count}";
const DEFAULT_FEAT = { welcome: false, goodbye: false, welcomeMsg: "", goodbyeMsg: "", antispam: false, antibot: false };

const featCache = new Map();
const FEAT_TTL = 5 * 60 * 1000;

async function getGroupFeature(botNumber, groupJid) {
    const key = `${botNumber}:${groupJid}`;
    const c = featCache.get(key);
    if (c && Date.now() - c.at < FEAT_TTL) return c.data;
    let data = { ...DEFAULT_FEAT };
    try {
        const doc = await GroupFeature.findOne({ key }).lean();
        if (doc) data = { ...DEFAULT_FEAT, ...doc };
    } catch (e) {}
    if (featCache.size > 5000) featCache.clear();
    featCache.set(key, { data, at: Date.now() });
    return data;
}

async function setGroupFeature(botNumber, groupJid, patch) {
    const key = `${botNumber}:${groupJid}`;
    const doc = await GroupFeature.findOneAndUpdate({ key }, { $set: patch }, { upsert: true, new: true, lean: true });
    featCache.set(key, { data: { ...DEFAULT_FEAT, ...doc }, at: Date.now() });
    return doc;
}

const banSet = new Set();
async function loadBans() {
    try {
        const all = await Ban.find({}).lean();
        banSet.clear();
        all.forEach((b) => banSet.add(b.number));
    } catch (e) {}
}
const isBanned = (number) => banSet.has(String(number || "").replace(/\D/g, ""));
const banCount = () => banSet.size;
async function addBan(number, reason = "") {
    number = String(number).replace(/\D/g, "");
    await Ban.findOneAndUpdate({ number }, { number, reason }, { upsert: true, new: true });
    banSet.add(number);
}
async function removeBan(number) {
    number = String(number).replace(/\D/g, "");
    const r = await Ban.deleteOne({ number });
    banSet.delete(number);
    return r.deletedCount > 0;
}
const listBans = () => Ban.find({}).sort({ createdAt: -1 }).lean();

const hit = (map, key, windowMs) => {
    const now = Date.now();
    const arr = (map.get(key) || []).filter((t) => now - t < windowMs);
    arr.push(now);
    map.set(key, arr);
    return arr.length;
};
const cmdLog = new Map();
const grpLog = new Map();
const cmdMute = new Map();
const strikeMap = new Map();

function checkCommandFlood(senderNumber) {
    const now = Date.now();
    const until = cmdMute.get(senderNumber);
    if (until && now < until) return "muted";
    if (hit(cmdLog, senderNumber, 10000) > 6) {
        cmdMute.set(senderNumber, now + 60000);
        return "warn";
    }
    return "ok";
}
const groupMsgCount = (botNumber, sender) => hit(grpLog, `${botNumber}:${sender}`, 10000);
function addStrike(key) {
    const now = Date.now();
    const s = (strikeMap.get(key) || []).filter((t) => now - t < 5 * 60 * 1000);
    s.push(now);
    strikeMap.set(key, s);
    if (s.length >= 3) strikeMap.delete(key);
    return s.length;
}

const adminCache = new Map();
async function getGroupAdminsCached(zanta, jid) {
    const key = `${zanta.user?.id}:${jid}`;
    const c = adminCache.get(key);
    if (c && Date.now() - c.at < 60000) return c;
    const meta = await zanta.groupMetadata(jid).catch(() => ({}));
    const admins = (meta.participants || []).filter((p) => p.admin).map((p) => p.id);
    const data = { admins, at: Date.now() };
    if (adminCache.size > 2000) adminCache.clear();
    adminCache.set(key, data);
    return data;
}

setInterval(() => {
    const now = Date.now();
    for (const m of [cmdLog, grpLog]) for (const [k, v] of m) if (!v.length || now - v[v.length - 1] > 60000) m.delete(k);
    for (const [k, v] of cmdMute) if (now > v) cmdMute.delete(k);
    for (const [k, v] of adminCache) if (now - v.at > 120000) adminCache.delete(k);
}, 2 * 60 * 1000).unref();

const stats = { messages: 0, commands: 0 };
let totalsCache = { messages: 0, commands: 0, since: null, at: 0 };

async function flushStats() {
    const m = stats.messages, c = stats.commands;
    if (!m && !c) return;
    stats.messages -= m;
    stats.commands -= c;
    try {
        await Stat.updateOne({ key: "global" }, { $inc: { messages: m, commands: c }, $setOnInsert: { since: new Date() } }, { upsert: true });
    } catch (e) {
        stats.messages += m;
        stats.commands += c;
    }
}
async function getTotals() {
    if (Date.now() - totalsCache.at > 15000) {
        try {
            const d = await Stat.findOne({ key: "global" }).lean();
            totalsCache = { messages: d?.messages || 0, commands: d?.commands || 0, since: d?.since || null, at: Date.now() };
        } catch (e) {}
    }
    return { messages: totalsCache.messages + stats.messages, commands: totalsCache.commands + stats.commands, since: totalsCache.since };
}

let started = false;
async function init() {
    if (started) return;
    started = true;
    await loadBans();
    setInterval(loadBans, 60 * 1000).unref();
    setInterval(flushStats, 30 * 1000).unref();
    process.on("SIGTERM", async () => { try { await flushStats(); } catch (e) {} process.exit(0); });
}

module.exports = {
    DEFAULT_WELCOME, DEFAULT_GOODBYE,
    getGroupFeature, setGroupFeature,
    isBanned, banCount, addBan, removeBan, listBans, loadBans,
    checkCommandFlood, groupMsgCount, addStrike, getGroupAdminsCached,
    stats, flushStats, getTotals, init,
};
