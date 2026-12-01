const { cmd } = require("../command");
const { downloadContentFromMessage } = require("@whiskeysockets/baileys");

let Jimp = null;
try { ({ Jimp } = require("jimp")); } catch (e) { console.error("[image_tools] jimp not available:", e.message); }

async function getImageBuffer(mek, m) {
    const node = mek.message?.imageMessage || m.quoted?.imageMessage || (m.quoted?.type === "imageMessage" ? m.quoted.msg : null);
    if (!node) return null;
    try {
        const stream = await downloadContentFromMessage(node, "image");
        const chunks = [];
        for await (const c of stream) chunks.push(c);
        return Buffer.concat(chunks);
    } catch (e) { return null; }
}

cmd({
    pattern: "removebg",
    alias: ["rmbg", "nobg"],
    desc: "Remove image background (reply to an image).",
    category: "tools",
    react: "✂️",
    filename: __filename,
}, async (zanta, mek, m, { from, reply, prefix }) => {
    const keys = (process.env.REMOVEBG_API_KEY || "").split(",").map((s) => s.trim()).filter(Boolean);
    if (!keys.length) return reply("❌ Remove-BG is not configured.\n\nOwner: get a free key from remove.bg and set the *REMOVEBG_API_KEY* config var (you can add several keys separated by commas).");

    const buf = await getImageBuffer(mek, m);
    if (!buf) return reply(`📸 Reply to an image with *${prefix}removebg* (or send an image with that caption).`);

    await reply("⏳ Removing background…");
    let result = null, lastErr = "unknown";
    for (const key of keys) {
        try {
            const form = new FormData();
            form.append("image_file", new Blob([buf]), "image.jpg");
            form.append("size", "auto");
            const res = await fetch("https://api.remove.bg/v1.0/removebg", { method: "POST", headers: { "X-Api-Key": key }, body: form });
            if (res.ok) { result = Buffer.from(await res.arrayBuffer()); break; }
            lastErr = `HTTP ${res.status}`;
            if (![402, 403, 429].includes(res.status)) break;
        } catch (e) { lastErr = e.message; }
    }
    if (!result) return reply(`❌ Could not remove the background (${lastErr}).`);

    await zanta.sendMessage(from, { document: result, mimetype: "image/png", fileName: "no-background.png", caption: "✅ Background removed (PNG with transparency)" }, { quoted: mek });
});

const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const tools = {
    blur:   { alias: ["blurimg"], desc: "Blur an image. Optional strength 1-40.", fn: (img, a) => img.blur(clamp(parseInt(a) || 8, 1, 40)) },
    grey:   { alias: ["bw", "greyscale"], desc: "Make an image black & white.", fn: (img) => img.greyscale() },
    invert: { alias: ["negative"], desc: "Invert image colors.", fn: (img) => img.invert() },
    flip:   { alias: ["mirror"], desc: "Mirror an image horizontally.", fn: (img) => img.flip({ horizontal: true, vertical: false }) },
    rotate: { alias: ["rotateimg"], desc: "Rotate an image (default 90°).", fn: (img, a) => img.rotate(parseInt(a) || 90) },
};

for (const [name, t] of Object.entries(tools)) {
    cmd({
        pattern: name,
        alias: t.alias,
        desc: t.desc,
        category: "tools",
        react: "🖼️",
        filename: __filename,
    }, async (zanta, mek, m, { from, q, reply, prefix }) => {
        if (!Jimp) return reply("❌ Image tools are unavailable on this server.");
        const buf = await getImageBuffer(mek, m);
        if (!buf) return reply(`📸 Reply to an image with *${prefix}${name}* (or send an image with that caption).`);
        try {
            const img = await Jimp.read(buf);
            if (img.width > 1600) img.resize({ w: 1600 });
            t.fn(img, q);
            const out = await img.getBuffer("image/jpeg");
            await zanta.sendMessage(from, { image: out, caption: `✅ ${name} done` }, { quoted: mek });
        } catch (e) {
            console.error(`[image_tools:${name}]`, e.message);
            reply("❌ Could not process this image.");
        }
    });
}
