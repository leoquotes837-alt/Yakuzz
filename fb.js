const { cmd } = require("../command");
const getFbVideoInfo = require("@xaviabot/fb-downloader");
const config = require("../config");

cmd({
    pattern: "fb",
    alias: ["facebook"],
    react: "📥",
    desc: "Download Facebook Videos.",
    category: "download",
    filename: __filename,
}, async (zanta, mek, m, { from, reply, q, userSettings }) => {
    try {
        if (!q) return reply("❤️ *කරුණාකර Facebook වීඩියෝ ලින්ක් එකක් ලබා දෙන්න.*");

        const fbRegex = /(https?:\/\/)?(www\.)?(facebook|fb)\.com\/.+/;
        if (!fbRegex.test(q)) return reply("☹️ *ලින්ක් එක වැරදියි.*");

        const settings = userSettings || global.CURRENT_BOT_SETTINGS || {};
        const currentBotName = settings.botName || config.DEFAULT_BOT_NAME || "ZANTA-MD";

        const displayImg = (settings.botImage && settings.botImage !== "null")
            ? { url: settings.botImage }
            : { url: "https://raw.githubusercontent.com/Akashkavindu/MINI-BOT-SOURCE/main/zanta-md.png" };

        const loadingDesc = `╭━─━─━─━─━─━──━╮\n┃ *${currentBotName} FB Downloader*\n╰━─━─━─━─━─━──━╯\n\n⏳ *Waiting for download...*`;

        const sentMsg = await zanta.sendMessage(from, {
            image: displayImg,
            caption: loadingDesc,
        }, { quoted: mek });

        const result = await getFbVideoInfo(q);

        if (!result || (!result.sd && !result.hd)) {
            return await zanta.sendMessage(from, {
                text: "☹️ *Failed to download video. Please check the link.*",
                edit: sentMsg.key
            });
        }

        const bestUrl = result.hd || result.sd;
        const quality = result.hd ? "HD" : "SD";

        const successDesc = `╭━─━─━─━─━─━──━╮\n┃ *${currentBotName} FB Downloader*\n╰━─━─━─━─━─━──━╯\n\n✅ *Status:* Download Completed!\n👻 *Quality:* ${quality}`;

        await zanta.sendMessage(from, {
            text: successDesc,
            edit: sentMsg.key
        });

        await zanta.sendMessage(from, {
            video: { url: bestUrl },
            caption: `*📥 Quality: ${quality}*\n\n> *© ${currentBotName}*`,
        }, { quoted: mek });

    } catch (e) {
        console.error(e);
        reply(`❌ *Error:* ${e.message}`);
    }
});
