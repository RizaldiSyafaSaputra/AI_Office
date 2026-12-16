'use client';

import { useMemo } from 'react';
import type { FloorNumber } from '@/features/office-game/config/npcRoster.config';
import type { LightingPreset } from './Office3DLighting';

export interface Office3DCanopyAndLightsProps {
  floor: FloorNumber;
  lightingPreset: LightingPreset;
}

/**
 * Lampu Gantung Modern (Pendant Lamp) ala Cozy Startup Studio untuk Meeting Room L1 & L2.
 */
function MeetingRoomPendantLamps({
  isWarmGlow,
}: {
  isWarmGlow: boolean;
}) {
  // Meeting Room berada di col 9..16 (x: -4.5 .. 2.5), row 1..5 (z: -6.5 .. -2.5)
  const positions: Array<[number, number]> = [
    [-2.2, -4.5],
    [0.2, -4.5],
  ];

  return (
    <group>
      {positions.map(([px, pz], idx) => (
        <group key={idx} position={[px, 2.35, pz]}>
          {/* Kabel gantung tipis ke plafon */}
          <mesh position={[0, 0.42, 0]}>
            <cylinderGeometry args={[0.015, 0.015, 0.84, 6]} />
            <meshStandardMaterial color="#18181b" />
          </mesh>
          {/* Kap lampu kubah hitam matte */}
          <mesh position={[0, 0, 0]}>
            <coneGeometry args={[0.32, 0.24, 14, 1, true]} />
            <meshStandardMaterial
              color="#18181b"
              roughness={0.55}
              metalness={0.25}
              side={2}
            />
          </mesh>
          {/* Bohlam hangat di dalam kap */}
          <mesh position={[0, -0.06, 0]}>
            <sphereGeometry args={[0.09, 10, 10]} />
            <meshStandardMaterial
              color="#fef3c7"
              emissive="#fbbf24"
              emissiveIntensity={isWarmGlow ? 1.85 : 0.65}
            />
          </mesh>
        </group>
      ))}

      {/* 1 warm point light lembut di atas meja Meeting Room (tanpa castShadow agar hemat GPU) */}
      <pointLight
        position={[-1.0, 2.05, -4.5]}
        color="#fde68a"
        intensity={isWarmGlow ? 2.4 : 0.9}
        distance={11}
        decay={2}
      />
    </group>
  );
}

/**
 * Deretan Lampu Gantung Kafe Hangat (Warm String Lights) melengkung antar 2 tiang.
 */
