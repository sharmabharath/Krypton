const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const crypto = require('crypto');
const open = require('open');
const path = require('path');
const cors = require('cors');
const db = require('./services/db');
const whoop = require('./whoop');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

const PORT = process.env.PORT || 3000;
const WHOOP_SECRET = process.env.WHOOP_CLIENT_SECRET;

// Store latest whoop data
let latestWhoopData = { recovery: 0, hrv: 0, rhr: 0, sleep: 0, lastUpdated: null };

// Middleware
app.use(cors());
app.use('/whoop-hook', express.raw({ type: 'application/json' }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Initialize Bot
const startBot = require('./bot');
startBot(io);

// ====================================
// API ROUTES
// ====================================
app.get('/api/data', (req, res) => {
    const data = db.read();
    data.whoop = latestWhoopData;
    res.json(data);
});

// ====================================
// WHOOP OAUTH ROUTES
// ====================================
app.get('/auth/whoop', (req, res) => {
    const authUrl = whoop.getAuthUrl();
    res.redirect(authUrl);
});

app.get('/auth/callback', async (req, res) => {
    const { code, error } = req.query;

    if (error) return res.redirect('/?error=' + error);
    if (!code) return res.redirect('/?error=no_code');

    try {
        await whoop.exchangeCodeForTokens(code);
        res.redirect('/?whoop=connected');
    } catch (err) {
        console.error("OAuth error:", err);
        res.redirect('/?error=auth_failed');
    }
});

app.get('/api/whoop/status', (req, res) => {
    res.json({
        authorized: whoop.isAuthorized(),
        data: latestWhoopData
    });
});

app.post('/api/whoop/sync', async (req, res) => {
    try {
        if (!whoop.isAuthorized()) {
            return res.status(401).json({ error: 'Not authorized' });
        }

        const data = await whoop.getRecovery();
        latestWhoopData = { ...data, lastUpdated: new Date().toISOString() };

        // Update DB and broadcast
        db.updateSection('whoop', latestWhoopData);
        io.emit('update', { ...db.read(), whoop: latestWhoopData });

        res.json({ success: true, data: latestWhoopData });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Historical data endpoint
app.get('/api/whoop/history', async (req, res) => {
    try {
        if (!whoop.isAuthorized()) {
            return res.status(401).json({ error: 'Not authorized' });
        }

        const { start, end, days } = req.query;

        let startDate, endDate;
        if (days) {
            endDate = new Date();
            startDate = new Date();
            startDate.setDate(startDate.getDate() - parseInt(days));
        } else {
            startDate = new Date(start || Date.now() - 30 * 24 * 60 * 60 * 1000);
            endDate = new Date(end || Date.now());
        }

        const data = await whoop.getFullHistoricalData(startDate, endDate);
        res.json({ success: true, data });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Metrics calculation endpoint
const metrics = require('./services/metrics');

app.get('/api/whoop/metrics', async (req, res) => {
    try {
        if (!whoop.isAuthorized()) {
            return res.status(401).json({ error: 'Not authorized' });
        }

        const { days = 30 } = req.query;

        const endDate = new Date();
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - parseInt(days));

        const historicalData = await whoop.getFullHistoricalData(startDate, endDate);
        const calculatedMetrics = metrics.calculateAllMetrics(historicalData);

        res.json({ success: true, metrics: calculatedMetrics, raw: historicalData });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ====================================
// WEBHOOK ENDPOINT
// ====================================
function verifySignature(payload, signature) {
    if (!WHOOP_SECRET) return true;
    const hmac = crypto.createHmac('sha256', WHOOP_SECRET);
    hmac.update(payload);
    const expected = hmac.digest('hex');
    try {
        return crypto.timingSafeEqual(Buffer.from(signature || ''), Buffer.from(expected));
    } catch { return false; }
}

app.post('/whoop-hook', (req, res) => {
    const sig = req.headers['x-whoop-signature'];
    if (!verifySignature(req.body, sig)) return res.status(401).send('Invalid');

    try {
        const data = JSON.parse(req.body.toString());
        if (data.recovery) {
            latestWhoopData = {
                recovery: data.recovery?.score || 0,
                hrv: data.recovery?.hrv?.rmssd_milli || 0,
                rhr: data.recovery?.resting_heart_rate || 0,
                lastUpdated: new Date().toISOString()
            };
            db.updateSection('whoop', latestWhoopData);
            io.emit('update', { ...db.read(), whoop: latestWhoopData });
        }
        res.status(200).send('OK');
    } catch (e) {
        res.status(400).send('Bad request');
    }
});

// ====================================
// SOCKET.IO
// ====================================
io.on('connection', (socket) => {
    console.log('⚡ Client Connected');
    const data = db.read();
    data.whoop = latestWhoopData;
    socket.emit('update', data);

    socket.on('disconnect', () => console.log('🔌 Disconnected'));
});

// ====================================
// START
// ====================================
server.listen(PORT, async () => {
    console.log(`\n🚀 KRYPTON ONLINE`);
    console.log(`👉 http://localhost:${PORT}`);
    console.log(`🔗 Webhook: http://localhost:${PORT}/whoop-hook`);

    try { await open(`http://localhost:${PORT}`); } catch { }
});
