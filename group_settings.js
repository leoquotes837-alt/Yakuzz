const { cmd } = require("../command");

const getLastDigits = (jid) => {
    if (!jid) return "";
    let clean = jid.split('@')[0].split(':')[0];
    return clean.slice(-8);
};

const checkPerms = (zanta, m, groupAdmins, isOwner, sender) => {
    const adminDigitsList = (groupAdmins || []).map(ad => getLastDigits(ad));
    const botDigits = getLastDigits(zanta.user.lid || zanta.user.id);
    const userDigits = getLastDigits(m.senderLid || sender);

    const isBotAdmin = adminDigitsList.includes(botDigits);
    const isUserAdmin = adminDigitsList.includes(userDigits);

    if (!isBotAdmin) return "bot_not_admin";
    if (!(isOwner || isUserAdmin)) return "not_admin";
    return "ok";
};

cmd({
    pattern: "mute", alias: ["close"], react: "🔒", desc: "Mute gruop.", category: "tools", filename: __filename,
}, async (zanta, mek, m, { from, reply, isGroup, groupAdmins, sender, isOwner }) => {
    if (!isGroup) return reply("❌ *Groups only.*");
    const perm = checkPerms(zanta, m, groupAdmins, isOwner, sender);
    if (perm === "bot_not_admin") return reply("❌ *මාව Admin කරන්න!*");
    if (perm === "not_admin") return reply("❌ *ඔබ Admin කෙනෙක් නෙවෙයි!*");

    await zanta.groupSettingUpdate(from, 'announcement');
    let desc = `\n╭━─━─━─━─━─━╮\n┃    *GROUP SETTINGS*\n╰━─━─━─━─━─━╯\n\n🔒 *Status:* Group Muted\n✅ *Action:* Success\n👤 *By:* @${sender.split('@')[0]}\n\n_Only admins can send messages now._`;
    await zanta.sendMessage(from, { text: desc, mentions: [sender] }, { quoted: mek });
});

cmd({
    pattern: "unmute", alias: ["open"], react: "🔓", desc: "Unmute gruop.", category: "tools", filename: __filename,
}, async (zanta, mek, m, { from, reply, isGroup, groupAdmins, sender, isOwner }) => {
    if (!isGroup) return reply("❌ *Groups only.*");
    const perm = checkPerms(zanta, m, groupAdmins, isOwner, sender);
    if (perm === "bot_not_admin") return reply("❌ *මාව Admin කරන්න!*");
    if (perm === "not_admin") return reply("❌ *ඔබ Admin කෙනෙක් නෙවෙයි!*");

    await zanta.groupSettingUpdate(from, 'not_announcement');
    let desc = `\n╭━─━─━─━─━─━╮\n┃    *GROUP SETTINGS*\n╰━─━─━─━─━─━╯\n\n🔓 *Status:* Group Unmuted\n✅ *Action:* Success\n👤 *By:* @${sender.split('@')[0]}\n\n_Everyone can send messages now._`;
    await zanta.sendMessage(from, { text: desc, mentions: [sender] }, { quoted: mek });
});

cmd({
    pattern: "kick",
    react: "🚫",
    desc: "Remove gruop member.",
    category: "tools",
    filename: __filename,
}, async (zanta, mek, m, { from, reply, isGroup, groupAdmins, sender, isOwner, q }) => {
    if (!isGroup) return reply("❌ *Groups only.*");

    const perm = checkPerms(zanta, m, groupAdmins, isOwner, sender);
    if (perm === "bot_not_admin") return reply("❌ *මාව Admin කරන්න!*");
    if (perm === "not_admin") return reply("❌ *ඔබ Admin කෙනෙක් නෙවෙයි!*");

    let user = m.quoted ? m.quoted.sender : (m.mentionedJid && m.mentionedJid[0] ? m.mentionedJid[0] : null);

    if (!user && q) user = q.replace(/[^0-9]/g, "") + "@s.whatsapp.net";

    if (!user) return reply("❌ *කරුණාකර ඉවත් කළ යුතු පුද්ගලයාගේ මැසේජ් එකකට Reply කරන්න හෝ Tag කරන්න.*");

    try {
        await zanta.groupParticipantsUpdate(from, [user], "remove");

        let desc = `
╭━─━─━─━─━─━─╮
┃    *MEMBER REMOVED*
╰━─━─━─━─━─━─╯

👤 *User:* @${user.split('@')[0]}
✅ *Action:* Successfully Kicked
👮 *By:* @${sender.split('@')[0]}`;

        await zanta.sendMessage(from, { text: desc, mentions: [user, sender] }, { quoted: mek });

    } catch (e) {
        reply("❌ ඉවත් කිරීමට නොහැක. (ඔහු සමූහයේ නොමැති වීමට හෝ වෙනත් දෝෂයක් විය හැක)");
    }
});

