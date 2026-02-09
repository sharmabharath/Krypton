const crypto = require('crypto');

const SIGNING_SECRET = process.env.INGESTION_SIGNING_SECRET || 'dev_secret';
const URL = 'http://localhost:3000/api/ingest/nutrition';

// Mimics a payload AFTER internal analysis (or testing the analysis flow if using raw text)
// Here we send a raw payload that the bot would send, but we rely on the server to analyze it.
// OR we can mock the server's analysis if we want to test the persistence only.
// The current route.ts calls FoodAnalyzer.analyze.
// So we just need to send a payload with text/image.
// To test the v9 SCHEMA, we rely on the Mock Analysis in foodAnalysis.ts 
// OR we assume we have a real API key.
// Since we might not have a key, let's trust the FoodAnalyzer's mock/real logic.

const payload = {
    source: 'telegram',
    telegramChatId: 123456,
    timestamp: new Date().toISOString(),
    content: {
        type: 'meal',
        text: 'Two slices of pepperoni pizza and a coke',
        imageUrl: null
    },
    sourceMetadata: {
        messageId: Math.floor(Math.random() * 1000000)
    }
};

const signature = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(JSON.stringify(payload))
    .digest('hex');

async function test() {
    console.log("🚀 Sending v9 payload to Core...");
    try {
        const res = await fetch(URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Krypton-Signature': signature
            },
            body: JSON.stringify(payload)
        });

        const result = await res.json();
        console.log("✅ Response:", JSON.stringify(result, null, 2));
    } catch (err) {
        console.error("❌ Failed:", err.message);
    }
}

test();
