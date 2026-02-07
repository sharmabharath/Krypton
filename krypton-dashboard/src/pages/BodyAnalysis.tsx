import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { HumanBody3D } from '../components/body/HumanBody3D';
import { MetricCard } from '../components/dashboard/MetricCard';
import { latestMetric } from '../data/mockData';
import { getStatus } from '../utils/metrics';
import { Brain, Heart, Wind, Zap, Activity } from 'lucide-react';

export const BodyAnalysis: React.FC = () => {
    const navigate = useNavigate();
    const [activeSystem, setActiveSystem] = React.useState<string | null>(null);
    const data = latestMetric;
    const [dayOffset, setDayOffset] = React.useState(0);

    const systems = [
        {
            id: 'brain',
            name: 'BRAIN & CNS',
            metric: 'Sleep Efficiency',
            value: `${data.sleep.efficiency.toFixed(0)}%`,
            sub: `${(data.sleep.rem / 60000).toFixed(0)}m REM`,
            status: getStatus(data.sleep.efficiency, 'sleep'),
            icon: <Brain className="w-5 h-5" />
        },
        {
            id: 'heart',
            name: 'CARDIOVASCULAR',
            metric: 'HRV',
            value: `${data.recovery.hrv} ms`,
            sub: `RHR: ${data.recovery.rhr} bpm`,
            status: getStatus(data.recovery.score, 'recovery'),
            icon: <Heart className="w-5 h-5" />
        },
        {
            id: 'lungs',
            name: 'RESPIRATORY',
            metric: 'Resp Rate',
            value: data.sleep.respiratoryRate.toFixed(1),
            sub: `SpO2: ${data.recovery.spo2?.toFixed(0)}%`,
            status: 'optimal',
            icon: <Wind className="w-5 h-5" />
        },
        {
            id: 'muscles',
            name: 'MUSCULAR LOAD',
            metric: 'Day Strain',
            value: data.strain.score.toFixed(1),
            sub: 'Moderate Load',
            status: getStatus(data.strain.score, 'strain'),
            icon: <Activity className="w-5 h-5" />
        },
        {
            id: 'metabolism',
            name: 'METABOLISM',
            metric: 'Output',
            value: `${data.strain.calories}`,
            sub: 'kCal Burned',
            status: 'optimal',
            icon: <Zap className="w-5 h-5" />
        }
    ];

    return (
        <div className="fixed inset-0 bg-bg z-50 flex overflow-hidden">
            {/* Left Sidebar - Metrics */}
            <motion.div
                initial={{ x: -100, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                className="w-96 flex-shrink-0 bg-bg/95 border-r border-border backdrop-blur-xl z-20 flex flex-col h-full shadow-2xl"
            >
                <div className="p-6 border-b border-border flex items-center gap-4">
                    <button
                        onClick={() => navigate('/')}
                        className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                    >
                        <ArrowLeft className="w-5 h-5 text-gray-400" />
                    </button>
                    <h2 className="text-xl font-bold tracking-wider">BODY ANALYSIS</h2>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {systems.map((sys, idx) => (
                        <motion.div
                            key={sys.id}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.1 }}
                            onClick={() => setActiveSystem(activeSystem === sys.id ? null : sys.id)}
                            className={`
                p-4 rounded-xl border cursor-pointer transition-all duration-300 relative overflow-hidden group
                ${activeSystem === sys.id
                                    ? 'bg-blue-600/10 border-blue-500/50 shadow-[0_0_30px_rgba(59,130,246,0.15)]'
                                    : 'bg-card border-border hover:border-gray-600'}
              `}
                        >
                            <div className="flex justify-between items-start mb-2">
                                <div className="flex items-center gap-3">
                                    <div className={`p-2 rounded-lg bg-white/5 ${sys.status === 'optimal' ? 'text-optimal' : sys.status === 'stressed' ? 'text-stressed' : 'text-moderate'}`}>
                                        {sys.icon}
                                    </div>
                                    <span className="text-xs font-bold text-gray-400 tracking-widest">{sys.name}</span>
                                </div>
                                <div className={`w-2 h-2 rounded-full ${sys.status === 'optimal' ? 'bg-optimal' : sys.status === 'stressed' ? 'bg-stressed' : 'bg-moderate'} shadow-[0_0_10px_currentColor]`} />
                            </div>

                            <div className="mt-2 pl-1">
                                <div className="flex items-baseline gap-2">
                                    <span className="text-2xl font-bold text-white">{sys.value}</span>
                                    <span className="text-xs text-gray-500 uppercase">{sys.metric}</span>
                                </div>
                                <div className="text-sm text-gray-400 font-medium mt-1">{sys.sub}</div>
                            </div>

                            {/* Active Indicator */}
                            {activeSystem === sys.id && (
                                <motion.div
                                    layoutId="active-indicator"
                                    className="absolute left-0 top-0 bottom-0 w-1 bg-blue-500"
                                />
                            )}
                        </motion.div>
                    ))}
                </div>

                {/* Timeline Scrubber */}
                <div className="p-6 border-t border-border bg-black/20">
                    <div className="flex items-center justify-between mb-2 text-sm text-gray-400">
                        <span className="flex items-center gap-2"><Clock className="w-3 h-3" /> History Playback</span>
                        <span>{dayOffset === 0 ? 'Today' : `${dayOffset} days ago`}</span>
                    </div>
                    <input
                        type="range"
                        min="0"
                        max="30"
                        value={dayOffset}
                        onChange={(e) => setDayOffset(parseInt(e.target.value))}
                        className="w-full h-1 bg-gray-700 rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:bg-blue-500 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(59,130,246,0.5)]"
                    />
                </div>
            </motion.div>

            {/* 3D Viewport */}
            <div className="flex-1 relative bg-black">
                <HumanBody3D activeSystem={activeSystem} />

                {/* Overlay Gradients */}
                <div className="absolute inset-0 pointer-events-none bg-gradient-to-r from-bg via-transparent to-transparent opacity-80" />
                <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-b from-bg to-transparent opacity-50 pointer-events-none" />
            </div>
        </div>
    );
};
