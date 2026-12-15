'use client';

import type { TaskStatus } from '@office/contracts';
import { useState } from 'react';
import type { FloorNumber } from '@/features/office-game/config/npcRoster.config';
import {
  FLOOR_FURNITURE,
  type FurniturePlacement,
} from '@/features/office-game/config/officeMap.config';
import { CustomGlbModel } from './CustomGlbModel';
import { CUSTOM_FURNITURE_GLB } from './customModels.config';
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

  const renderVoxel = () => {
    switch (item.kind) {
    case 'desk_monitor':
      return (
        <group position={[x, 0, z]}>
          {/* Meja kayu */}
          <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.88, 0.08, 0.62]} />
            <meshStandardMaterial color="#854d0e" roughness={0.75} />
          </mesh>
          {/* Kaki meja */}
          <mesh position={[-0.36, 0.22, -0.22]} castShadow>
            <boxGeometry args={[0.07, 0.44, 0.07]} />
            <meshStandardMaterial color="#334155" roughness={0.6} />
          </mesh>
          <mesh position={[0.36, 0.22, -0.22]} castShadow>
            <boxGeometry args={[0.07, 0.44, 0.07]} />
            <meshStandardMaterial color="#334155" roughness={0.6} />
          </mesh>
          <mesh position={[-0.36, 0.22, 0.22]} castShadow>
            <boxGeometry args={[0.07, 0.44, 0.07]} />
            <meshStandardMaterial color="#334155" roughness={0.6} />
          </mesh>
          <mesh position={[0.36, 0.22, 0.22]} castShadow>
            <boxGeometry args={[0.07, 0.44, 0.07]} />
            <meshStandardMaterial color="#334155" roughness={0.6} />
          </mesh>
          {/* Stand & Layar Monitor menyala */}
          <mesh position={[0, 0.56, -0.1]}>
            <boxGeometry args={[0.1, 0.16, 0.08]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          <mesh position={[0, 0.72, -0.1]} castShadow>
            <boxGeometry args={[0.56, 0.34, 0.06]} />
            <meshStandardMaterial color="#0f172a" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.72, -0.065]}>
            <planeGeometry args={[0.48, 0.26]} />
            <meshStandardMaterial
              color="#38bdf8"
              emissive="#0284c7"
              emissiveIntensity={0.85}
            />
          </mesh>
          {/* Keyboard */}
          <mesh position={[0, 0.49, 0.14]}>
            <boxGeometry args={[0.36, 0.03, 0.14]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          {/* Kursi Kantor 3D ergonomis tepat di depan meja (tile duduk karakter) */}
          <group position={[0, 0, 0.88]}>
            {/* Kaki & roda kursi */}
            <mesh position={[0, 0.14, 0]}>
              <cylinderGeometry args={[0.04, 0.05, 0.26, 8]} />
              <meshStandardMaterial color="#334155" metalness={0.4} />
            </mesh>
            <mesh position={[0, 0.03, 0]}>
              <cylinderGeometry args={[0.24, 0.24, 0.05, 8]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
            {/* Dudukan kursi */}
            <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.42, 0.07, 0.42]} />
              <meshStandardMaterial color="#0f172a" roughness={0.75} />
            </mesh>
            {/* Sandaran punggung (di belakang karakter, sisi +Z) */}
            <mesh position={[0, 0.54, 0.18]} castShadow>
              <boxGeometry args={[0.4, 0.46, 0.07]} />
              <meshStandardMaterial color="#1e293b" roughness={0.7} />
            </mesh>
          </group>
        </group>
      );

    case 'server_rack':
      return (
        <group position={[x, 0, z]}>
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
        <group position={[x, 0, z]}>
          {/* Dudukan */}
          <mesh position={[0, 0.22, 0.06]} castShadow receiveShadow>
            <boxGeometry args={[0.9, 0.3, 0.66]} />
            <meshStandardMaterial color="#d97706" roughness={0.85} />
          </mesh>
          {/* Sandaran */}
          <mesh position={[0, 0.5, -0.22]} castShadow>
            <boxGeometry args={[0.9, 0.46, 0.18]} />
            <meshStandardMaterial color="#b45309" roughness={0.85} />
          </mesh>
          {/* Sandaran tangan */}
          <mesh position={[-0.4, 0.36, 0.04]} castShadow>
            <boxGeometry args={[0.12, 0.24, 0.66]} />
            <meshStandardMaterial color="#92400e" roughness={0.85} />
          </mesh>
          <mesh position={[0.4, 0.36, 0.04]} castShadow>
            <boxGeometry args={[0.12, 0.24, 0.66]} />
            <meshStandardMaterial color="#92400e" roughness={0.85} />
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
          {/* Pot terakota */}
          <mesh position={[0, 0.18, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.16, 0.36, 8]} />
            <meshStandardMaterial color="#c2410c" roughness={0.85} />
          </mesh>
          {/* Daun voxel bertingkat */}
          <mesh position={[0, 0.5, 0]} castShadow>
            <boxGeometry args={[0.44, 0.34, 0.44]} />
            <meshStandardMaterial color="#16a34a" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.76, 0]} castShadow>
            <boxGeometry args={[0.28, 0.24, 0.28]} />
            <meshStandardMaterial color="#22c55e" roughness={0.8} />
          </mesh>
        </group>
      );

    case 'meeting_table':
      return (
        <group position={[x, 0, z]}>
          <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.96, 0.08, 0.78]} />
            <meshStandardMaterial
              color="#64748b"
              roughness={0.5}
              metalness={0.15}
            />
          </mesh>
          <mesh position={[0, 0.23, 0]} castShadow>
            <boxGeometry args={[0.22, 0.46, 0.22]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
          {/* Kursi Rapat 3D di depan meja rapat */}
          <group position={[0, 0, 0.88]}>
            <mesh position={[0, 0.14, 0]}>
              <cylinderGeometry args={[0.04, 0.05, 0.26, 8]} />
              <meshStandardMaterial color="#475569" metalness={0.4} />
            </mesh>
            <mesh position={[0, 0.28, 0]} castShadow>
              <boxGeometry args={[0.38, 0.07, 0.38]} />
              <meshStandardMaterial color="#334155" roughness={0.75} />
            </mesh>
            <mesh position={[0, 0.52, 0.16]} castShadow>
              <boxGeometry args={[0.36, 0.42, 0.06]} />
              <meshStandardMaterial color="#475569" roughness={0.7} />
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
        <group position={[x, 0, z]}>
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
          <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.42, 0.42, 0.07, 12]} />
            <meshStandardMaterial color="#fef3c7" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.24, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.08, 0.48, 8]} />
            <meshStandardMaterial color="#475569" metalness={0.35} />
          </mesh>
          {/* Cangkir kopi mini */}
          <mesh position={[0.12, 0.57, 0.06]}>
            <cylinderGeometry args={[0.06, 0.05, 0.11, 8]} />
            <meshStandardMaterial color="#f59e0b" />
          </mesh>
          {/* 2 Kursi Kafe 3D di samping kiri & kanan meja */}
          {[-0.68, 0.68].map((cx, idx) => (
            <group key={idx} position={[cx, 0, 0]}>
              <mesh position={[0, 0.15, 0]}>
                <cylinderGeometry args={[0.035, 0.045, 0.3, 8]} />
                <meshStandardMaterial color="#475569" />
              </mesh>
              <mesh position={[0, 0.31, 0]} castShadow>
                <cylinderGeometry args={[0.19, 0.19, 0.06, 10]} />
                <meshStandardMaterial color="#d97706" roughness={0.75} />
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

      default:
        return null;
    }
  };

  if (customGlb && item.kind !== 'stairs_up' && item.kind !== 'stairs_down') {
    return (
      <group position={[x, 0, z]}>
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
