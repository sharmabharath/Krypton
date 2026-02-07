const TelegramBot = require('node-telegram-bot-api');
const fs = require('fs');
const path = require('path');
const open = require('open');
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

    // --- Photo Handler (Food Tracking) ---
    bot.on('photo', async (msg) => {
        const chatId = msg.chat.id;
        const photoId = msg.photo[msg.photo.length - 1].file_id; // Get highest res

        bot.sendMessage(chatId, "👀 Analyzing food...");

        try {
            const downloadPath = await bot.downloadFile(photoId, './temp');
            const imageBuffer = fs.readFileSync(downloadPath);

            // Analyze with Gemini
            const analysis = await gemini.analyzeFood(imageBuffer);

            // Clean up temp file
            fs.unlinkSync(downloadPath);

            if (analysis) {
                // Save to DB
                // analysis should be { name, calories, protein }
                db.addLog('nutrition', {
                    food: analysis.name,
                    cals: analysis.calories,
                    protein: analysis.protein,
                    time: new Date().toISOString()
                });

                // Emit realtime update
                io.emit('update', db.read());

                bot.sendMessage(chatId, `🍽️ Logged: ${analysis.name} (${analysis.calories} kcal, ${analysis.protein}g protein)`);
            } else {
                bot.sendMessage(chatId, "❌ Failed to analyze image.");
            }

        } catch (error) {
            console.error("Bot Photo Error:", error);
            bot.sendMessage(chatId, "⚠️ Error processing image.");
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
