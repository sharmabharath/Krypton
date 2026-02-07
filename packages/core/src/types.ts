export type Status = 'optimal' | 'good' | 'concern' | 'critical' | 'neutral';
export type Trend = 'up' | 'down' | 'stable';

export interface Signal {
    id: string;
    domain: 'physical' | 'nutrition' | 'career' | 'focus';
    value: number | string;
    unit?: string;
    status: Status;
    trend: Trend;
    level?: number; // 0-100 normalized
    message?: string; // Summary message
    timestamp: string;
}

export interface HistoricalSignal extends Signal {
    baseline?: number;
    stdDev?: number;
}

export type ConfidenceLevel = 'high' | 'moderate' | 'low';

export interface PhysiologyPattern {
    id: string;
    name: string;
    description: string;
    type: 'positive' | 'negative' | 'neutral';
    confidence: ConfidenceLevel;
    detectedAt: string;
    signals: string[]; // IDs of signals contributing to this pattern
}

export interface IntegrationProvider<T = any> {
    id: string;
    name: string;
    /**
     * Returns the primary "glanceable" signal for the home dashboard.
     */
    getSignal(): Promise<Signal>;

    /**
     * Returns detailed data for the domain page.
     */
    getDetails(range: { start: string; end: string }): Promise<T[]>;

    /**
     * Returns true if the integration has valid credentials.
     */
    healthCheck(): Promise<boolean>;
}
