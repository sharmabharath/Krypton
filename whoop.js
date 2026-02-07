/**
 * Whoop API Client - Real OAuth2 Integration
 * 
 * This module handles:
 * 1. OAuth2 authorization flow
 * 2. Token storage and refresh
 * 3. Fetching recovery data from Whoop API
 */

const fs = require('fs');
const path = require('path');
require('dotenv').config();

const CLIENT_ID = process.env.WHOOP_CLIENT_ID;
const CLIENT_SECRET = process.env.WHOOP_CLIENT_SECRET;
const REDIRECT_URI = process.env.WHOOP_REDIRECT_URI || 'http://localhost:3000/auth/callback';
const TOKEN_FILE = path.join(__dirname, '.whoop_tokens.json');

const WHOOP_API_BASE = 'https://api.prod.whoop.com/developer';
const WHOOP_AUTH_URL = 'https://api.prod.whoop.com/oauth/oauth2/auth';
const WHOOP_TOKEN_URL = 'https://api.prod.whoop.com/oauth/oauth2/token';

// Store tokens in memory and file
let tokens = loadTokens();

function loadTokens() {
    try {
        if (fs.existsSync(TOKEN_FILE)) {
            return JSON.parse(fs.readFileSync(TOKEN_FILE, 'utf8'));
        }
    } catch (e) {
        console.error("Error loading tokens:", e.message);
    }
    return null;
}

function saveTokens(tokenData) {
    tokens = tokenData;
    fs.writeFileSync(TOKEN_FILE, JSON.stringify(tokenData, null, 2));
}

// ====================================
// AUTHORIZATION
// ====================================
function getAuthUrl() {
    const scopes = 'read:recovery read:cycles read:profile read:body_measurement read:sleep';
    const params = new URLSearchParams({
        client_id: CLIENT_ID,
        redirect_uri: REDIRECT_URI,
        response_type: 'code',
        scope: scopes,
        state: 'krypton-auth'
    });
    return `${WHOOP_AUTH_URL}?${params.toString()}`;
}

async function exchangeCodeForTokens(code) {
    const response = await fetch(WHOOP_TOKEN_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
            grant_type: 'authorization_code',
            code: code,
            client_id: CLIENT_ID,
            client_secret: CLIENT_SECRET,
            redirect_uri: REDIRECT_URI
        })
    });

    if (!response.ok) {
        const error = await response.text();
        throw new Error(`Token exchange failed: ${error}`);
    }

    const tokenData = await response.json();
    tokenData.expires_at = Date.now() + (tokenData.expires_in * 1000);
    saveTokens(tokenData);
    return tokenData;
}

async function refreshAccessToken() {
    if (!tokens || !tokens.refresh_token) {
        throw new Error('No refresh token available. Please re-authorize.');
    }

    const response = await fetch(WHOOP_TOKEN_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
            grant_type: 'refresh_token',
            refresh_token: tokens.refresh_token,
            client_id: CLIENT_ID,
            client_secret: CLIENT_SECRET
        })
    });

    if (!response.ok) {
        const error = await response.text();
        throw new Error(`Token refresh failed: ${error}`);
    }

    const tokenData = await response.json();
    tokenData.expires_at = Date.now() + (tokenData.expires_in * 1000);
    saveTokens(tokenData);
    return tokenData;
}

async function getValidToken() {
    if (!tokens) {
        throw new Error('Not authorized. Please visit /auth to connect your Whoop.');
    }

    // Refresh if expired or about to expire (5 min buffer)
    if (Date.now() >= (tokens.expires_at - 300000)) {
        await refreshAccessToken();
    }

    return tokens.access_token;
}

// ====================================
// API CALLS
// ====================================
async function apiRequest(endpoint) {
    const token = await getValidToken();

    const response = await fetch(`${WHOOP_API_BASE}${endpoint}`, {
        headers: {
            'Authorization': `Bearer ${token}`
        }
    });

    if (!response.ok) {
        const error = await response.text();
        throw new Error(`API request failed: ${error}`);
    }

    return response.json();
}

async function getRecovery() {
    try {
        // Get latest cycle with recovery included (v2 API)
        const cycles = await apiRequest('/v2/cycle?limit=1');

        if (cycles.records && cycles.records.length > 0) {
            const latestCycle = cycles.records[0];

            // In v2, recovery is embedded in cycle or we fetch separately
            const recoveryData = await apiRequest('/v2/recovery?limit=1');

            if (recoveryData.records && recoveryData.records.length > 0) {
                const recovery = recoveryData.records[0];
                return {
                    recovery: recovery.score?.recovery_score || 0,
                    hrv: recovery.score?.hrv_rmssd_milli || 0,
                    rhr: recovery.score?.resting_heart_rate || 0,
                    sleep: recovery.score?.sleep_performance_percentage || 0
                };
            }
        }

        return { recovery: 0, hrv: 0, rhr: 0, sleep: 0 };
    } catch (error) {
        console.error("Error fetching recovery:", error.message);
        throw error;
    }
}

async function getProfile() {
    return apiRequest('/v2/user/profile/basic');
}

async function getBodyMeasurement() {
    return apiRequest('/v2/user/measurement/body');
}

// ====================================
// HISTORICAL DATA FETCHING
// ====================================

