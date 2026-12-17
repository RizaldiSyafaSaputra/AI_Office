'use client';

import { RoundedBox } from '@react-three/drei';
import { useMemo } from 'react';
import { CAMPUS_COLS, CAMPUS_ROWS } from './campusMap.config';

interface TreePlacement {
  x: number;
  z: number;
  scale: number;
  rotY: number;
}

function LowPolyPineTree({ x, z, scale, rotY }: TreePlacement) {
  return (
    <group position={[x, -0.2, z]} rotation={[0, rotY, 0]} scale={scale}>
      {/* Batang pohon */}
      <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.16, 0.24, 1.1, 7]} />
        <meshStandardMaterial color="#3e2723" roughness={0.92} />
      </mesh>
      {/* Tiga susun tajuk cemara */}
      <mesh position={[0, 1.5, 0]} castShadow receiveShadow>
        <coneGeometry args={[1.15, 1.55, 7]} />
        <meshStandardMaterial color="#1b3a1e" roughness={0.86} />
      </mesh>
      <mesh position={[0, 2.35, 0]} castShadow receiveShadow>
        <coneGeometry args={[0.92, 1.4, 7]} />
        <meshStandardMaterial color="#214624" roughness={0.85} />
      </mesh>
      <mesh position={[0, 3.1, 0]} castShadow receiveShadow>
        <coneGeometry args={[0.64, 1.2, 7]} />
        <meshStandardMaterial color="#2a562d" roughness={0.84} />
      </mesh>
    </group>
  );
}

function StreetLamp3D({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, -0.18, z]}>
      {/* Tiang lampu hitam arsitektural */}
      <mesh position={[0, 1.65, 0]} castShadow>
        <cylinderGeometry args={[0.055, 0.08, 3.3, 8]} />
        <meshStandardMaterial color="#18181b" roughness={0.45} metalness={0.65} />
      </mesh>
      {/* Lengan horizontal & kap lampu */}
      <mesh position={[0, 3.28, -0.22]}>
        <boxGeometry args={[0.1, 0.08, 0.52]} />
        <meshStandardMaterial color="#18181b" roughness={0.45} metalness={0.65} />
      </mesh>
      {/* Bohlam LED hangat */}
      <mesh position={[0, 3.2, -0.36]}>
        <boxGeometry args={[0.24, 0.07, 0.24]} />
        <meshStandardMaterial
          color="#fef3c7"
          emissive="#fbbf24"
          emissiveIntensity={2.2}
          roughness={0.2}
        />
      </mesh>
    </group>
  );
}

/**
 * Lingkungan eksterior Campus 1 Lantai: halaman rumput hijau, trotoar beton,
 * deretan pohon cemara low-poly, lampu jalan hangat, pergola kayu Lobby, bangku & rak sepeda.
 */
