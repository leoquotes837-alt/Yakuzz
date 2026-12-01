const { cmd, commands } = require("../command");
const os = require("os");
const fs = require("fs");
const path = require("path");
const config = require("../config");
const axios = require("axios");
const pkg = require("../package.json");

const MENU_IMAGE_URL = "https://raw.githubusercontent.com/Akashkavindu/MINI-BOT-SOURCE/main/zanta-md.png";
const LOCAL_MENU_IMAGE = path.join(__dirname, "..", "assets", "menu.jpg");
const CHANNEL_JID = "120363406265537739@newsletter";
const lastMenuMessage = new Map();

const CATEGORY_ALIAS = { convert: "tools", group: "tools", owner: "main" };
const CATEGORY_EMOJI = { download: "📥", logo: "🎨", main: "🎯", media: "🧿", movie: "🎥", tools: "🛠️" };
const emojiOf = (c) => CATEGORY_EMOJI[c] || "📌";

let cachedMenuImage = null;
try {
    if (fs.existsSync(LOCAL_MENU_IMAGE)) cachedMenuImage = fs.readFileSync(LOCAL_MENU_IMAGE);
} catch (e) {}
if (!cachedMenuImage) {
    axios.get(MENU_IMAGE_URL, { responseType: "arraybuffer" })
        .then((r) => { cachedMenuImage = Buffer.from(r.data); console.log("✅ [CACHE] Menu image pre-loaded successfully."); })
        .catch((e) => console.error("❌ [CACHE] Failed to pre-load menu image:", e.message));
}

function formatUptime(sec) {
    sec = Math.floor(sec);
    const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
    const parts = [];
    if (d) parts.push(plural(d, "day"));
    if (h) parts.push(plural(h, "hour"));
    if (m) parts.push(plural(m, "minute"));
    if (!parts.length) parts.push(plural(s, "second"));
    return parts.join(", ");
}

const platformName = () => {
    const t = os.type();
    return t === "Darwin" ? "macOS" : t === "Windows_NT" ? "Windows" : t;
};

