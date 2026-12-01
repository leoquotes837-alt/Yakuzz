const { cmd } = require('../command');
const { updateSetting } = require('../plugins/bot_db');

const config = require("../config");
const allowedNumbers = config.ALLOWED_NUMBERS;

cmd({
    pattern: "pay",
    alias: ["user"],
    react: "👤",
    desc: "Update user payment status (paid/unpaid).",
    category: "main",
    use: ".user [JID/Number], [status]",
    filename: __filename,
}, async (conn, mek, m, { q, reply, sender }) => {

    const senderNumber = sender.split("@")[0].replace(/[^\d]/g, '');
    if (!allowedNumbers.includes(senderNumber)) return reply("🚫මෙම පහසුකම භාවිතා කිරීමට ඔබට අවසර නැත\n\n> Contact owner\nhttp://wa.me/${config.OWNER_NUMBER}");

    if (!q.includes(",")) return reply("💡 Usage: .user 9477xxxxxxx, paid\n(Status can be paid or unpaid)");

    let [targetNum, status] = q.split(",").map(v => v.trim());

    if (!targetNum || !status) return reply("⚠️ කරුණාකර අංකය සහ තත්ත්වය (status) නිවැරදිව ලබා දෙන්න.");

    const targetId = targetNum.replace(/[^\d]/g, '');
    const finalStatus = status.toLowerCase();

    try {
        const success = await updateSetting(targetId, 'paymentStatus', finalStatus);

        if (success) {
            if (global.BOT_SESSIONS_CONFIG && global.BOT_SESSIONS_CONFIG[targetId]) {
                global.BOT_SESSIONS_CONFIG[targetId].paymentStatus = finalStatus;
            }

            reply(`✅ *USER UPDATED*\n\n👤 *User:* ${targetId}\n💳 *Status:* ${finalStatus.toUpperCase()}\n📅 *Updated At:* ${new Date().toLocaleString()}`);
        } else {
            reply("❌ Database එක update කිරීමේදී දෝෂයක් සිදු විය.");
        }

    } catch (e) {
        console.error(e);
        reply("❌ Error: " + e.message);
    }
});
