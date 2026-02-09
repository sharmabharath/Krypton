const TelegramBot = require('node-telegram-bot-api');
const fs = require('fs');
const path = require('path');
const open = require('open');
const crypto = require('crypto');
const db = require('./services/db');
const gemini = require('./services/gemini');
const whoop = require('./whoop');
require('dotenv').config();

const token = process.env.TELEGRAM_TOKEN;
// Create a bot that uses 'polling' to fetch new updates
// We will only start the bot if we have a token, effectively.
// But for the export, we'll return a function to start it.

module.exports = (io) => {
    if (!token || token === 'YOUR_TELEGRAM_BOT_TOKEN') {
        console.warn("⚠️  TELEGRAM_TOKEN is missing in .env. Bot will not start.");
        return;
    }

    const bot = new TelegramBot(token, { polling: true });

    console.log("🤖 Krypton Bot is Online...");

    // --- Photo Handler (The Secure Pipe) ---
    bot.on('photo', async (msg) => {
        const chatId = msg.chat.id;
        console.log(`📥 Incoming photo from chat ${chatId}`);

        try {
            bot.sendMessage(chatId, "👀 Digesting your signal...");

            // 1. Resolve Real Image URL
            const fileId = msg.photo[msg.photo.length - 1].file_id;
            const imageUrl = await bot.getFileLink(fileId);

            // 2. Construct Stateless Payload
            const payload = {
                source: 'telegram',
                telegramChatId: chatId,
                timestamp: new Date(msg.date * 1000).toISOString(),
                content: {
                    type: 'meal',
                    text: msg.caption || null,
                    imageUrl: imageUrl
                },
                sourceMetadata: {
                    messageId: msg.message_id
                }
            };

            // 3. Sign Payload
            const SIGNING_SECRET = process.env.INGESTION_SIGNING_SECRET || 'dev_secret';
            const signature = crypto
                .createHmac('sha256', SIGNING_SECRET)
                .update(JSON.stringify(payload))
                .digest('hex');

            // 4. Forward to Next.js Core
            const coreUrl = 'http://localhost:3001/api/ingest/nutrition';
            const res = await fetch(coreUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Krypton-Signature': signature
                },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                const result = await res.json();
                const calories = result.event?.macros?.calories;
                if (calories) {
                    bot.sendMessage(chatId, `� Logged: ${result.event?.content?.name}. (~${calories} kcal)`);
                } else {
                    bot.sendMessage(chatId, "✅ Signal received by Krypton Core.");
                }
            } else {
                console.error(`[BOT ERROR] Core rejected payload: ${await res.text()}`);
                bot.sendMessage(chatId, "⚠️ Core rejected data.");
            }
        } catch (error) {
            console.error("Bot Photo Error:", error);
            bot.sendMessage(chatId, "⚠️ Error communicating with Krypton Core.");
        }
    });

    // --- Text Handlers ---

    // /weight 81.5
    bot.onText(/\/weight (.+)/, (msg, match) => {
        const chatId = msg.chat.id;
        const weight = parseFloat(match[1]);

        if (!isNaN(weight)) {
            db.updateSection('user', { weight: weight });
            io.emit('update', db.read());
            bot.sendMessage(chatId, `⚖️ Weight updated to ${weight}kg`);
        } else {
            bot.sendMessage(chatId, "❌ Invalid weight format.");
        }
    });

    // /prep Java 12 (Updates career stats - adds to study hours)
    // Or maybe just increments? The prompt says "/prep Java 12 updates career stats".
    // I'll assume "Java" is context (maybe logged?) and "12" is... minutes? hours? pomodoros?
    // Let's assume hours for "study_hours" or just count.
    // Prompt Example: "/prep Java 12 -> Updates career stats"
    // Let's assume the user means "Topic" and "Hours/Units".
    // I'll just add to study_hours for now.
    bot.onText(/\/prep (.+)/, (msg, match) => {
        const chatId = msg.chat.id;
        // Parsing logic could be better, but sticking to simple regex
        // If match[1] is "Java 12", we split.
        const args = match[1].split(' ');
        const val = parseFloat(args[args.length - 1]);

        if (!isNaN(val)) {
            const currentCareer = db.read().career;
            const newHours = (currentCareer.study_hours || 0) + val;
            db.updateSection('career', { study_hours: newHours });
            io.emit('update', db.read());
            bot.sendMessage(chatId, `👨‍💻 Study time updated: +${val} (Total: ${newHours})`);
        } else {
            bot.sendMessage(chatId, "❌ usage: /prep <Topic> <Hours>");
        }
    });

    // /open (Re-launch browser)
    bot.onText(/\/open/, (msg) => {
        open('http://localhost:3000');
        bot.sendMessage(msg.chat.id, "🚀 Dashboard opened.");
    });

    // Whoop Sync (Simulated by command or button)
    bot.onText(/\/sync/, async (msg) => {
        const chatId = msg.chat.id;
        const metrics = await whoop.getRecovery();

        db.updateSection('whoop', metrics);
        io.emit('update', db.read());

        bot.sendMessage(chatId, `🔋 Whoop Synced: ${metrics.recovery}% Recovery`);
    });

    // Ask Jarvis (General Query)
    bot.on('message', async (msg) => {
        // Ignore commands
        if (msg.text && !msg.text.startsWith('/')) {
            const chatId = msg.chat.id;
            // Get DB context
            const context = db.read();
            const response = await gemini.askCoach(msg.text, context);
            bot.sendMessage(chatId, response);
        }
    });
};
