import fs from 'fs';
import path from 'path';

const TOKEN_FILE = path.join(process.cwd(), '.whoop_tokens.json'); // Save in root
const WHOOP_API_BASE = 'https://api.prod.whoop.com/developer';
const WHOOP_TOKEN_URL = 'https://api.prod.whoop.com/oauth/oauth2/token';

interface WhoopTokens {
    access_token: string;
    refresh_token: string;
    expires_in: number;
    expires_at: number;
    scope: string;
    token_type: string;
}

export class WhoopClient {
    private tokens: WhoopTokens | null = null;
    private clientId: string;
    private clientSecret: string;

    constructor(clientId: string, clientSecret: string) {
        this.clientId = clientId;
        this.clientSecret = clientSecret;
        this.tokens = this.loadTokens();
    }

    private loadTokens(): WhoopTokens | null {
        try {
            if (fs.existsSync(TOKEN_FILE)) {
                return JSON.parse(fs.readFileSync(TOKEN_FILE, 'utf8'));
            }
        } catch (e) {
            console.error("Error loading tokens:", e);
        }
        return null;
    }

    private saveTokens(params: any) {
        const tokens = {
            ...params,
            expires_at: Date.now() + (params.expires_in * 1000)
        };
        this.tokens = tokens;
        fs.writeFileSync(TOKEN_FILE, JSON.stringify(tokens, null, 2));
    }

    async getValidToken(): Promise<string> {
        if (!this.tokens) {
            throw new Error('Not authorized. Please visit /api/auth/whoop to connect.');
        }

        // Refresh if expired or about to expire (5 min buffer)
        if (Date.now() >= (this.tokens.expires_at - 300000)) {
            await this.refreshAccessToken();
        }

        return this.tokens.access_token;
    }

    async refreshAccessToken() {
        if (!this.tokens?.refresh_token) throw new Error("No refresh token");

        const response = await fetch(WHOOP_TOKEN_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                grant_type: 'refresh_token',
                refresh_token: this.tokens.refresh_token,
                client_id: this.clientId,
                client_secret: this.clientSecret
            })
        });

        if (!response.ok) {
            const txt = await response.text();
            throw new Error(`Token refresh failed: ${txt}`);
        }

        const data = await response.json();
        this.saveTokens(data);
    }

    async apiRequest<T>(endpoint: string, params?: Record<string, string>): Promise<T> {
        const token = await this.getValidToken();
        const url = new URL(`${WHOOP_API_BASE}${endpoint}`);
        if (params) {
            Object.entries(params).forEach(([key, value]) => url.searchParams.append(key, value));
        }

        const res = await fetch(url.toString(), {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!res.ok) {
            throw new Error(`Whoop API Error ${res.status}: ${await res.text()}`);
        }
        return res.json() as Promise<T>;
    }

    async getRecovery(limit: number = 1) {
        return this.apiRequest<any>('/v2/recovery', { limit: limit.toString() });
    }

    async getSleep(limit: number = 1) {
        return this.apiRequest<any>('/v2/activity/sleep', { limit: limit.toString() });
    }

    async getCycles(limit: number = 1) {
        return this.apiRequest<any>('/v2/cycle', { limit: limit.toString() });
    }

    async getStress(limit: number = 1) {
        return this.apiRequest<{ records: any[] }>('/v2/activity/stress', { limit: limit.toString() });
    }

    async getProfile() {
        return this.apiRequest<any>('/v1/user/profile/basic');
    }

    async getWorkouts(limit: number = 1) {
        return this.apiRequest<any>('/v2/activity/workout', { limit: limit.toString() });
    }

    async getWorkoutDetail(workoutId: number) {
        return this.apiRequest<any>(`/v2/activity/workout/${workoutId}`);
    }

    /**
     * Fetches a 14-day history for all core signals.
     */
    async get14DayHistory() {
        const [recovery, sleep, cycles] = await Promise.all([
            this.getRecovery(14),
            this.getSleep(14),
            this.getCycles(14)
        ]);

        return {
            recovery: recovery.records || [],
            sleep: sleep.records || [],
            cycles: cycles.records || []
        };
    }

    isConnected(): boolean {
        return !!this.tokens;
    }
}
