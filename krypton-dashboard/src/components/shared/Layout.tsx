import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface LayoutProps {
    children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
    return (
        <div className="min-h-screen bg-bg text-white font-sans selection:bg-blue-500/30">
            <nav className="fixed top-0 w-full z-50 px-6 py-4 glass-panel border-x-0 border-t-0 rounded-none bg-bg/80">
                <div className="max-w-7xl mx-auto flex justify-between items-center">
                    <motion.div
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="text-xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent tracking-widest"
                    >
                        KRYPTON
                    </motion.div>
                    <div className="text-sm text-gray-400">
                        {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                    </div>
                </div>
            </nav>

            <main className="pt-24 px-4 pb-12 max-w-7xl mx-auto min-h-screen">
                <AnimatePresence mode="wait">
                    {children}
                </AnimatePresence>
            </main>
        </div>
    );
};
