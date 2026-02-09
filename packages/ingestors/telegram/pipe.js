const axios = require('axios');
const crypto = require('crypto');

/**
 * PHASE 3.1: Telegram Ingestion Pipe
 * Stateless, secure, forwarder-only.
 * 
 * This module purely receives content from Telegram and signs it for the 
 * Krypton Core backend. No domain logic lives here.
 */
class TelegramPipe {
    constructor(config) {
        this.coreUrl = config.coreUrl;
        this.signingSecret = config.signingSecret;
    }

    async handleWebhook(body) {
        const { message } = body;
        if (!message) return { status: 200 };

        // 1. Minimum extraction (The "Stateless" rule)
        const payload = {
            telegramChatId: message.chat.id,
            timestamp: new Date(message.date * 1000).toISOString(),
            content: {
                text: message.text || message.caption || null,
                photoId: message.photo ? message.photo[message.photo.length - 1].file_id : null
            },
            sourceMetadata: {
                messageId: message.message_id
            }
        };

        // 2. Sign Payload (The "Secure" rule)
        const signature = this.generateSignature(payload);

        // 3. Forward to Backend (The "Forwarder-only" rule)
        try {
            await axios.post(this.coreUrl, payload, {
                headers: {
                    'X-Krypton-Signature': signature,
                    'Content-Type': 'application/json'
                },
                timeout: 5000
            });
            return { status: 200, message: "Forwarded to Core" };
        } catch (err) {
            console.error(`[PIPE ERROR] Failed to reach Core: ${err.message}`);
            return { status: 502, error: "Core Down" };
        }
    }

    generateSignature(payload) {
        return crypto
            .createHmac('sha256', this.signingSecret)
            .update(JSON.stringify(payload))
            .digest('hex');
    }
}

module.exports = TelegramPipe;
