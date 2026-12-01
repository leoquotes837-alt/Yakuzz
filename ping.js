const { cmd } = require("../command");
const os = require('os');
const { runtime } = require('../lib/functions');
const config = require("../config");
const axios = require('axios');

const STATUS_IMAGE_URL = "https://raw.githubusercontent.com/Akashkavindu/MINI-BOT-SOURCE/main/zanta-md.png";

let cachedStatusImage = null;

async function preLoadStatusImage() {
    try {
        const response = await axios.get(STATUS_IMAGE_URL, { responseType: 'arraybuffer' });
        cachedStatusImage = Buffer.from(response.data);
        console.log("✅ [CACHE] System status image pre-loaded.");
    } catch (e) {
        console.error("❌ [CACHE] Failed to pre-load system image:", e.message);
        cachedStatusImage = null;
    }
}

preLoadStatusImage();

function bytesToSize(bytes) {
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    if (bytes === 0) return '0 Byte';
    const i = parseInt(Math.floor(Math.log(bytes) / Math.log(1024)));
    return (bytes / Math.pow(1024, i)).toFixed(2) + ' ' + sizes[i];
}

cmd({
    pattern: "system",
    alias: ["status", "info"],
    react: "⚙️",
    desc: "Check bot speed and system status.",
    category: "main",
    filename: __filename,
},
async (zanta, mek, m, { from, userSettings }) => {
    try {
        const startTime = Date.now();
        const settings = userSettings || global.CURRENT_BOT_SETTINGS || {};
        const botName = settings.botName || config.DEFAULT_BOT_NAME || "ZANTA-MD";

        const loadingMsg = await zanta.sendMessage(from, { text: "⚙️ *Checking System Status...*" }, { quoted: mek });

        const memoryUsage = process.memoryUsage();
        const latency = Date.now() - startTime;

        const statusMessage = `
🚀 *${botName} SYSTEM INFO* 🚀

*⚡ LATENCY:* ${latency} ms
*🕒 UPTIME:* ${runtime(process.uptime())}

*💻 PROCESS RESOURCES:*
*┃ 🧠 Total Memory:* ${bytesToSize(memoryUsage.rss)}
*┃ 📦 Heap Used:* ${bytesToSize(memoryUsage.heapUsed)}
*┃ 🏛️ Platform:* ${os.platform()} (${os.arch()})

> *© ${botName} STATUS REPORT*`.trim();

        let imageToDisplay;
        if (settings.botImage && settings.botImage !== "null" && settings.botImage.startsWith("http")) {
            imageToDisplay = { url: settings.botImage };
        } else {
            imageToDisplay = cachedStatusImage || { url: STATUS_IMAGE_URL };
        }

        await zanta.sendMessage(from, {
            image: imageToDisplay,
            caption: statusMessage
        }, { quoted: mek });

        await zanta.sendMessage(from, { delete: loadingMsg.key });

    } catch (e) {
        console.error("[PING ERROR]", e);
    }
});
