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
import type { TileCoord } from '@/features/office-game/systems/PathfinderSystem';
import {
  CAMPUS_SEAT_MAP,
  CAMPUS_WANDER_SPOTS,
  CampusPathfinder,
  campusTileToWorld,
  resolveCampusZoneTile,
} from './campusMap.config';
import type { CharacterWorldPos } from './Office3DFloorPlane';
import { CampusOccupancyManager } from './CampusOccupancyManager';
import { SimsCharacterMesh, type SimsRigRefs } from './SimsCharacterMesh';

export interface BossReactionPayload {
  action: BossInteractionType;
  seq: number;
}

export interface VoxelCharacter3DProps {
  profile: AgentProfile;
  isCoreAgent: boolean;
  initialTile: TileCoord;
  pathfinder: CampusPathfinder;
  occupancy: CampusOccupancyManager;
  state?: AgentVisualState;
  targetZone?: OfficeZoneTarget;
  bubbleText?: string;
  ambientEnabled: boolean;
  isVisible: boolean;
  isSelected: boolean;
  characterPositionsRef?: React.MutableRefObject<Map<string, CharacterWorldPos>>;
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
    groupRef.current.position.y = 1.78 + Math.min(t * 0.42, 0.95);
    groupRef.current.rotation.y = t * 1.4;
  });

  return (
    <group ref={groupRef} position={[0, 1.78, 0]}>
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
 * Karakter 3D dengan Pathfinding A* (EasyStar.js) Single-Floor Campus (36×22)
 * melewati pintu kaca otomatis, sinkron zona tugas real-time, ambient wander, & interaksi Boss.
 */
export function VoxelCharacter3D({
  profile,
  isCoreAgent,
  initialTile,
  pathfinder,
  occupancy,
  state = 'IDLE',
  targetZone = 'lounge',
  bubbleText,
  ambientEnabled,
  isVisible,
  isSelected,
  characterPositionsRef,
  bossReaction,
  onSelect,
  onSelectedScreenPos,
}: VoxelCharacter3DProps) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyGroupRef = useRef<THREE.Group>(null);
  const headGroupRef = useRef<THREE.Group>(null);
  const leftShoulderRef = useRef<THREE.Group>(null);
  const rightShoulderRef = useRef<THREE.Group>(null);
  const leftElbowRef = useRef<THREE.Group>(null);
  const rightElbowRef = useRef<THREE.Group>(null);
  const leftHipRef = useRef<THREE.Group>(null);
  const rightHipRef = useRef<THREE.Group>(null);
  const leftKneeRef = useRef<THREE.Group>(null);
  const rightKneeRef = useRef<THREE.Group>(null);
  const plumbobRef = useRef<THREE.Mesh>(null);

  const rigRefs = useMemo<SimsRigRefs>(
    () => ({
      bodyGroupRef,
      headGroupRef,
      leftShoulderRef,
      rightShoulderRef,
      leftElbowRef,
      rightElbowRef,
      leftHipRef,
      rightHipRef,
      leftKneeRef,
      rightKneeRef,
      plumbobRef,
    }),
    [],
  );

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

  const [startX, startZ] = useMemo(
    () => campusTileToWorld(initialTile.col, initialTile.row),
    [initialTile.col, initialTile.row],
  );

  // Registrasi okupansi awal & cleanup posisi saat unmount
  useEffect(() => {
    occupancy.reserveTile(profile.id, initialTile, 'wander');
    const posMap = characterPositionsRef?.current;
    return () => {
      occupancy.releaseAgent(profile.id);
      posMap?.delete(profile.id);
    };
  }, [occupancy, characterPositionsRef, profile.id, initialTile]);

  // State gerak berbasis antrean jalur A* lintas 8 ruangan Campus
  const motionRef = useRef({
    x: startX,
    z: startZ,
    currentTile: { ...initialTile },
    pathQueue: [] as TileCoord[],
    pendingThought: undefined as string | undefined,
    isFindingPath: false,
    waitTimer: 1.2 + Math.random() * 3.5,
    isMoving: false,
    yaw: Math.random() * Math.PI * 2,
    elapsed: Math.random() * Math.PI * 2,
    seatOffsetX: 0,
    seatOffsetZ: 0,
    sepX: 0,
    sepZ: 0,
  });

  // Saat ada perintah/zona live (misal BRIEFING -> Ruang Rapat, WORKING -> Desk/Server Rack),
  // pesan ubin tujuan (prioritas tugas) & cari jalur A* melewati pintu kaca antar ruangan!
  useEffect(() => {
    if (state === 'IDLE' && !bubbleText) return;

    const desiredTile = resolveCampusZoneTile(profile.id, targetZone);
    const destTile = occupancy.findNearestFreeTile(
      profile.id,
      desiredTile,
      'task',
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
    setAmbientBubble(undefined);

    void pathfinder.findTilePath(m.currentTile, destTile).then((path) => {
      if (cancelled) return;
      m.isFindingPath = false;
      m.pathQueue = path;
    });

    return () => {
      cancelled = true;
    };
  }, [profile.id, state, targetZone, bubbleText, pathfinder, occupancy]);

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

    let vx = 0;
    let vz = 0;

    // 1. Ikuti antrean jalur A* (tile demi tile melewati pintu & memutari meja)
    if (m.pathQueue.length > 0) {
      const nextTile = m.pathQueue[0]!;
      const [tx, tz] = campusTileToWorld(nextTile.col, nextTile.row);
      const dx = tx - m.x;
      const dz = tz - m.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.06) {
        m.isMoving = true;
        const speed = state === 'IDLE' ? 2.15 : 3.0;
        const step = Math.min(dist, speed * dt);
        vx = (dx / dist) * speed;
        vz = (dz / dist) * speed;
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
          m.waitTimer = 5.0 + Math.random() * 5.0;
        }
      }
    } else {
      m.isMoving = false;

      // 2. Jika IDLE & Ambient aktif: segera mengalah jika kursi dipesan tugas, atau jalan ke spot bebas
      if (ambientEnabled && state === 'IDLE' && !m.isFindingPath) {
        if (occupancy.isEvicted(profile.id, m.currentTile)) {
          m.waitTimer = Math.min(m.waitTimer, 0.15);
        }
        m.waitTimer -= dt;
        if (m.waitTimer <= 0) {
          const chosen = occupancy.pickFreeWanderSpot(
            profile.id,
            CAMPUS_WANDER_SPOTS,
            m.currentTile,
          );
          if (chosen) {
            m.isFindingPath = true;
            setAmbientBubble(undefined);
            void pathfinder
              .findTilePath(m.currentTile, chosen.tile)
              .then((path) => {
                m.isFindingPath = false;
                if (path.length > 0) {
                  m.pathQueue = path;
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

    const activeSeat = !m.isMoving
      ? (CAMPUS_SEAT_MAP.get(`${m.currentTile.col},${m.currentTile.row}`) ??
        null)
      : null;
    const isAtSeat =
      activeSeat !== null ||
      (!m.isMoving && (state === 'WORKING' || state === 'BRIEFING'));

    // Geser halus ke atas dudukan kursi/sofa/beanbag & hadapkan sesuai arah kursi
    const targetSeatX = activeSeat?.offsetX ?? 0;
    const targetSeatZ = activeSeat?.offsetZ ?? 0;
    m.seatOffsetX += (targetSeatX - m.seatOffsetX) * Math.min(1, dt * 8);
    m.seatOffsetZ += (targetSeatZ - m.seatOffsetZ) * Math.min(1, dt * 8);

    const baseX = m.x + m.seatOffsetX;
    const baseZ = m.z + m.seatOffsetZ;

    // 2b. Anti-Tabrakan & Pemisahan Jarak Personal (bebas tumpang-tindih & aman dari dinding)
    const { sepX, sepZ } = occupancy.computeSafeSeparationOffset(
      profile.id,
      baseX,
      baseZ,
      m.sepX,
      m.sepZ,
      vx,
      vz,
      m.isMoving,
      isAtSeat,
      dt,
    );
    m.sepX = sepX;
    m.sepZ = sepZ;

    const renderX = baseX + m.sepX;
    const renderZ = baseZ + m.sepZ;

    if (isAtSeat) {
      const targetYaw = activeSeat ? activeSeat.yaw : Math.PI;
      let diff = targetYaw - m.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      m.yaw += diff * Math.min(1, dt * 8);
    } else if (!m.isMoving && state === 'IDLE') {
      // Berdiri santai menghadap rekan terdekat saat berinteraksi / mengobrol
      const peerYaw = occupancy.findNearbyChatPeerYaw(
        profile.id,
        renderX,
        renderZ,
      );
      if (peerYaw !== null) {
        let diff = peerYaw - m.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        m.yaw += diff * Math.min(1, dt * 4.5);
      }
    }

    occupancy.updateLivePose(profile.id, {
      x: renderX,
      z: renderZ,
      vx,
      vz,
      isMoving: m.isMoving,
      isSeated: isAtSeat,
      isIdle: state === 'IDLE',
    });

    // Laporkan posisi live ke characterPositionsRef agar Pintu Kaca otomatis buka-tutup
    if (characterPositionsRef) {
      characterPositionsRef.current.set(profile.id, {
        floor: 1,
        x: renderX,
        z: renderZ,
      });
    }

    if (rootRef.current) {
      const jitterX =
        reactionMood === 'nervous' ? Math.sin(t * 42) * 0.04 : 0;
      rootRef.current.position.set(renderX + jitterX, 0, renderZ);
      rootRef.current.rotation.y = m.yaw;
    }

    // 3. Animasi sendi halus bergaya The Sims (berjalan, duduk, mengetik, santai, & selebrasi)
    const blend = Math.min(1, dt * 12);
    const isTyping =
      state === 'WORKING' || (activeSeat?.isDesk === true && state === 'IDLE');
    const isCelebrating = reactionMood === 'happy' || state === 'CELEBRATING';

    // Target sudut sendi pinggul & lutut
    const stride = m.isMoving ? Math.sin(t * 9.5) * 0.56 : 0;
    const targetLeftHipX = isAtSeat ? -Math.PI / 2.06 : stride;
    const targetRightHipX = isAtSeat ? -Math.PI / 2.06 : -stride;
    const targetLeftKneeX = isAtSeat
      ? Math.PI / 2.06
      : m.isMoving
        ? Math.max(0, -Math.sin(t * 9.5)) * 0.55
        : 0;
    const targetRightKneeX = isAtSeat
      ? Math.PI / 2.06
      : m.isMoving
        ? Math.max(0, Math.sin(t * 9.5)) * 0.55
        : 0;

    if (leftHipRef.current && rightHipRef.current) {
      leftHipRef.current.rotation.x +=
        (targetLeftHipX - leftHipRef.current.rotation.x) * blend;
      rightHipRef.current.rotation.x +=
        (targetRightHipX - rightHipRef.current.rotation.x) * blend;
    }
    if (leftKneeRef.current && rightKneeRef.current) {
      leftKneeRef.current.rotation.x +=
        (targetLeftKneeX - leftKneeRef.current.rotation.x) * blend;
      rightKneeRef.current.rotation.x +=
        (targetRightKneeX - rightKneeRef.current.rotation.x) * blend;
    }

    // Target sudut sendi bahu & siku
    const typeWave = state === 'WORKING' ? Math.sin(t * 14) * 0.14 : Math.sin(t * 5) * 0.05;
    const targetLeftShoulderX = isCelebrating
      ? -2.25 + Math.sin(t * 11) * 0.2
      : isTyping
        ? -0.56
        : isAtSeat
          ? -0.24
          : -stride * 0.72;
    const targetRightShoulderX = isCelebrating
      ? -2.25 - Math.sin(t * 11) * 0.2
      : isTyping
        ? -0.56
        : isAtSeat
          ? -0.24
          : stride * 0.72;
    const targetLeftElbowX = isCelebrating
      ? -0.42
      : isTyping
        ? -0.95 + typeWave
        : isAtSeat
          ? -0.48
          : m.isMoving
            ? -0.28
            : -0.08;
    const targetRightElbowX = isCelebrating
      ? -0.42
      : isTyping
        ? -0.95 - typeWave
        : isAtSeat
          ? -0.48
          : m.isMoving
            ? -0.28
            : -0.08;

    if (leftShoulderRef.current && rightShoulderRef.current) {
      leftShoulderRef.current.rotation.x +=
        (targetLeftShoulderX - leftShoulderRef.current.rotation.x) * blend;
      rightShoulderRef.current.rotation.x +=
        (targetRightShoulderX - rightShoulderRef.current.rotation.x) * blend;
      leftShoulderRef.current.rotation.z = isCelebrating ? -0.24 : -0.07;
      rightShoulderRef.current.rotation.z = isCelebrating ? 0.24 : 0.07;
    }
    if (leftElbowRef.current && rightElbowRef.current) {
      leftElbowRef.current.rotation.x +=
        (targetLeftElbowX - leftElbowRef.current.rotation.x) * blend;
      rightElbowRef.current.rotation.x +=
        (targetRightElbowX - rightElbowRef.current.rotation.x) * blend;
    }

    // Anggukan & lirikan kepala natural
    if (headGroupRef.current) {
      const targetHeadX = isTyping
        ? 0.14
        : isCelebrating
          ? -0.14
          : Math.sin(t * 1.4) * 0.03;
      const targetHeadY =
        m.isMoving || isTyping ? 0 : Math.sin(t * 0.65) * 0.16;
      headGroupRef.current.rotation.x +=
        (targetHeadX - headGroupRef.current.rotation.x) * blend;
      headGroupRef.current.rotation.y +=
        (targetHeadY - headGroupRef.current.rotation.y) * blend;
    }

    // Tinggi badan saat berdiri, duduk di kursi/sofa, atau melompat senang
    if (bodyGroupRef.current) {
      const seatBaseY = -0.14 + (activeSeat?.seatY ?? 0);
      const targetBodyY = isCelebrating
        ? Math.abs(Math.sin(t * 8.5)) * 0.22
        : isAtSeat
          ? seatBaseY + Math.sin(t * 2.1) * 0.008
          : m.isMoving
            ? Math.abs(Math.sin(t * 9.5)) * 0.045
            : Math.sin(t * 2.2) * 0.015;
      bodyGroupRef.current.position.y +=
        (targetBodyY - bodyGroupRef.current.position.y) * Math.min(1, dt * 14);
      bodyGroupRef.current.rotation.x +=
        ((m.isMoving ? 0.06 : 0) - bodyGroupRef.current.rotation.x) * blend;
    }

    // Putar & apungkan kristal Plumbob Sims di atas kepala
    if (plumbobRef.current) {
      plumbobRef.current.rotation.y += dt * 1.85;
      const plumbobBaseY = isAtSeat ? 1.56 : 1.74;
      plumbobRef.current.position.y = plumbobBaseY + Math.sin(t * 3.0) * 0.05;
    }

    // 4. Proyeksikan posisi kepala ke koordinat layar 2D
    if (isSelected && onSelectedScreenPos) {
      projVec.set(renderX, 2.32, renderZ);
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
      {/* Bayangan lembut & cincin lantai indikator (di atas tinggi karpet) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.032, 0]}>
        <ringGeometry args={[0.26, isSelected || hovered ? 0.44 : 0.36, 20]} />
        <meshBasicMaterial
          color={ringColor}
          transparent
          opacity={isSelected || hovered ? 0.95 : isCoreAgent ? 0.72 : 0.42}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.028, 0]}>
        <circleGeometry args={[0.27, 16]} />
        <meshBasicMaterial color="#020617" transparent opacity={0.45} />
      </mesh>

      {/* Tubuh Humanoid Bergaya The Sims 3D */}
      <SimsCharacterMesh
        agentId={profile.id}
        accentColor={profile.accentColor}
        isCoreAgent={isCoreAgent}
        isSelected={isSelected}
        state={state}
        reactionMood={reactionMood}
        rigRefs={rigRefs}
      />

      {/* Partikel 3D melayang saat interaksi Boss atau sedang WORKING */}
      {particleSymbol ? (
        <FloatingEmoteParticles3D symbol={particleSymbol} />
      ) : state === 'WORKING' ? (
        <FloatingEmoteParticles3D symbol="💻" />
      ) : null}

      {/* Label Nama & Speech Bubble (Native Three.js Billboard Sprite) */}
      <sprite position={[0, 2.06, 0]} scale={[2.35, 0.88, 1]} renderOrder={15}>
        <spriteMaterial map={nameplateTexture} transparent depthWrite={false} />
      </sprite>
    </group>
  );
}
