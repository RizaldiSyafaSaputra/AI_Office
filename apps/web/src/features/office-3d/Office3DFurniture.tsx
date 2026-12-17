'use client';

import type { TaskStatus } from '@office/contracts';
import { useState } from 'react';
import type { FloorNumber } from '@/features/office-game/config/npcRoster.config';
import {
  FLOOR_FURNITURE,
  type FurniturePlacement,
} from '@/features/office-game/config/officeMap.config';
import { CustomGlbModel } from './CustomGlbModel';
import { CUSTOM_FURNITURE_GLB, KENNEY_PARTS } from './customModels.config';
import { tileToWorld } from './Office3DFloorPlane';

export interface Office3DFurnitureProps {
  floor: FloorNumber;
  activeTaskStatus?: TaskStatus | 'IDLE';
  onStairClick: (targetFloor: FloorNumber) => void;
}

function getServerLedColor(status: TaskStatus | 'IDLE'): string {
  if (status === 'FAILED') return '#f43f5e';
  if (status === 'MERGED' || status === 'REVIEW_READY') return '#10b981';
  if (status === 'VERIFYING' || status === 'IN_PROGRESS') return '#f59e0b';
  return '#38bdf8';
}

/**
 * Otomatis mengarahkan bagian depan furnitur (rak buku, kabinet, sofa, server rack, dll.)
 * agar selalu menghadap KE DALAM RUANGAN / LORONG, bukan menghadap tembok!
 */
function getWallFacingRotationY(item: FurniturePlacement): number {
  if (item.facing === 'south') return 0;
  if (item.facing === 'north') return Math.PI;
  if (item.facing === 'east') return Math.PI / 2;
  if (item.facing === 'west') return -Math.PI / 2;

  if (item.row >= 14) return Math.PI; // Menempel dinding depan bawah -> hadap -Z (ke lorong dalam)
  if (item.col <= 1 && item.row > 1) return Math.PI / 2; // Menempel dinding kiri -> hadap +X (ke dalam)
  if (item.col >= 25 && item.row > 1) return -Math.PI / 2; // Menempel dinding kanan -> hadap -X (ke dalam)
  return 0; // Menempel dinding belakang atas atau di tengah -> hadap +Z (ke dalam)
}