cmd({
    pattern: "promote",
    react: "⭐",
    desc: "Promote gruop member.",
    category: "tools",
    filename: __filename,
}, async (zanta, mek, m, { from, reply, isGroup, groupAdmins, sender, isOwner, q }) => {
    try {
        if (!isGroup) return reply("❌ *Groups only.*");

        const perm = checkPerms(zanta, m, groupAdmins, isOwner, sender);
        if (perm === "bot_not_admin") return reply("❌ *maawa Admin karanna!*");
        if (perm === "not_admin") return reply("❌ *oba Admin kenek newei!*");

        let user = m.quoted ? m.quoted.sender : (m.mentionedJid && m.mentionedJid[0] ? m.mentionedJid[0] : null);
        if (!user && q) user = q.replace(/[^0-9]/g, "") + "@s.whatsapp.net";

        if (!user) return reply("❌ *karunakaara Tag, Reply ho ankaya laba denna.*");

        await zanta.groupParticipantsUpdate(from, [user], "promote");

        let desc = `
╭━─━─━─━─━─╮
┃    *ADMIN PROMOTE*
╰━─━─━─━─━─╯

👤 *User:* @${user.split('@')[0]}
⭐ *Status:* Now Admin
👮 *By:* @${sender.split('@')[0]}`;

        await zanta.sendMessage(from, { text: desc, mentions: [user, sender] }, { quoted: mek });

    } catch (e) {
        reply("❌ Error: " + e.message);
    }
});

cmd({
    pattern: "demote",
    react: "📉",
    desc: "Demote gruop member.",
    category: "tools",
    filename: __filename,
}, async (zanta, mek, m, { from, reply, isGroup, groupAdmins, sender, isOwner, q }) => {
    try {
        if (!isGroup) return reply("❌ *Groups only.*");

        const perm = checkPerms(zanta, m, groupAdmins, isOwner, sender);
        if (perm === "bot_not_admin") return reply("❌ *maawa Admin karanna!*");
        if (perm === "not_admin") return reply("❌ *oba Admin kenek newei!*");

        let user = m.quoted ? m.quoted.sender : (m.mentionedJid && m.mentionedJid[0] ? m.mentionedJid[0] : null);
        if (!user && q) user = q.replace(/[^0-9]/g, "") + "@s.whatsapp.net";

        if (!user) return reply("❌ *karunakaara Tag, Reply ho ankaya laba denna.*");

        await zanta.groupParticipantsUpdate(from, [user], "demote");

        let desc = `
╭━─━─━─━─━─╮
┃    *ADMIN DEMOTE*
╰━─━─━─━─━─╯

👤 *User:* @${user.split('@')[0]}
📉 *Status:* Admin Removed
👮 *By:* @${sender.split('@')[0]}`;

        await zanta.sendMessage(from, { text: desc, mentions: [user, sender] }, { quoted: mek });

    } catch (e) {
        reply("❌ Error: " + e.message);
    }
});

