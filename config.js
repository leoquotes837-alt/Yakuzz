const fs = require('fs');
if (fs.existsSync('config.env')) require('dotenv').config({ path: './config.env' });

function convertToBool(text, fault = 'true') {
    return text === fault ? true : false;
}

module.exports = {
    OWNER_NUMBER: process.env.OWNER_NUMBER || "",

    MONGO_URI: process.env.MONGO_URI || "",

    ALLOWED_NUMBERS: (process.env.ALLOWED_NUMBERS || process.env.OWNER_NUMBER || "")
        .split(",").map(n => n.replace(/[^\d]/g, "")).filter(Boolean),

    DEFAULT_BOT_NAME: process.env.DEFAULT_BOT_NAME || "ZANTA LEAKED BY ANONYMOUS",
    DEFAULT_OWNER_NAME: process.env.DEFAULT_OWNER_NAME || "Akash Kavindu",
    DEFAULT_PREFIX: process.env.DEFAULT_PREFIX || ".",

    ALIVE_IMG: process.env.ALIVE_IMG || "https://github.com/Akashkavindu/ZANTA_MD/blob/main/images/zanta-md.png?raw=true",
    MENU_IMG: process.env.MENU_IMG || "https://github.com/Akashkavindu/ZANTA_MD/blob/main/images/zanta-md.png?raw=true",

    AUTO_READ: process.env.AUTO_READ || "false",
    AUTO_TYPING: process.env.AUTO_TYPING || "false",
    AUTO_STATUS_SEEN: process.env.AUTO_STATUS_SEEN || "false",
    ALWAYS_ONLINE: process.env.ALWAYS_ONLINE || "false",
    READ_CMD: process.env.READ_CMD || "false",
    AUTO_VOICE: process.env.AUTO_VOICE || "false",
};
