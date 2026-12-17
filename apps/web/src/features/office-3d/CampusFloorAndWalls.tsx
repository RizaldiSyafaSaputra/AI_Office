'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import {
  buildCampusFloorGrid,
  CAMPUS_COLS,
  CAMPUS_DOORS,
  CAMPUS_ROOM_LABELS,
  CAMPUS_ROWS,
  campusTileToWorld,
  type CampusDoorDef,
  type CampusTileKind,
} from './campusMap.config';
import type { CharacterWorldPos } from './Office3DFloorPlane';

export type CampusWallMode = 'cutaway' | 'low' | 'full';

export interface CampusFloorAndWallsProps {
  wallMode: CampusWallMode;
  showLabels?: boolean;
  characterPositionsRef: React.MutableRefObject<Map<string, CharacterWorldPos>>;
}

function createCampusFloorTexture(): THREE.CanvasTexture {
  const pxPerTile = 64;
  const width = CAMPUS_COLS * pxPerTile;
  const height = CAMPUS_ROWS * pxPerTile;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grid = buildCampusFloorGrid();

    for (let r = 0; r < CAMPUS_ROWS; r++) {
      const row = grid[r];
      if (!row) continue;
      for (let c = 0; c < CAMPUS_COLS; c++) {
        const kind: CampusTileKind = row[c] ?? 'oak';
        const x = c * pxPerTile;
        const y = r * pxPerTile;

        if (kind === 'herringbone') {
          ctx.fillStyle = (c + r) % 2 === 0 ? '#be9462' : '#af8452';
          ctx.fillRect(x, y, pxPerTile, pxPerTile);
          ctx.strokeStyle = 'rgba(78, 48, 22, 0.28)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x, y + pxPerTile / 2);
          ctx.lineTo(x + pxPerTile / 2, y);
          ctx.lineTo(x + pxPerTile, y + pxPerTile / 2);
          ctx.moveTo(x, y + pxPerTile);
          ctx.lineTo(x + pxPerTile / 2, y + pxPerTile / 2);
          ctx.lineTo(x + pxPerTile, y + pxPerTile);
          ctx.stroke();
        } else if (kind === 'walnut') {
          ctx.fillStyle = (c + r) % 2 === 0 ? '#68442c' : '#5d3b25';
          ctx.fillRect(x, y, pxPerTile, pxPerTile);
          ctx.fillStyle = 'rgba(32, 18, 10, 0.24)';
          for (let py = 0; py < pxPerTile; py += 16) {
            ctx.fillRect(x, y + py, pxPerTile, 1.5);
          }
        } else if (kind === 'carpet_red') {
          ctx.fillStyle = (c + r) % 2 === 0 ? '#873d2f' : '#7e372a';
          ctx.fillRect(x, y, pxPerTile, pxPerTile);
          ctx.fillStyle = 'rgba(255, 220, 200, 0.045)';
          ctx.fillRect(x + 4, y + 4, pxPerTile - 8, pxPerTile - 8);
        } else if (kind === 'slate_dark') {
          ctx.fillStyle = (c + r) % 2 === 0 ? '#232b38' : '#1e2531';
          ctx.fillRect(x, y, pxPerTile, pxPerTile);
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 1, y + 1, pxPerTile - 2, pxPerTile - 2);
        } else if (kind === 'pantry_tile') {
          ctx.fillStyle = (c + r) % 2 === 0 ? '#d6ccb9' : '#cbc0ab';
          ctx.fillRect(x, y, pxPerTile, pxPerTile);
          ctx.strokeStyle = 'rgba(120, 113, 108, 0.26)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x, y, pxPerTile, pxPerTile);
        } else if (kind === 'wall' || kind === 'glass_wall') {
          ctx.fillStyle = '#292320';
          ctx.fillRect(x, y, pxPerTile, pxPerTile);
        } else {
          // Warm Honey Oak
          ctx.fillStyle = (c + r) % 2 === 0 ? '#c3945f' : '#b98954';
          ctx.fillRect(x, y, pxPerTile, pxPerTile);
          ctx.fillStyle = 'rgba(92, 58, 28, 0.16)';
          for (let py = 0; py < pxPerTile; py += 16) {
            ctx.fillRect(x, y + py, pxPerTile, 1.5);
          }
          ctx.fillRect(
            x + ((r * 29) % 40) + 10,
            y,
            1.5,
            pxPerTile,
          );
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createRoomLabelTexture(title: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 440;
  canvas.height = 76;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = 'bold 26px ui-monospace, SFMono-Regular, Menlo, monospace';
    const textW = ctx.measureText(title).width;
    const bw = Math.min(420, textW + 46);
    const bx = (canvas.width - bw) / 2;

    ctx.fillStyle = 'rgba(9, 13, 22, 0.88)';
    ctx.beginPath();
    ctx.roundRect(bx, 10, bw, 54, 14);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, canvas.width / 2, 38);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createAgentOfficeSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#261912';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Garis bilah kayu vertikal halus
    ctx.fillStyle = 'rgba(92, 58, 34, 0.42)';
    for (let x = 8; x < canvas.width; x += 22) {
      ctx.fillRect(x, 0, 9, canvas.height);
    }

    // Tulisan menyala hangat 'AGENT OFFICE'
    ctx.shadowColor = 'rgba(253, 230, 138, 0.65)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 54px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AGENT OFFICE', canvas.width / 2, 54);

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 18px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('AI SOFTWARE STUDIO • CAMPUS HQ', canvas.width / 2, 98);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function CampusRoomBadge({
  title,
  col,
  row,
  accent,
}: {
  title: string;
  col: number;
  row: number;
  accent: string;
}) {
  const [x, z] = campusTileToWorld(col, row);
  const tex = useMemo(() => createRoomLabelTexture(title, accent), [title, accent]);

  useEffect(() => {
    return () => {
      tex.dispose();
    };
  }, [tex]);

  return (
    <sprite position={[x, 2.3, z]} scale={[3.4, 0.62, 1]} renderOrder={8}>
      <spriteMaterial map={tex} transparent depthWrite={false} />
    </sprite>
  );
}

/** Pintu kaca ganda berbingkai hitam yang bergeser membuka otomatis saat karakter lewat */
function CampusSlidingDoor({
  door,
  height,
  characterPositionsRef,
}: {
  door: CampusDoorDef;
  height: number;
  characterPositionsRef: React.MutableRefObject<Map<string, CharacterWorldPos>>;
}) {
  const leftLeafRef = useRef<THREE.Group>(null);
  const rightLeafRef = useRef<THREE.Group>(null);
  const openRatioRef = useRef(0);

  const [wx, wz] = campusTileToWorld(door.col, door.row);
  const leafWidth = door.width / 2;
  const slideOffset = leafWidth * 0.84;

  useFrame((_, delta) => {
    let anyNear = false;
    for (const pos of characterPositionsRef.current.values()) {
      const dist = Math.hypot(pos.x - wx, pos.z - wz);
      if (dist < 2.2) {
        anyNear = true;
        break;
      }
    }
    const target = anyNear ? 1 : 0;
    openRatioRef.current +=
      (target - openRatioRef.current) * Math.min(1, delta * 9);

    const shift = openRatioRef.current * slideOffset;
    if (leftLeafRef.current) {
      leftLeafRef.current.position.x = -leafWidth / 2 - shift;
    }
    if (rightLeafRef.current) {
      rightLeafRef.current.position.x = leafWidth / 2 + shift;
    }
  });

  const rotY = door.orientation === 'vertical' ? Math.PI / 2 : 0;

  return (
    <group position={[wx, 0, wz]} rotation={[0, rotY, 0]}>
      {/* Rel atas aluminium hitam */}
      <mesh position={[0, height - 0.04, 0]}>
        <boxGeometry args={[door.width + 0.14, 0.08, 0.16]} />
        <meshStandardMaterial color="#14171c" roughness={0.35} metalness={0.6} />
      </mesh>
      {/* Daun pintu kiri */}
      <group ref={leftLeafRef} position={[-leafWidth / 2, height / 2, 0]}>
        <mesh>
          <boxGeometry args={[leafWidth - 0.04, height - 0.12, 0.05]} />
          <meshPhysicalMaterial
            color="#93c5fd"
            transparent
            opacity={0.34}
            roughness={0.08}
            metalness={0.1}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[leafWidth / 2 - 0.12, -0.05, 0]}>
          <boxGeometry args={[0.04, 0.42, 0.09]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.25} />
        </mesh>
      </group>
      {/* Daun pintu kanan */}
      <group ref={rightLeafRef} position={[leafWidth / 2, height / 2, 0]}>
        <mesh>
          <boxGeometry args={[leafWidth - 0.04, height - 0.12, 0.05]} />
          <meshPhysicalMaterial
            color="#93c5fd"
            transparent
            opacity={0.34}
            roughness={0.08}
            metalness={0.1}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[-leafWidth / 2 + 0.12, -0.05, 0]}>
          <boxGeometry args={[0.04, 0.42, 0.09]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.25} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Lantai bertesktur 6 material ruangan, dinding cutaway hangat,
 * partisi kaca berbingkai hitam, fitur dinding bilah kayu 'AGENT OFFICE', & pintu geser otomatis.
 */
export function CampusFloorAndWalls({
  wallMode,
  showLabels = true,
  characterPositionsRef,
}: CampusFloorAndWallsProps) {
  const floorTexture = useMemo(() => createCampusFloorTexture(), []);
  const signTexture = useMemo(() => createAgentOfficeSignTexture(), []);

  useEffect(() => {
    return () => {
      floorTexture.dispose();
    };
  }, [floorTexture]);

  useEffect(() => {
    return () => {
      signTexture.dispose();
    };
  }, [signTexture]);

  const { solidWalls, glassWalls } = useMemo(() => {
    const grid = buildCampusFloorGrid();
    const solids: { c: number; r: number; isFrontOrInner: boolean }[] = [];
    const glasses: {
      c: number;
      r: number;
      orientation: 'horizontal' | 'vertical' | 'corner';
    }[] = [];

    const isBarrier = (col: number, row: number) => {
      const cell = grid[row]?.[col];
      return cell === 'wall' || cell === 'glass_wall';
    };

    for (let r = 0; r < CAMPUS_ROWS; r++) {
      const rowArr = grid[r];
      if (!rowArr) continue;
      for (let c = 0; c < CAMPUS_COLS; c++) {
        const cell = rowArr[c];
        if (cell === 'wall') {
          const isBackPerimeter = r === 0 || c === 0;
          solids.push({ c, r, isFrontOrInner: !isBackPerimeter });
        } else if (cell === 'glass_wall') {
          const hasHoriz = isBarrier(c - 1, r) || isBarrier(c + 1, r);
          const hasVert = isBarrier(c, r - 1) || isBarrier(c, r + 1);
          const orientation =
            hasHoriz && hasVert
              ? 'corner'
              : hasVert && !hasHoriz
                ? 'vertical'
                : 'horizontal';
          glasses.push({ c, r, orientation });
        }
      }
    }

    return { solidWalls: solids, glassWalls: glasses };
  }, []);

  const backWallH = wallMode === 'low' ? 0.85 : 2.35;
  const frontWallH =
    wallMode === 'full' ? 2.35 : wallMode === 'low' ? 0.55 : 0.92;
  const glassWallH =
    wallMode === 'full' ? 2.25 : wallMode === 'low' ? 0.85 : 1.75;

  // Posisi papan 'AGENT OFFICE' menghadap Lobby (+Z) di baris 14 (col 1..10)
  const [signX, signZ] = campusTileToWorld(5.5, 14);

  return (
    <group>
      {/* Lantai Utama Campus 36×22 */}
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[CAMPUS_COLS, CAMPUS_ROWS]} />
        <meshStandardMaterial
          map={floorTexture}
          roughness={0.78}
          metalness={0.04}
        />
      </mesh>

      {/* Dinding Solid Arsitektural */}
      {solidWalls.map(({ c, r, isFrontOrInner }) => {
        const [x, z] = campusTileToWorld(c, r);
        const h = isFrontOrInner ? frontWallH : backWallH;
        const capColor = '#3f2e24';
        const bodyColor = isFrontOrInner ? '#4a3d35' : '#2e2521';

        return (
          <group key={`wall-${c}-${r}`} position={[x, 0, z]}>
            <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[1, h, 1]} />
              <meshStandardMaterial color={bodyColor} roughness={0.82} />
            </mesh>
            {/* List topi kayu gelap agar potongan cutaway rapi ala diorama The Sims */}
            <mesh position={[0, h + 0.025, 0]}>
              <boxGeometry args={[1.01, 0.05, 1.01]} />
              <meshStandardMaterial color={capColor} roughness={0.65} />
            </mesh>
          </group>
        );
      })}

      {/* Dinding Bilah Kayu + Papan Nama 'AGENT OFFICE' di Lobby */}
      <group position={[signX, 0, signZ + 0.52]}>
        <mesh position={[0, 1.18, 0]} castShadow>
          <boxGeometry args={[7.8, 2.28, 0.08]} />
          <meshStandardMaterial color="#3b2619" roughness={0.7} />
        </mesh>
        <mesh position={[0, 1.32, 0.05]}>
          <planeGeometry args={[6.4, 1.28]} />
          <meshStandardMaterial
            map={signTexture}
            emissive="#fbbf24"
            emissiveMap={signTexture}
            emissiveIntensity={0.35}
            roughness={0.45}
          />
        </mesh>
      </group>

      {/* Partisi Kaca Berbingkai Hitam Minimalis */}
      {glassWalls.map(({ c, r, orientation }) => {
        const [x, z] = campusTileToWorld(c, r);
        if (orientation === 'corner') {
          return (
            <group key={`glass-${c}-${r}`} position={[x, 0, z]}>
              <mesh position={[0, glassWallH / 2 + 0.03, 0]} castShadow>
                <boxGeometry args={[0.18, glassWallH + 0.06, 0.18]} />
                <meshStandardMaterial color="#14171c" roughness={0.4} metalness={0.65} />
              </mesh>
            </group>
          );
        }

        const rotY = orientation === 'vertical' ? Math.PI / 2 : 0;
        return (
          <group
            key={`glass-${c}-${r}`}
            position={[x, 0, z]}
            rotation={[0, rotY, 0]}
          >
            {/* Plint bawah tipis */}
            <mesh position={[0, 0.08, 0]} receiveShadow>
              <boxGeometry args={[1, 0.16, 0.18]} />
              <meshStandardMaterial color="#18181b" roughness={0.45} metalness={0.5} />
            </mesh>
            {/* Panel kaca bening */}
            <mesh position={[0, glassWallH / 2 + 0.06, 0]}>
              <boxGeometry args={[0.96, glassWallH - 0.12, 0.06]} />
              <meshPhysicalMaterial
                color="#bae6fd"
                transparent
                opacity={0.26}
                roughness={0.08}
                metalness={0.12}
                depthWrite={false}
              />
            </mesh>
            {/* Bingkai atas aluminium hitam */}
            <mesh position={[0, glassWallH + 0.02, 0]}>
              <boxGeometry args={[1.01, 0.07, 0.14]} />
              <meshStandardMaterial color="#14171c" roughness={0.4} metalness={0.65} />
            </mesh>
            {/* Tiang tipis di sisi tiap 3 tile */}
            {(c + r) % 3 === 0 ? (
              <mesh position={[-0.47, glassWallH / 2 + 0.04, 0]}>
                <boxGeometry args={[0.06, glassWallH, 0.12]} />
                <meshStandardMaterial color="#14171c" roughness={0.4} metalness={0.65} />
              </mesh>
            ) : null}
          </group>
        );
      })}

      {/* Pintu Kaca Geser Otomatis */}
      {CAMPUS_DOORS.map((door) => (
        <CampusSlidingDoor
          key={door.id}
          door={door}
          height={glassWallH}
          characterPositionsRef={characterPositionsRef}
        />
      ))}

      {/* Label Ruangan Native Sprite */}
      {showLabels
        ? CAMPUS_ROOM_LABELS.map((lbl) => (
            <CampusRoomBadge
              key={lbl.id}
              title={lbl.title}
              col={lbl.col}
              row={lbl.row}
              accent={lbl.accent}
            />
          ))
        : null}
    </group>
  );
}
