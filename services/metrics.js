/**
 * Metrics Calculation Service
 * 
 * Calculates derived metrics from raw Whoop data:
 * - Baselines (7/14/30/90 day rolling averages)
 * - Deltas from baseline
 * - Trend slopes (linear regression)
 * - Sleep debt
 * - Overtraining risk
 * - Recovery volatility
 */

// ====================================
// BASELINE CALCULATIONS
// ====================================

function calculateBaseline(values, days) {
    const recent = values.slice(-days);
    if (recent.length === 0) return 0;
    return recent.reduce((sum, v) => sum + v, 0) / recent.length;
}

function calculateBaselines(values) {
    return {
        baseline7: calculateBaseline(values, 7),
        baseline14: calculateBaseline(values, 14),
        baseline30: calculateBaseline(values, 30),
        baseline90: calculateBaseline(values, 90)
    };
}

// ====================================
// TREND CALCULATIONS
// ====================================

function calculateTrendSlope(values, days = 7) {
    const recent = values.slice(-days);
    if (recent.length < 2) return 0;

    // Simple linear regression
    const n = recent.length;
    let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;

    recent.forEach((y, x) => {
        sumX += x;
        sumY += y;
        sumXY += x * y;
        sumXX += x * x;
    });

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    return isNaN(slope) ? 0 : slope;
}

function getTrendDirection(slope) {
    if (slope > 0.5) return 'up';
    if (slope < -0.5) return 'down';
    return 'stable';
}

// ====================================
// DERIVED METRICS
// ====================================

function calculateRecoveryVolatility(recoveryScores, days = 14) {
    const recent = recoveryScores.slice(-days);
    if (recent.length < 2) return 0;

    const mean = recent.reduce((a, b) => a + b, 0) / recent.length;
    const variance = recent.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / recent.length;
    return Math.sqrt(variance);
}

function calculateSleepDebt(sleepData, days = 7) {
    const recent = sleepData.slice(-days);
    if (recent.length === 0) return 0;

    // Sum up sleep debt from Whoop's calculated values
    return recent.reduce((sum, day) => sum + (day.sleepDebt || 0), 0) / 3600000; // Convert to hours
}

function calculateOvertrainingRisk(recovery, strain) {
    // High strain + low recovery = overtraining risk
    const avgRecovery = recovery.length > 0
        ? recovery.slice(-7).reduce((a, b) => a + b.recovery, 0) / Math.min(recovery.length, 7)
        : 50;

    const avgStrain = strain.length > 0
        ? strain.slice(-7).reduce((a, b) => a + b.dayStrain, 0) / Math.min(strain.length, 7)
        : 10;

    // Risk score: 0-100
    // High when: recovery < 50 AND strain > 14
    const recoveryFactor = Math.max(0, (50 - avgRecovery) / 50);
    const strainFactor = Math.max(0, (avgStrain - 10) / 11);

    return Math.min(100, Math.round((recoveryFactor + strainFactor) * 50));
}

function calculateStrainBalance(recovery, strain) {
    const avgRecovery = recovery.length > 0
        ? recovery.slice(-7).reduce((a, b) => a + b.recovery, 0) / Math.min(recovery.length, 7)
        : 50;

    const avgStrain = strain.length > 0
        ? strain.slice(-7).reduce((a, b) => a + b.dayStrain, 0) / Math.min(strain.length, 7)
        : 10;

    // Optimal strain based on recovery
    // High recovery (>80) can handle high strain (15+)
    // Low recovery (<40) should only have low strain (<8)
    const optimalStrain = avgRecovery / 5; // 0-20 scale

    return {
        current: avgStrain,
        optimal: optimalStrain,
        balance: avgStrain <= optimalStrain ? 'optimal' : 'overreaching'
    };
}

// ====================================
// BODY SYSTEM MAPPING
// ====================================