export function CampusExterior() {
  const halfW = CAMPUS_COLS / 2;
  const halfD = CAMPUS_ROWS / 2;

  const pineTrees = useMemo<TreePlacement[]>(() => {
    const items: TreePlacement[] = [];
    // Deretan belakang (Utara gedung)
    for (let i = 0; i < 12; i++) {
      items.push({
        x: -21 + i * 3.9 + (i % 2 === 0 ? 0.4 : -0.4),
        z: -13.6 - (i % 3) * 1.15,
        scale: 0.92 + ((i * 17) % 5) * 0.1,
        rotY: i * 0.9,
      });
    }
    // Sisi kiri (Barat gedung)
    for (let i = 0; i < 7; i++) {
      items.push({
        x: -20.8 - (i % 2) * 1.6,
        z: -10 + i * 3.7,
        scale: 0.88 + (i % 3) * 0.12,
        rotY: i * 1.3,
      });
    }
    // Sisi kanan luar trotoar (Timur gedung)
    for (let i = 0; i < 7; i++) {
      items.push({
        x: 22.8 + (i % 2) * 1.8,
        z: -11 + i * 3.9,
        scale: 0.95 + (i % 3) * 0.11,
        rotY: i * 1.1,
      });
    }
    // Sudut depan kanan trotoar
    for (let i = 0; i < 5; i++) {
      items.push({
        x: 8 + i * 3.5,
        z: 15.8 + (i % 2) * 1.4,
        scale: 0.9 + (i % 3) * 0.1,
        rotY: i * 0.7,
      });
    }
    return items;
  }, []);

  return (
    <group>
      {/* Hamparan rumput kampus gelap nyaman */}
      <mesh position={[0, -0.22, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[92, 68]} />
        <meshStandardMaterial color="#1d2e1b" roughness={0.96} />
      </mesh>

      {/* Pondasi beton gelap gedung (top y = -0.04 agar bebas Z-fighting dengan lantai y = 0) */}
      <mesh position={[0, -0.15, 0]} receiveShadow castShadow>
        <boxGeometry args={[CAMPUS_COLS + 0.5, 0.22, CAMPUS_ROWS + 0.5]} />
        <meshStandardMaterial color="#27272a" roughness={0.85} />
      </mesh>

      {/* Trotoar beton arsitektural di sisi Selatan (depan) & Timur (kanan) */}
      <mesh position={[1.3, -0.18, halfD + 1.9]} receiveShadow>
        <boxGeometry args={[CAMPUS_COLS + 4.4, 0.08, 2.7]} />
        <meshStandardMaterial color="#6b7280" roughness={0.88} />
      </mesh>
      <mesh position={[halfW + 1.95, -0.18, 0.5]} receiveShadow>
        <boxGeometry args={[2.7, 0.08, CAMPUS_ROWS + 5.4]} />
        <meshStandardMaterial color="#6b7280" roughness={0.88} />
      </mesh>
      {/* Paving akses pintu depan Lobby */}
      <mesh position={[-12.5, -0.175, halfD + 0.45]} receiveShadow>
        <boxGeometry args={[4.4, 0.08, 1.4]} />
        <meshStandardMaterial color="#78716c" roughness={0.85} />
      </mesh>

      {/* Pergola Kayu Eksterior di Depan Lobby */}
      <group position={[-14.2, -0.12, halfD + 1.6]}>
        {[
          [-1.8, -1.0],
          [1.8, -1.0],
          [-1.8, 1.0],
          [1.8, 1.0],
        ].map(([px, pz], idx) => (
          <mesh key={idx} position={[px!, 1.15, pz!]} castShadow>
            <boxGeometry args={[0.14, 2.3, 0.14]} />
            <meshStandardMaterial color="#451a03" roughness={0.75} />
          </mesh>
        ))}
        {/* Balok melintang atap pergola */}
        {[-0.85, -0.3, 0.25, 0.8].map((rz, idx) => (
          <mesh key={idx} position={[0, 2.32, rz]} castShadow>
            <boxGeometry args={[4.0, 0.1, 0.12]} />
            <meshStandardMaterial color="#78350f" roughness={0.72} />
          </mesh>
        ))}
        <mesh position={[-1.8, 2.26, 0]} castShadow>
          <boxGeometry args={[0.14, 0.12, 2.3]} />
          <meshStandardMaterial color="#451a03" roughness={0.75} />
        </mesh>
        <mesh position={[1.8, 2.26, 0]} castShadow>
          <boxGeometry args={[0.14, 0.12, 2.3]} />
          <meshStandardMaterial color="#451a03" roughness={0.75} />
        </mesh>
      </group>

      {/* Rak Sepeda Modern di Trotoar Depan */}
      <group position={[-5.2, -0.14, halfD + 1.6]}>
        <RoundedBox args={[2.2, 0.06, 0.6]} radius={0.02} position={[0, 0.03, 0]}>
          <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.35} />
        </RoundedBox>
        {[-0.75, -0.25, 0.25, 0.75].map((rx, idx) => (
          <mesh key={idx} position={[rx, 0.32, 0]} castShadow>
            <torusGeometry args={[0.24, 0.03, 8, 16, Math.PI]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.25} />
          </mesh>
        ))}
      </group>

      {/* Bangku Taman Kayu di Trotoar Depan */}
      <group position={[4.5, -0.14, halfD + 1.8]}>
        <RoundedBox args={[2.0, 0.1, 0.55]} radius={0.03} position={[0, 0.36, 0]} castShadow>
          <meshStandardMaterial color="#92400e" roughness={0.7} />
        </RoundedBox>
        <RoundedBox args={[2.0, 0.32, 0.08]} radius={0.02} position={[0, 0.58, -0.24]} castShadow>
          <meshStandardMaterial color="#78350f" roughness={0.7} />
        </RoundedBox>
        {[-0.8, 0.8].map((lx, idx) => (
          <mesh key={idx} position={[lx, 0.18, 0]}>
            <boxGeometry args={[0.08, 0.36, 0.45]} />
            <meshStandardMaterial color="#18181b" metalness={0.6} roughness={0.4} />
          </mesh>
        ))}
      </group>

      {/* Deretan Lampu Jalan Hangat */}
      {[-9.5, -0.5, 9.5, 16.5].map((lx, idx) => (
        <StreetLamp3D key={idx} x={lx} z={halfD + 2.8} />
      ))}

      {/* Hutan Cemara Low-Poly Mengelilingi Campus */}
      {pineTrees.map((t, idx) => (
        <LowPolyPineTree key={idx} {...t} />
      ))}
    </group>
  );
}
