'use client';

import type { AgentProfile, AgentVisualState } from '@office/contracts';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { FloorNumber } from '@/features/office-game/config/npcRoster.config';
import {
  buildWalkableCollisionGridForFloor,
  MAP_COLS,
  MAP_ROWS,
} from '@/features/office-game/config/officeMap.config';
import { tileToWorld } from './Office3DFloorPlane';

export interface VoxelCharacter3DProps {
  profile: AgentProfile;
  isCoreAgent: boolean;
  floor: FloorNumber;
  initialTile: { col: number; row: number };
  state?: AgentVisualState;
  bubbleText?: string;
  ambientEnabled: boolean;
  onSelect: (agentId: string) => void;
}

const STATE_DOT_HEX: Record<AgentVisualState, string> = {
  IDLE: '#94a3b8',
  WALKING: '#38bdf8',
  BRIEFING: '#60a5fa',
  WORKING: '#10b981',
  ERROR_FIXING: '#f43f5e',
  CELEBRATING: '#facc15',
};

function pickNearbyWalkableTile(
  grid: number[][],
  fromCol: number,
  fromRow: number,
): { col: number; row: number } {
  const candidates: Array<{ col: number; row: number }> = [];
  for (let dr = -3; dr <= 3; dr++) {
    for (let dc = -4; dc <= 4; dc++) {
      if (dr === 0 && dc === 0) continue;
      const c = fromCol + dc;
      const r = fromRow + dr;
      if (
        r > 0 &&
        r < MAP_ROWS - 1 &&
        c > 0 &&
        c < MAP_COLS - 1 &&
        grid[r]?.[c] === 0
      ) {
        candidates.push({ col: c, row: r });
      }
    }
  }
  if (candidates.length === 0) return { col: fromCol, row: fromRow };
  return candidates[Math.floor(Math.random() * candidates.length)]!;
}

