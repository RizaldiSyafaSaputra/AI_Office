'use client';

import type { TaskStatus } from '@office/contracts';
import { RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import {
  CAMPUS_FURNITURE,
  campusTileToWorld,
  type CampusFacing,
  type CampusFurnitureItem,
} from './campusMap.config';

export interface CampusPremiumFurnitureProps {
  activeTaskStatus?: TaskStatus | 'IDLE';
}

function chairYawFromFacing(facing?: CampusFacing): number {
  switch (facing) {
    case 'north':
      return Math.PI;
    case 'east':
      return Math.PI / 2;
    case 'west':
      return -Math.PI / 2;
    case 'south':
    default:
      return 0;
  }
}

function SwivelChairMesh({
  position = [0, 0, 0],
  rotY = 0,
  cushionColor = '#1e293b',
}: {
  position?: [number, number, number];
  rotY?: number;
  cushionColor?: string;
}) {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      {/* Roda & kaki bintang 5 */}
      <mesh position={[0, 0.04, 0]}>
        <cylinderGeometry args={[0.24, 0.24, 0.04, 6]} />
        <meshStandardMaterial color="#0f172a" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.04, 0.045, 0.34, 8]} />
        <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.2} />
      </mesh>
      {/* Bantalan duduk kulit */}
      <RoundedBox args={[0.48, 0.09, 0.46]} radius={0.03} position={[0, 0.41, 0]} castShadow>
        <meshStandardMaterial color={cushionColor} roughness={0.48} />
      </RoundedBox>
      {/* Sandaran ergonomis */}
      <RoundedBox args={[0.44, 0.48, 0.08]} radius={0.03} position={[0, 0.68, 0.2]} castShadow>
        <meshStandardMaterial color={cushionColor} roughness={0.5} />
      </RoundedBox>
      {/* Armrest kiri/kanan */}
      <mesh position={[-0.24, 0.54, 0.02]}>
        <boxGeometry args={[0.04, 0.04, 0.3]} />
        <meshStandardMaterial color="#09090b" roughness={0.5} />
      </mesh>
      <mesh position={[0.24, 0.54, 0.02]}>
        <boxGeometry args={[0.04, 0.04, 0.3]} />
        <meshStandardMaterial color="#09090b" roughness={0.5} />
      </mesh>
    </group>
  );
}

