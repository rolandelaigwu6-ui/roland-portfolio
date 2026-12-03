"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";

function Rings({ network }: { network: boolean }) {
  const group = useRef<Group>(null);
  useFrame(({ pointer }, delta) => {
    if (!group.current) return;
    group.current.rotation.y += Math.min(delta, 0.05) * 0.22;
    group.current.rotation.x += (pointer.y * 0.12 - group.current.rotation.x) * 0.025;
    group.current.rotation.z += (pointer.x * 0.12 - group.current.rotation.z) * 0.025;
  });
  return <group ref={group}>
    {network ? <mesh><icosahedronGeometry args={[1.42, 2]} /><meshBasicMaterial color="#8e8aff" wireframe transparent opacity={0.52} /></mesh> : null}
    {[0, 1, 2].map(index => <mesh key={index} rotation={[0.78 + index * 0.65, index * 0.76, index * 0.31]}>
      <torusGeometry args={[1.38 + index * 0.22, network ? 0.012 : 0.075, 20, 144]} />
      <meshPhysicalMaterial color={network ? "#7c72ff" : ["#cbd9ff", "#9b92ff", "#b9bffc"][index]} metalness={0.65} roughness={0.2} clearcoat={1} />
    </mesh>)}
    {network && [0, 1, 2, 3, 4, 5, 6, 7].map(index => <mesh key={index} position={[Math.cos(index * 1.8) * 1.15, Math.sin(index * 1.8) * 1.15, Math.sin(index) * 0.85]}><sphereGeometry args={[0.035, 10, 10]} /><meshBasicMaterial color="#dcd7ff" /></mesh>)}
  </group>;
}

export default function UniverseScene({ network, active }: { network: boolean; active: boolean }) {
  return <Canvas camera={{ position: [0, 0, 5.2], fov: 47 }} dpr={[1, 1.5]} frameloop={active ? "always" : "never"} gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}>
    <ambientLight intensity={1.4} />
    <directionalLight position={[2.5, 3, 3]} intensity={3.5} color="#f0f3ff" />
    <directionalLight position={[-4, -2, 1]} intensity={3} color="#7165ff" />
    <directionalLight position={[1, -3, -2]} intensity={2.8} color="#5b8fff" />
    <Rings network={network} />
  </Canvas>;
}
