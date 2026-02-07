export interface WhoopMetric {
    date: string;
    recovery: {
        score: number;
        hrv: number;
        rhr: number;
        spo2?: number;
        skinTemp?: number;
    };
    sleep: {
        total: number;
        rem: number;
        deep: number;
        light: number;
        awake: number;
        efficiency: number;
        performance: number;
        respiratoryRate: number;
    };
    strain: {
        score: number;
        calories: number;
        avgHr: number;
        maxHr: number;
    };
    body: {
        weight: number;
    };
}

export const mockHistory: WhoopMetric[] = Array.from({ length: 30 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (29 - i));

    // Create realistic trends using sine waves + noise
    const trend = Math.sin(i * 0.2);

    return {
        date: date.toISOString().split('T')[0],
        recovery: {
            score: Math.min(99, Math.max(10, Math.round(50 + trend * 30 + Math.random() * 20))),
            hrv: Math.round(60 + trend * 20 + Math.random() * 10),
            rhr: Math.round(55 - trend * 5 + Math.random() * 3),
            spo2: 95 + Math.random() * 3,
            skinTemp: 33 + Math.random()
        },
        sleep: {
            total: 25200000 + Math.random() * 7200000, // 7h + variance
            rem: 5400000 + Math.random() * 1800000,
            deep: 5400000 + Math.random() * 1800000,
            light: 10800000 + Math.random() * 3600000,
            awake: 1800000 + Math.random() * 900000,
            efficiency: 85 + Math.random() * 10,
            performance: 70 + Math.random() * 30,
            respiratoryRate: 15 + Math.random() * 2
        },
        strain: {
            score: Math.min(21, Math.max(4, 10 + Math.random() * 8)),
            calories: 2000 + Math.random() * 1000,
            avgHr: 60 + Math.random() * 10,
            maxHr: 150 + Math.random() * 40
        },
        body: {
            weight: 82 + Math.sin(i * 0.1) * 0.5
        }
    };
});

export const latestMetric = mockHistory[mockHistory.length - 1];
