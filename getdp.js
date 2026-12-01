const { cmd } = require("../command");

cmd(
    {
        pattern: "getdp",
        react: "👤",
        desc: "Get the profile picture.",
        category: "tools",
        filename: __filename,
    },
    async (
        zanta,
        mek,
        m,
        {
            from,
            q,
            quoted,
            reply,
            isGroup,
            sender,
            mentionUser,
            args,
        }
    ) => {
        try {
            let targetJid;

            if (mentionUser && mentionUser.length > 0) {
                targetJid = mentionUser[0];
            } else if (m.quoted) {
                targetJid = m.quoted.sender;
            } else if (isGroup && (q === 'group' || q === 'g')) {
                targetJid = from;
            } else if (!isGroup && !q) {
                targetJid = from;
            } else if (isGroup && !q) {
                 targetJid = sender;
                 return reply("*Group එකක් තුළදී, `.getdp` ලෙස පමණක් යැවුවොත්, ඔබේ DP එක ලැබේ.* වෙනත් අයෙකුගේ DP එක අවශ්‍ය නම් Mention කරන්න.");
            } else if (args.length > 0 && !isNaN(args[0])) {
                targetJid = args[0].replace(/[^0-9]/g, '') + '@s.whatsapp.net';
            } else {
                 return reply("*කරුණාකර: 1. කෙනෙක්ව Mention කරන්න, 2. Message එකකට Reply කරන්න, හෝ 3. Number එකක් දෙන්න (.getdp 94xxxxxxxxx)*");
            }

            if (!targetJid) {
                 return reply("*⚠️ Target JID එක තීරණය කිරීමට අසමත් විය.*");
            }

            reply(`*${targetJid.split('@')[0]} ගේ Profile Picture එක සොයමින්...* 🔍`);

            const profilePictureUrl = await zanta.profilePictureUrl(targetJid, 'image');

            if (!profilePictureUrl) {
                return reply(`*❌ ${targetJid.split('@')[0]} ගේ DP එකක් සොයාගත නොහැක.*`);
            }

            await zanta.sendMessage(from, {
                image: { url: profilePictureUrl },
                caption: `*✅ ${targetJid.includes('@g.us') ? 'Group' : targetJid.split('@')[0]} ගේ Profile Picture එක.*`
            }, { quoted: mek });

        } catch (e) {
            console.error("--- GETDP ERROR ---", e);
            reply(`*🚨 Error:* ${e.message || e}. DP ලබා ගැනීමට අසමත් විය.`);
        }
    }
);
