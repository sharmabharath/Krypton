require('dotenv').config();
const TelegramBot = require('node-telegram-bot-api');

const token = process.env.TELEGRAM_TOKEN;
const WEBHOOK_URL = 'http://localhost:3000/api/telegram/webhook';

if (!token) {
    console.error("❌ No TELEGRAM_TOKEN found in .env");
    process.exit(1);
}

const bot = new TelegramBot(token, { polling: true });

console.log("🚀 DEV BOT PROXY STARTED");
console.log(`📡 Polling Telegram... -> Forwarding to ${WEBHOOK_URL}`);

// Forward all messages to the Next.js Webhook
bot.on('message', async (msg) => {
    console.log(`📩 Received message from ${msg.chat.id}: ${msg.text || '[Photo]'}`);

    // Handle Commands Manually for Dev Bridge
    if (msg.text === '/sync') {
        console.log("🔄 Triggering Physical Sync...");
        try {
            const res = await fetch('http://localhost:3000/api/ingest/physical', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ telegramChatId: msg.chat.id })
            });
            const data = await res.json();
            if (data.success) {
                bot.sendMessage(msg.chat.id, `✅ Synced! Recovery: ${data.event.recoveryScore}%`);
            } else {
                bot.sendMessage(msg.chat.id, `❌ Sync Failed: ${data.error}`);
            }
        } catch (e) {
            bot.sendMessage(msg.chat.id, `❌ Net Error: ${e.message}`);
        }
        return;
    }

    try {
        const payload = {
            update_id: Math.floor(Math.random() * 1000000),
            message: msg
        };

        const res = await fetch(WEBHOOK_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!res.ok) {
            console.error(`⚠️ Webhook Error: ${res.status} ${res.statusText}`);
            const text = await res.text();
            console.error(text);
        } else {
            console.log("✅ Forwarded to Next.js");
        }
    } catch (e) {
        console.error("❌ Failed to forward message:", e.message);
    }
});

bot.on("polling_error", (err) => console.log(err));