function mapToBodySystems(latestRecovery, latestSleep, latestCycle, workouts) {
    const todayWorkouts = workouts.slice(-3);

    return {
        brain: {
            sleepPerformance: latestSleep?.performance || 0,
            rem: latestSleep?.rem ? Math.round(latestSleep.rem / 3600000 * 10) / 10 : 0, // hours
            consistency: latestSleep?.consistency || 0,
            status: getSystemStatus(latestSleep?.performance || 0)
        },
        heart: {
            hrv: latestRecovery?.hrv || 0,
            rhr: latestRecovery?.rhr || 0,
            avgHr: latestCycle?.avgHr || 0,
            maxHr: latestCycle?.maxHr || 0,
            status: getSystemStatus(latestRecovery?.recovery || 0)
        },
        lungs: {
            respiratoryRate: latestSleep?.respiratoryRate || 0,
            spo2: latestRecovery?.spo2 || null,
            status: latestRecovery?.spo2 ? getSystemStatus(latestRecovery.spo2) : 'unknown'
        },
        muscles: {
            dayStrain: latestCycle?.dayStrain || 0,
            workoutStrain: todayWorkouts.reduce((sum, w) => sum + w.strain, 0),
            zones: todayWorkouts.length > 0 ? todayWorkouts[0].zones : null,
            status: getStrainStatus(latestCycle?.dayStrain || 0)
        },
        metabolism: {
            calories: latestCycle?.calories || 0,
            skinTemp: latestRecovery?.skinTemp || null,
            status: 'active'
        }
    };
}

function getSystemStatus(score) {
    if (score >= 80) return 'optimal';
    if (score >= 50) return 'moderate';
    return 'stressed';
}

function getStrainStatus(strain) {
    if (strain < 8) return 'low';
    if (strain < 14) return 'moderate';
    return 'high';
}

// ====================================
// FULL METRICS CALCULATION
// ====================================

function calculateAllMetrics(historicalData) {
    const { recovery, sleep, cycles, workouts } = historicalData;

    if (!recovery || recovery.length === 0) {
        return { error: 'No data available' };
    }

    // Extract arrays of values for baseline calculations
    const recoveryScores = recovery.map(r => r.recovery);
    const hrvValues = recovery.map(r => r.hrv);
    const rhrValues = recovery.map(r => r.rhr);
    const sleepEfficiency = sleep.map(s => s.efficiency);
    const strainValues = cycles.map(c => c.dayStrain);

    // Get latest values
    const latestRecovery = recovery[recovery.length - 1];
    const latestSleep = sleep[sleep.length - 1];
    const latestCycle = cycles[cycles.length - 1];

    return {
        current: {
            recovery: latestRecovery?.recovery || 0,
            hrv: latestRecovery?.hrv || 0,
            rhr: latestRecovery?.rhr || 0,
            spo2: latestRecovery?.spo2,
            skinTemp: latestRecovery?.skinTemp,
            sleepPerformance: latestSleep?.performance || 0,
            sleepEfficiency: latestSleep?.efficiency || 0,
            dayStrain: latestCycle?.dayStrain || 0,
            calories: latestCycle?.calories || 0
        },
        baselines: {
            recovery: calculateBaselines(recoveryScores),
            hrv: calculateBaselines(hrvValues),
            rhr: calculateBaselines(rhrValues),
            sleepEfficiency: calculateBaselines(sleepEfficiency),
            strain: calculateBaselines(strainValues)
        },
        deltas: {
            recovery: latestRecovery ? latestRecovery.recovery - calculateBaseline(recoveryScores, 7) : 0,
            hrv: latestRecovery ? latestRecovery.hrv - calculateBaseline(hrvValues, 7) : 0,
            rhr: latestRecovery ? latestRecovery.rhr - calculateBaseline(rhrValues, 7) : 0
        },
        trends: {
            recovery: getTrendDirection(calculateTrendSlope(recoveryScores)),
            hrv: getTrendDirection(calculateTrendSlope(hrvValues)),
            rhr: getTrendDirection(calculateTrendSlope(rhrValues, 7) * -1), // Inverse for RHR
            strain: getTrendDirection(calculateTrendSlope(strainValues))
        },
        derived: {
            recoveryVolatility: calculateRecoveryVolatility(recoveryScores),
            sleepDebt: calculateSleepDebt(sleep),
            overtrainingRisk: calculateOvertrainingRisk(recovery, cycles),
            strainBalance: calculateStrainBalance(recovery, cycles)
        },
        bodySystems: mapToBodySystems(latestRecovery, latestSleep, latestCycle, workouts)
    };
}

module.exports = {
    calculateBaseline,
    calculateBaselines,
    calculateTrendSlope,
    getTrendDirection,
    calculateRecoveryVolatility,
    calculateSleepDebt,
    calculateOvertrainingRisk,
    calculateStrainBalance,
    mapToBodySystems,
    calculateAllMetrics
};
