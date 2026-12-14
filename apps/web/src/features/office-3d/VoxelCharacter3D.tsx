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
import { AGENT_ZONE_TILES } from '@/features/office-game/config/officeMap.config';
import { FLOOR_WANDER_SPOTS } from '@/features/office-game/systems/ambientScripts';
import type {
  PathfinderSystem,
  TileCoord,
} from '@/features/office-game/systems/PathfinderSystem';
import { tileToWorld } from './Office3DFloorPlane';

export interface BossReactionPayload {
  action: BossInteractionType;
  seq: number;
}

export interface VoxelCharacter3DProps {
  profile: AgentProfile;
  isCoreAgent: boolean;
  floor: FloorNumber;
  initialTile: TileCoord;
  pathfinder: PathfinderSystem;
  state?: AgentVisualState;
  targetZone?: OfficeZoneTarget;
  bubbleText?: string;
  ambientEnabled: boolean;
  isVisible: boolean;
  isSelected: boolean;
  bossReaction?: BossReactionPayload | null;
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

/**
 * Karakter 3D Low-Poly / Voxel dengan Pathfinding A* (EasyStar.js) anti tembus tembok,
 * sinkronisasi zona tugas real-time, ambient wander, serta reaksi interaksi Boss (Phase 6B-3).
 */
export function VoxelCharacter3D({
  profile,
  isCoreAgent,
  floor,
  initialTile,
  pathfinder,
  state = 'IDLE',
  targetZone = 'lounge',
  bubbleText,
  ambientEnabled,
  isVisible,
  isSelected,
  bossReaction,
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

  const [startX, startZ] = useMemo(
    () => tileToWorld(initialTile.col, initialTile.row),
    [initialTile.col, initialTile.row],
  );

  // State gerak berbasis antrean jalur A* (tile-by-tile melewati pintu!)
  const motionRef = useRef({
    x: startX,
    z: startZ,
    currentTile: { ...initialTile },
    pathQueue: [] as TileCoord[],
    pendingThought: undefined as string | undefined,
    isFindingPath: false,
    waitTimer: 1.5 + Math.random() * 4.0,
    isMoving: false,
    yaw: Math.random() * Math.PI * 2,
    elapsed: Math.random() * Math.PI * 2,
  });

  // Saat ada perintah/zona live (misal BRIEFING -> meeting, WORKING -> desk/server_rack),
  // langsung cari jalur A* melewati pintu!
  useEffect(() => {
    const zoneSet = AGENT_ZONE_TILES[profile.id];
    if (!zoneSet || floor !== 1) return;
    if (state === 'IDLE' && !bubbleText) return;

    const destTile = zoneSet[targetZone] ?? zoneSet.lounge;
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
    setAmbientBubble(undefined);

    void pathfinder
      .findTilePath(m.currentTile, destTile, floor)
      .then((path) => {
        if (cancelled) return;
        m.isFindingPath = false;
        // Buang tile pertama jika sama dengan posisi saat ini
        const steps =
          path.length > 1 ? path.slice(1) : path.length === 1 ? path : [];
        m.pathQueue = steps;
      });

    return () => {
      cancelled = true;
    };
  }, [profile.id, floor, state, targetZone, bubbleText, pathfinder]);

  // Reaksi saat Boss menekan tombol Puji / Kopi / Sapa / Tegur
  useEffect(() => {
    if (!bossReaction) return;
    const list = BOSS_REACTION_BUBBLES[bossReaction.action];
    const line = list[Math.floor(Math.random() * list.length)]!;
    setReactionBubble(line);
    setReactionMood(bossReaction.action === 'scold' ? 'nervous' : 'happy');

    const timer = window.setTimeout(() => {
      setReactionBubble(undefined);
      setReactionMood('none');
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
          if (m.pendingThought) {
            setAmbientBubble(`💭 ${m.pendingThought}`);
            m.pendingThought = undefined;
          }
          m.waitTimer = 5.0 + Math.random() * 4.5;
        }
      }
    } else {
      m.isMoving = false;

      // 2. Jika IDLE & Ambient aktif, pilih spot menarik di lantai ini lewat A* Pathfinding
      if (ambientEnabled && state === 'IDLE' && !m.isFindingPath) {
        m.waitTimer -= dt;
        if (m.waitTimer <= 0) {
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

    if (rootRef.current) {
      const jitterX =
        reactionMood === 'nervous' ? Math.sin(t * 42) * 0.04 : 0;
      rootRef.current.position.set(m.x + jitterX, 0, m.z);
      rootRef.current.rotation.y = m.yaw;
    }

    // 3. Animasi ayunan tangan/kaki & ekspresi tubuh
    const walkSwing = m.isMoving ? Math.sin(t * 11) * 0.52 : 0;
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
      const bob =
        reactionMood === 'happy' || state === 'CELEBRATING'
          ? Math.abs(Math.sin(t * 9)) * 0.24
          : m.isMoving
            ? Math.abs(Math.sin(t * 11)) * 0.065
            : Math.sin(t * 2.4) * 0.025;
      bodyRef.current.position.y = bob;
    }

    // 4. Proyeksikan posisi kepala ke koordinat layar 2D jika sedang dipilih (untuk Floating Action Bubble)
    if (isSelected && onSelectedScreenPos) {
      projVec.set(m.x, 1.95, m.z);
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
      </group>

      {/* Label Nama & Speech Bubble (Native Three.js Billboard Sprite) */}
      <sprite position={[0, 1.58, 0]} scale={[2.35, 0.88, 1]} renderOrder={15}>
        <spriteMaterial map={nameplateTexture} transparent depthWrite={false} />
      </sprite>
    </group>
  );
}