function createNameplateTexture(
  emoji: string,
  displayName: string,
  dotColor: string,
  bubbleText?: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Optional speech bubble di atas nama
    if (bubbleText) {
      const trimmed =
        bubbleText.length > 28 ? `${bubbleText.slice(0, 26)}..` : bubbleText;
      ctx.font = 'bold 24px ui-sans-serif, system-ui, sans-serif';
      const bw = Math.min(480, ctx.measureText(trimmed).width + 44);
      const bx = (canvas.width - bw) / 2;
      const by = 14;
      const bh = 52;

      ctx.fillStyle = 'rgba(2, 6, 23, 0.94)';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = '#e0f2fe';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(trimmed, canvas.width / 2, by + bh / 2);
    }

    // Pill nama + emoji + status dot
    const label = `${emoji} ${displayName}`;
    ctx.font = 'bold 30px ui-monospace, SFMono-Regular, Menlo, monospace';
    const textW = ctx.measureText(label).width;
    const pillW = Math.min(460, textW + 68);
    const pillH = 58;
    const px = (canvas.width - pillW) / 2;
    const py = 96;

    ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
    ctx.beginPath();
    ctx.roundRect(px, py, pillW, pillH, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.85)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, px + 18, py + pillH / 2 + 1);

    // Status dot di sisi kanan pill
    ctx.fillStyle = dotColor;
    ctx.beginPath();
    ctx.arc(px + pillW - 22, py + pillH / 2, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Karakter 3D Low-Poly / Voxel (Phase 6B-1):
 * Memiliki kepala, rambut, mata, tubuh sesuai warna divisi, tangan & kaki beranimasi,
 * cincin lantai, dan label nama mengambang yang bisa diklik.
 */
export function VoxelCharacter3D({
  profile,
  isCoreAgent,
  floor,
  initialTile,
  state = 'IDLE',
  bubbleText,
  ambientEnabled,
  onSelect,
}: VoxelCharacter3DProps) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);
  const leftArmRef = useRef<THREE.Mesh>(null);
  const rightArmRef = useRef<THREE.Mesh>(null);

  const [hovered, setHovered] = useState(false);

  const nameplateTexture = useMemo(
    () =>
      createNameplateTexture(
        profile.avatarEmoji,
        profile.displayName,
        STATE_DOT_HEX[state],
        bubbleText,
      ),
    [profile.avatarEmoji, profile.displayName, state, bubbleText],
  );

  useEffect(() => {
    return () => {
      nameplateTexture.dispose();
    };
  }, [nameplateTexture]);

  const collisionGrid = useMemo(
    () => buildWalkableCollisionGridForFloor(floor),
    [floor],
  );

  const [startX, startZ] = useMemo(
    () => tileToWorld(initialTile.col, initialTile.row),
    [initialTile.col, initialTile.row],
  );

  // State gerak internal tanpa memicu React re-render per frame (60 FPS mulus)
  const motionRef = useRef({
    x: startX,
    z: startZ,
    tileCol: initialTile.col,
    tileRow: initialTile.row,
    targetX: startX,
    targetZ: startZ,
    waitTimer: 1.5 + Math.random() * 4.5,
    isMoving: false,
    yaw: Math.random() * Math.PI * 2,
    elapsed: Math.random() * Math.PI * 2,
  });

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const m = motionRef.current;
    m.elapsed += dt;
    const t = m.elapsed;

    if (ambientEnabled && state === 'IDLE') {
      const dx = m.targetX - m.x;
      const dz = m.targetZ - m.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.06) {
        m.isMoving = true;
        const speed = 1.65;
        const step = Math.min(dist, speed * dt);
        m.x += (dx / dist) * step;
        m.z += (dz / dist) * step;

        const desiredYaw = Math.atan2(dx, dz);
        let diff = desiredYaw - m.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        m.yaw += diff * Math.min(1, dt * 8);
      } else {
        m.isMoving = false;
        m.waitTimer -= dt;
        if (m.waitTimer <= 0) {
          const next = pickNearbyWalkableTile(
            collisionGrid,
            m.tileCol,
            m.tileRow,
          );
          m.tileCol = next.col;
          m.tileRow = next.row;
          const [nx, nz] = tileToWorld(next.col, next.row);
          m.targetX = nx;
          m.targetZ = nz;
          m.waitTimer = 3.5 + Math.random() * 5.0;
        }
      }
    } else {
      m.isMoving = false;
    }

    if (rootRef.current) {
      rootRef.current.position.set(m.x, 0, m.z);
      rootRef.current.rotation.y = m.yaw;
    }

    // Animasi ayunan tangan/kaki & bobbing tubuh
    const walkSwing = m.isMoving ? Math.sin(t * 10) * 0.5 : 0;
    const workSwing = state === 'WORKING' ? Math.sin(t * 16) * 0.25 - 0.6 : 0;

    if (leftLegRef.current) leftLegRef.current.rotation.x = walkSwing;
    if (rightLegRef.current) rightLegRef.current.rotation.x = -walkSwing;

    if (leftArmRef.current) {
      leftArmRef.current.rotation.x =
        state === 'WORKING' ? workSwing : -walkSwing * 0.8;
    }
    if (rightArmRef.current) {
      rightArmRef.current.rotation.x =
        state === 'WORKING' ? -workSwing - 0.6 : walkSwing * 0.8;
    }

    if (bodyRef.current) {
      const bob = m.isMoving
        ? Math.abs(Math.sin(t * 10)) * 0.06
        : state === 'CELEBRATING'
          ? Math.abs(Math.sin(t * 8)) * 0.22
          : Math.sin(t * 2.4) * 0.025;
      bodyRef.current.position.y = bob;
    }
  });

  return (
    <group
      ref={rootRef}
      position={[startX, 0, startZ]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(profile.id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Bayangan lembut & cincin lantai indikator */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <ringGeometry args={[0.26, hovered ? 0.42 : 0.36, 20]} />
        <meshBasicMaterial
          color={hovered ? '#38bdf8' : profile.accentColor}
          transparent
          opacity={hovered ? 0.95 : isCoreAgent ? 0.72 : 0.42}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <circleGeometry args={[0.27, 16]} />
        <meshBasicMaterial color="#020617" transparent opacity={0.45} />
      </mesh>

      {/* Tubuh Voxel 3D */}
      <group ref={bodyRef}>
        {/* Kaki Kiri & Kanan */}
        <mesh ref={leftLegRef} position={[-0.1, 0.19, 0]} castShadow>
          <boxGeometry args={[0.14, 0.36, 0.16]} />
          <meshStandardMaterial color="#1e293b" roughness={0.8} />
        </mesh>
        <mesh ref={rightLegRef} position={[0.1, 0.19, 0]} castShadow>
          <boxGeometry args={[0.14, 0.36, 0.16]} />
          <meshStandardMaterial color="#1e293b" roughness={0.8} />
        </mesh>

        {/* Baju / Torso */}
        <mesh position={[0, 0.56, 0]} castShadow>
          <boxGeometry args={[0.4, 0.42, 0.24]} />
          <meshStandardMaterial
            color={profile.accentColor}
            roughness={0.55}
            metalness={0.08}
          />
        </mesh>

        {/* Kerah baju putih */}
        <mesh position={[0, 0.74, 0.1]}>
          <boxGeometry args={[0.16, 0.08, 0.06]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.7} />
        </mesh>

        {/* Lengan Kiri & Kanan */}
        <mesh ref={leftArmRef} position={[-0.27, 0.56, 0]} castShadow>
          <boxGeometry args={[0.12, 0.36, 0.14]} />
          <meshStandardMaterial color={profile.accentColor} roughness={0.6} />
        </mesh>
        <mesh ref={rightArmRef} position={[0.27, 0.56, 0]} castShadow>
          <boxGeometry args={[0.12, 0.36, 0.14]} />
          <meshStandardMaterial color={profile.accentColor} roughness={0.6} />
        </mesh>

        {/* Kepala */}
        <mesh position={[0, 0.98, 0]} castShadow>
          <boxGeometry args={[0.38, 0.36, 0.36]} />
          <meshStandardMaterial color="#fde68a" roughness={0.65} />
        </mesh>

        {/* Rambut / Topi atas */}
        <mesh position={[0, 1.15, -0.02]} castShadow>
          <boxGeometry args={[0.41, 0.11, 0.39]} />
          <meshStandardMaterial
            color={isCoreAgent ? '#0f172a' : '#334155'}
            roughness={0.85}
          />
        </mesh>

        {/* Mata Kiri & Kanan (menghadap +Z) */}
        <mesh position={[-0.08, 0.99, 0.185]}>
          <boxGeometry args={[0.055, 0.065, 0.02]} />
          <meshBasicMaterial color="#0f172a" />
        </mesh>
        <mesh position={[0.08, 0.99, 0.185]}>
          <boxGeometry args={[0.055, 0.065, 0.02]} />
          <meshBasicMaterial color="#0f172a" />
        </mesh>
      </group>

      {/* Label Nama & Status Mengambang (Native Three.js Billboard Sprite — bebas React 19 root unmount error) */}
      <sprite position={[0, 1.56, 0]} scale={[2.3, 0.86, 1]}>
        <spriteMaterial
          map={nameplateTexture}
          transparent
          depthWrite={false}
        />
      </sprite>
    </group>
  );
}