function WorkstationMesh({ facing }: { facing?: CampusFacing }) {
  const rotY = facing === 'north' ? Math.PI : 0;
  return (
    <group rotation={[0, rotY, 0]}>
      {/* Daun meja walnut gelap ramping (1.42 agar bersih di pulau kerja) */}
      <RoundedBox args={[1.42, 0.07, 0.82]} radius={0.025} position={[0, 0.72, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#4a2e1f" roughness={0.42} metalness={0.08} />
      </RoundedBox>
      {/* Kaki besi hitam ramping */}
      {[-0.64, 0.64].map((lx, i) => (
        <mesh key={i} position={[lx, 0.36, 0]} castShadow>
          <boxGeometry args={[0.06, 0.72, 0.72]} />
          <meshStandardMaterial color="#18181b" metalness={0.65} roughness={0.35} />
        </mesh>
      ))}
      {/* Sekat akustik rendah */}
      <RoundedBox args={[1.42, 0.44, 0.05]} radius={0.02} position={[0, 0.94, -0.37]} castShadow>
        <meshStandardMaterial color="#334155" roughness={0.85} />
      </RoundedBox>
      {/* Monitor ultrawide menyala */}
      <mesh position={[0, 0.83, -0.22]}>
        <boxGeometry args={[0.16, 0.16, 0.08]} />
        <meshStandardMaterial color="#18181b" metalness={0.7} roughness={0.3} />
      </mesh>
      <RoundedBox args={[0.78, 0.42, 0.04]} radius={0.015} position={[0, 1.03, -0.18]} castShadow>
        <meshStandardMaterial color="#09090b" roughness={0.3} metalness={0.5} />
      </RoundedBox>
      <mesh position={[0, 1.03, -0.155]}>
        <planeGeometry args={[0.72, 0.36]} />
        <meshStandardMaterial
          color="#0284c7"
          emissive="#38bdf8"
          emissiveIntensity={0.72}
          roughness={0.2}
        />
      </mesh>
      {/* Keyboard & Mouse */}
      <RoundedBox args={[0.38, 0.02, 0.13]} radius={0.008} position={[-0.06, 0.765, 0.14]}>
        <meshStandardMaterial color="#1e293b" roughness={0.5} />
      </RoundedBox>
      <RoundedBox args={[0.07, 0.02, 0.1]} radius={0.01} position={[0.24, 0.765, 0.14]}>
        <meshStandardMaterial color="#0f172a" roughness={0.4} />
      </RoundedBox>
      {/* Lampu meja mini hangat */}
      <mesh position={[-0.6, 0.79, -0.18]}>
        <cylinderGeometry args={[0.06, 0.07, 0.04, 10]} />
        <meshStandardMaterial color="#d97706" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[-0.6, 0.92, -0.18]}>
        <cylinderGeometry args={[0.018, 0.018, 0.24, 8]} />
        <meshStandardMaterial color="#18181b" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[-0.56, 1.04, -0.14]}>
        <coneGeometry args={[0.08, 0.1, 10]} />
        <meshStandardMaterial color="#fef3c7" emissive="#fbbf24" emissiveIntensity={1.1} />
      </mesh>
      {/* Kursi kerja di tile sebelah (row+1 saat facing=south) */}
      <SwivelChairMesh position={[0, 0, 0.84]} />
    </group>
  );
}

