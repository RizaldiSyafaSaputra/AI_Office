'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { FloorNumber } from '@/features/office-game/config/npcRoster.config';
import {
  buildFloorGrid,
  FLOOR_ROOM_LABELS,
  MAP_COLS,
  MAP_ROWS,
  type FloorTileKind,
} from '@/features/office-game/config/officeMap.config';

export type WallDisplayMode = 'glass' | 'cutaway' | 'full' | 'low';

export interface CharacterWorldPos {
  floor: FloorNumber;
  x: number;
  z: number;
}

export function tileToWorld(col: number, row: number): [number, number] {
  return [col - MAP_COLS / 2 + 0.5, row - MAP_ROWS / 2 + 0.5];
}

// Palet Lantai Polos Ubin Kayu Oak Hangat (tanpa pola papan catur, mengacu ke gambar referensi 4!)
const TILE_COLORS: Record<FloorTileKind, string> = {
  wood: '#c89666', // Kayu oak hangat polos & menyatu
  carpet: '#c89666',
  hall: '#c89666', // Seluruh lantai L1 & L2 ubin kayu oak polos hangat
  tech: '#c89666',
  wall: '#374151',
  grass: '#388e3c', // Rumput Rooftop hijau lembut menyatu (bukan catur)
  creative: '#c89666',
  arcade_floor: '#b9895b',
  cafe_tile: '#b5835a', // Dek kayu kafe hangat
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
        const baseColor = TILE_COLORS[kind];
        const x = c * pxPerTile;
        const y = r * pxPerTile;

        ctx.fillStyle = baseColor;
        ctx.fillRect(x, y, pxPerTile, pxPerTile);

        if (kind === 'grass') {
          // Tekstur rumput halus tanpa pola kotak catur
          ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
          ctx.fillRect(x + 12, y + 18, 6, 3);
          ctx.fillRect(x + 38, y + 44, 6, 3);
        } else if (kind !== 'wall') {
          // Serat ubin/papan kayu oak tipis & lembut (persis referensi Gambar 4)
          ctx.fillStyle = 'rgba(92, 54, 24, 0.13)';
          ctx.fillRect(x, y + 21, pxPerTile, 1.5);
          ctx.fillRect(x, y + 43, pxPerTile, 1.5);
          ctx.fillRect(x, y + 62.5, pxPerTile, 1.5);
          // Sambungan vertikal antar papan bergantian halus
          const jointX = (r % 2 === 0 ? 18 : 44);
          ctx.fillRect(x + jointX, y, 1.2, 21);
          ctx.fillRect(x + ((jointX + 26) % 64), y + 21, 1.2, 22);
          ctx.fillRect(x + ((jointX + 10) % 64), y + 43, 1.2, 21);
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

/**
 * Pintu Kaca Geser Otomatis (Double Sliding Glass Door):
 * Mendeteksi karakter terdekat di lantai yang sama lewat characterPositionsRef
 * dan membuka/menutup kedua daun pintu kaca secara halus tanpa React re-render!
 */
function AutoGlassDoor3D({
  floor,
  centerX,
  z,
  widthTiles,
  doorHeight,
  characterPositionsRef,
}: {
  floor: FloorNumber;
  centerX: number;
  z: number;
  widthTiles: number;
  doorHeight: number;
  characterPositionsRef: React.MutableRefObject<Map<string, CharacterWorldPos>>;
}) {
  const leftLeafRef = useRef<THREE.Group>(null);
  const rightLeafRef = useRef<THREE.Group>(null);
  const openProgressRef = useRef(0);

  const leafWidth = (widthTiles * 0.96) / 2;
  const maxSlide = leafWidth * 0.85;

  useFrame((_, delta) => {
    let someoneNear = false;
    for (const pos of characterPositionsRef.current.values()) {
      if (pos.floor !== floor) continue;
      const dist = Math.hypot(pos.x - centerX, pos.z - z);
      if (dist < 1.9) {
        someoneNear = true;
        break;
      }
    }

    const target = someoneNear ? 1 : 0;
    openProgressRef.current +=
      (target - openProgressRef.current) * Math.min(1, delta * 7.5);

    const slide = openProgressRef.current * maxSlide;
    if (leftLeafRef.current) {
      leftLeafRef.current.position.x = -leafWidth / 2 - slide;
    }
    if (rightLeafRef.current) {
      rightLeafRef.current.position.x = leafWidth / 2 + slide;
    }
  });

  const frameHeight = doorHeight + 0.08;

  return (
    <group position={[centerX, 0, z]}>
      {/* Kusen atas pintu kaca (rel geser aluminium) */}
      <mesh position={[0, frameHeight, 0]}>
        <boxGeometry args={[widthTiles + 0.08, 0.09, 0.16]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.55} roughness={0.35} />
      </mesh>

      {/* Daun Pintu Kaca Kiri (bingkai hitam minimalis) */}
      <group ref={leftLeafRef} position={[-leafWidth / 2, doorHeight / 2, 0]}>
        <mesh>
          <boxGeometry args={[leafWidth - 0.03, doorHeight, 0.04]} />
          <meshStandardMaterial
            color="#e2e8f0"
            transparent
            opacity={0.28}
            roughness={0.12}
            metalness={0.2}
          />
        </mesh>
        {/* Gagang pintu hitam elegan */}
        <mesh position={[leafWidth / 2 - 0.08, -0.05, 0.035]}>
          <boxGeometry args={[0.035, 0.28, 0.035]} />
          <meshStandardMaterial color="#18181b" metalness={0.6} roughness={0.3} />
        </mesh>
      </group>

      {/* Daun Pintu Kaca Kanan (bingkai hitam minimalis) */}
      <group ref={rightLeafRef} position={[leafWidth / 2, doorHeight / 2, 0]}>
        <mesh>
          <boxGeometry args={[leafWidth - 0.03, doorHeight, 0.04]} />
          <meshStandardMaterial
            color="#e2e8f0"
            transparent
            opacity={0.28}
            roughness={0.12}
            metalness={0.2}
          />
        </mesh>
        {/* Gagang pintu hitam elegan */}
        <mesh position={[-leafWidth / 2 + 0.08, -0.05, 0.035]}>
          <boxGeometry args={[0.035, 0.28, 0.035]} />
          <meshStandardMaterial color="#18181b" metalness={0.6} roughness={0.3} />
        </mesh>
      </group>
    </group>
  );
}

export interface Office3DFloorPlaneProps {
  floor: FloorNumber;
  wallMode?: WallDisplayMode;
  showLabels?: boolean;
  characterPositionsRef?: React.MutableRefObject<Map<string, CharacterWorldPos>>;
}

/**
 * Lantai Bertekstur + Dinding 3D (Mode Kaca Transparan / Cutaway / Rendah / Penuh)
 * + Pintu Kaca Geser Otomatis di setiap pintu ruangan (Phase 6B-4).
 */
export function Office3DFloorPlane({
  floor,
  wallMode = 'glass',
  showLabels = true,
  characterPositionsRef,
}: Office3DFloorPlaneProps) {
  const floorTexture = useMemo(() => createCleanFloorTexture(floor), [floor]);
  const fallbackPosRef = useRef<Map<string, CharacterWorldPos>>(new Map());
  const activePosRef = characterPositionsRef ?? fallbackPosRef;

  useEffect(() => {
    return () => {
      floorTexture.dispose();
    };
  }, [floorTexture]);

  const { wallBlocks, doorOpenings } = useMemo(() => {
    const grid = buildFloorGrid(floor);
    const isRooftop = floor === 3;
    const blocks: Array<{
      key: string;
      x: number;
      z: number;
      height: number;
      isGlass: boolean;
      isVertical: boolean;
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
        let isGlass = false;

        if (isRooftop) {
          height = isBackWall || isSideWall || isFrontWall ? 0.65 : 1.0;
          isGlass = isBackWall || isSideWall || isFrontWall || wallMode === 'glass';
        } else if (wallMode === 'glass') {
          height = isBackWall || isSideWall || isFrontWall ? 2.4 : 1.75;
          isGlass = true;
        } else if (wallMode === 'low') {
          height = 0.42;
        } else if (wallMode === 'cutaway') {
          if (isFrontWall || isBackWall) height = 0.28;
          else if (isSideWall) height = 1.45;
          else height = 1.25;
        } else {
          height = isBackWall || isSideWall || isFrontWall ? 1.85 : 1.5;
        }

        const isVertical =
          (isSideWall && !isFrontWall && !isBackWall) ||
          (r >= 1 && r <= 5 && (c === 8 || c === 17 || c === 24));

        blocks.push({
          key: `${floor}-w-${c}-${r}`,
          x,
          z,
          height,
          isGlass,
          isVertical,
        });
      }
    }

    // Deteksi otomatis bukaan pintu (tile non-wall) di baris pintu interior (row 6 & row 9)
    const doors: Array<{
      key: string;
      centerX: number;
      z: number;
      widthTiles: number;
    }> = [];

    for (const doorRow of [6, 9]) {
      const row = grid[doorRow];
      if (!row) continue;
      let c = 1;
      while (c < MAP_COLS - 1) {
        if (row[c] !== 'wall') {
          const startC = c;
          while (c < MAP_COLS - 1 && row[c] !== 'wall') {
            c += 1;
          }
          const endC = c - 1;
          const widthTiles = endC - startC + 1;
          if (widthTiles >= 1 && widthTiles <= 3) {
            const [x1, z] = tileToWorld(startC, doorRow);
            const [x2] = tileToWorld(endC, doorRow);
            doors.push({
              key: `${floor}-door-${doorRow}-${startC}`,
              centerX: (x1 + x2) / 2,
              z,
              widthTiles,
            });
          }
        } else {
          c += 1;
        }
      }
    }

    return { wallBlocks: blocks, doorOpenings: doors };
  }, [floor, wallMode]);

  // Gaya Cozy Modern Loft: bingkai hitam matte + kaca bening tipis (bukan neon futuristik)
  const wallAccentColor = '#3f4652';
  const glassTintColor = '#e2e8f0';
  const trimColor = '#18181b';

  const doorHeight =
    floor === 3 ? 0.95 : wallMode === 'low' ? 0.5 : 1.48;

  const labelBaseHeight =
    floor === 3
      ? 0.95
      : wallMode === 'low'
        ? 0.48
        : wallMode === 'glass'
          ? 1.78
          : wallMode === 'full'
            ? 1.58
            : 1.3;

  // Pilar sudut gedung untuk mode kaca bertingkat
  const cornerPillars: Array<[number, number]> = [
    [-MAP_COLS / 2 + 0.25, -MAP_ROWS / 2 + 0.25],
    [MAP_COLS / 2 - 0.25, -MAP_ROWS / 2 + 0.25],
    [-MAP_COLS / 2 + 0.25, MAP_ROWS / 2 - 0.25],
    [MAP_COLS / 2 - 0.25, MAP_ROWS / 2 - 0.25],
  ];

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

      {/* Pelat Beton / Lantai Gedung */}
      <mesh position={[0, -0.18, 0]} receiveShadow>
        <boxGeometry args={[MAP_COLS + 0.36, 0.34, MAP_ROWS + 0.36]} />
        <meshStandardMaterial color="#0f172a" roughness={0.75} metalness={0.18} />
      </mesh>

      {/* Pilar sudut baja gedung pada mode kaca */}
      {wallMode === 'glass' && floor < 3
        ? cornerPillars.map(([px, pz], idx) => (
            <mesh key={idx} position={[px, 1.55, pz]}>
              <boxGeometry args={[0.38, 3.1, 0.38]} />
              <meshStandardMaterial
                color="#1e293b"
                metalness={0.5}
                roughness={0.35}
              />
            </mesh>
          ))
        : null}

      {/* Dinding 3D (Black-Framed Loft Glass / Cutaway / Rendah / Penuh) */}
      {wallBlocks.map((b) => (
        <group
          key={b.key}
          position={[b.x, 0, b.z]}
          rotation={[0, b.isGlass && b.isVertical ? Math.PI / 2 : 0, 0]}
        >
          <mesh
            position={[0, b.height / 2, 0]}
            castShadow={!b.isGlass}
            receiveShadow={!b.isGlass}
          >
            <boxGeometry
              args={[
                b.isGlass ? 0.96 : 0.98,
                b.height,
                b.isGlass ? 0.14 : 0.98,
              ]}
            />
            <meshStandardMaterial
              color={b.isGlass ? glassTintColor : wallAccentColor}
              roughness={b.isGlass ? 0.1 : 0.78}
              metalness={b.isGlass ? 0.25 : 0.08}
              transparent={b.isGlass}
              opacity={b.isGlass ? 0.18 : 1}
              depthWrite={!b.isGlass}
            />
          </mesh>
          {/* Bingkai hitam tipis vertikal & horizontal (Black-Framed Loft Partition ala referensi!) */}
          {b.isGlass ? (
            <>
              <mesh position={[-0.47, b.height / 2, 0]}>
                <boxGeometry args={[0.05, b.height, 0.08]} />
                <meshStandardMaterial color="#18181b" roughness={0.5} />
              </mesh>
              <mesh position={[0, b.height * 0.5, 0]}>
                <boxGeometry args={[0.98, 0.045, 0.07]} />
                <meshStandardMaterial color="#18181b" roughness={0.5} />
              </mesh>
              <mesh position={[0, 0.03, 0]}>
                <boxGeometry args={[0.98, 0.06, 0.09]} />
                <meshStandardMaterial color="#18181b" roughness={0.5} />
              </mesh>
            </>
          ) : null}
          {/* Lis hitam modern atas dinding */}
          <mesh position={[0, b.height + 0.03, 0]}>
            <boxGeometry args={[1.0, 0.055, b.isGlass ? 0.1 : 1.0]} />
            <meshStandardMaterial
              color={trimColor}
              roughness={0.45}
              metalness={0.25}
            />
          </mesh>
        </group>
      ))}

      {/* Pintu Kaca Geser Otomatis di setiap bukaan pintu ruangan */}
      {doorOpenings.map((d) => (
        <AutoGlassDoor3D
          key={d.key}
          floor={floor}
          centerX={d.centerX}
          z={d.z}
          widthTiles={d.widthTiles}
          doorHeight={doorHeight}
          characterPositionsRef={activePosRef}
        />
      ))}

      {/* Label Ruangan 3D Native Sprite */}
      {showLabels
        ? FLOOR_ROOM_LABELS[floor].map((label) => (
            <RoomLabel3DSprite
              key={`${floor}-lbl-${label.title}`}
              title={label.title}
              accent={label.accent}
              col={label.col}
              row={label.row}
              wallHeight={labelBaseHeight}
            />
          ))
        : null}
    </group>
  );
}
