import { Canvas, useFrame } from '@react-three/fiber';
import { Float, RoundedBox } from '@react-three/drei';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

function roundedRectPath(path: THREE.Shape | THREE.Path, w: number, h: number, r: number) {
  const x = -w / 2;
  const y = -h / 2;
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y);
  path.quadraticCurveTo(x + w, y, x + w, y + r);
  path.lineTo(x + w, y + h - r);
  path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  path.lineTo(x + r, y + h);
  path.quadraticCurveTo(x, y + h, x, y + h - r);
  path.lineTo(x, y + r);
  path.quadraticCurveTo(x, y, x + r, y);
  return path;
}

/** The GateFlow mark as a physical object: an open gate frame with a lime pivot. */
function GateEmblem({ animate }: { animate: boolean }) {
  const group = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const geometry = useMemo(() => {
    const shape = roundedRectPath(new THREE.Shape(), 2.2, 2.8, 0.34) as THREE.Shape;
    shape.holes.push(roundedRectPath(new THREE.Path(), 1.5, 2.1, 0.16) as THREE.Path);
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.34, bevelEnabled: true, bevelSize: 0.045, bevelThickness: 0.05, bevelSegments: 4, curveSegments: 16 });
    g.center();
    return g;
  }, []);

  useFrame((state, delta) => {
    if (!animate) return;
    const t = state.clock.elapsedTime;
    if (group.current) {
      group.current.rotation.y = Math.sin(t * 0.35) * 0.45 - 0.25;
      group.current.rotation.x = Math.sin(t * 0.25) * 0.08;
    }
    if (ring.current) ring.current.rotation.z += delta * 0.25;
  });

  return (
    <group ref={group} rotation={[0, -0.35, 0]}>
      <mesh geometry={geometry} castShadow>
        <meshStandardMaterial color="#246B45" metalness={0.45} roughness={0.32} />
      </mesh>
      {/* inner gate leaf */}
      <mesh position={[0, 0, -0.02]}>
        <boxGeometry args={[1.5, 2.1, 0.06]} />
        <meshStandardMaterial color="#123D29" metalness={0.2} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0, 0.06]}>
        <boxGeometry args={[0.12, 2.1, 0.16]} />
        <meshStandardMaterial color="#C8F36B" emissive="#C8F36B" emissiveIntensity={0.35} roughness={0.4} />
      </mesh>
      <mesh position={[0.38, 0, 0.1]}>
        <sphereGeometry args={[0.085, 24, 24]} />
        <meshStandardMaterial color="#C8F36B" emissive="#C8F36B" emissiveIntensity={0.5} />
      </mesh>
      <mesh ref={ring} rotation={[1.2, 0.2, 0]}>
        <torusGeometry args={[2.25, 0.012, 12, 160]} />
        <meshStandardMaterial color="#C8F36B" emissive="#C8F36B" emissiveIntensity={0.6} transparent opacity={0.7} />
      </mesh>
    </group>
  );
}

function PassCard({ position, rotation, color = '#FBF8EF', animate }: { position: [number, number, number]; rotation: [number, number, number]; color?: string; animate: boolean }) {
  const card = (
    <group position={position} rotation={rotation}>
      <RoundedBox args={[0.9, 1.25, 0.03]} radius={0.06} smoothness={4}>
        <meshStandardMaterial color={color} roughness={0.75} />
      </RoundedBox>
      <mesh position={[0, 0.47, 0.02]}>
        <planeGeometry args={[0.9, 0.3]} />
        <meshStandardMaterial color="#174C34" />
      </mesh>
      <mesh position={[0.2, -0.32, 0.02]}>
        <planeGeometry args={[0.3, 0.3]} />
        <meshStandardMaterial color="#202622" />
      </mesh>
    </group>
  );
  return animate ? (
    <Float speed={1.2} rotationIntensity={0.35} floatIntensity={0.6}>
      {card}
    </Float>
  ) : (
    card
  );
}

export default function SecurityEmblemScene({ animate = true }: { animate?: boolean }) {
  return (
    <Canvas camera={{ position: [0, 0.6, 10.5], fov: 38 }} dpr={[1, 1.75]} frameloop={animate ? 'always' : 'demand'} gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }} aria-hidden>
      <ambientLight intensity={0.55} />
      <directionalLight position={[4, 5, 6]} intensity={1.6} color="#FFFDF5" />
      <directionalLight position={[-5, -2, 3]} intensity={0.5} color="#C8F36B" />
      <pointLight position={[0, 0, 3]} intensity={6} distance={6} color="#C8F36B" />
      <GateEmblem animate={animate} />
      <PassCard position={[-2.5, 1.35, -1.2]} rotation={[0.1, 0.5, -0.18]} animate={animate} />
      <PassCard position={[2.55, -1.2, -0.8]} rotation={[-0.1, -0.5, 0.14]} animate={animate} />
      <PassCard position={[2.2, 1.75, -2.2]} rotation={[0.2, -0.3, 0.1]} color="#E9F9C9" animate={animate} />
    </Canvas>
  );
}
