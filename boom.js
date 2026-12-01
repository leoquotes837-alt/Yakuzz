const { cmd } = require("../command");

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

cmd({
    pattern: "boom",
    alias: ["spam", "flood"],
    react: "💣",
    desc: "Send multiple messages with a delay.",
    category: "tools",
    use: ".boom hi,10",
    filename: __filename,
}, async (bot, mek, m, { from, q, reply, isOwner }) => {
    try {
        if (!isOwner) return reply("❌ This command is only for the Bot Owner.");

        if (!q) return reply("📌 *Usage Example:* .boom Hello,10\n(Message and count separated by a comma)");

        const args = q.split(",");
        const messageText = args[0]?.trim();
        const count = parseInt(args[1]?.trim());

        if (!messageText || isNaN(count)) {
            return reply("❌ Invalid format! Use: `.boom message,count` (e.g - .boom hi,5)");
        }

        if (count > 50) {
            return reply("⚠️ *Max limit is 50 for your security!*");
        }

        if (count <= 0) return reply("❌ Count must be at least 1.");

        await bot.sendMessage(from, { react: { text: "🚀", key: mek.key } });

        for (let i = 0; i < count; i++) {
            await bot.sendMessage(from, { text: messageText });

            if (i < count - 1) {
                await delay(1500);
            }
        }

        await bot.sendMessage(from, { react: { text: "✅", key: mek.key } });

    } catch (e) {
        console.error("BOOM ERROR:", e);
        reply("❌ Error: " + e.message);
    }
});
