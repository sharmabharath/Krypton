import { IntegrationProvider, Signal, HistoricalSignal, Status, Trend } from '@krypton/core';
import { WhoopClient } from './client';

export class WhoopProvider implements IntegrationProvider {
    id = 'whoop';
    name = 'Whoop';
    private client: WhoopClient;

    constructor(clientId: string, clientSecret: string) {
        this.client = new WhoopClient(clientId, clientSecret);
    }

    async healthCheck(): Promise<boolean> {
        return this.client.isConnected();
    }

    async getDetails(range: { start: string; end: string; }): Promise<any> {
        const history = await this.client.get14DayHistory();
        const signals = this.normalizeHistory(history);
        const { detectPatterns } = await import('./patterns');
        const patterns = detectPatterns(history, signals);

        return {
            signals,
            patterns,
            raw: history
        };
    }

    private normalizeHistory(history: { recovery: any[], sleep: any[], cycles: any[] }): HistoricalSignal[] {
        const signals: HistoricalSignal[] = [];

        // 1. Physical Readiness (Recovery Score)
        const recoveryValues = history.recovery.map(r => r.score?.recovery_score || 0);
        const recoveryBaseline = this.calculateMean(recoveryValues);
        const recoveryStdDev = this.calculateStdDev(recoveryValues, recoveryBaseline);

        signals.push({
            id: 'physical_readiness',
            domain: 'physical',
            value: recoveryValues[0] || 0,
            unit: '%',
            level: recoveryValues[0] || 0,
            status: this.getStatusForScore(recoveryValues[0] || 0),
            trend: this.getTrend(recoveryValues),
            baseline: recoveryBaseline,
            stdDev: recoveryStdDev,
            timestamp: history.recovery[0]?.created_at || new Date().toISOString()
        });

        // 2. Daily Strain
        const strainValues = history.cycles.map(c => c.score?.strain || 0);
        signals.push({
            id: 'daily_strain',
            domain: 'physical',
            value: strainValues[0] || 0,
            level: (strainValues[0] || 0) / 21 * 100,
            status: 'neutral',
            trend: this.getTrend(strainValues),
            timestamp: history.cycles[0]?.created_at || new Date().toISOString()
        });

        // 3. Sleep Performance
        const sleepValues = history.sleep.map(s => s.score?.sleep_performance_percentage || 0);
        signals.push({
            id: 'sleep_performance',
            domain: 'physical',
            value: sleepValues[0] || 0,
            unit: '%',
            level: sleepValues[0] || 0,
            status: this.getStatusForScore(sleepValues[0] || 0),
            trend: this.getTrend(sleepValues),
            timestamp: history.sleep[0]?.created_at || new Date().toISOString()
        });

        return signals;
    }

    private calculateMean(values: number[]): number {
        if (values.length === 0) return 0;
        return values.reduce((a, b) => a + b, 0) / values.length;
    }

    private calculateStdDev(values: number[], mean: number): number {
        if (values.length === 0) return 0;
        const squareDiffs = values.map(v => Math.pow(v - mean, 2));
        return Math.sqrt(squareDiffs.reduce((a, b) => a + b, 0) / values.length);
    }

    private getStatusForScore(score: number): Status {
        if (score >= 67) return 'optimal';
        if (score >= 34) return 'good';
        return 'critical';
    }

    private getTrend(values: number[]): Trend {
        if (values.length < 2) return 'stable';
        const latest = values[0];
        const prev = values[1];
        if (latest > prev * 1.05) return 'up';
        if (latest < prev * 0.95) return 'down';
        return 'stable';
    }

    async getSignal(): Promise<Signal> {
        if (!this.client.isConnected()) {
            return {
                id: 'physical_readiness',
                domain: 'physical',
                value: 'Not Connected',
                status: 'critical',
                trend: 'stable',
                timestamp: new Date().toISOString()
            };
        }

        try {
            const [recoveryData, cycleData] = await Promise.all([
                this.client.getRecovery(1),
                this.client.getCycles(1)
            ]);

            const recovery = recoveryData.records?.[0]?.score?.recovery_score || 0;
            const strain = cycleData.records?.[0]?.score?.strain || 0;
            const prevStrain = cycleData.records?.[1]?.score?.strain || 0;

            return {
                id: 'physical_readiness',
                domain: 'physical',
                value: `R${recovery} S${strain.toFixed(1)}`,
                unit: 'Readiness',
                status: this.getStatusForScore(recovery),
                trend: strain > prevStrain ? 'up' : 'stable',
                timestamp: recoveryData.records?.[0]?.created_at || new Date().toISOString()
            };
        } catch (e: any) {
            console.error(e);
            return {
                id: 'physical_readiness',
                domain: 'physical',
                value: 'Error',
                status: 'critical',
                trend: 'stable',
                timestamp: new Date().toISOString()
            };
        }
    }
}

export * from './client';
