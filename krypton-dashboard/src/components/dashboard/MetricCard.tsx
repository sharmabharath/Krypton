import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../utils/utils';
import { ChevronRight } from 'lucide-react';

interface MetricCardProps {
    title: string;
    value: string | number;
    unit?: string;
    subValue?: string;
    status?: 'optimal' | 'moderate' | 'stressed' | 'high' | 'low';
    icon: React.ReactNode;
    trend?: 'up' | 'down' | 'stable';
    onClick?: () => void;
    className?: string;
    delay?: number;
}

export const MetricCard: React.FC<MetricCardProps> = ({
    title,
    value,
    unit,
    subValue,
    status = 'optimal',
    icon,
    trend,
    onClick,
    className,
    delay = 0
}) => {
    const statusColors = {
        optimal: 'text-optimal border-optimal/30 shadow-optimal/10',
        moderate: 'text-moderate border-moderate/30 shadow-moderate/10',
        stressed: 'text-stressed border-stressed/30 shadow-stressed/10',
        high: 'text-stressed border-stressed/30 shadow-stressed/10',
        low: 'text-blue-400 border-blue-400/30 shadow-blue-400/10',
    };

    const statusColor = statusColors[status];

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay }}
            whileHover={{ y: -5, boxShadow: '0 10px 30px -10px rgba(0,0,0,0.5)' }}
            className={cn(
                "glass-panel p-6 cursor-pointer relative overflow-hidden group transition-all duration-300",
                onClick && "hover:border-blue-500/40",
                className
            )}
            onClick={onClick}
        >
            <div className="flex justify-between items-start mb-4">
                <div className={cn("p-3 rounded-xl bg-white/5", statusColor.split(' ')[0])}>
                    {icon}
                </div>
                {trend && (
                    <div className={cn(
                        "text-xs font-medium px-2 py-1 rounded-full bg-white/5",
                        trend === 'up' ? 'text-optimal' : trend === 'down' ? 'text-stressed' : 'text-gray-400'
                    )}>
                        {trend === 'up' ? '↑' : trend === 'down' ? '↓' : '→'}
                    </div>
                )}
            </div>

            <div>
                <h3 className="text-gray-400 text-sm font-medium uppercase tracking-wider mb-1">{title}</h3>
                <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-bold text-white">{value}</span>
                    {unit && <span className="text-sm text-gray-500">{unit}</span>}
                </div>
                {subValue && (
                    <div className="mt-2 text-sm text-gray-500 font-medium">
                        {subValue}
                    </div>
                )}
            </div>

            {onClick && (
                <div className="absolute bottom-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity transform translate-x-2 group-hover:translate-x-0">
                    <ChevronRight className="w-5 h-5 text-blue-400" />
                </div>
            )}

            {/* Background Glow */}
            <div className={cn(
                "absolute -bottom-12 -right-12 w-32 h-32 rounded-full blur-3xl opacity-10 pointer-events-none transition-colors duration-500",
                status === 'optimal' ? 'bg-optimal' : status === 'moderate' ? 'bg-moderate' : 'bg-stressed'
            )} />
        </motion.div>
    );
};