function ExecDeskMesh({ facing }: { facing?: CampusFacing }) {
  const rotY = facing === 'north' ? Math.PI : 0;
  return (
    <group rotation={[0, rotY, 0]}>
      {/* Meja eksekutif lebar 2.6 */}
      <RoundedBox args={[2.65, 0.09, 1.0]} radius={0.03} position={[0, 0.74, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#3e2417" roughness={0.36} metalness={0.1} />
      </RoundedBox>
      {/* Panel depan elegan */}
      <RoundedBox args={[2.52, 0.68, 0.1]} radius={0.02} position={[0, 0.36, -0.42]} castShadow>
        <meshStandardMaterial color="#2b180f" roughness={0.48} />
      </RoundedBox>
      <mesh position={[-1.2, 0.36, 0]} castShadow>
        <boxGeometry args={[0.12, 0.72, 0.9]} />
        <meshStandardMaterial color="#2b180f" roughness={0.5} />
      </mesh>
      <mesh position={[1.2, 0.36, 0]} castShadow>
        <boxGeometry args={[0.12, 0.72, 0.9]} />
        <meshStandardMaterial color="#2b180f" roughness={0.5} />
      </mesh>
      {/* Alas kulit meja */}
      <mesh position={[0, 0.79, 0.12]}>
        <boxGeometry args={[0.85, 0.015, 0.44]} />
        <meshStandardMaterial color="#18181b" roughness={0.65} />
      </mesh>
      {/* Monitor iMac-style + Laptop */}
      <RoundedBox args={[0.86, 0.46, 0.04]} radius={0.02} position={[0, 1.08, -0.15]} castShadow>
        <meshStandardMaterial color="#cbd5e1" metalness={0.65} roughness={0.25} />
      </RoundedBox>
      <mesh position={[0, 1.08, -0.125]}>
        <planeGeometry args={[0.8, 0.4]} />
        <meshStandardMaterial color="#1e40af" emissive="#60a5fa" emissiveIntensity={0.85} />
      </mesh>
      {/* Cangkir kopi keramik */}
      <mesh position={[0.72, 0.84, 0.12]}>
        <cylinderGeometry args={[0.055, 0.048, 0.11, 10]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.25} />
      </mesh>
      {/* Kursi Direktur kulit cognac */}
      <SwivelChairMesh position={[0, 0, 0.84]} cushionColor="#451a03" />
    </group>
  );
}

function ReceptionDeskMesh({ facing }: { facing?: CampusFacing }) {
  const rotY = facing === 'north' ? Math.PI : 0;
  return (
    <group rotation={[0, rotY, 0]}>
      {/* Meja utama resepsionis berbilah kayu */}
      <RoundedBox args={[2.8, 0.98, 0.88]} radius={0.08} position={[0, 0.49, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#4a2b1a" roughness={0.44} />
      </RoundedBox>
      {/* Top marmer putih hangat */}
      <RoundedBox args={[2.88, 0.07, 0.94]} radius={0.03} position={[0, 1.0, 0]} castShadow>
        <meshStandardMaterial color="#f1f5f9" roughness={0.22} metalness={0.08} />
      </RoundedBox>
      {/* Monitor resepsionis menghadap belakang (-Z menuju Maya) */}
      <RoundedBox args={[0.65, 0.38, 0.04]} radius={0.015} position={[0, 1.24, -0.08]} castShadow>
        <meshStandardMaterial color="#18181b" metalness={0.6} roughness={0.3} />
      </RoundedBox>
      <mesh position={[0, 1.24, -0.105]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.58, 0.32]} />
        <meshStandardMaterial color="#0284c7" emissive="#38bdf8" emissiveIntensity={0.65} />
      </mesh>
      {/* Kursi resepsionis di sisi Utara (-Z) menghadap Selatan (+Z) */}
      <SwivelChairMesh position={[0, 0, -0.84]} rotY={Math.PI} cushionColor="#334155" />
    </group>
  );
}

function PoolTableMesh() {
  return (
    <group position={[0.5, 0, 0]}>
      {/* Kaki meja walnut berat */}
      {[
        [-0.78, -0.4],
        [0.78, -0.4],
        [-0.78, 0.4],
        [0.78, 0.4],
      ].map(([lx, lz], i) => (
        <mesh key={i} position={[lx!, 0.35, lz!]} castShadow>
          <boxGeometry args={[0.14, 0.7, 0.14]} />
          <meshStandardMaterial color="#3b2114" roughness={0.5} />
        </mesh>
      ))}
      {/* Rangka luar kayu walnut */}
      <RoundedBox args={[1.96, 0.24, 1.16]} radius={0.04} position={[0, 0.76, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#4a2b1a" roughness={0.4} metalness={0.08} />
      </RoundedBox>
      {/* Lapisan karpet felt hijau billiard */}
      <mesh position={[0, 0.885, 0]} receiveShadow>
        <boxGeometry args={[1.72, 0.02, 0.92]} />
        <meshStandardMaterial color="#15803d" roughness={0.88} />
      </mesh>
      {/* 6 Lubang pocket hitam */}
      {[
        [-0.82, -0.42],
        [0, -0.44],
        [0.82, -0.42],
        [-0.82, 0.42],
        [0, 0.44],
        [0.82, 0.42],
      ].map(([px, pz], i) => (
        <mesh key={i} position={[px!, 0.896, pz!]}>
          <cylinderGeometry args={[0.055, 0.055, 0.02, 10]} />
          <meshStandardMaterial color="#09090b" roughness={0.9} />
        </mesh>
      ))}
      {/* Bola billiard warna-warni + bola putih */}
      {[
        { pos: [-0.36, 0.925, 0], col: '#f8fafc' },
        { pos: [0.32, 0.925, 0], col: '#facc15' },
        { pos: [0.4, 0.925, -0.045], col: '#2563eb' },
        { pos: [0.4, 0.925, 0.045], col: '#dc2626' },
        { pos: [0.48, 0.925, -0.09], col: '#7c3aed' },
        { pos: [0.48, 0.925, 0], col: '#18181b' },
        { pos: [0.48, 0.925, 0.09], col: '#ea580c' },
      ].map((b, idx) => (
        <mesh key={idx} position={b.pos as [number, number, number]} castShadow>
          <sphereGeometry args={[0.036, 12, 12]} />
          <meshPhysicalMaterial
            color={b.col}
            roughness={0.12}
            clearcoat={1}
            clearcoatRoughness={0.1}
          />
        </mesh>
      ))}
      {/* 2 Stick billiard di pinggir meja */}
      <mesh position={[-0.1, 0.905, 0.49]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.014, 0.024, 1.35, 8]} />
        <meshStandardMaterial color="#d97706" roughness={0.45} />
      </mesh>
      <mesh position={[0.1, 0.905, -0.49]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.024, 0.014, 1.35, 8]} />
        <meshStandardMaterial color="#b45309" roughness={0.45} />
      </mesh>
    </group>
  );
}

function SecurityConsoleMesh({ facing }: { facing?: CampusFacing }) {
  const rotY = facing === 'north' ? Math.PI : 0;
  return (
    <group rotation={[0, rotY, 0]}>
      <RoundedBox args={[2.65, 0.08, 0.92]} radius={0.03} position={[0, 0.72, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.35} />
      </RoundedBox>
      <mesh position={[-1.15, 0.36, 0]} castShadow>
        <boxGeometry args={[0.1, 0.72, 0.78]} />
        <meshStandardMaterial color="#0f172a" roughness={0.5} />
      </mesh>
      <mesh position={[1.15, 0.36, 0]} castShadow>
        <boxGeometry args={[0.1, 0.72, 0.78]} />
        <meshStandardMaterial color="#0f172a" roughness={0.5} />
      </mesh>
      {/* 3 Layar Telemetry & Radar Security */}
      {[
        { x: -0.78, ry: 0.25, col: '#0ea5e9' },
        { x: 0, ry: 0, col: '#22d3ee' },
        { x: 0.78, ry: -0.25, col: '#38bdf8' },
      ].map((scr, idx) => (
        <group key={idx} position={[scr.x, 1.05, -0.16]} rotation={[0, scr.ry, 0]}>
          <RoundedBox args={[0.72, 0.44, 0.04]} radius={0.015}>
            <meshStandardMaterial color="#09090b" />
          </RoundedBox>
          <mesh position={[0, 0, 0.024]}>
            <planeGeometry args={[0.66, 0.38]} />
            <meshStandardMaterial
              color={scr.col}
              emissive={scr.col}
              emissiveIntensity={1.25}
            />
          </mesh>
        </group>
      ))}
      <SwivelChairMesh position={[0, 0, 0.84]} cushionColor="#0f172a" />
    </group>
  );
}

function ConferenceTableMesh() {
  return (
    <group position={[1.5, 0, 0]}>
      {/* Meja rapat panjang walnut 3.8 unit */}
      <RoundedBox args={[3.75, 0.09, 1.25]} radius={0.08} position={[0, 0.74, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#523220" roughness={0.38} metalness={0.08} />
      </RoundedBox>
      <mesh position={[-1.2, 0.37, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.2, 0.72, 12]} />
        <meshStandardMaterial color="#18181b" metalness={0.65} roughness={0.35} />
      </mesh>
      <mesh position={[1.2, 0.37, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.2, 0.72, 12]} />
        <meshStandardMaterial color="#18181b" metalness={0.65} roughness={0.35} />
      </mesh>
      {/* Strip power & laptop di tengah meja */}
      <mesh position={[0, 0.79, 0]}>
        <boxGeometry args={[2.1, 0.02, 0.14]} />
        <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.3} />
      </mesh>
      {/* 8 Kursi sisi Utara (-Z) & Selatan (+Z) + 2 Kursi Kepala Barat/Timur */}
      {[-1.5, -0.5, 0.5, 1.5].map((cx, i) => (
        <group key={`n-${i}`}>
          <SwivelChairMesh position={[cx, 0, -0.84]} rotY={Math.PI} cushionColor="#334155" />
          <SwivelChairMesh position={[cx, 0, 0.84]} rotY={0} cushionColor="#334155" />
        </group>
      ))}
      <SwivelChairMesh position={[-2.35, 0, 0]} rotY={-Math.PI / 2} cushionColor="#451a03" />
      <SwivelChairMesh position={[2.35, 0, 0]} rotY={Math.PI / 2} cushionColor="#451a03" />
    </group>
  );
}

function ServerCabinetMesh({
  facing,
  activeTaskStatus,
}: {
  facing?: CampusFacing;
  activeTaskStatus: TaskStatus | 'IDLE';
}) {
  const ledRef = useRef<THREE.MeshStandardMaterial>(null);
  const ageRef = useRef(0);
  const rotY = chairYawFromFacing(facing);

  useFrame((_, delta) => {
    ageRef.current += Math.min(delta, 0.05);
    const mat = ledRef.current;
    if (!mat) return;

    const t = ageRef.current;
    if (activeTaskStatus === 'IN_PROGRESS') {
      const pulse = 0.9 + Math.sin(t * 7.5) * 0.7;
      mat.color.set('#34d399');
      mat.emissive.set('#10b981');
      mat.emissiveIntensity = pulse;
    } else if (activeTaskStatus === 'FAILED') {
      const blink = Math.sin(t * 10) > 0 ? 1.8 : 0.2;
      mat.color.set('#f43f5e');
      mat.emissive.set('#e11d48');
      mat.emissiveIntensity = blink;
    } else if (activeTaskStatus === 'REVIEW_READY') {
      mat.color.set('#fbbf24');
      mat.emissive.set('#f59e0b');
      mat.emissiveIntensity = 1.1;
    } else {
      mat.color.set('#38bdf8');
      mat.emissive.set('#0284c7');
      mat.emissiveIntensity = 0.65;
    }
  });

  return (
    <group rotation={[0, rotY, 0]}>
      <RoundedBox args={[0.84, 1.86, 0.78]} radius={0.03} position={[0, 0.93, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#0f172a" roughness={0.38} metalness={0.55} />
      </RoundedBox>
      {/* Pintu kaca depan */}
      <mesh position={[0, 0.95, 0.395]}>
        <boxGeometry args={[0.72, 1.68, 0.02]} />
        <meshPhysicalMaterial
          color="#38bdf8"
          transparent
          opacity={0.18}
          roughness={0.1}
        />
      </mesh>
      {/* Strip LED status reaktif */}
      {[0.45, 0.78, 1.12, 1.45].map((ly, idx) => (
        <mesh key={idx} position={[0, ly, 0.41]}>
          <boxGeometry args={[0.56, 0.05, 0.02]} />
          <meshStandardMaterial
            ref={idx === 0 ? ledRef : undefined}
            color={
              activeTaskStatus === 'IN_PROGRESS'
                ? '#34d399'
                : activeTaskStatus === 'FAILED'
                  ? '#f43f5e'
                  : '#38bdf8'
            }
            emissive={
              activeTaskStatus === 'IN_PROGRESS'
                ? '#10b981'
                : activeTaskStatus === 'FAILED'
                  ? '#e11d48'
                  : '#0284c7'
            }
            emissiveIntensity={1.0}
          />
        </mesh>
      ))}
    </group>
  );
}

function SofaMesh({
  facing,
  accentColor = '#7c2d12',
}: {
  facing?: CampusFacing;
  accentColor?: string;
}) {
  const rotY = chairYawFromFacing(facing);
  return (
    <group position={[0.5, 0, 0]} rotation={[0, rotY, 0]}>
      <RoundedBox args={[1.92, 0.32, 0.84]} radius={0.08} position={[0, 0.24, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={accentColor} roughness={0.78} />
      </RoundedBox>
      <RoundedBox args={[1.92, 0.48, 0.22]} radius={0.07} position={[0, 0.56, -0.3]} castShadow>
        <meshStandardMaterial color={accentColor} roughness={0.8} />
      </RoundedBox>
      <RoundedBox args={[0.2, 0.34, 0.8]} radius={0.06} position={[-0.86, 0.46, 0]} castShadow>
        <meshStandardMaterial color={accentColor} roughness={0.78} />
      </RoundedBox>
      <RoundedBox args={[0.2, 0.34, 0.8]} radius={0.06} position={[0.86, 0.46, 0]} castShadow>
        <meshStandardMaterial color={accentColor} roughness={0.78} />
      </RoundedBox>
    </group>
  );
}

function ArmchairMesh({
  facing,
  accentColor = '#475569',
}: {
  facing?: CampusFacing;
  accentColor?: string;
}) {
  const rotY = chairYawFromFacing(facing);
  return (
    <group rotation={[0, rotY, 0]}>
      <RoundedBox args={[0.82, 0.3, 0.78]} radius={0.07} position={[0, 0.23, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={accentColor} roughness={0.72} />
      </RoundedBox>
      <RoundedBox args={[0.82, 0.46, 0.2]} radius={0.06} position={[0, 0.52, -0.28]} castShadow>
        <meshStandardMaterial color={accentColor} roughness={0.75} />
      </RoundedBox>
      <RoundedBox args={[0.15, 0.3, 0.74]} radius={0.05} position={[-0.34, 0.42, 0]} castShadow>
        <meshStandardMaterial color={accentColor} roughness={0.75} />
      </RoundedBox>
      <RoundedBox args={[0.15, 0.3, 0.74]} radius={0.05} position={[0.34, 0.42, 0]} castShadow>
        <meshStandardMaterial color={accentColor} roughness={0.75} />
      </RoundedBox>
    </group>
  );
}

function CampusFurnitureItemMesh({
  item,
  activeTaskStatus,
}: {
  item: CampusFurnitureItem;
  activeTaskStatus: TaskStatus | 'IDLE';
}) {
  const [x, z] = campusTileToWorld(item.col, item.row);

  return (
    <group position={[x, 0, z]}>
      {item.kind === 'workstation' ? (
        <WorkstationMesh facing={item.facing} />
      ) : null}

      {item.kind === 'desk_pedestal' ? (
        <group rotation={[0, item.facing === 'north' ? Math.PI : 0, 0]}>
          {/* Kabinet laci penghubung pulau meja + sekat akustik penyambung */}
          <RoundedBox args={[0.62, 0.68, 0.66]} radius={0.025} position={[0, 0.36, 0.03]} castShadow receiveShadow>
            <meshStandardMaterial color="#3b2317" roughness={0.48} />
          </RoundedBox>
          <RoundedBox args={[0.72, 0.07, 0.82]} radius={0.02} position={[0, 0.72, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#4a2e1f" roughness={0.42} />
          </RoundedBox>
          <RoundedBox args={[0.72, 0.44, 0.05]} radius={0.02} position={[0, 0.94, -0.37]} castShadow>
            <meshStandardMaterial color="#334155" roughness={0.85} />
          </RoundedBox>
        </group>
      ) : null}

      {item.kind === 'exec_desk' ? (
        <ExecDeskMesh facing={item.facing} />
      ) : null}

      {item.kind === 'reception_desk' ? (
        <ReceptionDeskMesh facing={item.facing} />
      ) : null}

      {item.kind === 'pool_table' ? <PoolTableMesh /> : null}

      {item.kind === 'security_console' ? (
        <SecurityConsoleMesh facing={item.facing} />
      ) : null}

      {item.kind === 'conference_table' ? <ConferenceTableMesh /> : null}

      {item.kind === 'server_cabinet' ? (
        <ServerCabinetMesh
          facing={item.facing}
          activeTaskStatus={activeTaskStatus}
        />
      ) : null}

      {item.kind === 'plush_sofa' ? (
        <SofaMesh facing={item.facing} accentColor={item.accentColor} />
      ) : null}

      {item.kind === 'armchair' ? (
        <ArmchairMesh facing={item.facing} accentColor={item.accentColor} />
      ) : null}

      {item.kind === 'beanbag_lounge' ? (
        <group rotation={[0, chairYawFromFacing(item.facing), 0]}>
          <mesh position={[0, 0.24, 0]} scale={[1.1, 0.72, 1.1]} castShadow receiveShadow>
            <sphereGeometry args={[0.42, 16, 12]} />
            <meshStandardMaterial
              color={item.accentColor ?? '#d97706'}
              roughness={0.85}
            />
          </mesh>
        </group>
      ) : null}

      {item.kind === 'coffee_table' ? (
        <group>
          <mesh position={[0, 0.38, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.44, 0.44, 0.06, 20]} />
            <meshStandardMaterial color="#5c3a21" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.19, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.14, 0.38, 12]} />
            <meshStandardMaterial color="#18181b" metalness={0.6} roughness={0.35} />
          </mesh>
        </group>
      ) : null}

      {item.kind === 'pantry_counter' ? (
        <group rotation={[0, chairYawFromFacing(item.facing), 0]}>
          <RoundedBox args={[0.98, 0.84, 0.72]} radius={0.03} position={[0, 0.42, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#475569" roughness={0.55} />
          </RoundedBox>
          <RoundedBox args={[1.0, 0.07, 0.76]} radius={0.02} position={[0, 0.87, 0]} castShadow>
            <meshStandardMaterial color="#f8fafc" roughness={0.22} />
          </RoundedBox>
        </group>
      ) : null}

      {item.kind === 'espresso_bar' ? (
        <group rotation={[0, chairYawFromFacing(item.facing), 0]}>
          <RoundedBox args={[0.96, 0.84, 0.72]} radius={0.03} position={[0, 0.42, 0]} castShadow>
            <meshStandardMaterial color="#4a2e1f" roughness={0.5} />
          </RoundedBox>
          <RoundedBox args={[0.98, 0.07, 0.74]} radius={0.02} position={[0, 0.87, 0]}>
            <meshStandardMaterial color="#e2e8f0" roughness={0.25} />
          </RoundedBox>
          <RoundedBox args={[0.46, 0.44, 0.34]} radius={0.03} position={[0, 1.12, -0.08]} castShadow>
            <meshStandardMaterial color="#18181b" metalness={0.75} roughness={0.25} />
          </RoundedBox>
        </group>
      ) : null}

      {item.kind === 'mini_fridge' ? (
        <group rotation={[0, chairYawFromFacing(item.facing), 0]}>
          <RoundedBox args={[0.72, 1.48, 0.68]} radius={0.04} position={[0, 0.74, 0]} castShadow>
            <meshStandardMaterial color="#cbd5e1" metalness={0.5} roughness={0.28} />
          </RoundedBox>
          <mesh position={[0.26, 0.96, 0.355]}>
            <boxGeometry args={[0.035, 0.32, 0.03]} />
            <meshStandardMaterial color="#334155" metalness={0.7} />
          </mesh>
        </group>
      ) : null}

      {item.kind === 'water_dispenser' ? (
        <group rotation={[0, chairYawFromFacing(item.facing), 0]}>
          <RoundedBox args={[0.46, 0.92, 0.46]} radius={0.03} position={[0, 0.46, 0]} castShadow>
            <meshStandardMaterial color="#e2e8f0" roughness={0.35} />
          </RoundedBox>
          <mesh position={[0, 1.15, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.16, 0.42, 12]} />
            <meshPhysicalMaterial color="#38bdf8" transparent opacity={0.55} roughness={0.1} />
          </mesh>
        </group>
      ) : null}

      {item.kind === 'wall_screen' ? (
        <group rotation={[0, chairYawFromFacing(item.facing), 0]}>
          <group position={[0.5, 1.42, -0.25]}>
            <RoundedBox args={[1.85, 0.95, 0.07]} radius={0.02} castShadow>
              <meshStandardMaterial color="#09090b" metalness={0.5} roughness={0.3} />
            </RoundedBox>
            <mesh position={[0, 0, 0.04]}>
              <planeGeometry args={[1.72, 0.84]} />
              <meshStandardMaterial
                color="#0c4a6e"
                emissive="#0ea5e9"
                emissiveIntensity={0.8}
                roughness={0.25}
              />
            </mesh>
          </group>
        </group>
      ) : null}

      {item.kind === 'whiteboard' ? (
        <group rotation={[0, chairYawFromFacing(item.facing), 0]}>
          <mesh position={[0, 0.55, 0]}>
            <boxGeometry args={[0.88, 1.1, 0.08]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.5} roughness={0.35} />
          </mesh>
          <mesh position={[0, 1.25, 0.02]} castShadow>
            <boxGeometry args={[0.92, 0.68, 0.06]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.2} />
          </mesh>
        </group>
      ) : null}

      {item.kind === 'bookcase' ? (
        <group rotation={[0, chairYawFromFacing(item.facing), 0]}>
          <RoundedBox args={[0.86, 1.46, 0.42]} radius={0.025} position={[0, 0.73, -0.18]} castShadow>
            <meshStandardMaterial color="#4a2e1f" roughness={0.55} />
          </RoundedBox>
          {[0.38, 0.76, 1.14].map((sy, idx) => (
            <mesh key={idx} position={[0, sy, -0.02]}>
              <boxGeometry args={[0.74, 0.14, 0.16]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? '#0284c7' : '#d97706'}
                roughness={0.65}
              />
            </mesh>
          ))}
        </group>
      ) : null}

      {item.kind === 'floor_lamp' ? (
        <group>
          <mesh position={[0, 0.04, 0]}>
            <cylinderGeometry args={[0.2, 0.22, 0.06, 12]} />
            <meshStandardMaterial color="#18181b" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.9, 0]} castShadow>
            <cylinderGeometry args={[0.025, 0.03, 1.72, 8]} />
            <meshStandardMaterial color="#18181b" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0, 1.78, 0]}>
            <cylinderGeometry args={[0.18, 0.26, 0.3, 14]} />
            <meshStandardMaterial
              color="#fef3c7"
              emissive="#fbbf24"
              emissiveIntensity={1.4}
              roughness={0.4}
            />
          </mesh>
        </group>
      ) : null}

      {item.kind === 'indoor_plant' ? (
        <group>
          <mesh position={[0, 0.22, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.17, 0.44, 12]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.62, 0]} castShadow>
            <dodecahedronGeometry args={[0.3, 0]} />
            <meshStandardMaterial color="#15803d" roughness={0.82} />
          </mesh>
          <mesh position={[0.14, 0.78, 0.08]} castShadow>
            <dodecahedronGeometry args={[0.18, 0]} />
            <meshStandardMaterial color="#22c55e" roughness={0.82} />
          </mesh>
        </group>
      ) : null}

      {item.kind === 'area_rug' ? (
        <RoundedBox
          args={[2.45, 0.025, 1.65]}
          radius={0.01}
          position={[0.5, 0.014, 0]}
          receiveShadow
        >
          <meshStandardMaterial
            color={item.accentColor ?? '#334155'}
            roughness={0.94}
          />
        </RoundedBox>
      ) : null}
    </group>
  );
}

/**
 * Seluruh furnitur arsitektur premium 1-lantai Campus (Meja Billiard, Workstation,
 * Receptionist, Server Rack Reaktif, Conference Table, Lounge & Pantry).
 */
export function CampusPremiumFurniture({
  activeTaskStatus = 'IDLE',
}: CampusPremiumFurnitureProps) {
  return (
    <group>
      {CAMPUS_FURNITURE.map((item) => (
        <CampusFurnitureItemMesh
          key={item.id}
          item={item}
          activeTaskStatus={activeTaskStatus}
        />
      ))}
    </group>
  );
}
