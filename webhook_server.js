const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const crypto = require('crypto');
const ngrok = require('ngrok');
const path = require('path');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

const PORT = process.env.WEBHOOK_PORT || 3001;
const WHOOP_SECRET = process.env.WHOOP_CLIENT_SECRET;

// Middleware to capture raw body for signature verification
app.use('/whoop-hook', express.raw({ type: 'application/json' }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Store latest data
let latestWhoopData = {
    recovery: 0,
    hrv: 0,
    rhr: 0,
    lastUpdated: null
};

// ====================================
// WEBHOOK SIGNATURE VERIFICATION
// ====================================
function verifyWhoopSignature(payload, signature) {
    if (!WHOOP_SECRET) {
        console.warn("⚠️  WHOOP_CLIENT_SECRET not set. Skipping verification.");
        return true; // Allow for testing
    }

    const hmac = crypto.createHmac('sha256', WHOOP_SECRET);
    hmac.update(payload);
    const expectedSignature = hmac.digest('hex');

    return crypto.timingSafeEqual(
        Buffer.from(signature || '', 'utf8'),
        Buffer.from(expectedSignature, 'utf8')
    );
}

// ====================================
// WEBHOOK ENDPOINT
// ====================================
app.post('/whoop-hook', (req, res) => {
    const signature = req.headers['x-whoop-signature'];
    const rawBody = req.body;

    // Verify signature
    if (!verifyWhoopSignature(rawBody, signature)) {
        console.error("❌ Invalid Whoop Signature!");
        return res.status(401).send('Invalid signature');
    }

    try {
        const data = JSON.parse(rawBody.toString());
        console.log("📥 Whoop Webhook Received:", data.type || 'unknown');

        // Extract relevant data based on event type
        if (data.type === 'recovery.updated' || data.recovery) {
            latestWhoopData = {
                recovery: data.recovery?.score || data.score || 0,
                hrv: data.recovery?.hrv?.rmssd_milli || data.hrv || 0,
                rhr: data.recovery?.resting_heart_rate || data.resting_heart_rate || 0,
                lastUpdated: new Date().toISOString()
            };
        } else if (data.type === 'cycle.updated' || data.cycle) {
            // Handle cycle data if needed
            latestWhoopData.lastUpdated = new Date().toISOString();
        }

        // Broadcast to all connected clients
        io.emit('whoop_data', latestWhoopData);
        console.log("📡 Broadcasted:", latestWhoopData);

        res.status(200).send('OK');
    } catch (error) {
        console.error("❌ Error processing webhook:", error);
        res.status(400).send('Bad request');
    }
});

// Manual trigger endpoint for testing
app.post('/api/trigger', (req, res) => {
    const testData = req.body || {
        recovery: Math.floor(Math.random() * 100),
        hrv: Math.floor(Math.random() * 80) + 20,
        rhr: Math.floor(Math.random() * 20) + 50
    };

    latestWhoopData = {
        ...testData,
        lastUpdated: new Date().toISOString()
    };

    io.emit('whoop_data', latestWhoopData);
    res.json({ success: true, data: latestWhoopData });
});

// Get current data
app.get('/api/whoop', (req, res) => {
    res.json(latestWhoopData);
});

// ====================================
// WHOOP OAUTH2 AUTHENTICATION
// ====================================
const whoop = require('./whoop');

// Start OAuth flow
app.get('/auth', (req, res) => {
    const authUrl = whoop.getAuthUrl();
    res.redirect(authUrl);
});

// OAuth callback
app.get('/auth/callback', async (req, res) => {
    const { code, error } = req.query;

    if (error) {
        return res.status(400).send(`Auth Error: ${error}`);
    }

    if (!code) {
        return res.status(400).send('No authorization code received');
    }

    try {
        await whoop.exchangeCodeForTokens(code);
        res.send(`
            <html>
            <head><title>Whoop Connected!</title></head>
            <body style="background:#0a0a0a;color:#00ff88;font-family:monospace;text-align:center;padding:50px;">
                <h1>✅ WHOOP CONNECTED</h1>
                <p>You can now close this window and return to the dashboard.</p>
                <a href="/" style="color:#00aaff;">Go to Dashboard</a>
            </body>
            </html>
        `);
    } catch (err) {
        console.error("OAuth error:", err);
        res.status(500).send(`Authentication failed: ${err.message}`);
    }
});

// Fetch real whoop data
app.get('/api/sync', async (req, res) => {
    try {
        if (!whoop.isAuthorized()) {
            return res.status(401).json({ error: 'Not authorized. Visit /auth first.' });
        }

        const data = await whoop.getRecovery();
        latestWhoopData = {
            ...data,
            lastUpdated: new Date().toISOString()
        };

        io.emit('whoop_data', latestWhoopData);
        res.json({ success: true, data: latestWhoopData });
    } catch (err) {
        console.error("Sync error:", err);
        res.status(500).json({ error: err.message });
    }
});

// Check auth status
app.get('/api/status', (req, res) => {
    res.json({ authorized: whoop.isAuthorized() });
});

// Serve dashboard
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
});

// ====================================
// SOCKET.IO CONNECTION
// ====================================
io.on('connection', (socket) => {
    console.log('⚡ Dashboard Connected');
    socket.emit('whoop_data', latestWhoopData);

    socket.on('disconnect', () => {
        console.log('🔌 Dashboard Disconnected');
    });
});

// ====================================
// START SERVER + NGROK
// ====================================
async function start() {
    server.listen(PORT, async () => {
        console.log(`\n🚀 Webhook Server Running on Port ${PORT}`);

        try {
            // Set authtoken first if available
            if (process.env.NGROK_AUTH_TOKEN) {
                await ngrok.authtoken(process.env.NGROK_AUTH_TOKEN);
            }
            const url = await ngrok.connect(PORT);

            console.log('\n' + '='.repeat(60));
            console.log('🔗 NGROK PUBLIC URL (Copy this to Whoop Developer Portal):');
            console.log('='.repeat(60));
            console.log(`\n   ${url}/whoop-hook\n`);
            console.log('='.repeat(60));
            console.log('\n📊 Dashboard: http://localhost:' + PORT);
            console.log('🧪 Test Trigger: curl -X POST http://localhost:' + PORT + '/api/trigger');

        } catch (error) {
            console.error("❌ Ngrok failed to start:", error.message);
            console.log("💡 You may need to set NGROK_AUTH_TOKEN in your .env file.");
            console.log("   Get your free token at: https://dashboard.ngrok.com/get-started/your-authtoken");
            console.log("\n📊 Dashboard still available at: http://localhost:" + PORT);
        }
    });
}

start();