function FurnitureItem3D({
  item,
  floor,
  ledColor,
  onStairClick,
}: {
  item: FurniturePlacement;
  floor: FloorNumber;
  ledColor: string;
  onStairClick: (targetFloor: FloorNumber) => void;
}) {
  const [x, z] = tileToWorld(item.col, item.row);
  const [hovered, setHovered] = useState(false);
  const customGlb = CUSTOM_FURNITURE_GLB[item.kind];
  const wallRotY = getWallFacingRotationY(item);

  const renderVoxel = () => {
    switch (item.kind) {
    case 'desk_monitor':
      return (
        <group
          position={[x, 0, z]}
          rotation={[0, item.facing === 'north' ? Math.PI : 0, 0]}
        >
          {/* Meja kayu oak terang modern (Cozy Studio) */}
          <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.92, 0.07, 0.64]} />
            <meshStandardMaterial color="#e2b987" roughness={0.68} />
          </mesh>
          {/* Partisi pendek tipis di belakang meja (seperti workstation modern) */}
          <mesh position={[0, 0.58, -0.3]}>
            <boxGeometry args={[0.9, 0.24, 0.03]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.75} />
          </mesh>
          {/* Kaki meja putih bersih */}
          <mesh position={[-0.38, 0.22, -0.22]} castShadow>
            <boxGeometry args={[0.06, 0.44, 0.06]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.5} />
          </mesh>
          <mesh position={[0.38, 0.22, -0.22]} castShadow>
            <boxGeometry args={[0.06, 0.44, 0.06]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.5} />
          </mesh>
          <mesh position={[-0.38, 0.22, 0.22]} castShadow>
            <boxGeometry args={[0.06, 0.44, 0.06]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.5} />
          </mesh>
          <mesh position={[0.38, 0.22, 0.22]} castShadow>
            <boxGeometry args={[0.06, 0.44, 0.06]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.5} />
          </mesh>
          {/* Stand & Layar Monitor modern */}
          <mesh position={[0, 0.56, -0.1]}>
            <boxGeometry args={[0.09, 0.16, 0.07]} />
            <meshStandardMaterial color="#18181b" />
          </mesh>
          <mesh position={[0, 0.72, -0.1]} castShadow>
            <boxGeometry args={[0.56, 0.33, 0.045]} />
            <meshStandardMaterial color="#18181b" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.72, -0.072]}>
            <planeGeometry args={[0.5, 0.27]} />
            <meshStandardMaterial
              color="#334155"
              emissive="#0ea5e9"
              emissiveIntensity={0.38}
            />
          </mesh>
          {/* Keyboard putih/abu tipis */}
          <mesh position={[0, 0.485, 0.14]}>
            <boxGeometry args={[0.34, 0.025, 0.13]} />
            <meshStandardMaterial color="#e2e8f0" />
          </mesh>
          {/* Kursi Kantor 3D putih ergonomis (seperti referensi Innovatto Office!) */}
          <group position={[0, 0, 0.88]}>
            <mesh position={[0, 0.14, 0]}>
              <cylinderGeometry args={[0.038, 0.048, 0.26, 8]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.35} />
            </mesh>
            <mesh position={[0, 0.03, 0]}>
              <cylinderGeometry args={[0.23, 0.23, 0.045, 8]} />
              <meshStandardMaterial color="#475569" />
            </mesh>
            <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.42, 0.07, 0.42]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.65} />
            </mesh>
            <mesh position={[0, 0.54, 0.18]} castShadow>
              <boxGeometry args={[0.4, 0.45, 0.065]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.65} />
            </mesh>
          </group>
        </group>
      );

    case 'server_rack':
      return (
        <group position={[x, 0, z]} rotation={[0, wallRotY, 0]}>
          <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.76, 1.44, 0.72]} />
            <meshStandardMaterial
              color="#0f172a"
              roughness={0.45}
              metalness={0.35}
            />
          </mesh>
          {/* Slot rak + 3 lampu LED reaktif */}
          {[0.38, 0.74, 1.1].map((yPos, idx) => (
            <group key={idx} position={[0, yPos, 0.365]}>
              <mesh>
                <boxGeometry args={[0.62, 0.2, 0.02]} />
                <meshStandardMaterial color="#1e293b" />
              </mesh>
              <mesh position={[0.2, 0, 0.015]}>
                <boxGeometry args={[0.08, 0.06, 0.02]} />
                <meshStandardMaterial
                  color={ledColor}
                  emissive={ledColor}
                  emissiveIntensity={1.6}
                />
              </mesh>
            </group>
          ))}
        </group>
      );

    case 'sofa':
      return (
        <group position={[x, 0, z]} rotation={[0, wallRotY, 0]}>
          <mesh position={[0, 0.22, 0.06]} castShadow receiveShadow>
            <boxGeometry args={[0.9, 0.3, 0.66]} />
            <meshStandardMaterial color="#d6a77a" roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.5, -0.22]} castShadow>
            <boxGeometry args={[0.9, 0.46, 0.18]} />
            <meshStandardMaterial color="#c08e5f" roughness={0.88} />
          </mesh>
          <mesh position={[-0.4, 0.36, 0.04]} castShadow>
            <boxGeometry args={[0.12, 0.24, 0.66]} />
            <meshStandardMaterial color="#b07d4f" roughness={0.88} />
          </mesh>
          <mesh position={[0.4, 0.36, 0.04]} castShadow>
            <boxGeometry args={[0.12, 0.24, 0.66]} />
            <meshStandardMaterial color="#b07d4f" roughness={0.88} />
          </mesh>
        </group>
      );

    case 'coffee_machine':
      return (
        <group position={[x, 0, z]}>
          <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.76, 0.7, 0.62]} />
            <meshStandardMaterial color="#475569" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.92, -0.05]} castShadow>
            <boxGeometry args={[0.46, 0.44, 0.38]} />
            <meshStandardMaterial
              color="#cbd5e1"
              roughness={0.35}
              metalness={0.4}
            />
          </mesh>
          <mesh position={[0, 0.88, 0.15]}>
            <boxGeometry args={[0.16, 0.14, 0.04]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          <mesh position={[0.14, 1.05, 0.15]}>
            <boxGeometry args={[0.06, 0.06, 0.02]} />
            <meshStandardMaterial
              color="#22c55e"
              emissive="#22c55e"
              emissiveIntensity={1.4}
            />
          </mesh>
        </group>
      );

    case 'plant':
      return (
        <group position={[x, 0, z]}>
          {/* Pot keramik putih minimalis modern */}
          <mesh position={[0, 0.18, 0]} castShadow>
            <cylinderGeometry args={[0.23, 0.17, 0.36, 10]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.55} />
          </mesh>
          {/* Daun low-poly segar bertingkat */}
          <mesh position={[0, 0.52, 0]} castShadow>
            <dodecahedronGeometry args={[0.3, 0]} />
            <meshStandardMaterial color="#4ade80" roughness={0.78} />
          </mesh>
          <mesh position={[0, 0.78, 0]} castShadow>
            <dodecahedronGeometry args={[0.2, 0]} />
            <meshStandardMaterial color="#22c55e" roughness={0.78} />
          </mesh>
        </group>
      );

    case 'meeting_table':
      return (
        <group position={[x, 0, z]}>
          {/* Meja rapat kayu oak terang + kursi putih */}
          <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.96, 0.08, 0.78]} />
            <meshStandardMaterial color="#e2b987" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.23, 0]} castShadow>
            <boxGeometry args={[0.18, 0.46, 0.18]} />
            <meshStandardMaterial color="#f1f5f9" />
          </mesh>
          <group position={[0, 0, 0.88]}>
            <mesh position={[0, 0.14, 0]}>
              <cylinderGeometry args={[0.038, 0.048, 0.26, 8]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.35} />
            </mesh>
            <mesh position={[0, 0.28, 0]} castShadow>
              <boxGeometry args={[0.38, 0.07, 0.38]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.65} />
            </mesh>
            <mesh position={[0, 0.52, 0.16]} castShadow>
              <boxGeometry args={[0.36, 0.42, 0.06]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.65} />
            </mesh>
          </group>
        </group>
      );

    case 'whiteboard':
      return (
        <group position={[x, 0, z]}>
          <mesh position={[-0.36, 0.58, -0.15]} castShadow>
            <boxGeometry args={[0.06, 1.16, 0.06]} />
            <meshStandardMaterial color="#475569" />
          </mesh>
          <mesh position={[0.36, 0.58, -0.15]} castShadow>
            <boxGeometry args={[0.06, 1.16, 0.06]} />
            <meshStandardMaterial color="#475569" />
          </mesh>
          <mesh position={[0, 0.86, -0.14]} castShadow>
            <boxGeometry args={[0.88, 0.62, 0.06]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.4} />
          </mesh>
          <mesh position={[-0.14, 0.94, -0.105]}>
            <boxGeometry args={[0.38, 0.05, 0.01]} />
            <meshStandardMaterial color="#38bdf8" />
          </mesh>
          <mesh position={[0.08, 0.8, -0.105]}>
            <boxGeometry args={[0.42, 0.05, 0.01]} />
            <meshStandardMaterial color="#f59e0b" />
          </mesh>
        </group>
      );

    case 'bookshelf':
      return (
        <group position={[x, 0, z]} rotation={[0, wallRotY, 0]}>
          <mesh position={[0, 0.65, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.84, 1.3, 0.42]} />
            <meshStandardMaterial color="#78350f" roughness={0.8} />
          </mesh>
          {/* Baris buku berwarna */}
          {[0.34, 0.72, 1.06].map((yPos, idx) => (
            <group key={idx} position={[0, yPos, 0.16]}>
              <mesh position={[-0.22, 0, 0]}>
                <boxGeometry args={[0.14, 0.22, 0.14]} />
                <meshStandardMaterial color="#38bdf8" />
              </mesh>
              <mesh position={[-0.04, 0, 0]}>
                <boxGeometry args={[0.14, 0.24, 0.14]} />
                <meshStandardMaterial color="#f43f5e" />
              </mesh>
              <mesh position={[0.16, 0, 0]}>
                <boxGeometry args={[0.16, 0.2, 0.14]} />
                <meshStandardMaterial color="#fbbf24" />
              </mesh>
            </group>
          ))}
        </group>
      );

    case 'stairs_up':
    case 'stairs_down': {
      const isUp = item.kind === 'stairs_up';
      const targetFloor = isUp
        ? (Math.min(3, floor + 1) as FloorNumber)
        : (Math.max(1, floor - 1) as FloorNumber);
      const canClick = targetFloor !== floor;
      const accent = isUp ? '#38bdf8' : '#fbbf24';

      return (
        <group
          position={[x, 0, z]}
          onClick={(e) => {
            if (!canClick) return;
            e.stopPropagation();
            onStairClick(targetFloor);
          }}
          onPointerOver={(e) => {
            if (!canClick) return;
            e.stopPropagation();
            setHovered(true);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            setHovered(false);
            document.body.style.cursor = 'auto';
          }}
        >
          {/* 4 Anak Tangga 3D bertingkat */}
          {[0, 1, 2, 3].map((step) => {
            const h = 0.18 + step * 0.2;
            const zOff = 0.34 - step * 0.22;
            return (
              <mesh
                key={step}
                position={[0, h / 2, zOff]}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[0.88, h, 0.22]} />
                <meshStandardMaterial
                  color={hovered ? '#475569' : '#334155'}
                  roughness={0.65}
                />
              </mesh>
            );
          })}
          {/* Strip neon penanda naik/turun */}
          <mesh position={[0, 0.92, -0.32]}>
            <boxGeometry args={[0.62, 0.08, 0.08]} />
            <meshStandardMaterial
              color={accent}
              emissive={accent}
              emissiveIntensity={hovered ? 1.8 : 0.9}
            />
          </mesh>
        </group>
      );
    }

    case 'arcade_machine':
      return (
        <group position={[x, 0, z]}>
          <mesh position={[0, 0.68, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.72, 1.36, 0.62]} />
            <meshStandardMaterial color="#312e81" roughness={0.45} />
          </mesh>
          {/* Layar neon arcade */}
          <mesh position={[0, 0.88, 0.32]}>
            <planeGeometry args={[0.52, 0.42]} />
            <meshStandardMaterial
              color="#e879f9"
              emissive="#c026d3"
              emissiveIntensity={1.1}
            />
          </mesh>
          {/* Panel kontrol joystick */}
          <mesh position={[0, 0.56, 0.34]} rotation={[0.25, 0, 0]}>
            <boxGeometry args={[0.64, 0.1, 0.22]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
        </group>
      );

    case 'beanbag':
      return (
        <group position={[x, 0, z]}>
          <mesh position={[0, 0.22, 0]} scale={[1.1, 0.65, 1.1]} castShadow>
            <dodecahedronGeometry args={[0.36, 0]} />
            <meshStandardMaterial color="#ec4899" roughness={0.9} />
          </mesh>
        </group>
      );

    case 'park_bench':
      return (
        <group position={[x, 0, z]}>
          <mesh position={[0, 0.3, 0.06]} castShadow receiveShadow>
            <boxGeometry args={[0.92, 0.09, 0.42]} />
            <meshStandardMaterial color="#a16207" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.54, -0.16]} castShadow>
            <boxGeometry args={[0.92, 0.3, 0.08]} />
            <meshStandardMaterial color="#854d0e" roughness={0.85} />
          </mesh>
          <mesh position={[-0.36, 0.15, 0]} castShadow>
            <boxGeometry args={[0.08, 0.3, 0.42]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          <mesh position={[0.36, 0.15, 0]} castShadow>
            <boxGeometry args={[0.08, 0.3, 0.42]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
        </group>
      );

    case 'cafe_table':
      return (
        <group position={[x, 0, z]}>
          {/* Meja diskusi/kafe bundar kayu oak terang + bangku stool putih (seperti referensi!) */}
          <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.46, 0.46, 0.07, 14]} />
            <meshStandardMaterial color="#e2b987" roughness={0.62} />
          </mesh>
          <mesh position={[0, 0.24, 0]} castShadow>
            <cylinderGeometry args={[0.055, 0.075, 0.48, 8]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.25} />
          </mesh>
          <mesh position={[0.12, 0.57, 0.06]}>
            <cylinderGeometry args={[0.055, 0.045, 0.11, 8]} />
            <meshStandardMaterial color="#f59e0b" />
          </mesh>
          {[-0.68, 0.68].map((cx, idx) => (
            <group key={idx} position={[cx, 0, 0]}>
              <mesh position={[0, 0.15, 0]}>
                <cylinderGeometry args={[0.032, 0.042, 0.3, 8]} />
                <meshStandardMaterial color="#94a3b8" />
              </mesh>
              <mesh position={[0, 0.31, 0]} castShadow>
                <cylinderGeometry args={[0.2, 0.2, 0.065, 12]} />
                <meshStandardMaterial color="#f8fafc" roughness={0.6} />
              </mesh>
            </group>
          ))}
        </group>
      );

      case 'easel':
        return (
          <group position={[x, 0, z]}>
            <mesh position={[0, 0.55, 0]} rotation={[-0.18, 0, 0]} castShadow>
              <boxGeometry args={[0.1, 1.15, 0.08]} />
              <meshStandardMaterial color="#92400e" />
            </mesh>
            <mesh position={[0, 0.78, 0.08]} rotation={[-0.18, 0, 0]} castShadow>
              <boxGeometry args={[0.64, 0.56, 0.05]} />
              <meshStandardMaterial color="#fdf2f8" roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.78, 0.115]} rotation={[-0.18, 0, 0]}>
              <planeGeometry args={[0.48, 0.38]} />
              <meshStandardMaterial color="#f472b6" />
            </mesh>
          </group>
        );

      case 'floor_lamp':
        return (
          <group position={[x, 0, z]}>
            {/* Alas & tiang lampu berdiri cozy (seperti referensi Gambar 4) */}
            <mesh position={[0, 0.03, 0]}>
              <cylinderGeometry args={[0.2, 0.22, 0.06, 12]} />
              <meshStandardMaterial color="#334155" metalness={0.4} />
            </mesh>
            <mesh position={[0, 0.62, 0]} castShadow>
              <cylinderGeometry args={[0.03, 0.03, 1.16, 8]} />
              <meshStandardMaterial color="#475569" metalness={0.45} />
            </mesh>
            {/* Kap lampu kain menyala hangat */}
            <mesh position={[0, 1.24, 0]} castShadow>
              <cylinderGeometry args={[0.16, 0.24, 0.34, 12]} />
              <meshStandardMaterial
                color="#fef3c7"
                emissive="#fbbf24"
                emissiveIntensity={0.75}
                roughness={0.8}
              />
            </mesh>
          </group>
        );

      case 'rug':
        return (
          <group position={[x, 0.008, z]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[1.9, 1.5]} />
              <meshStandardMaterial color="#94a3b8" roughness={0.95} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
              <planeGeometry args={[1.65, 1.25]} />
              <meshStandardMaterial color="#cbd5e1" roughness={0.95} />
            </mesh>
          </group>
        );

      case 'cabinet':
        return (
          <group position={[x, 0, z]} rotation={[0, wallRotY, 0]}>
            <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.88, 0.84, 0.48]} />
              <meshStandardMaterial color="#d4a373" roughness={0.72} />
            </mesh>
            {/* 2 pintu laci & pegangan */}
            <mesh position={[-0.21, 0.42, 0.25]}>
              <boxGeometry args={[0.38, 0.72, 0.03]} />
              <meshStandardMaterial color="#e2b987" roughness={0.7} />
            </mesh>
            <mesh position={[0.21, 0.42, 0.25]}>
              <boxGeometry args={[0.38, 0.72, 0.03]} />
              <meshStandardMaterial color="#e2b987" roughness={0.7} />
            </mesh>
            <mesh position={[-0.06, 0.46, 0.275]}>
              <boxGeometry args={[0.03, 0.14, 0.03]} />
              <meshStandardMaterial color="#334155" />
            </mesh>
            <mesh position={[0.06, 0.46, 0.275]}>
              <boxGeometry args={[0.03, 0.14, 0.03]} />
              <meshStandardMaterial color="#334155" />
            </mesh>
          </group>
        );

      case 'water_cooler':
        return (
          <group position={[x, 0, z]}>
            <mesh position={[0, 0.42, 0]} castShadow>
              <boxGeometry args={[0.42, 0.84, 0.42]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.45} />
            </mesh>
            {/* Galon air biru jernih di atas */}
            <mesh position={[0, 1.04, 0]} castShadow>
              <cylinderGeometry args={[0.17, 0.17, 0.42, 12]} />
              <meshStandardMaterial
                color="#7dd3fc"
                transparent
                opacity={0.7}
                roughness={0.15}
              />
            </mesh>
          </group>
        );

      case 'tv_screen':
        return (
          <group position={[x, 0, z]}>
            <mesh position={[0, 0.45, -0.18]} castShadow>
              <boxGeometry args={[0.1, 0.9, 0.08]} />
              <meshStandardMaterial color="#334155" />
            </mesh>
            <mesh position={[0, 1.0, -0.14]} castShadow>
              <boxGeometry args={[1.3, 0.72, 0.06]} />
              <meshStandardMaterial color="#0f172a" roughness={0.35} />
            </mesh>
            <mesh position={[0, 1.0, -0.105]}>
              <planeGeometry args={[1.18, 0.6]} />
              <meshStandardMaterial
                color="#1e293b"
                emissive="#38bdf8"
                emissiveIntensity={0.45}
              />
            </mesh>
          </group>
        );

      case 'bar_counter':
        return (
          <group position={[x, 0, z]}>
            <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.98, 0.92, 0.56]} />
              <meshStandardMaterial color="#8d6e63" roughness={0.78} />
            </mesh>
            {/* Top table kayu oak terang */}
            <mesh position={[0, 0.95, 0]} castShadow>
              <boxGeometry args={[1.0, 0.08, 0.64]} />
              <meshStandardMaterial color="#e2b987" roughness={0.6} />
            </mesh>
          </group>
        );

      default:
        return null;
    }
  };

  // Komposit Kenney GLB untuk furnitur multi-bagian (Meja + Monitor + Kursi, Meeting, Cafe, Coffee, TV)
  if (item.kind === 'desk_monitor') {
    const deskRot = item.facing === 'north' ? Math.PI : 0;
    return (
      <group position={[x, 0, z]} rotation={[0, deskRot, 0]}>
        <CustomGlbModel entry={KENNEY_PARTS.desk} fallback={null} />
        <CustomGlbModel
          entry={KENNEY_PARTS.monitor}
          position={[0, 0, -0.1]}
          fallback={null}
        />
        <CustomGlbModel
          entry={KENNEY_PARTS.keyboard}
          position={[0, 0, 0.14]}
          fallback={null}
        />
        <CustomGlbModel
          entry={KENNEY_PARTS.chairDesk}
          position={[0, 0, 0.84]}
          fallback={null}
        />
      </group>
    );
  }

  if (item.kind === 'meeting_table') {
    return (
      <group position={[x, 0, z]}>
        <CustomGlbModel entry={KENNEY_PARTS.meetingTable} fallback={null} />
        <CustomGlbModel
          entry={KENNEY_PARTS.meetingChair}
          position={[0, 0, 0.84]}
          fallback={null}
        />
      </group>
    );
  }

  if (item.kind === 'cafe_table') {
    return (
      <group position={[x, 0, z]}>
        <CustomGlbModel entry={KENNEY_PARTS.cafeTable} fallback={null} />
        <CustomGlbModel
          entry={KENNEY_PARTS.cafeStool}
          position={[-0.68, 0, 0]}
          fallback={null}
        />
        <CustomGlbModel
          entry={KENNEY_PARTS.cafeStool}
          position={[0.68, 0, 0]}
          fallback={null}
        />
      </group>
    );
  }

  if (item.kind === 'coffee_machine') {
    return (
      <group position={[x, 0, z]} rotation={[0, wallRotY, 0]}>
        <CustomGlbModel entry={KENNEY_PARTS.coffeeBase} fallback={null} />
        <CustomGlbModel entry={KENNEY_PARTS.coffeeMachine} fallback={null} />
      </group>
    );
  }

  if (item.kind === 'tv_screen') {
    return (
      <group position={[x, 0, z]} rotation={[0, wallRotY, 0]}>
        <CustomGlbModel entry={KENNEY_PARTS.tvStand} fallback={null} />
        <CustomGlbModel entry={KENNEY_PARTS.tvScreen} fallback={null} />
      </group>
    );
  }

  if (customGlb && item.kind !== 'stairs_up' && item.kind !== 'stairs_down') {
    return (
      <group position={[x, 0, z]} rotation={[0, wallRotY, 0]}>
        <CustomGlbModel entry={customGlb} fallback={renderVoxel()} />
      </group>
    );
  }

  return renderVoxel();
}

export function Office3DFurniture({
  floor,
  activeTaskStatus = 'IDLE',
  onStairClick,
}: Office3DFurnitureProps) {
  const items = FLOOR_FURNITURE[floor];
  const ledColor = getServerLedColor(activeTaskStatus);

  return (
    <group>
      {items.map((item, index) => (
        <FurnitureItem3D
          key={`${floor}-${item.kind}-${item.col}-${item.row}-${index}`}
          item={item}
          floor={floor}
          ledColor={ledColor}
          onStairClick={onStairClick}
        />
      ))}
    </group>
  );
}
