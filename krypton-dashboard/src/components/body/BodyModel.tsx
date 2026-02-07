import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF, Text } from '@react-three/drei';
import * as THREE from 'three';
import { mockHistory, latestMetric } from '../../data/mockData';

const BodyPart = ({ position, scale, color, opacity = 0.3, emissive, pulsing = false, name }: any) => {
    const mesh = useRef<THREE.Mesh>(null);

    useFrame((state) => {
        if (!mesh.current) return;
        if (pulsing) {
            const t = state.clock.getElapsedTime();
            const scaleBase = scale instanceof Array ? scale : [scale, scale, scale];
            const factor = 1 + Math.sin(t * 3) * 0.05;
            mesh.current.scale.set(
                scaleBase[0] * factor,
                scaleBase[1] * factor,
                scaleBase[2] * factor
            );
        }
    });

    return (
        <group position={position}>
            <mesh ref={mesh} scale={scale}>
                <sphereGeometry args={[1, 32, 32]} />
                <meshPhysicalMaterial
                    color={color}
                    transparent
                    opacity={opacity}
                    roughness={0.2}
                    metalness={0.5}
                    emissive={emissive || color}
                    emissiveIntensity={emissive ? 0.5 : 0.1}
                    transmission={0.5}
                    thickness={1}
                />
            </mesh>
            {name && (
                <Text
                    position={[1.5, 0, 0]}
                    fontSize={0.15}
                    color="white"
                    anchorX="left"
                    anchorY="middle"
                >
                    {name}
                </Text>
            )}
        </group>
    );
};

export const BodyModel = ({ activeSystem }: { activeSystem: string | null }) => {
    const group = useRef<THREE.Group>(null);

    useFrame((state) => {
        if (group.current) {
            group.current.rotation.y = Math.sin(state.clock.getElapsedTime() * 0.1) * 0.1;
        }
    });

    const systems = useMemo(() => ({
        brain: { color: '#8b5cf6', pos: [0, 3.8, 0], scale: [0.7, 0.8, 0.7] },
        lungs: { color: '#3b82f6', pos: [0, 2.2, 0], scale: [1.2, 1.4, 0.8] },
        heart: { color: '#ef4444', pos: [0, 2.4, 0.4], scale: 0.4, pulse: true },
        metabolism: { color: '#f59e0b', pos: [0, 0.5, 0], scale: [0.9, 0.9, 0.7] },
        muscles: [
            { pos: [-1.4, 2, 0], scale: [0.3, 1.2, 0.3], rot: [0, 0, 0.2] }, // Arms
            { pos: [1.4, 2, 0], scale: [0.3, 1.2, 0.3], rot: [0, 0, -0.2] },
            { pos: [-0.6, -2, 0], scale: [0.4, 1.8, 0.4] }, // Legs
            { pos: [0.6, -2, 0], scale: [0.4, 1.8, 0.4] }
        ]
    }), []);

    return (
        <group ref={group} position={[0, -1, 0]}>
            {/* Head */}
            <BodyPart
                {...systems.brain}
                opacity={activeSystem === 'brain' ? 0.8 : 0.3}
                emissive={activeSystem === 'brain' ? systems.brain.color : undefined}
            />

            {/* Torso/Lungs */}
            <BodyPart
                {...systems.lungs}
                opacity={activeSystem === 'lungs' ? 0.6 : 0.2}
                emissive={activeSystem === 'lungs' ? systems.lungs.color : undefined}
            />

            {/* Heart */}
            <BodyPart
                {...systems.heart}
                pulsing
                opacity={activeSystem === 'heart' ? 1 : 0.6}
                emissive={activeSystem === 'heart' ? systems.heart.color : undefined}
            />

            {/* Metabolism Core */}
            <BodyPart
                {...systems.metabolism}
                opacity={activeSystem === 'metabolism' ? 0.8 : 0.2}
                emissive={activeSystem === 'metabolism' ? systems.metabolism.color : undefined}
            />

            {/* Muscles */}
            {systems.muscles.map((m: any, i) => (
                <group key={i} position={m.pos as any} rotation={m.rot as any || [0, 0, 0]}>
                    <mesh scale={m.scale}>
                        <capsuleGeometry args={[1, 1, 4, 8]} />
                        <meshPhysicalMaterial
                            color="#ea580c"
                            transparent
                            opacity={activeSystem === 'muscles' ? 0.8 : 0.3}
                            emissive={activeSystem === 'muscles' ? "#ea580c" : undefined}
                            emissiveIntensity={0.2}
                        />
                    </mesh>
                </group>
            ))}

            {/* Grid Floor */}
            <gridHelper args={[20, 20, 0x444444, 0x222222]} position={[0, -4, 0]} />
        </group>
    );
};
