import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Activity, Moon, Battery, Heart, Scale, Brain } from 'lucide-react';
import { MetricCard } from '../components/dashboard/MetricCard';
import { latestMetric } from '../data/mockData';
import { getStatus } from '../utils/metrics';

export const Home: React.FC = () => {
    const navigate = useNavigate();
    const data = latestMetric;

    // Calculate recovery status
    const recoveryStatus = getStatus(data.recovery.score, 'recovery');
    const sleepStatus = getStatus(data.sleep.performance, 'sleep');
    const strainStatus = getStatus(data.strain.score, 'strain') as any;

    return (
        <div className="space-y-8">
            <div className="flex justify-between items-end">
                <div>
                    <h1 className="text-4xl font-bold text-white mb-2">Overview</h1>
                    <p className="text-gray-400">Here's your latest physiological data.</p>
                </div>
                <button
                    onClick={() => navigate('/body')}
                    className="px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-medium transition-all shadow-lg shadow-blue-600/20 flex items-center gap-2 group"
                >
                    <Brain className="w-5 h-5" />
                    <span>Launch Body Analysis</span>
                    <Activity className="w-4 h-4 opacity-50 group-hover:animate-pulse" />
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {/* Recovery */}
                <MetricCard
                    title="Recovery"
                    value={data.recovery.score}
                    unit="%"
                    subValue={`HRV: ${data.recovery.hrv} ms`}
                    status={recoveryStatus}
                    icon={<Battery className="w-6 h-6" />}
                    delay={0.1}
                    onClick={() => navigate('/body')}
                />

                {/* Sleep */}
                <MetricCard
                    title="Sleep Perf"
                    value={data.sleep.performance}
                    unit="%"
                    subValue={`${(data.sleep.total / 3600000).toFixed(1)}h Total`}
                    status={sleepStatus}
                    icon={<Moon className="w-6 h-6" />}
                    delay={0.2}
                />

                {/* Strain */}
                <MetricCard
                    title="Day Strain"
                    value={data.strain.score.toFixed(1)}
                    subValue={`${data.strain.calories} kcal`}
                    status={strainStatus}
                    icon={<Activity className="w-6 h-6" />}
                    delay={0.3}
                />

                {/* Heart Health */}
                <MetricCard
                    title="RHR"
                    value={data.recovery.rhr}
                    unit="bpm"
                    subValue="Resting Heart Rate"
                    status="optimal"
                    icon={<Heart className="w-6 h-6" />}
                    delay={0.4}
                />
            </div>

            {/* Main Body Card - The Portal */}
            <div
                onClick={() => navigate('/body')}
                className="mt-8 relative w-full h-80 glass-panel overflow-hidden group cursor-pointer border-blue-500/20 hover:border-blue-500/50 transition-all duration-500"
            >
                <div className="absolute inset-0 bg-gradient-to-r from-blue-900/20 to-purple-900/20 group-hover:opacity-100 transition-opacity duration-500" />

                <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center z-10 p-8">
                        <motion.div
                            whileHover={{ scale: 1.05 }}
                            className="w-24 h-24 mx-auto mb-6 rounded-full bg-blue-500/10 flex items-center justify-center border border-blue-500/30 group-hover:border-blue-400 group-hover:shadow-[0_0_50px_rgba(59,130,246,0.3)] transition-all duration-500"
                        >
                            <Scale className="w-10 h-10 text-blue-400" />
                        </motion.div>
                        <h2 className="text-3xl font-bold text-white mb-2">Detailed Body Analysis</h2>
                        <p className="text-gray-400 max-w-md mx-auto">
                            Explore your biometrics mapped onto a 3D digital twin. Visualize strain, recovery, and organ health.
                        </p>
                        <div className="mt-8 text-blue-400 font-medium group-hover:translate-x-1 transition-transform inline-flex items-center gap-2">
                            Enter Dashboard <Activity className="w-4 h-4" />
                        </div>
                    </div>
                </div>

                {/* Animated background elements */}
                <div className="absolute top-1/2 left-1/4 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl animate-pulse-slow" />
                <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl animate-pulse-slow" style={{ animationDelay: '1s' }} />
            </div>
        </div>
    );
};
