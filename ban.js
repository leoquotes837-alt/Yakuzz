const { cmd } = require("../command");
const config = require("../config");
const extras = require("./extras_db");

const isPlatformAdmin = (n) => config.ALLOWED_NUMBERS.includes(String(n));

function pickTarget(m, q) {
    const mentioned = (m.mentionUser || []).find(Boolean);
    if (mentioned) return { number: mentioned.split("@")[0].split(":")[0].replace(/\D/g, ""), rest: q.replace(/@\d+/g, "").trim() };
    const first = (q || "").trim().split(/\s+/)[0] || "";
    return { number: first.replace(/\D/g, ""), rest: (q || "").trim().split(/\s+/).slice(1).join(" ") };
}

cmd({
    pattern: "ban",
    desc: "Ban a user from using the bot (platform admins only).",
    category: "owner",
    react: "🔨",
    filename: __filename,
}, async (zanta, mek, m, { q, reply, senderNumber, prefix }) => {
    if (!isPlatformAdmin(senderNumber)) return reply("🚫 Platform admins only.");
    const { number, rest } = pickTarget(m, q || "");
    if (number.length < 6) return reply(`ℹ️ Usage: *${prefix}ban <number|@mention|reply> [reason]*`);
    if (isPlatformAdmin(number)) return reply("❌ You can't ban a platform admin.");
    await extras.addBan(number, rest);
    reply(`🔨 *${number}* has been banned from using the bot.${rest ? `\n📝 Reason: ${rest}` : ""}`);
});

cmd({
    pattern: "unban",
    desc: "Remove a user from the ban list.",
    category: "owner",
    react: "✅",
    filename: __filename,
}, async (zanta, mek, m, { q, reply, senderNumber, prefix }) => {
    if (!isPlatformAdmin(senderNumber)) return reply("🚫 Platform admins only.");
    const { number } = pickTarget(m, q || "");
    if (number.length < 6) return reply(`ℹ️ Usage: *${prefix}unban <number|@mention|reply>*`);
    const ok = await extras.removeBan(number);
    reply(ok ? `✅ *${number}* has been unbanned.` : `ℹ️ *${number}* was not banned.`);
});

cmd({
    pattern: "banlist",
    desc: "Show banned users.",
    category: "owner",
    react: "📋",
    filename: __filename,
}, async (zanta, mek, m, { reply, senderNumber }) => {
    if (!isPlatformAdmin(senderNumber)) return reply("🚫 Platform admins only.");
    const list = await extras.listBans();
    if (!list.length) return reply("✅ Ban list is empty.");
    reply(`🔨 *BAN LIST (${list.length})*\n\n` + list.slice(0, 60).map((b, i) => `${i + 1}. ${b.number}${b.reason ? ` – ${b.reason}` : ""}`).join("\n"));
});
