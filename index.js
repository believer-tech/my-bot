// Minimal example bot with commands
const { default: makeWASocket, fetchLatestBaileysVersion, useMultiFileAuthState, downloadMediaMessage } = require("@whiskeysockets/baileys");
const { Sticker, StickerTypes } = require("wa-sticker-formatter");
const QRCode = require("qrcode");

const FEATURES = {
    viewOnceSaver: true,
    qrGen: true,
    stickerMaker: true
};

async function start() {
    const { state, saveCreds } = await useMultiFileAuthState("./auth");
    const { version } = await fetchLatestBaileysVersion();

    const sock = makeWASocket({
        version,
        printQRInTerminal: true,
        auth: state
    });

    sock.ev.on("creds.update", saveCreds);

    sock.ev.on("messages.upsert", async ({ messages }) => {
        const m = messages[0];
        if (!m.message || m.key.fromMe) return;

        const body =
            m.message.conversation ||
            m.message.extendedTextMessage?.text ||
            "";
        const cmd = body.startsWith(".") ? body.split(" ")[0].toLowerCase() : "";

        if (cmd === ".menu") {
            await sock.sendMessage(m.key.remoteJid, {
                text:
                    "📌 *COMMAND MENU*

" +
                    "• .sticker — Make sticker
" +
                    "• .viewonce — Save view once
" +
                    "• .qr <text> — Generate QR code
"
            });
        }

        if (cmd === ".sticker" && FEATURES.stickerMaker) {
            try {
                const buf = await downloadMediaMessage(m, "buffer", {}, { logger: undefined });
                const sticker = new Sticker(buf, {
                    pack: "PecsBot",
                    author: "Pecs",
                    type: StickerTypes.FULL,
                    quality: 80
                });
                const out = await sticker.toBuffer();
                await sock.sendMessage(m.key.remoteJid, { sticker: out });
            } catch (e) {
                await sock.sendMessage(m.key.remoteJid, { text: "❌ Error making sticker." });
            }
        }

        if (cmd === ".viewonce" && FEATURES.viewOnceSaver) {
            if (m.message.viewOnceMessageV2) {
                const v = m.message.viewOnceMessageV2.message;
                const buf = await downloadMediaMessage({ message: v, key: m.key }, "buffer");
                await sock.sendMessage(m.key.participant || m.key.remoteJid, { image: buf, caption: "Saved view-once." });
            } else {
                await sock.sendMessage(m.key.remoteJid, { text: "Reply to a view-once message with .viewonce" });
            }
        }

        if (cmd === ".qr" && FEATURES.qrGen) {
            const text = body.replace(".qr", "").trim();
            if (!text) return sock.sendMessage(m.key.remoteJid, { text: "Provide text: .qr hello" });
            const out = await QRCode.toBuffer(text);
            await sock.sendMessage(m.key.remoteJid, { image: out, caption: "QR Code" });
        }
    });
}

start();
