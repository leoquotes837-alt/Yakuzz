const { cmd } = require("../command");
const { updateSetting } = require("./bot_db");
const config = require("../config");

cmd({
    pattern: "reset",
    desc: "Reset your bot settings to default.",
    category: "main",
    react: "🔄",
    filename: __filename,
}, async (zanta, mek, m, { from, reply, sender, isOwner }) => {

    try {
        const botNumber = zanta.user.id.split(":")[0].split("@")[0];

        const senderNumber = sender.split("@")[0].replace(/[^\d]/g, "");
        if (!isOwner && senderNumber !== botNumber) {
            return reply("🚫 *අවසර නැත!* \n\nමෙම කමාන්ඩ් එක භාවිතා කළ හැක්කේ බොට්ගේ හිමිකරුට පමණි.");
        }

        const defaultSettings = {
            botName: config.DEFAULT_BOT_NAME || "ZANTA-MD",
            ownerName: config.DEFAULT_OWNER_NAME || "Owner",
            prefix: config.DEFAULT_PREFIX || ".",
            workType: "public",
            password: "not_set",
            botImage: "null",
            alwaysOnline: "false",
            autoRead: "false",
            autoTyping: "false",
            autoStatusSeen: "true",
            autoStatusReact: "true",
            readCmd: "false",
            autoVoice: "false",
            autoReply: "false",
            connectionMsg: "true",
            buttons: "true",
            autoVoiceReply: "false",
            antidelete: "false",
            autoReact: "false",
            badWords: "false",
            antiLink: "false",
            antiCmd: "false",
            antiBot: "false"
        };

        const success = await updateSetting(botNumber, defaultSettings);

        if (success) {
            if (global.BOT_SESSIONS_CONFIG) {
                global.BOT_SESSIONS_CONFIG[botNumber] = {
                    ...global.BOT_SESSIONS_CONFIG[botNumber],
                    ...defaultSettings
                };
            }

            await zanta.sendPresenceUpdate("unavailable");

            return reply(`✅ *SUCCESSFULLY RESET!*\n\nID: *${botNumber}* සඳහා වූ සියලුම settings සාර්ථකව මුල් තත්වයට පත් කරන ලදී.`);
        } else {
            return reply("❌ *FAILED:* Settings reset කිරීමට නොහැකි විය.");
        }

    } catch (error) {
        console.error("Reset Command Error:", error);
        return reply("❌ *ERROR:* පද්ධතියේ දෝෂයක් පවතී.");
    }
});
