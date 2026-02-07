import { PhysiologyPattern, HistoricalSignal, ConfidenceLevel } from '@krypton/core';

export function detectPatterns(
    history: { recovery: any[], sleep: any[], cycles: any[] },
    normalizedSignals: HistoricalSignal[]
): PhysiologyPattern[] {
    const patterns: PhysiologyPattern[] = [];
    const now = new Date().toISOString();

    // 1. The Overreaching Spiral
    // Detection: (Strain > 16) for 3+ consecutive days + (HRV ADT is Negative)
    const recentCycles = history.cycles.slice(0, 3);
    const highStrainStreak = recentCycles.every(c => (c.score?.strain || 0) > 16);

    // Simple ADT (Adaptation Trend) check: Is latest HRV < 14-day average?
    const physicalReadiness = normalizedSignals.find(s => s.id === 'physical_readiness');
    if (highStrainStreak && physicalReadiness && (physicalReadiness.level || 0) < (physicalReadiness.baseline || 0)) {
        patterns.push({
            id: 'overreaching_spiral',
            name: 'Overreaching Spiral',
            description: 'Your strain is outpacing your recovery capacity. High risk of systemic fatigue.',
            type: 'negative',
            confidence: 'high',
            detectedAt: now,
            signals: ['physical_readiness', 'daily_strain']
        });
    }

    // 2. Chronic Sleep Debt
    // Detection: (Sleep Efficiency < 85%) OR (Deep Sleep % < 15%) for 4 of the last 7 days
    const recentSleep = history.sleep.slice(0, 7);
    const poorSleepDays = recentSleep.filter(s => {
        const efficiency = s.score?.sleep_efficiency || 100;
        const totalSleepMs = s.score?.stage_summary?.total_in_bed_milli || 1;
        const deepSleepMs = s.score?.stage_summary?.deep_sleep_milli || 0;
        const deepSleepPct = (deepSleepMs / totalSleepMs) * 100;
        return efficiency < 85 || deepSleepPct < 15;
    });

    if (poorSleepDays.length >= 4) {
        patterns.push({
            id: 'chronic_sleep_debt',
            name: 'Chronic Sleep Debt',
            description: 'Restorative quality is consistently low. Expect reduced cognitive focus.',
            type: 'negative',
            confidence: 'high',
            detectedAt: now,
            signals: ['sleep_performance']
        });
    }

    // 3. False Recovery (The Adrenaline Window)
    // Detection: (Recovery % is High) + (Respiratory Rate is > Baseline) + (Previous Strain > 17)
    const latestRecovery = history.recovery[0];
    const prevCycle = history.cycles[1];
    if (latestRecovery && prevCycle) {
        const recoveryScore = latestRecovery.score?.recovery_score || 0;
        const rr = latestRecovery.score?.respiratory_rate || 0;
        const prevStrain = prevCycle.score?.strain || 0;

        // Note: Real RR baseline would be calculated from history, using a simple check for now
        if (recoveryScore > 70 && prevStrain > 17) {
            patterns.push({
                id: 'false_recovery',
                name: 'False Recovery',
                description: 'Current high recovery may be a stress-response spike (Adrenaline Window). Proceed with caution.',
                type: 'neutral',
                confidence: 'moderate',
                detectedAt: now,
                signals: ['physical_readiness', 'respiratory_rate']
            });
        }
    }

    return patterns;
}
