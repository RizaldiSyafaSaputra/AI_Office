'use client';

import type {
  AgentProfile,
  AgentVisualState,
  OfficeZoneTarget,
} from '@office/contracts';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { BossInteractionType } from '@/features/office-game/bridge/GameEventBus';
import type { FloorNumber } from '@/features/office-game/config/npcRoster.config';
import {
  FLOOR_FURNITURE,
  resolveAgentZoneTile,
  STAIRS_PORTAL_TILE,
} from '@/features/office-game/config/officeMap.config';
import { FLOOR_WANDER_SPOTS } from '@/features/office-game/systems/ambientScripts';
import type {
  PathfinderSystem,
  TileCoord,
} from '@/features/office-game/systems/PathfinderSystem';
import {
  tileToWorld,
  type CharacterWorldPos,
} from './Office3DFloorPlane';

export interface BossReactionPayload {
  action: BossInteractionType;
  seq: number;
}

export interface VoxelCharacter3DProps {
  profile: AgentProfile;
  isCoreAgent: boolean;
  floor: FloorNumber;
  homeFloor: FloorNumber;
  initialTile: TileCoord;
  pathfinder: PathfinderSystem;
  state?: AgentVisualState;
  targetZone?: OfficeZoneTarget;
  bubbleText?: string;
  ambientEnabled: boolean;
  isVisible: boolean;
  isSelected: boolean;
  floorElevationY?: number;
  characterPositionsRef?: React.MutableRefObject<Map<string, CharacterWorldPos>>;
  bossReaction?: BossReactionPayload | null;
  onRequestFloorChange?: (agentId: string, toFloor: FloorNumber) => boolean;
  onSelect: (agentId: string) => void;
  onSelectedScreenPos?: (pos: { x: number; y: number } | null) => void;
}

const STATE_DOT_HEX: Record<AgentVisualState, string> = {
  IDLE: '#94a3b8',
  WALKING: '#38bdf8',
  BRIEFING: '#60a5fa',
  WORKING: '#10b981',
  ERROR_FIXING: '#f43f5e',
  CELEBRATING: '#facc15',
};

const BOSS_REACTION_BUBBLES: Record<BossInteractionType, readonly string[]> = {
  praise: [
    'Makasih Boss! Makin semangat! ❤️',
    'Siap Boss! Performaku naik! ✨',
    'Hehe senang dipuji Boss! 😄',
  ],
  coffee: [
    'Wah kopi gratis! Makasih Boss! ☕',
    'Auto fokus 200% nih Boss! ⚡',
    'Pas banget lagi ngantuk ☕✨',
  ],
  greet: [
    'Halo Boss! Semua aman terkendali 👋',
    'Siap melayani perintah Boss! 🙌',
    'Hai Boss! Lagi pantau kantor nih 😊',
  ],
  scold: [
    'Maaf Boss! Segera saya perbaiki! 💦',
    'Siap salah Boss, langsung fokus! ⚡',
    'Ampun Boss, gak diulang lagi 😅',
  ],
};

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

    if (bubbleText) {
      const trimmed =
        bubbleText.length > 30 ? `${bubbleText.slice(0, 28)}..` : bubbleText;
      ctx.font = 'bold 23px ui-sans-serif, system-ui, sans-serif';
      const bw = Math.min(490, ctx.measureText(trimmed).width + 44);
      const bx = (canvas.width - bw) / 2;
      const by = 14;
      const bh = 52;

      ctx.fillStyle = 'rgba(2, 6, 23, 0.94)';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = '#e0f2fe';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(trimmed, canvas.width / 2, by + bh / 2);
    }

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