cmd({
    pattern: "add",
    react: "➕",
    category: "tools",
    desc: "Add multiple members at once.",
    filename: __filename,
}, async (zanta, mek, m, { from, reply, isGroup, groupAdmins, sender, isOwner, q }) => {
    if (!isGroup) return reply("❌ *Groups only.*");

    const perm = checkPerms(zanta, m, groupAdmins, isOwner, sender);
    if (perm === "bot_not_admin") return reply("❌ *මාව Admin කරන්න!*");
    if (perm === "not_admin") return reply("❌ *ඔබ Admin කෙනෙක් නෙවෙයි!*");

    if (!q) return reply("❌ *අංකය හෝ අංක කිහිපයක් ලබා දෙන්න.*\n\n*Ex:* .add 947xxxxxxxx,947yyyyyyyy");

    let inputUsers = q.split(",");
    let usersToAdd = [];
    let feedbackMsg = "";

    inputUsers.forEach(u => {
        let cleanNumber = u.replace(/[^0-9]/g, "");
        if (cleanNumber.length > 8) {
            usersToAdd.push(cleanNumber + "@s.whatsapp.net");
        }
    });

    if (usersToAdd.length === 0) return reply("❌ *වලංගු දුරකථන අංකයක් ලබා දෙන්න.*");
    if (usersToAdd.length > 20) return reply("⚠️ *එක් වරකට උපරිම සාමාජිකයින් 20ක් පමණක් ඇතුළත් කළ හැක.*");

    try {
        await zanta.groupParticipantsUpdate(from, usersToAdd, "add");

        let userList = usersToAdd.map(u => `@${u.split('@')[0]}`).join("\n");

        let desc = `
╭━─━─━─━─━─╮
┃    *MEMBERS ADDED*
╰━─━─━─━─━─╯

✅ *Status:* Successfully Added
👥 *Added Users:* ${userList}

👮 *By:* @${sender.split('@')[0]}`;

        await zanta.sendMessage(from, { text: desc, mentions: [...usersToAdd, sender] }, { quoted: mek });

    } catch (e) {
        reply("❌ සාමාජිකයින් එක් කිරීමට නොහැක.\n*(හේතුව: Privacy Settings හෝ ඔබ ලබා දුන් අංක වැරදි විය හැක)*");
    }
});

cmd({
  pattern: "invite", alias: ["link"], react: "🔗", desc: "Get invite link.", category: "tools", filename: __filename,
}, async (zanta, mek, m, { from, reply, isGroup, groupMetadata, groupAdmins }) => {
  try {
      if (!isGroup) return reply("❌ *Groups only.*");
      const adminDigitsList = (groupAdmins || []).map(ad => getLastDigits(ad));
      const botDigits = getLastDigits(zanta.user.lid || zanta.user.id);

      if (!adminDigitsList.includes(botDigits)) return reply("❌ *මාව Admin කරන්න!*");

      const code = await zanta.groupInviteCode(from);
      let ppUrl;
      try { ppUrl = await zanta.profilePictureUrl(from, 'image'); } catch { ppUrl = "https://i.ibb.co/vYm6p6n/whatsapp-group-icon.png"; }

      let desc = `\n╭━─━─━─━─━╮\n┃    *GROUP INVITE*\n╰━─━─━─━─━╯\n\n🎬 *Group:* ${groupMetadata.subject}\n🔗 *Link:* https://chat.whatsapp.com/${code}\n\n_Join using the link above!_`;
      await zanta.sendMessage(from, { image: { url: ppUrl }, caption: desc }, { quoted: mek });
  } catch (e) { reply("❌ Error: " + e.message); }
});

cmd({
    pattern: "tagall", alias: ["all"], react: "📢", category: "tools", desc: "Tag all.", filename: __filename,
}, async (zanta, mek, m, { from, reply, isGroup, participants, groupAdmins, sender, isOwner, q }) => {
    if (!isGroup) return reply("❌ *Groups only.*");
    const perm = checkPerms(zanta, m, groupAdmins, isOwner, sender);
    if (perm === "not_admin") return reply("❌ *Admin Only!*");

    let txt = `\n╭━─━─━─━─━─━─━╮\n┃    *📢 TAG ALL MEMBERS*\n╰━─━─━─━─━─━─━╯\n\n📢 *Message:* ${q ? q : 'No message'}\n\n`;
    for (let mem of participants) { txt += `🔘 @${mem.id.split('@')[0]}\n`; }
    await zanta.sendMessage(from, { text: txt, mentions: participants.map(p => p.id) }, { quoted: mek });
});

cmd({
    pattern: "left", react: "👋", category: "tools", desc: "Leave in gruop.", filename: __filename,
}, async (zanta, mek, m, { from, isGroup, isOwner, reply }) => {
    if (!isGroup) return reply("❌ *Groups only.*");
    if (!isOwner) return reply("❌ *Owner Only!*");
    await reply("👋 *Goodbye! Leaving the group...*");
    await zanta.groupLeave(from);
});
