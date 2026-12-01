const { cmd } = require("../command");
const axios = require('axios');
const config = require('../config');

cmd(
  {
    pattern: "apk",
    alias: ["android", "app"],
    react: "📍",
    desc: "Download your favourite apk",
    category: "download",
    filename: __filename,
  },
  async (test, mek, m, { q, reply, from }) => {
    try {
      if (!q) return reply("❌ *Please provide an app name to search!*");

      await test.sendMessage(from, { react: { text: "⏳", key: mek.key } });

      const apiUrl = `http://ws75.aptoide.com/api/7/apps/search/query=${encodeURIComponent(q)}/limit=1`;
      const { data } = await axios.get(apiUrl);

      if (!data?.datalist?.list?.length) {
        return reply("⚠️ *No apps found with the given name.*");
      }

      const app = data.datalist.list[0];
      const appSize = (app.size / 1048576).toFixed(2);

      if (parseFloat(appSize) > 600) {
        return reply(`🚫 *File is too large (${appSize} MB).* Max limit is 600MB.`);
      }

      const caption = `📦 *ZANTA-MD APK DOWNLOADER* 📦\n\n` +
                      `📝 *Name:* ${app.name}\n` +
                      `🆔 *Package:* ${app.package}\n` +
                      `⚖️ *Size:* ${appSize} MB\n` +
                      `👤 *Developer:* ${app.developer.name}\n\n` +
                      `> *© ZANTA-MD APK SERVICE*`;

      await test.sendMessage(
        from,
        {
          image: { url: app.icon },
          caption: caption,
        },
        { quoted: mek }
      );

      const downloadUrl = app.file.path_alt || app.file.path;

      const response = await axios({
        method: "get",
        url: downloadUrl,
        responseType: "stream",
      });

      await test.sendMessage(
        from,
        {
          document: { stream: response.data },
          fileName: `${app.name}.apk`,
          mimetype: "application/vnd.android.package-archive",
          contentLength: app.size
        },
        { quoted: mek }
      );

      await test.sendMessage(from, { react: { text: "✅", key: mek.key } });

    } catch (err) {
      console.error("❌ APK Downloader Error:", err);
      reply("❌ *An error occurred while downloading the APK. The server might be busy.*");
    }
  }
);

async function getTikTok(url) {
    const res = await axios.get("https://www.tikwm.com/api/", { params: { url, hd: 1 }, timeout: 25000 });
    const d = res.data?.data;
    if (!d) throw new Error("Video not found, private or removed.");
    return d;
}

cmd({
    pattern: "tiktok",
    alias: ["ttdl", "tt"],
    react: "🕺",
    desc: "TikTok video / photo downloader without watermark.",
    category: "download",
    filename: __filename
}, async (zanta, mek, m, { from, reply, q, userSettings }) => {
    try {
        const link = (q || "").trim().split(/\s+/)[0];
        if (!link || !link.includes("tiktok.com")) return reply("❌ *වලංගු TikTok Link එකක් ලබා දෙන්න.*");

        const loading = await zanta.sendMessage(from, { text: "🔄 *පිටපත් කරමින්...*" }, { quoted: mek });
        const d = await getTikTok(link);

        const settings = userSettings || global.CURRENT_BOT_SETTINGS || {};
        const botName = settings.botName || config.DEFAULT_BOT_NAME || "ZANTA-MD";
        const caption = `👤 *Creator:* ${d.author?.unique_id || "-"}\n📝 *Title:* ${d.title || "TikTok"}\n` +
                        `▶️ ${d.play_count ?? "-"}  ❤️ ${d.digg_count ?? "-"}  💬 ${d.comment_count ?? "-"}\n\n> *© ${botName}*`;

        if (Array.isArray(d.images) && d.images.length) {
            for (const [i, img] of d.images.slice(0, 10).entries()) {
                await zanta.sendMessage(from, { image: { url: img }, caption: i === 0 ? caption : "" }, { quoted: mek });
            }
        } else {
            try {
                await zanta.sendMessage(from, { video: { url: d.hdplay || d.play }, mimetype: "video/mp4", caption }, { quoted: mek });
            } catch (e) {
                await zanta.sendMessage(from, { video: { url: d.play }, mimetype: "video/mp4", caption }, { quoted: mek });
            }
        }
        await zanta.sendMessage(from, { text: "✅ *Done!*", edit: loading.key });
    } catch (e) {
        reply(`❌ *Error:* ${e.message}`);
    }
});

cmd({
    pattern: "tiktokaudio",
    alias: ["ttmp3", "tta"],
    react: "🎵",
    desc: "Download the sound of a TikTok video.",
    category: "download",
    filename: __filename
}, async (zanta, mek, m, { from, reply, q }) => {
    try {
        const link = (q || "").trim().split(/\s+/)[0];
        if (!link || !link.includes("tiktok.com")) return reply("❌ *වලංගු TikTok Link එකක් ලබා දෙන්න.*");
        const d = await getTikTok(link);
        if (!d.music) return reply("❌ Audio not found.");
        await zanta.sendMessage(from, { audio: { url: d.music }, mimetype: "audio/mpeg" }, { quoted: mek });
    } catch (e) {
        reply(`❌ *Error:* ${e.message}`);
    }
});
