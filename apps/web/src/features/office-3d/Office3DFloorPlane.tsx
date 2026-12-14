'use client';

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { FloorNumber } from '@/features/office-game/config/npcRoster.config';
import {
  buildFloorGrid,
  FLOOR_ROOM_LABELS,
  MAP_COLS,
  MAP_ROWS,
  type FloorTileKind,
} from '@/features/office-game/config/officeMap.config';

export type WallDisplayMode = 'cutaway' | 'full' | 'low';

export function tileToWorld(col: number, row: number): [number, number] {
  return [col - MAP_COLS / 2 + 0.5, row - MAP_ROWS / 2 + 0.5];
}

const TILE_COLORS: Record<FloorTileKind, { bg: string; alt: string }> = {
  wood: { bg: '#5a3d29', alt: '#684730' },
  carpet: { bg: '#1e293b', alt: '#253349' },
  hall: { bg: '#334155', alt: '#3d4d63' },
  tech: { bg: '#131f38', alt: '#1b2b4a' },
  wall: { bg: '#1e293b', alt: '#1e293b' },
  grass: { bg: '#166534', alt: '#15803d' },
  creative: { bg: '#3b0764', alt: '#4c1d95' },
  arcade_floor: { bg: '#1e1b4b', alt: '#312e81' },
  cafe_tile: { bg: '#78350f', alt: '#92400e' },
};

