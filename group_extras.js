const { cmd } = require("../command");
const extras = require("./extras_db");

const botNum = (zanta) => String(zanta.user.id).split(":")[0].split("@")[0];

function toggleCmd(name, field, label, needsBotAdmin) {
    cmd({
        pattern: name,
        desc: `Turn ${label} on/off (group admins).`,
        category: "group",
        react: "⚙️",
        filename: __filename,
    }, async (zanta, mek, m, { from, q, reply, isGroup, isAdmins, isOwner, isBotAdmins, prefix }) => {
        if (!isGroup) return reply("❌ This command works in groups only.");
        if (!isAdmins && !isOwner) return reply("🚫 Group admins only.");

        const arg = (q || "").trim().toLowerCase();
        if (!["on", "off"].includes(arg)) {
            const f = await extras.getGroupFeature(botNum(zanta), from);
            return reply(`ℹ️ *${label}:* ${f[field] ? "ON ✅" : "OFF ❌"}\n\nUsage: *${prefix}${name} on* / *${prefix}${name} off*`);
        }
        await extras.setGroupFeature(botNum(zanta), from, { [field]: arg === "on" });
        let msg = `✅ *${label}* is now *${arg.toUpperCase()}*`;
        if (arg === "on" && needsBotAdmin && !isBotAdmins) msg += "\n\n⚠️ Make the bot a group admin so it can delete messages / remove members.";
        reply(msg);
    });
}

toggleCmd("welcome", "welcome", "Welcome message", false);
toggleCmd("goodbye", "goodbye", "Goodbye message", false);
toggleCmd("antispam", "antispam", "Anti-spam", true);
toggleCmd("antibot", "antibot", "Anti-bot", true);

function setMsgCmd(name, field, label, def) {
    cmd({
        pattern: name,
        desc: `Set custom ${label} text. Use {user} {group} {count} {desc}.`,
        category: "group",
        react: "📝",
        filename: __filename,
    }, async (zanta, mek, m, { from, q, reply, isGroup, isAdmins, isOwner, prefix }) => {
        if (!isGroup) return reply("❌ This command works in groups only.");
        if (!isAdmins && !isOwner) return reply("🚫 Group admins only.");
        if (!q) {
            return reply(`📝 *Usage:*\n${prefix}${name} <text>\n${prefix}${name} reset\n\n*Placeholders:* {user} {group} {count} {desc}\n\n*Default:*\n${def}`);
        }
        const text = q.trim().toLowerCase() === "reset" ? "" : q.trim();
        await extras.setGroupFeature(botNum(zanta), from, { [field]: text });
        reply(text ? `✅ ${label} text saved.` : `✅ ${label} text reset to default.`);
    });
}

setMsgCmd("setwelcome", "welcomeMsg", "Welcome", extras.DEFAULT_WELCOME);
setMsgCmd("setgoodbye", "goodbyeMsg", "Goodbye", extras.DEFAULT_GOODBYE);