function StringLightStrand({
  start,
  end,
  bulbCount,
  sag,
  emissiveIntensity,
}: {
  start: [number, number, number];
  end: [number, number, number];
  bulbCount: number;
  sag: number;
  emissiveIntensity: number;
}) {
  const bulbs = useMemo(() => {
    const arr: Array<[number, number, number]> = [];
    for (let i = 1; i <= bulbCount; i++) {
      const t = i / (bulbCount + 1);
      const x = start[0] + (end[0] - start[0]) * t;
      const z = start[2] + (end[2] - start[2]) * t;
      // Lengkungan parabola alami kabel lampu
      const drop = 4 * t * (1 - t) * sag;
      const y = start[1] + (end[1] - start[1]) * t - drop;
      arr.push([x, y, z]);
    }
    return arr;
  }, [start, end, bulbCount, sag]);

  const midX = (start[0] + end[0]) / 2;
  const midY = (start[1] + end[1]) / 2 - sag * 0.45;
  const midZ = (start[2] + end[2]) / 2;
  const len = Math.hypot(end[0] - start[0], end[2] - start[2]);
  const angleY = Math.atan2(end[0] - start[0], end[2] - start[2]);

  return (
    <group>
      {/* Kabel gantung tipis */}
      <mesh
        position={[midX, midY + 0.08, midZ]}
        rotation={[Math.PI / 2, 0, -angleY]}
      >
        <cylinderGeometry args={[0.012, 0.012, len, 6]} />
        <meshStandardMaterial color="#18181b" />
      </mesh>

      {/* Bohlam lampu gantung hangat */}
      {bulbs.map(([bx, by, bz], idx) => (
        <group key={idx} position={[bx, by, bz]}>
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.014, 0.014, 0.08, 6]} />
            <meshStandardMaterial color="#18181b" />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.065, 8, 8]} />
            <meshStandardMaterial
              color="#fef9c3"
              emissive="#fbbf24"
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Pergola Kayu + Atap Kaca Transparan + Lampu Gantung Kafe (String Lights) di Lantai 3 Rooftop (Phase 6B-7).
 */
function RooftopPergolaAndStringLights({
  isWarmGlow,
}: {
  isWarmGlow: boolean;
}) {
  const height = 2.65;
  const emissive = isWarmGlow ? 2.1 : 0.7;

  // Area Pergola 1: Di atas Rooftop Cafe Bar (kiri bawah: x -12.6..-2.4, z 1.5..6.8)
  const cafePosts: Array<[number, number]> = [
    [-12.4, 1.8],
    [-2.6, 1.8],
    [-12.4, 6.6],
    [-2.6, 6.6],
  ];

  // Area Pergola 2: Di atas Beanbag & Nap Lounge (kanan bawah: x 1.2..11.8, z 1.8..6.6)
  const loungePosts: Array<[number, number]> = [
    [1.4, 1.8],
    [11.6, 1.8],
    [1.4, 6.6],
    [11.6, 6.6],
  ];

  const cafeBeamsX = [-12.2, -10.3, -8.4, -6.5, -4.6, -2.8];
  const loungeBeamsX = [1.6, 3.6, 5.6, 7.6, 9.6, 11.4];

  return (
    <group>
      {/* === 1. PERGOLA ATAP KACA TRANSPARAN DI ATAS ROOFTOP CAFE BAR === */}
      {cafePosts.map(([px, pz], idx) => (
        <mesh key={`cp-${idx}`} position={[px, height / 2, pz]} castShadow>
          <boxGeometry args={[0.14, height, 0.14]} />
          <meshStandardMaterial color="#27272a" metalness={0.35} roughness={0.5} />
        </mesh>
      ))}
      {/* Balok samping rangka pergola */}
      <mesh position={[-7.5, height, 1.8]}>
        <boxGeometry args={[10.1, 0.12, 0.14]} />
        <meshStandardMaterial color="#b07d4f" roughness={0.75} />
      </mesh>
      <mesh position={[-7.5, height, 6.6]}>
        <boxGeometry args={[10.1, 0.12, 0.14]} />
        <meshStandardMaterial color="#b07d4f" roughness={0.75} />
      </mesh>
      {/* Balok kayu oak melintang */}
      {cafeBeamsX.map((bx, idx) => (
        <mesh key={`cb-${idx}`} position={[bx, height + 0.04, 4.2]}>
          <boxGeometry args={[0.12, 0.1, 5.1]} />
          <meshStandardMaterial color="#c89666" roughness={0.72} />
        </mesh>
      ))}
      {/* Panel Atap Kaca Transparan di atas Pergola Cafe */}
      <mesh position={[-7.5, height + 0.12, 4.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[10.1, 5.1]} />
        <meshStandardMaterial
          color="#e0f2fe"
          transparent
          opacity={0.16}
          roughness={0.1}
          metalness={0.2}
          depthWrite={false}
          side={2}
        />
      </mesh>

      {/* === 2. PERGOLA KAYU & STRING LIGHTS DI ATAS NAP LOUNGE === */}
      {loungePosts.map(([px, pz], idx) => (
        <mesh key={`lp-${idx}`} position={[px, height / 2, pz]} castShadow>
          <boxGeometry args={[0.14, height, 0.14]} />
          <meshStandardMaterial color="#27272a" metalness={0.35} roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[6.5, height, 1.8]}>
        <boxGeometry args={[10.4, 0.12, 0.14]} />
        <meshStandardMaterial color="#b07d4f" roughness={0.75} />
      </mesh>
      <mesh position={[6.5, height, 6.6]}>
        <boxGeometry args={[10.4, 0.12, 0.14]} />
        <meshStandardMaterial color="#b07d4f" roughness={0.75} />
      </mesh>
      {loungeBeamsX.map((bx, idx) => (
        <mesh key={`lb-${idx}`} position={[bx, height + 0.04, 4.2]}>
          <boxGeometry args={[0.12, 0.1, 5.1]} />
          <meshStandardMaterial color="#c89666" roughness={0.72} />
        </mesh>
      ))}
      {/* Atap Kaca Transparan di atas Nap Lounge */}
      <mesh position={[6.5, height + 0.12, 4.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[10.4, 5.1]} />
        <meshStandardMaterial
          color="#fef3c7"
          transparent
          opacity={0.14}
          roughness={0.1}
          metalness={0.2}
          depthWrite={false}
          side={2}
        />
      </mesh>

      {/* === 3. LAMPU GANTUNG KAFE HANGAT (WARM STRING LIGHTS) === */}
      {/* Untaian diagonal di bawah Pergola Cafe */}
      <StringLightStrand
        start={[-12.2, height - 0.08, 2.0]}
        end={[-2.8, height - 0.08, 6.4]}
        bulbCount={7}
        sag={0.28}
        emissiveIntensity={emissive}
      />
      <StringLightStrand
        start={[-12.2, height - 0.08, 6.4]}
        end={[-2.8, height - 0.08, 2.0]}
        bulbCount={7}
        sag={0.28}
        emissiveIntensity={emissive}
      />
      {/* Untaian diagonal di bawah Pergola Nap Lounge */}
      <StringLightStrand
        start={[1.6, height - 0.08, 2.0]}
        end={[11.4, height - 0.08, 6.4]}
        bulbCount={7}
        sag={0.28}
        emissiveIntensity={emissive}
      />
      <StringLightStrand
        start={[1.6, height - 0.08, 6.4]}
        end={[11.4, height - 0.08, 2.0]}
        bulbCount={7}
        sag={0.28}
        emissiveIntensity={emissive}
      />
      {/* Untaian hangat melintang di atas Rooftop Garden (kiri atas) */}
      <StringLightStrand
        start={[-12.4, height - 0.15, -6.2]}
        end={[-2.6, height - 0.15, -2.0]}
        bulbCount={6}
        sag={0.32}
        emissiveIntensity={emissive}
      />

      {/* 2 Lampu hangat lembut untuk suasana cozy Rooftop Cafe & Lounge (tanpa castShadow) */}
      <pointLight
        position={[-7.5, 2.3, 4.2]}
        color="#fde68a"
        intensity={isWarmGlow ? 2.8 : 0.9}
        distance={14}
        decay={2}
      />
      <pointLight
        position={[6.5, 2.3, 4.2]}
        color="#fed7aa"
        intensity={isWarmGlow ? 2.6 : 0.85}
        distance={14}
        decay={2}
      />
    </group>
  );
}

/**
 * Komponen Atap Kaca / Pergola Rooftop & Lampu Gantung Cozy (Phase 6B-7).
 */
export function Office3DCanopyAndLights({
  floor,
  lightingPreset,
}: Office3DCanopyAndLightsProps) {
  const isWarmGlow = lightingPreset === 'night' || lightingPreset === 'sunset';

  if (floor === 3) {
    return <RooftopPergolaAndStringLights isWarmGlow={isWarmGlow} />;
  }

  return <MeetingRoomPendantLamps isWarmGlow={isWarmGlow} />;
}