async function fetchAllPages(endpoint, startDate, endDate) {
    const results = [];
    let nextToken = null;
    const start = new Date(startDate).toISOString();
    const end = new Date(endDate).toISOString();

    do {
        let url = `${endpoint}?start=${start}&end=${end}&limit=25`;
        if (nextToken) url += `&nextToken=${nextToken}`;

        const response = await apiRequest(url);
        if (response.records) {
            results.push(...response.records);
        }
        nextToken = response.next_token || null;
    } while (nextToken);

    return results;
}

async function getHistoricalRecovery(startDate, endDate) {
    try {
        const records = await fetchAllPages('/v2/recovery', startDate, endDate);
        return records.map(r => ({
            date: r.created_at,
            cycleId: r.cycle_id,
            sleepId: r.sleep_id,
            recovery: r.score?.recovery_score || 0,
            hrv: r.score?.hrv_rmssd_milli || 0,
            rhr: r.score?.resting_heart_rate || 0,
            spo2: r.score?.spo2_percentage || null,
            skinTemp: r.score?.skin_temp_celsius || null
        }));
    } catch (error) {
        console.error("Error fetching historical recovery:", error.message);
        throw error;
    }
}

async function getHistoricalSleep(startDate, endDate) {
    try {
        const records = await fetchAllPages('/v2/activity/sleep', startDate, endDate);
        return records.filter(r => !r.nap).map(r => ({
            id: r.id,
            date: r.start,
            cycleId: r.cycle_id,
            totalInBed: r.score?.stage_summary?.total_in_bed_time_milli || 0,
            totalSleep: (r.score?.stage_summary?.total_in_bed_time_milli || 0) -
                (r.score?.stage_summary?.total_awake_time_milli || 0),
            rem: r.score?.stage_summary?.total_rem_sleep_time_milli || 0,
            deep: r.score?.stage_summary?.total_slow_wave_sleep_time_milli || 0,
            light: r.score?.stage_summary?.total_light_sleep_time_milli || 0,
            awake: r.score?.stage_summary?.total_awake_time_milli || 0,
            efficiency: r.score?.sleep_efficiency_percentage || 0,
            performance: r.score?.sleep_performance_percentage || 0,
            consistency: r.score?.sleep_consistency_percentage || 0,
            respiratoryRate: r.score?.respiratory_rate || 0,
            disturbances: r.score?.stage_summary?.disturbance_count || 0,
            sleepDebt: r.score?.sleep_needed?.need_from_sleep_debt_milli || 0
        }));
    } catch (error) {
        console.error("Error fetching historical sleep:", error.message);
        throw error;
    }
}

async function getHistoricalCycles(startDate, endDate) {
    try {
        const records = await fetchAllPages('/v2/cycle', startDate, endDate);
        return records.map(r => ({
            id: r.id,
            date: r.start,
            dayStrain: r.score?.strain || 0,
            calories: Math.round((r.score?.kilojoule || 0) / 4.184),
            avgHr: r.score?.average_heart_rate || 0,
            maxHr: r.score?.max_heart_rate || 0
        }));
    } catch (error) {
        console.error("Error fetching historical cycles:", error.message);
        throw error;
    }
}

async function getHistoricalWorkouts(startDate, endDate) {
    try {
        const records = await fetchAllPages('/v2/activity/workout', startDate, endDate);
        return records.map(r => ({
            id: r.id,
            date: r.start,
            sport: r.sport_name || 'Unknown',
            sportId: r.sport_id,
            duration: new Date(r.end).getTime() - new Date(r.start).getTime(),
            strain: r.score?.strain || 0,
            avgHr: r.score?.average_heart_rate || 0,
            maxHr: r.score?.max_heart_rate || 0,
            calories: Math.round((r.score?.kilojoule || 0) / 4.184),
            distance: r.score?.distance_meter || 0,
            altitudeGain: r.score?.altitude_gain_meter || 0,
            zones: {
                z0: Math.round((r.score?.zone_durations?.zone_zero_milli || 0) / 60000),
                z1: Math.round((r.score?.zone_durations?.zone_one_milli || 0) / 60000),
                z2: Math.round((r.score?.zone_durations?.zone_two_milli || 0) / 60000),
                z3: Math.round((r.score?.zone_durations?.zone_three_milli || 0) / 60000),
                z4: Math.round((r.score?.zone_durations?.zone_four_milli || 0) / 60000),
                z5: Math.round((r.score?.zone_durations?.zone_five_milli || 0) / 60000)
            }
        }));
    } catch (error) {
        console.error("Error fetching historical workouts:", error.message);
        throw error;
    }
}

async function getFullHistoricalData(startDate, endDate) {
    const [recovery, sleep, cycles, workouts, body] = await Promise.all([
        getHistoricalRecovery(startDate, endDate),
        getHistoricalSleep(startDate, endDate),
        getHistoricalCycles(startDate, endDate),
        getHistoricalWorkouts(startDate, endDate),
        getBodyMeasurement().catch(() => null)
    ]);

    return { recovery, sleep, cycles, workouts, body };
}

function isAuthorized() {
    return tokens !== null && tokens.access_token !== undefined;
}

module.exports = {
    getAuthUrl,
    exchangeCodeForTokens,
    refreshAccessToken,
    getRecovery,
    getProfile,
    getBodyMeasurement,
    getHistoricalRecovery,
    getHistoricalSleep,
    getHistoricalCycles,
    getHistoricalWorkouts,
    getFullHistoricalData,
    isAuthorized,
    loadTokens,
    saveTokens
};
