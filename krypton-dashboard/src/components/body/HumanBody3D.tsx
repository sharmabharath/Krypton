import React, { Suspense, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Environment, ContactShadows, Stars } from '@react-three/drei';
import { BodyModel } from './BodyModel';
import { motion } from 'framer-motion';

interface HumanBody3DProps {
    activeSystem: string | null;
}

export const HumanBody3D: React.FC<HumanBody3DProps> = ({ activeSystem }) => {
    return (
        <div className="w-full h-full relative">
            <Canvas
                camera={{ position: [0, 0, 10], fov: 45 }}
                shadows
                dpr={[1, 2]}
            >
                <color attach="background" args={['#0a0a0f']} />
                <fog attach="fog" args={['#0a0a0f', 5, 20]} />

                <Suspense fallback={null}>
                    <BodyModel activeSystem={activeSystem} />
                    <Environment preset="city" />
                    <Stars radius={100} depth={50} count={5000} factor={4} saturation={0} fade />

                    <ambientLight intensity={0.5} />
                    <spotLight position={[10, 10, 10]} angle={0.15} penumbra={1} shadow-mapSize={2048} castShadow />
                    <pointLight position={[-10, -10, -10]} intensity={1} color="blue" />

                    <ContactShadows resolution={1024} scale={20} blur={2} opacity={0.5} far={10} color="#000000" />
                    <OrbitControls
                        enablePan={false}
                        minPolarAngle={Math.PI / 3}
                        maxPolarAngle={Math.PI / 2}
                        minDistance={5}
                        maxDistance={15}
                    />
                </Suspense>
            </Canvas>

            <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 bg-black/50 backdrop-blur-md px-4 py-2 rounded-full border border-white/10 text-xs text-gray-400 pointer-events-none">
                Wait for idle animation • Rotate to explore
            </div>
        </div>
    );
};
