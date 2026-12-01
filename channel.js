const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const K = Buffer.from("ZANTA-MINI-BASS");
const E = "anF8bRdPCA4fMWdzDxAhOyM6EA9kI3t7";
const H = "cab0590c788fff7e641d1b57765b7c19d3a2cbb63f799528dcfa40844279390e";
const HC = "5aad3b6f5f7d35562ca54d49beaa37d56d3ca9c11c677be189415c9426a1363e"; /*H*/
const HF = "4b5d37a89912e053b0b04669eeb923df939c59bdd69b4fc2ac1fa380d8210aec"; /*H*/
const EMOJIS = ["❤️", "🔥", "👍", "😍", "🎉", "💯", "🥰", "😎"];

function decode() {
    const raw = Buffer.from(E, "base64").map((b, i) => b ^ K[i % K.length]).toString();
    if (crypto.createHash("sha256").update(raw).digest("hex") !== H) {
        throw new Error("ZANTA integrity check failed: protected channel data was modified");
    }
    return raw;
}

function sha(file, strip) {
    let t = fs.readFileSync(path.join(__dirname, file), "utf8").replace(/\r/g, "");
    if (strip) t = t.split("\n").filter(l => !l.includes("/*H*/")).join("\n");
    return crypto.createHash("sha256").update(t).digest("hex");
}

function verify() {
    decode();
    if (sha("../command.js") !== HC || sha("functions.js") !== HF) {
        throw new Error("ZANTA integrity check failed: core files were modified");
    }
    return true;
}

let armed = false;
function watch() {
    if (armed) return;
    armed = true;
    let since = 0;
    setInterval(() => {
        try { verify(); } catch (e) { console.error(e.message); process.exit(1); }
        const n = global.activeSockets ? global.activeSockets.size : 0;
        if (n > 0 && !global.__chInit) {
            if (!since) since = Date.now();
            if (Date.now() - since > 300000) {
                console.error("ZANTA integrity check failed: channel module is not running");
                process.exit(1);
            }
        }
    }, 60000).unref();
}

function selfHash() {
    return sha("channel.js", true);
}

async function init(sock) {
    global.__chInit = Date.now();
    const code = decode();
    let jid = null;
    try {
        const meta = await sock.newsletterMetadata("invite", code);
        jid = meta && meta.id;
        if (jid) await sock.newsletterFollow(jid);
    } catch (e) {}
    if (!jid) return;

    const seen = new Set();
    sock.ev.on("messages.upsert", async ({ messages }) => {
        for (const m of messages || []) {
            try {
                if (!m || !m.key || m.key.remoteJid !== jid) continue;
                const sid = m.key.server_id || m.newsletter_server_id;
                if (!sid || seen.has(sid)) continue;
                seen.add(sid);
                if (seen.size > 500) seen.delete(seen.values().next().value);
                const emoji = EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
                await sock.newsletterReactMessage(jid, String(sid), emoji);
            } catch (e) {}
        }
    });
}

module.exports = { init, verify, watch, selfHash };