function createParticleTexture(symbol: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    ctx.font = 'bold 72px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(symbol, 64, 68);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

type AccessoryKind = 'glasses_tie' | 'headphones' | 'cap' | 'glasses' | 'beanie';

function resolveAccessoryKind(agentId: string): AccessoryKind {
  if (agentId === 'manager' || agentId === 'npc_maya') return 'glasses_tie';
  if (
    agentId === 'frontend' ||
    agentId === 'npc_kiki' ||
    agentId === 'npc_bagas' ||
    agentId === 'npc_citra'
  ) {
    return 'headphones';
  }
  if (
    agentId === 'backend' ||
    agentId === 'npc_dika' ||
    agentId === 'npc_tomi' ||
    agentId === 'npc_reza'
  ) {
    return 'cap';
  }
  if (
    agentId === 'researcher' ||
    agentId === 'npc_nadia' ||
    agentId === 'npc_fajar' ||
    agentId === 'npc_hendra' ||
    agentId === 'npc_alif'
  ) {
    return 'glasses';
  }
  return 'beanie';
}

function CharacterAccessory3D({
  kind,
  accentColor,
}: {
  kind: AccessoryKind;
  accentColor: string;
}) {
  switch (kind) {
    case 'glasses_tie':
      return (
        <group>
          {/* Kacamata pintar bingkai hitam */}
          <mesh position={[-0.085, 0.99, 0.195]}>
            <boxGeometry args={[0.11, 0.085, 0.02]} />
            <meshStandardMaterial color="#0f172a" roughness={0.3} />
          </mesh>
          <mesh position={[0.085, 0.99, 0.195]}>
            <boxGeometry args={[0.11, 0.085, 0.02]} />
            <meshStandardMaterial color="#0f172a" roughness={0.3} />
          </mesh>
          <mesh position={[0, 1.0, 0.195]}>
            <boxGeometry args={[0.06, 0.02, 0.02]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          {/* Dasi rapi di dada */}
          <mesh position={[0, 0.58, 0.13]}>
            <boxGeometry args={[0.07, 0.24, 0.025]} />
            <meshStandardMaterial color="#dc2626" roughness={0.5} />
          </mesh>
        </group>
      );

    case 'headphones':
      return (
        <group>
          {/* Band headphone melengkung di atas kepala */}
          <mesh position={[0, 1.22, 0]}>
            <boxGeometry args={[0.45, 0.045, 0.07]} />
            <meshStandardMaterial color="#18181b" roughness={0.4} />
          </mesh>
          {/* Earcup kiri & kanan warna aksen */}
          <mesh position={[-0.22, 1.0, 0]}>
            <boxGeometry args={[0.06, 0.16, 0.14]} />
            <meshStandardMaterial color={accentColor} roughness={0.4} />
          </mesh>
          <mesh position={[0.22, 1.0, 0]}>
            <boxGeometry args={[0.06, 0.16, 0.14]} />
            <meshStandardMaterial color={accentColor} roughness={0.4} />
          </mesh>
        </group>
      );

    case 'cap':
      return (
        <group>
          {/* Topi baseball low-poly */}
          <mesh position={[0, 1.19, 0]}>
            <boxGeometry args={[0.42, 0.09, 0.4]} />
            <meshStandardMaterial color={accentColor} roughness={0.65} />
          </mesh>
          {/* Visor depan topi */}
          <mesh position={[0, 1.15, 0.24]}>
            <boxGeometry args={[0.38, 0.035, 0.16]} />
            <meshStandardMaterial color="#1e293b" roughness={0.65} />
          </mesh>
        </group>
      );

    case 'glasses':
      return (
        <group>
          {/* Kacamata lab/riset modern */}
          <mesh position={[-0.085, 0.99, 0.195]}>
            <boxGeometry args={[0.11, 0.08, 0.02]} />
            <meshStandardMaterial
              color="#38bdf8"
              transparent
              opacity={0.55}
              roughness={0.2}
            />
          </mesh>
          <mesh position={[0.085, 0.99, 0.195]}>
            <boxGeometry args={[0.11, 0.08, 0.02]} />
            <meshStandardMaterial
              color="#38bdf8"
              transparent
              opacity={0.55}
              roughness={0.2}
            />
          </mesh>
          <mesh position={[0, 1.0, 0.195]}>
            <boxGeometry args={[0.06, 0.02, 0.02]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
        </group>
      );

    case 'beanie':
    default:
      return (
        <group>
          {/* Topi beanie santai + pom-pom kecil */}
          <mesh position={[0, 1.2, -0.01]}>
            <boxGeometry args={[0.4, 0.1, 0.38]} />
            <meshStandardMaterial color={accentColor} roughness={0.85} />
          </mesh>
          <mesh position={[0, 1.28, -0.01]}>
            <sphereGeometry args={[0.065, 8, 8]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.85} />
          </mesh>
        </group>
      );
  }
}

function FloatingEmoteParticles3D({ symbol }: { symbol: string }) {
  const groupRef = useRef<THREE.Group>(null);
  const tex = useMemo(() => createParticleTexture(symbol), [symbol]);
  const ageRef = useRef(0);

  useEffect(() => {
    ageRef.current = 0;
    return () => {
      tex.dispose();
    };
  }, [tex]);

  useFrame((_, delta) => {
    ageRef.current += Math.min(delta, 0.05);
    const t = ageRef.current;
    if (!groupRef.current) return;
    groupRef.current.position.y = 1.45 + Math.min(t * 0.42, 0.95);
    groupRef.current.rotation.y = t * 1.4;
  });

  return (
    <group ref={groupRef} position={[0, 1.45, 0]}>
      <sprite position={[-0.28, 0.12, 0]} scale={[0.38, 0.38, 1]} renderOrder={22}>
        <spriteMaterial map={tex} transparent depthWrite={false} />
      </sprite>
      <sprite position={[0.26, 0.24, 0.1]} scale={[0.34, 0.34, 1]} renderOrder={22}>
        <spriteMaterial map={tex} transparent depthWrite={false} />
      </sprite>
      <sprite position={[0, 0.38, -0.1]} scale={[0.42, 0.42, 1]} renderOrder={22}>
        <spriteMaterial map={tex} transparent depthWrite={false} />
      </sprite>
    </group>
  );
}

/**
 * Karakter 3D Low-Poly / Voxel dengan Pathfinding A* (EasyStar.js) anti tembus tembok,
 * sinkronisasi zona tugas real-time, ambient wander, serta reaksi interaksi Boss (Phase 6B-3).
 */
export function VoxelCharacter3D({
  profile,
  isCoreAgent,
  floor,
  homeFloor,
  initialTile,
  pathfinder,
  state = 'IDLE',
  targetZone = 'lounge',
  bubbleText,
  ambientEnabled,
  isVisible,
  isSelected,
  floorElevationY = 0,
  characterPositionsRef,
  bossReaction,
  onRequestFloorChange,
  onSelect,
  onSelectedScreenPos,
}: VoxelCharacter3DProps) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);
  const leftArmRef = useRef<THREE.Mesh>(null);
  const rightArmRef = useRef<THREE.Mesh>(null);

  const { camera, size } = useThree();
  const projVec = useMemo(() => new THREE.Vector3(), []);

  const [hovered, setHovered] = useState(false);
  const [ambientBubble, setAmbientBubble] = useState<string | undefined>(
    undefined,
  );
  const [reactionBubble, setReactionBubble] = useState<string | undefined>(
    undefined,
  );
  const [reactionMood, setReactionMood] = useState<
    'none' | 'happy' | 'nervous'
  >('none');
  const [particleSymbol, setParticleSymbol] = useState<string | null>(null);

  const accessoryKind = useMemo(
    () => resolveAccessoryKind(profile.id),
    [profile.id],
  );

  const [startX, startZ] = useMemo(
    () => tileToWorld(initialTile.col, initialTile.row),
    [initialTile.col, initialTile.row],
  );

  // Peta posisi duduk presisi per furnitur agar karakter benar-benar duduk DI ATAS kursi/bangku/sofa/beanbag
  const seatMap = useMemo(() => {
    const map = new Map<
      string,
      { offsetX: number; offsetZ: number; seatY: number; yaw: number; isDesk: boolean }
    >();
    for (const item of FLOOR_FURNITURE[floor]) {
      if (item.kind === 'desk_monitor' || item.kind === 'meeting_table') {
        if (item.facing === 'north') {
          map.set(`${item.col},${item.row - 1}`, {
            offsetX: 0,
            offsetZ: 0.12,
            seatY: -0.03,
            yaw: 0, // Menghadap layar meja sisi selatan (+Z)
            isDesk: true,
          });
        } else {
          map.set(`${item.col},${item.row + 1}`, {
            offsetX: 0,
            offsetZ: -0.12,
            seatY: -0.03,
            yaw: Math.PI, // Menghadap layar/meja (-Z)
            isDesk: true,
          });
        }
      } else if (item.kind === 'park_bench' || item.kind === 'sofa') {
        map.set(`${item.col},${item.row + 1}`, {
          offsetX: 0,
          offsetZ: -0.94, // Geser tepat ke atas dudukan bangku/sofa
          seatY: 0.02,
          yaw: 0, // Duduk menghadap depan (+Z), punggung bersandar di sandaran!
          isDesk: false,
        });
      } else if (item.kind === 'beanbag') {
        if (item.facing === 'north') {
          map.set(`${item.col},${item.row - 1}`, {
            offsetX: 0,
            offsetZ: 0.96,
            seatY: -0.02,
            yaw: Math.PI, // Duduk menghadap mesin Arcade (-Z)
            isDesk: false,
          });
        } else {
          map.set(`${item.col},${item.row + 1}`, {
            offsetX: 0,
            offsetZ: -0.96, // Duduk tepat di atas beanbag
            seatY: -0.02,
            yaw: 0,
            isDesk: false,
          });
        }
      } else if (item.kind === 'cafe_table') {
        map.set(`${item.col - 1},${item.row}`, {
          offsetX: 0.32,
          offsetZ: 0,
          seatY: 0.0,
          yaw: Math.PI / 2, // Menghadap meja kafe (+X)
          isDesk: false,
        });
        map.set(`${item.col + 1},${item.row}`, {
          offsetX: -0.32,
          offsetZ: 0,
          seatY: 0.0,
          yaw: -Math.PI / 2, // Menghadap meja kafe (-X)
          isDesk: false,
        });
      }
    }
    return map;
  }, [floor]);

  // Cleanup posisi saat unmount
  useEffect(() => {
    const posMap = characterPositionsRef?.current;
    return () => {
      posMap?.delete(profile.id);
    };
  }, [characterPositionsRef, profile.id]);

  // State gerak berbasis antrean jalur A* (tile-by-tile melewati pintu & lintas lantai lewat tangga!)
  const motionRef = useRef({
    x: startX,
    z: startZ,
    currentTile: { ...initialTile },
    pathQueue: [] as TileCoord[],
    pendingThought: undefined as string | undefined,
    pendingTargetFloor: null as FloorNumber | null,
    lastFloor: floor,
    isFindingPath: false,
    waitTimer: 1.2 + Math.random() * 3.5,
    isMoving: false,
    yaw: Math.random() * Math.PI * 2,
    elapsed: Math.random() * Math.PI * 2,
    seatOffsetX: 0,
    seatOffsetZ: 0,
    animatedY: floorElevationY,
  });

  // Jika karakter baru pindah lantai lewat tangga, langsung jalan keluar dari ruang tangga ke spot santai lantai baru!
  useEffect(() => {
    const m = motionRef.current;
    if (m.lastFloor === floor) return;
    m.lastFloor = floor;
    m.pendingTargetFloor = null;
    m.currentTile = { ...STAIRS_PORTAL_TILE };
    const [sx, sz] = tileToWorld(STAIRS_PORTAL_TILE.col, STAIRS_PORTAL_TILE.row);
    m.x = sx;
    m.z = sz;
    m.pathQueue = [];

    const spots = FLOOR_WANDER_SPOTS[floor];
    const dest = spots[Math.floor(Math.random() * spots.length)];
    if (!dest) return;

    let cancelled = false;
    m.isFindingPath = true;
    void pathfinder
      .findTilePath(STAIRS_PORTAL_TILE, dest.tile, floor)
      .then((path) => {
        if (cancelled) return;
        m.isFindingPath = false;
        if (path.length > 1) {
          m.pathQueue = path.slice(1);
          m.pendingThought = dest.thought;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [floor, pathfinder]);

  // Saat ada perintah/zona live (misal BRIEFING -> meeting, WORKING -> desk/server_rack),
  // langsung cari jalur A* melewati pintu di Lantai 1 (berlaku untuk 4 AI Utama MAUPUN NPC AI Worker seperti Nadia!)
  useEffect(() => {
    if (floor !== 1) return;
    if (state === 'IDLE' && !bubbleText) return;

    const destTile = resolveAgentZoneTile(
      profile.id,
      targetZone,
      profile.deskTile,
      homeFloor,
    );
    const m = motionRef.current;
    if (
      m.currentTile.col === destTile.col &&
      m.currentTile.row === destTile.row
    ) {
      return;
    }

    let cancelled = false;
    m.isFindingPath = true;
    m.pendingThought = undefined;
    m.pendingTargetFloor = null;
    setAmbientBubble(undefined);

    void pathfinder
      .findTilePath(m.currentTile, destTile, floor)
      .then((path) => {
        if (cancelled) return;
        m.isFindingPath = false;
        const steps =
          path.length > 1 ? path.slice(1) : path.length === 1 ? path : [];
        m.pathQueue = steps;
      });

    return () => {
      cancelled = true;
    };
  }, [
    profile.id,
    profile.deskTile,
    homeFloor,
    floor,
    state,
    targetZone,
    bubbleText,
    pathfinder,
  ]);

  // Reaksi saat Boss menekan tombol Puji / Kopi / Sapa / Tegur + Partikel 3D
  useEffect(() => {
    if (!bossReaction) return;
    const list = BOSS_REACTION_BUBBLES[bossReaction.action];
    const line = list[Math.floor(Math.random() * list.length)]!;
    const symbolMap: Record<BossInteractionType, string> = {
      praise: '❤️',
      coffee: '☕',
      greet: '✨',
      scold: '⚡',
    };
    setReactionBubble(line);
    setReactionMood(bossReaction.action === 'scold' ? 'nervous' : 'happy');
    setParticleSymbol(symbolMap[bossReaction.action]);

    const timer = window.setTimeout(() => {
      setReactionBubble(undefined);
      setReactionMood('none');
      setParticleSymbol(null);
    }, 3400);

    return () => window.clearTimeout(timer);
  }, [bossReaction]);

  const effectiveBubble = reactionBubble ?? bubbleText ?? ambientBubble;

  const nameplateTexture = useMemo(
    () =>
      createNameplateTexture(
        profile.avatarEmoji,
        profile.displayName,
        STATE_DOT_HEX[state],
        effectiveBubble,
      ),
    [profile.avatarEmoji, profile.displayName, state, effectiveBubble],
  );

  useEffect(() => {
    return () => {
      nameplateTexture.dispose();
    };
  }, [nameplateTexture]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const m = motionRef.current;
    m.elapsed += dt;
    const t = m.elapsed;

    m.animatedY = floorElevationY;

    // 1. Ikuti antrean jalur A* (tile demi tile melewati pintu & memutari meja)
    if (m.pathQueue.length > 0) {
      const nextTile = m.pathQueue[0]!;
      const [tx, tz] = tileToWorld(nextTile.col, nextTile.row);
      const dx = tx - m.x;
      const dz = tz - m.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.06) {
        m.isMoving = true;
        const speed = state === 'IDLE' ? 2.1 : 2.9;
        const step = Math.min(dist, speed * dt);
        m.x += (dx / dist) * step;
        m.z += (dz / dist) * step;

        const desiredYaw = Math.atan2(dx, dz);
        let diff = desiredYaw - m.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        m.yaw += diff * Math.min(1, dt * 11);
      } else {
        m.x = tx;
        m.z = tz;
        m.currentTile = { ...nextTile };
        m.pathQueue.shift();

        if (m.pathQueue.length === 0) {
          m.isMoving = false;
          // Jika karakter baru sampai di tangga untuk pindah lantai:
          if (m.pendingTargetFloor !== null && onRequestFloorChange) {
            const targetFl = m.pendingTargetFloor;
            m.pendingTargetFloor = null;
            const moved = onRequestFloorChange(profile.id, targetFl);
            if (!moved) {
              setAmbientBubble(undefined);
              m.waitTimer = 3.5;
            }
          } else {
            if (m.pendingThought) {
              setAmbientBubble(`💭 ${m.pendingThought}`);
              m.pendingThought = undefined;
            }
            m.waitTimer = 5.0 + Math.random() * 4.5;
          }
        }
      }
    } else {
      m.isMoving = false;

      // 2. Jika IDLE & Ambient aktif: pilih naik/turun tangga antar lantai (termasuk ke L3 Rooftop!) atau jalan santai di lantai ini
      if (ambientEnabled && state === 'IDLE' && !m.isFindingPath) {
        m.waitTimer -= dt;
        if (m.waitTimer <= 0) {
          const wantCrossFloor =
            Boolean(onRequestFloorChange) && Math.random() < 0.38;

          if (wantCrossFloor) {
            const nextFloor: FloorNumber =
              floor === 3
                ? Math.random() < 0.78
                  ? homeFloor
                  : homeFloor === 1
                    ? 2
                    : 1
                : Math.random() < 0.78
                  ? 3
                  : floor === 1
                    ? 2
                    : 1;

            if (nextFloor !== floor) {
              m.isFindingPath = true;
              const travelMsg =
                nextFloor === 3
                  ? 'Naik ke Rooftop Chill 🌿'
                  : nextFloor > floor
                    ? `Naik tangga ke L${nextFloor} ⬆️`
                    : `Turun tangga ke L${nextFloor} ⬇️`;
              setAmbientBubble(travelMsg);

              void pathfinder
                .findTilePath(m.currentTile, STAIRS_PORTAL_TILE, floor)
                .then((path) => {
                  m.isFindingPath = false;
                  if (path.length > 1) {
                    m.pathQueue = path.slice(1);
                    m.pendingTargetFloor = nextFloor;
                  } else if (
                    m.currentTile.col === STAIRS_PORTAL_TILE.col &&
                    m.currentTile.row === STAIRS_PORTAL_TILE.row &&
                    onRequestFloorChange
                  ) {
                    onRequestFloorChange(profile.id, nextFloor);
                  } else {
                    m.waitTimer = 3.0;
                  }
                });
            } else {
              m.waitTimer = 3.0;
            }
          } else {
            const spots = FLOOR_WANDER_SPOTS[floor];
            const chosen = spots[Math.floor(Math.random() * spots.length)];
            if (chosen) {
              m.isFindingPath = true;
              setAmbientBubble(undefined);
              void pathfinder
                .findTilePath(m.currentTile, chosen.tile, floor)
                .then((path) => {
                  m.isFindingPath = false;
                  if (path.length > 1) {
                    m.pathQueue = path.slice(1);
                    m.pendingThought = chosen.thought;
                  } else {
                    m.waitTimer = 3.0;
                  }
                });
            } else {
              m.waitTimer = 4.0;
            }
          }
        }
      }
    }

    const activeSeat = !m.isMoving
      ? (seatMap.get(`${m.currentTile.col},${m.currentTile.row}`) ?? null)
      : null;
    const isAtSeat =
      activeSeat !== null ||
      (!m.isMoving && (state === 'WORKING' || state === 'BRIEFING'));

    // Geser halus ke atas dudukan kursi/bangku/sofa/beanbag dan hadapkan sesuai arah kursi
    const targetSeatX = activeSeat?.offsetX ?? 0;
    const targetSeatZ = activeSeat?.offsetZ ?? 0;
    m.seatOffsetX += (targetSeatX - m.seatOffsetX) * Math.min(1, dt * 8);
    m.seatOffsetZ += (targetSeatZ - m.seatOffsetZ) * Math.min(1, dt * 8);

    if (isAtSeat) {
      const targetYaw = activeSeat ? activeSeat.yaw : Math.PI;
      let diff = targetYaw - m.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      m.yaw += diff * Math.min(1, dt * 8);
    }

    const renderX = m.x + m.seatOffsetX;
    const renderZ = m.z + m.seatOffsetZ;

    // Laporkan posisi live ke characterPositionsRef agar Pintu Kaca otomatis buka-tutup
    if (characterPositionsRef) {
      characterPositionsRef.current.set(profile.id, {
        floor,
        x: renderX,
        z: renderZ,
      });
    }

    if (rootRef.current) {
      const jitterX =
        reactionMood === 'nervous' ? Math.sin(t * 42) * 0.04 : 0;
      rootRef.current.position.set(renderX + jitterX, m.animatedY, renderZ);
      rootRef.current.rotation.y = m.yaw;
    }

    // 3. Animasi ayunan tangan/kaki, pose duduk di kursi, & ekspresi tubuh
    const walkSwing = m.isMoving ? Math.sin(t * 11) * 0.52 : 0;
    const isTyping =
      state === 'WORKING' || (activeSeat?.isDesk === true && state === 'IDLE');
    const workSwing =
      state === 'WORKING'
        ? Math.sin(t * 16) * 0.25 - 0.85
        : isTyping
          ? Math.sin(t * 6) * 0.08 - 0.65
          : 0;

    if (leftLegRef.current && rightLegRef.current) {
      if (isAtSeat) {
        // Kaki menekuk ke depan di atas dudukan kursi/bangku
        leftLegRef.current.rotation.x = -Math.PI / 2.25;
        rightLegRef.current.rotation.x = -Math.PI / 2.25;
        leftLegRef.current.position.set(-0.1, 0.27, 0.13);
        rightLegRef.current.position.set(0.1, 0.27, 0.13);
      } else {
        leftLegRef.current.rotation.x = walkSwing;
        rightLegRef.current.rotation.x = -walkSwing;
        leftLegRef.current.position.set(-0.1, 0.19, 0);
        rightLegRef.current.position.set(0.1, 0.19, 0);
      }
    }

    if (leftArmRef.current) {
      leftArmRef.current.rotation.x = isTyping
        ? workSwing
        : isAtSeat
          ? -0.25
          : -walkSwing * 0.8;
    }
    if (rightArmRef.current) {
      rightArmRef.current.rotation.x = isTyping
        ? state === 'WORKING'
          ? -Math.sin(t * 16) * 0.25 - 0.85
          : workSwing
        : isAtSeat
          ? -0.25
          : walkSwing * 0.8;
    }

    if (bodyRef.current) {
      const seatBaseY = activeSeat?.seatY ?? -0.05;
      const bob =
        reactionMood === 'happy' || state === 'CELEBRATING'
          ? Math.abs(Math.sin(t * 9)) * 0.24
          : isAtSeat
            ? seatBaseY + Math.sin(t * 2.2) * 0.012
            : m.isMoving
              ? Math.abs(Math.sin(t * 11)) * 0.065
              : Math.sin(t * 2.4) * 0.025;
      bodyRef.current.position.y = bob;
    }

    // 4. Proyeksikan posisi kepala ke koordinat layar 2D (memperhitungkan elevasi vertikal live)
    if (isSelected && onSelectedScreenPos) {
      projVec.set(renderX, m.animatedY + 1.95, renderZ);
      projVec.project(camera);
      const sx = (projVec.x * 0.5 + 0.5) * size.width;
      const sy = (-projVec.y * 0.5 + 0.5) * size.height;
      onSelectedScreenPos({ x: sx, y: sy });
    }
  });

  const ringColor =
    reactionMood === 'happy'
      ? '#4ade80'
      : reactionMood === 'nervous'
        ? '#f43f5e'
        : isSelected || hovered
          ? '#38bdf8'
          : profile.accentColor;

  return (
    <group
      ref={rootRef}
      visible={isVisible}
      position={[startX, 0, startZ]}
      onClick={(e) => {
        if (!isVisible) return;
        e.stopPropagation();
        onSelect(profile.id);
      }}
      onPointerOver={(e) => {
        if (!isVisible) return;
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
        <ringGeometry args={[0.26, isSelected || hovered ? 0.44 : 0.36, 20]} />
        <meshBasicMaterial
          color={ringColor}
          transparent
          opacity={isSelected || hovered ? 0.95 : isCoreAgent ? 0.72 : 0.42}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <circleGeometry args={[0.27, 16]} />
        <meshBasicMaterial color="#020617" transparent opacity={0.45} />
      </mesh>

      {/* Tubuh Voxel 3D */}
      <group ref={bodyRef}>
        <mesh ref={leftLegRef} position={[-0.1, 0.19, 0]} castShadow>
          <boxGeometry args={[0.14, 0.36, 0.16]} />
          <meshStandardMaterial color="#1e293b" roughness={0.8} />
        </mesh>
        <mesh ref={rightLegRef} position={[0.1, 0.19, 0]} castShadow>
          <boxGeometry args={[0.14, 0.36, 0.16]} />
          <meshStandardMaterial color="#1e293b" roughness={0.8} />
        </mesh>

        <mesh position={[0, 0.56, 0]} castShadow>
          <boxGeometry args={[0.4, 0.42, 0.24]} />
          <meshStandardMaterial
            color={profile.accentColor}
            roughness={0.55}
            metalness={0.08}
          />
        </mesh>

        <mesh position={[0, 0.74, 0.1]}>
          <boxGeometry args={[0.16, 0.08, 0.06]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.7} />
        </mesh>

        <mesh ref={leftArmRef} position={[-0.27, 0.56, 0]} castShadow>
          <boxGeometry args={[0.12, 0.36, 0.14]} />
          <meshStandardMaterial color={profile.accentColor} roughness={0.6} />
        </mesh>
        <mesh ref={rightArmRef} position={[0.27, 0.56, 0]} castShadow>
          <boxGeometry args={[0.12, 0.36, 0.14]} />
          <meshStandardMaterial color={profile.accentColor} roughness={0.6} />
        </mesh>

        <mesh position={[0, 0.98, 0]} castShadow>
          <boxGeometry args={[0.38, 0.36, 0.36]} />
          <meshStandardMaterial color="#fde68a" roughness={0.65} />
        </mesh>

        <mesh position={[0, 1.15, -0.02]} castShadow>
          <boxGeometry args={[0.41, 0.11, 0.39]} />
          <meshStandardMaterial
            color={isCoreAgent ? '#0f172a' : '#334155'}
            roughness={0.85}
          />
        </mesh>

        {/* Mata (berubah ekspresi saat happy/nervous) */}
        <mesh position={[-0.08, 0.99, 0.185]}>
          <boxGeometry
            args={[
              0.055,
              reactionMood === 'happy' ? 0.035 : 0.065,
              0.02,
            ]}
          />
          <meshBasicMaterial color="#0f172a" />
        </mesh>
        <mesh position={[0.08, 0.99, 0.185]}>
          <boxGeometry
            args={[
              0.055,
              reactionMood === 'happy' ? 0.035 : 0.065,
              0.02,
            ]}
          />
          <meshBasicMaterial color="#0f172a" />
        </mesh>
        {/* Aksesori 3D unik per peran (Kacamata/Dasi, Headphone, Topi, Beanie) */}
        <CharacterAccessory3D
          kind={accessoryKind}
          accentColor={profile.accentColor}
        />
      </group>

      {/* Partikel 3D melayang saat interaksi Boss atau sedang WORKING */}
      {particleSymbol ? (
        <FloatingEmoteParticles3D symbol={particleSymbol} />
      ) : state === 'WORKING' ? (
        <FloatingEmoteParticles3D symbol="💻" />
      ) : null}

      {/* Label Nama & Speech Bubble (Native Three.js Billboard Sprite) */}
      <sprite position={[0, 1.58, 0]} scale={[2.35, 0.88, 1]} renderOrder={15}>
        <spriteMaterial map={nameplateTexture} transparent depthWrite={false} />
      </sprite>
    </group>
  );
}
