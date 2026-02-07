import { mockHistory } from '../data/mockData';

export const calculateBaseline = (metricFn: (d: any) => number, days = 7) => {
    const recent = mockHistory.slice(-days);
    const sum = recent.reduce((acc, curr) => acc + metricFn(curr), 0);
    return sum / days;
};

export const getStatus = (val: number, type: 'recovery' | 'sleep' | 'strain') => {
    if (type === 'recovery') {
        if (val >= 67) return 'optimal';
        if (val >= 34) return 'moderate';
        return 'stressed';
    }
    if (type === 'sleep') {
        if (val >= 90) return 'optimal';
        if (val >= 70) return 'moderate';
        return 'stressed';
    }
    return val > 14 ? 'high' : val > 10 ? 'moderate' : 'low'; // Strain
};

export const getTrend = (current: number, baseline: number) => {
    const diff = current - baseline;
    if (diff > baseline * 0.05) return 'up';
    if (diff < -baseline * 0.05) return 'down';
    return 'stable';
};