function createCleanFloorTexture(floor: FloorNumber): THREE.CanvasTexture {
  const pxPerTile = 64;
  const width = MAP_COLS * pxPerTile;
  const height = MAP_ROWS * pxPerTile;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grid = buildFloorGrid(floor);

    for (let r = 0; r < MAP_ROWS; r++) {
      const row = grid[r];
      if (!row) continue;
      for (let c = 0; c < MAP_COLS; c++) {
        const kind = row[c] ?? 'wall';
        const palette = TILE_COLORS[kind];
        const x = c * pxPerTile;
        const y = r * pxPerTile;

        ctx.fillStyle = (c + r) % 2 === 0 ? palette.bg : palette.alt;
        ctx.fillRect(x, y, pxPerTile, pxPerTile);

        if (kind !== 'wall') {
          ctx.strokeStyle = 'rgba(255,255,255,0.06)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, pxPerTile - 1, pxPerTile - 1);
        }
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

function createRoomLabelTexture(title: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = 'bold 28px ui-monospace, SFMono-Regular, Menlo, monospace';
    const tw = ctx.measureText(title).width;
    const boxW = Math.min(490, tw + 46);
    const boxH = 56;
    const bx = (canvas.width - boxW) / 2;
    const by = (canvas.height - boxH) / 2;

    ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 12);
    ctx.fill();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, canvas.width / 2, canvas.height / 2 + 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function RoomLabel3DSprite({
  title,
  accent,
  col,
  row,
  wallHeight,
}: {
  title: string;
  accent: string;
  col: number;
  row: number;
  wallHeight: number;
}) {
  const tex = useMemo(() => createRoomLabelTexture(title, accent), [title, accent]);

  useEffect(() => {
    return () => {
      tex.dispose();
    };
  }, [tex]);

  const x = col - MAP_COLS / 2;
  const doorRow = row === 0 ? 6 : row;
  const z = doorRow - MAP_ROWS / 2 + 0.5;

  return (
    <sprite
      position={[x, wallHeight + 0.52, z]}
      scale={[3.3, 0.62, 1]}
      renderOrder={20}
    >
      <spriteMaterial map={tex} transparent depthWrite={false} />
    </sprite>
  );
}

export interface Office3DFloorPlaneProps {
  floor: FloorNumber;
  wallMode?: WallDisplayMode;
}

/**
 * Lantai Bertekstur + Dinding 3D Multi-Lantai Cutaway ala The Sims (Phase 6B-2).
 */
export function Office3DFloorPlane({
  floor,
  wallMode = 'cutaway',
}: Office3DFloorPlaneProps) {
  const floorTexture = useMemo(() => createCleanFloorTexture(floor), [floor]);

  useEffect(() => {
    return () => {
      floorTexture.dispose();
    };
  }, [floorTexture]);

  const wallBlocks = useMemo(() => {
    const grid = buildFloorGrid(floor);
    const isRooftop = floor === 3;
    const blocks: Array<{
      key: string;
      x: number;
      z: number;
      height: number;
      isRailing: boolean;
    }> = [];

    for (let r = 0; r < MAP_ROWS; r++) {
      const row = grid[r];
      if (!row) continue;
      for (let c = 0; c < MAP_COLS; c++) {
        if (row[c] !== 'wall') continue;
        const [x, z] = tileToWorld(c, r);
        const isFrontWall = r === MAP_ROWS - 1;
        const isBackWall = r === 0;
        const isSideWall = c === 0 || c === MAP_COLS - 1;

        let height = 1.35;
        if (isRooftop) {
          height = isBackWall || isSideWall || isFrontWall ? 0.55 : 0.9;
        } else if (wallMode === 'low') {
          height = 0.42;
        } else if (wallMode === 'cutaway') {
          if (isFrontWall || isBackWall) height = 0.28;
          else if (isSideWall) height = 1.45;
          else height = 1.25;
        } else {
          height = isBackWall || isSideWall || isFrontWall ? 1.85 : 1.5;
        }

        blocks.push({
          key: `${floor}-w-${c}-${r}`,
          x,
          z,
          height,
          isRailing: isRooftop && (isBackWall || isSideWall || isFrontWall),
        });
      }
    }
    return blocks;
  }, [floor, wallMode]);

  const wallAccentColor =
    floor === 1 ? '#334155' : floor === 2 ? '#3b2d54' : '#1e3a3a';
  const trimColor =
    floor === 1 ? '#64748b' : floor === 2 ? '#a855f7' : '#34d399';
  const labelBaseHeight =
    floor === 3
      ? 0.95
      : wallMode === 'low'
        ? 0.48
        : wallMode === 'full'
          ? 1.58
          : 1.3;

  return (
    <group>
      {/* Permukaan Lantai 3D */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[MAP_COLS, MAP_ROWS]} />
        <meshStandardMaterial
          map={floorTexture}
          roughness={0.85}
          metalness={0.05}
        />
      </mesh>

      {/* Pelat Beton / Diorama Base Gedung */}
      <mesh position={[0, -0.18, 0]} receiveShadow>
        <boxGeometry args={[MAP_COLS + 0.36, 0.34, MAP_ROWS + 0.36]} />
        <meshStandardMaterial color="#0f172a" roughness={0.75} metalness={0.18} />
      </mesh>

      {/* Dinding 3D Cutaway & Pagar Rooftop */}
      {wallBlocks.map((b) => (
        <group key={b.key} position={[b.x, 0, b.z]}>
          <mesh position={[0, b.height / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.98, b.height, 0.98]} />
            <meshStandardMaterial
              color={b.isRailing ? '#0ea5e9' : wallAccentColor}
              roughness={b.isRailing ? 0.25 : 0.78}
              metalness={b.isRailing ? 0.35 : 0.08}
              transparent={b.isRailing}
              opacity={b.isRailing ? 0.45 : 1}
            />
          </mesh>
          {/* Lis atas dinding agar bentuk ruangan tajam dan modern */}
          <mesh position={[0, b.height + 0.03, 0]}>
            <boxGeometry args={[1.0, 0.06, 1.0]} />
            <meshStandardMaterial color={trimColor} roughness={0.5} />
          </mesh>
        </group>
      ))}

      {/* Label Ruangan 3D Native Sprite */}
      {FLOOR_ROOM_LABELS[floor].map((label) => (
        <RoomLabel3DSprite
          key={`${floor}-lbl-${label.title}`}
          title={label.title}
          accent={label.accent}
          col={label.col}
          row={label.row}
          wallHeight={labelBaseHeight}
        />
      ))}
    </group>
  );
}