cmd({
    pattern: "menu",
    react: "📜",
    desc: "Displays the main menu or a category list.",
    category: "main",
    filename: __filename,
},
async (zanta, mek, m, { from, reply, args, userSettings }) => {
    try {
        const settings = userSettings || global.CURRENT_BOT_SETTINGS || {};
        const finalPrefix = settings.prefix || config.DEFAULT_PREFIX || ".";
        const botName = settings.botName || config.DEFAULT_BOT_NAME || "ZANTA LEAKED BY ANONYMOUS";
        const ownerName = settings.ownerName || config.DEFAULT_OWNER_NAME || "Akash Kavindu";
        const mode = (settings.workType || "Public").toUpperCase();
        const isButtonsOn = settings.buttons === "true";

        let inputBody = m.body ? m.body.trim().toLowerCase() : "";
        const isNumber = /^\d+$/.test(inputBody);
        const isCategorySelection = inputBody.startsWith("cat_");
        const isMainCmd = (inputBody === `${finalPrefix}menu` || inputBody === "menu");

        if (!isNumber && !isCategorySelection && !isMainCmd) return;

        if (isNumber && !isMainCmd) {
            if (!m.quoted || lastMenuMessage.get(from) !== m.quoted.id) return;
        }

        const groupedCommands = {};
        commands.filter((c) => c.pattern && c.pattern !== "menu").forEach((cmdData) => {
            let cat = cmdData.category?.toLowerCase() || "other";
            cat = CATEGORY_ALIAS[cat] || cat;
            if (!groupedCommands[cat]) groupedCommands[cat] = [];
            groupedCommands[cat].push(cmdData);
        });

        const categoryKeys = Object.keys(groupedCommands).sort((a, b) => a.localeCompare(b));

        const categoryMap = {};
        categoryKeys.forEach((cat, index) => { categoryMap[index + 1] = cat; });

        let selectedCategory;
        if (isCategorySelection) {
            selectedCategory = inputBody.replace("cat_", "");
        } else if (isNumber) {
            selectedCategory = categoryMap[parseInt(inputBody)];
        }

        const contextInfo = {
            forwardingScore: 999,
            isForwarded: true,
            forwardedNewsletterMessageInfo: {
                newsletterJid: CHANNEL_JID,
                serverMessageId: 100,
                newsletterName: "𝒁𝑨𝑵𝑻𝑨-𝑴𝑫 𝑶𝑭𝑭𝑰𝑪𝑰𝑨𝑳 </>",
            },
        };

        if (selectedCategory && groupedCommands[selectedCategory]) {
            const displayTitle = selectedCategory.toUpperCase();
            const emoji = emojiOf(selectedCategory);

            let commandList = `╭━━〔 ${emoji} ${displayTitle} 〕━━┈⊷\n`;
            commandList += `┃ 📝 Category : ${displayTitle}\n┃ 📊 Available : ${groupedCommands[selectedCategory].length}\n╰━━━━━━━━━━━━━━┈⊷\n\n`;

            groupedCommands[selectedCategory].forEach((c) => {
                commandList += `┃ ◈ ⚡ ${finalPrefix}${c.pattern}\n`;
            });
            commandList += `╰━━━━━━━━━━━━━━┈⊷\n\n> *© ${botName}*`;

            return await zanta.sendMessage(from, { text: commandList, contextInfo }, { quoted: mek });
        }

        const ts = Number(mek?.messageTimestamp || 0) * 1000;
        const latency = ts ? Math.max(1, Date.now() - ts) : 1;

        let headerText = "";
        headerText += `┌─〔 ${botName} 〕─➢\n`;
        headerText += `│○ 👑 Owner : ${ownerName}\n`;
        headerText += `│○ ⚙️ Mode : ${mode}\n`;
        headerText += `│○ 🔣 Prefix : ${finalPrefix}\n`;
        headerText += `│○ 📚 Commands : ${commands.length}\n`;
        headerText += `└──────────────➢\n`;
        headerText += `┌─〔 SYSTEM STATS 〕─➢\n`;
        headerText += `│○ ⏱️ Uptime : ${formatUptime(process.uptime())}\n`;
        headerText += `│○ 🚀 Latency : ${latency}ms\n`;
        headerText += `│○ 💻 Platform : ${platformName()}\n`;
        headerText += `│○ 🤖 Version : ${pkg.version}\n`;
        headerText += `└──────────────➢\n\n`;

        let imageToDisplay;
        if (settings.botImage && settings.botImage !== "null" && settings.botImage.startsWith("http")) {
            imageToDisplay = { url: settings.botImage };
        } else {
            imageToDisplay = cachedMenuImage || { url: MENU_IMAGE_URL };
        }

        if (isButtonsOn) {
            return await zanta.sendMessage(from, {
                image: imageToDisplay,
                caption: headerText + "🔻 SELECT CATEGORY BELLOW",
                footer: `© ${botName}`,
                buttons: categoryKeys.map((cat) => ({
                    buttonId: `cat_${cat}`,
                    buttonText: { displayText: `${emojiOf(cat)} ${cat.toUpperCase()}` },
                    type: 1,
                })),
                headerType: 4,
                contextInfo,
            }, { quoted: mek });
        }

        let menuText = headerText + `┌─〔 📜 MENU LIST 〕─➢\n`;
        categoryKeys.forEach((catKey, index) => {
            menuText += `│○ ${index + 1}. ${emojiOf(catKey)} ${catKey.toUpperCase()} (${groupedCommands[catKey].length})\n`;
        });
        menuText += `└──────────────➢\n\n🔻 REPLY WITH A NUMBER\n\n© ${botName}`;

        const sent = await zanta.sendMessage(from, {
            image: imageToDisplay,
            caption: menuText,
            contextInfo,
        }, { quoted: mek });

        lastMenuMessage.set(from, sent.key.id);
        setTimeout(() => lastMenuMessage.delete(from), 10 * 60 * 1000);

    } catch (err) {
        console.error("Menu Error:", err);
        reply("❌ Error generating menu.");
    }
});

module.exports = { lastMenuMessage };
