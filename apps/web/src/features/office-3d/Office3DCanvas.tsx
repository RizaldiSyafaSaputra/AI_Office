'use client';

import type { AgentProfile, TaskStatus } from '@office/contracts';
import type { OfficeCharacterRow } from '@office/database';
import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  gameEventBus,
  type BossInteractionType,
} from '@/features/office-game/bridge/GameEventBus';
import {
  MAX_CHARACTERS_PER_FLOOR,
  OFFICE_NPC_ROSTER,
  type FloorNumber,
} from '@/features/office-game/config/npcRoster.config';
import {
  AGENT_ZONE_TILES,
  FLOOR_METADATA,
} from '@/features/office-game/config/officeMap.config';
import { PathfinderSystem } from '@/features/office-game/systems/PathfinderSystem';
import type { LiveAgentRuntimeState } from '@/hooks/useOfficeRealtime';
import { Office3DCanopyAndLights } from './Office3DCanopyAndLights';
import {
  Office3DFloorPlane,
  type CharacterWorldPos,
  type WallDisplayMode,
} from './Office3DFloorPlane';
import { Office3DFurniture } from './Office3DFurniture';
import {
  Office3DLighting,
  type LightingPreset,
  type RenderQualityMode,
} from './Office3DLighting';
import {
  VoxelCharacter3D,
  type BossReactionPayload,
} from './VoxelCharacter3D';

export interface Office3DCanvasProps {
  residents: AgentProfile[];
  dbCharacters: OfficeCharacterRow[];
  agentStates: Record<string, LiveAgentRuntimeState>;
  activeTaskStatus?: TaskStatus | 'IDLE';
  onSelectAgent: (agentId: string) => void;
}

const CORE_IDS = new Set(['manager', 'researcher', 'frontend', 'backend']);
const FLOOR_ELEVATION_STEP = 3.4;
const ALL_FLOORS: readonly FloorNumber[] = [1, 2, 3];

/** Mengarahkan fokus target Y OrbitControls secara halus saat memilih lantai di mode Gedung 3L */
function SmoothCameraTargetY({
  controlsRef,
  targetY,
}: {
  controlsRef: React.MutableRefObject<OrbitControlsImpl | null>;
  targetY: number;
}) {
  useFrame((_, delta) => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    const dy = targetY - ctrl.target.y;
    if (Math.abs(dy) > 0.01) {
      ctrl.target.y += dy * Math.min(1, delta * 6);
      ctrl.update();
    }
  });
  return null;
}

export default function Office3DCanvas({
  residents,
  dbCharacters,
  agentStates,
  activeTaskStatus = 'IDLE',
  onSelectAgent,
}: Office3DCanvasProps) {
  const [buildingMode, setBuildingMode] = useState<'stacked' | 'single'>(
    'stacked',
  );
  const [activeFloor, setActiveFloor] = useState<FloorNumber>(1);
  const [wallMode, setWallMode] = useState<WallDisplayMode>('glass');
  const [lightingPreset, setLightingPreset] =
    useState<LightingPreset>('night');
  const [qualityMode, setQualityMode] =
    useState<RenderQualityMode>('balanced');
  const [ambientEnabled, setAmbientEnabled] = useState(true);
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [bossReactions, setBossReactions] = useState<
    Record<string, BossReactionPayload>
  >({});
  const [demoOverrides, setDemoOverrides] = useState<
    Record<string, LiveAgentRuntimeState>
  >({});
  const [demoRunning, setDemoRunning] = useState(false);
  // Lantai aktif dinamis tiap karakter (bisa naik/turun tangga ke L3 Rooftop atau antar lantai!)
  const [characterFloors, setCharacterFloors] = useState<
    Record<string, FloorNumber>
  >({});
  const characterFloorsRef = useRef<Record<string, FloorNumber>>({});

  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const bubbleOverlayRef = useRef<HTMLDivElement | null>(null);
  const demoTimersRef = useRef<number[]>([]);
  // Shared live map posisi seluruh karakter untuk memicu animasi buka-tutup Pintu Kaca otomatis (0 re-render!)
  const characterPositionsRef = useRef<Map<string, CharacterWorldPos>>(
    new Map(),
  );

  // Satu instance PathfinderSystem (EasyStar.js A* untuk 3 lantai — anti tembus tembok!)
  const pathfinder = useMemo(() => new PathfinderSystem(), []);

  useEffect(() => {
    const unsubInteract = gameEventBus.on(
      'BOSS_INTERACT_AGENT',
      ({ agentId, action }) => {
        setBossReactions((prev) => ({
          ...prev,
          [agentId]: { action, seq: (prev[agentId]?.seq ?? 0) + 1 },
        }));
      },
    );
    return () => {
      unsubInteract();
      demoTimersRef.current.forEach((id) => window.clearTimeout(id));
      demoTimersRef.current = [];
    };
  }, []);

  const dbMap = useMemo(
    () => new Map(dbCharacters.map((c) => [c.id, c])),
    [dbCharacters],
  );

  const npcDefaultFloorMap = useMemo(
    () => new Map(OFFICE_NPC_ROSTER.map((n) => [n.id, n.homeFloor])),
    [],
  );

  const residentsWithFloor = useMemo(() => {
    return residents.map((profile) => {
      const db = dbMap.get(profile.id);
      const isCore = CORE_IDS.has(profile.id);
      const homeFloor = ((db?.home_floor as FloorNumber | undefined) ??
        npcDefaultFloorMap.get(profile.id) ??
        1) as FloorNumber;

      const coreZone = AGENT_ZONE_TILES[profile.id];
      const initialTile = coreZone
        ? coreZone.lounge
        : { col: profile.deskTile.x, row: profile.deskTile.y };

      return {
        profile,
        isCore,
        homeFloor,
        initialTile,
      };
    });
  }, [residents, dbMap, npcDefaultFloorMap]);

  // Inisialisasi lantai awal & auto-kembalikan 4 AI Utama ke L1 saat ada tugas nyata/demo
  useEffect(() => {
    setCharacterFloors((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const r of residentsWithFloor) {
        if (!next[r.profile.id]) {
          next[r.profile.id] = r.homeFloor;
          changed = true;
        }
        const live = demoOverrides[r.profile.id] ?? agentStates[r.profile.id];
        if (r.isCore && live && live.state !== 'IDLE' && next[r.profile.id] !== 1) {
          next[r.profile.id] = 1;
          changed = true;
        }
      }
      if (changed) {
        characterFloorsRef.current = next;
        return next;
      }
      return prev;
    });
  }, [residentsWithFloor, agentStates, demoOverrides]);

  const handleRequestFloorChange = useCallback(
    (agentId: string, toFloor: FloorNumber): boolean => {
      const currentMap = characterFloorsRef.current;
      let countOnTarget = 0;
      for (const f of Object.values(currentMap)) {
        if (f === toFloor) countOnTarget += 1;
      }
      if (countOnTarget >= MAX_CHARACTERS_PER_FLOOR) {
        return false;
      }
      const next = { ...currentMap, [agentId]: toFloor };
      characterFloorsRef.current = next;
      setCharacterFloors(next);
      return true;
    },
    [],
  );

  const floorCounts = useMemo(() => {
    const counts: Record<FloorNumber, number> = { 1: 0, 2: 0, 3: 0 };
    for (const r of residentsWithFloor) {
      const f = characterFloors[r.profile.id] ?? r.homeFloor;
      counts[f] += 1;
    }
    return counts;
  }, [residentsWithFloor, characterFloors]);

  const selectedResident = useMemo(
    () =>
      selectedAgentId
        ? (residentsWithFloor.find((r) => r.profile.id === selectedAgentId) ??
          null)
        : null,
    [residentsWithFloor, selectedAgentId],
  );

  const handleSelectedScreenPos = useCallback(
    (pos: { x: number; y: number } | null) => {
      const el = bubbleOverlayRef.current;
      if (!el || !pos) return;
      el.style.transform = `translate3d(${Math.round(pos.x)}px, ${Math.round(pos.y)}px, 0) translate(-50%, -100%)`;
      el.style.opacity = '1';
    },
    [],
  );

  function switchFloor(nextFloor: FloorNumber) {
    setSelectedAgentId(null);
    setActiveFloor(nextFloor);
  }

  function triggerBossAction(action: BossInteractionType) {
    if (!selectedAgentId) return;
    gameEventBus.emit('BOSS_INTERACT_AGENT', {
      agentId: selectedAgentId,
      action,
    });
    setSelectedAgentId(null);
  }

  function runZeroTokenDemo3D() {
    if (demoRunning) return;
    setDemoRunning(true);
    setSelectedAgentId(null);

    const schedule = (ms: number, fn: () => void) => {
      const id = window.setTimeout(fn, ms);
      demoTimersRef.current.push(id);
    };

    const setTeam = (
      entries: Record<
        string,
        {
          state: LiveAgentRuntimeState['state'];
          zone: LiveAgentRuntimeState['zone'];
          bubbleText?: string;
        }
      >,
    ) => {
      const mapped: Record<string, LiveAgentRuntimeState> = {};
      for (const [id, v] of Object.entries(entries)) {
        mapped[id] = {
          state: v.state,
          zone: v.zone,
          bubbleText: v.bubbleText,
        };
      }
      setDemoOverrides(mapped);
    };

    setTeam({
      manager: {
        state: 'BRIEFING',
        zone: 'meeting',
        bubbleText: 'Briefing pembagian tugas!',
      },
      researcher: {
        state: 'BRIEFING',
        zone: 'meeting',
        bubbleText: 'Siap menerima tugas!',
      },
      frontend: {
        state: 'BRIEFING',
        zone: 'meeting',
        bubbleText: 'Otw ke Meeting Room!',
      },
      backend: {
        state: 'BRIEFING',
        zone: 'meeting',
        bubbleText: 'Siap Boss!',
      },
    });

    schedule(4500, () => {
      setTeam({
        manager: {
          state: 'WORKING',
          zone: 'desk',
          bubbleText: 'Memantau progres tim...',
        },
        researcher: {
          state: 'WORKING',
          zone: 'desk',
          bubbleText: 'Cek dokumentasi Context7...',
        },
        frontend: {
          state: 'WORKING',
          zone: 'desk',
          bubbleText: 'Edit komponen UI...',
        },
        backend: {
          state: 'WORKING',
          zone: 'desk',
          bubbleText: 'Implementasi API...',
        },
      });
    });

    schedule(9200, () => {
      setDemoOverrides((prev) => ({
        ...prev,
        backend: {
          state: 'WORKING',
          zone: 'server_rack',
          bubbleText: 'Cek tsc --noEmit...',
        },
      }));
    });

    schedule(13200, () => {
      setTeam({
        manager: {
          state: 'CELEBRATING',
          zone: 'lounge',
          bubbleText: 'Tugas selesai! Siap Merge!',
        },
        researcher: {
          state: 'CELEBRATING',
          zone: 'lounge',
          bubbleText: 'Mantap! 0 Error!',
        },
        frontend: {
          state: 'CELEBRATING',
          zone: 'lounge',
          bubbleText: 'UI mulus!',
        },
        backend: {
          state: 'CELEBRATING',
          zone: 'lounge',
          bubbleText: 'Build hijau! ✅',
        },
      });
    });

    schedule(16800, () => {
      setDemoOverrides({});
      setDemoRunning(false);
    });
  }

  function cycleWallMode() {
    setWallMode((prev) =>
      prev === 'glass'
        ? 'cutaway'
        : prev === 'cutaway'
          ? 'low'
          : prev === 'low'
            ? 'full'
            : 'glass',
    );
  }

  function cycleLightingPreset() {
    setLightingPreset((prev) =>
      prev === 'night' ? 'sunset' : prev === 'sunset' ? 'day' : 'night',
    );
  }

  function resetCamera() {
    controlsRef.current?.reset();
  }

  const cameraTargetY =
    buildingMode === 'stacked'
      ? (activeFloor - 1) * FLOOR_ELEVATION_STEP + 0.8
      : 0.4;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#020617]">
      <Canvas
        shadows="percentage"
        dpr={qualityMode === 'ultra' ? [1, 2] : [1, 1.5]}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
        camera={{ position: [0, 17.5, 25], fov: 42, near: 0.1, far: 150 }}
        onPointerMissed={() => setSelectedAgentId(null)}
      >
        <Office3DLighting
          preset={lightingPreset}
          quality={qualityMode}
          isStacked={buildingMode === 'stacked'}
        />

        {/* Render ke-3 lantai gedung secara persisten */}
        {ALL_FLOORS.map((floorNum) => {
          const isFloorVisible =
            buildingMode === 'stacked' || floorNum === activeFloor;
          const floorY =
            buildingMode === 'stacked'
              ? (floorNum - 1) * FLOOR_ELEVATION_STEP
              : 0;

          return (
            <group
              key={`tower-floor-${floorNum}`}
              visible={isFloorVisible}
              position={[0, floorY, 0]}
            >
              <Office3DFloorPlane
                floor={floorNum}
                wallMode={wallMode}
                showLabels={floorNum === activeFloor}
                characterPositionsRef={characterPositionsRef}
              />

              <Office3DFurniture
                floor={floorNum}
                activeTaskStatus={
                  demoRunning ? 'IN_PROGRESS' : activeTaskStatus
                }
                onStairClick={switchFloor}
              />

              <Office3DCanopyAndLights
                floor={floorNum}
                lightingPreset={lightingPreset}
              />
            </group>
          );
        })}

        {/* Render 20 karakter persisten di level atas agar perpindahan lantai L1 <-> L2 <-> L3 mulus tanpa unmount! */}
        {residentsWithFloor.map(({ profile, isCore, homeFloor, initialTile }) => {
          const currentFloor = characterFloors[profile.id] ?? homeFloor;
          const isCharVisible =
            buildingMode === 'stacked' || currentFloor === activeFloor;
          const floorY =
            buildingMode === 'stacked'
              ? (currentFloor - 1) * FLOOR_ELEVATION_STEP
              : 0;
          const live = demoOverrides[profile.id] ?? agentStates[profile.id];
          const isSel = isCharVisible && selectedAgentId === profile.id;

          return (
            <VoxelCharacter3D
              key={profile.id}
              profile={profile}
              isCoreAgent={isCore}
              floor={currentFloor}
              homeFloor={homeFloor}
              initialTile={initialTile}
              pathfinder={pathfinder}
              state={live?.state ?? 'IDLE'}
              targetZone={live?.zone ?? 'lounge'}
              bubbleText={live?.bubbleText}
              ambientEnabled={ambientEnabled}
              isVisible={isCharVisible}
              isSelected={isSel}
              floorElevationY={floorY}
              characterPositionsRef={characterPositionsRef}
              bossReaction={bossReactions[profile.id] ?? null}
              onRequestFloorChange={handleRequestFloorChange}
              onSelect={(id) =>
                setSelectedAgentId((prev) => (prev === id ? null : id))
              }
              onSelectedScreenPos={isSel ? handleSelectedScreenPos : undefined}
            />
          );
        })}

        <SmoothCameraTargetY
          controlsRef={controlsRef}
          targetY={cameraTargetY}
        />

        <OrbitControls
          ref={controlsRef}
          makeDefault
          enableDamping
          dampingFactor={0.08}
          minDistance={7}
          maxDistance={48}
          maxPolarAngle={Math.PI / 2 - 0.06}
          target={[0, 3.2, 0]}
        />
      </Canvas>

      {/* Floating Action Bubble 3D di atas kepala karakter yang diklik */}
      {selectedResident ? (
        <div
          ref={bubbleOverlayRef}
          style={{ opacity: 0 }}
          className="pointer-events-auto fixed left-0 top-0 z-30 flex items-center gap-1 rounded-2xl border border-sky-500/60 bg-slate-950/95 px-2 py-1.5 shadow-2xl backdrop-blur-md transition-opacity duration-100"
        >
          <span className="px-1 text-[11px] font-bold text-slate-200">
            {selectedResident.profile.displayName}
          </span>
          <button
            type="button"
            onClick={() => triggerBossAction('praise')}
            title="Puji (+10% Morale)"
            className="rounded-lg bg-emerald-500/15 px-1.5 py-1 text-sm transition hover:scale-110 hover:bg-emerald-500/30"
          >
            👏
          </button>
          <button
            type="button"
            onClick={() => triggerBossAction('coffee')}
            title="Traktir Kopi (+12% Morale)"
            className="rounded-lg bg-amber-500/15 px-1.5 py-1 text-sm transition hover:scale-110 hover:bg-amber-500/30"
          >
            ☕
          </button>
          <button
            type="button"
            onClick={() => triggerBossAction('greet')}
            title="Sapa (+5% Morale)"
            className="rounded-lg bg-sky-500/15 px-1.5 py-1 text-sm transition hover:scale-110 hover:bg-sky-500/30"
          >
            👋
          </button>
          <button
            type="button"
            onClick={() => triggerBossAction('scold')}
            title="Tegur (-12% Morale)"
            className="rounded-lg bg-rose-500/15 px-1.5 py-1 text-sm transition hover:scale-110 hover:bg-rose-500/30"
          >
            😤
          </button>
          <button
            type="button"
            onClick={() => {
              const id = selectedResident.profile.id;
              setSelectedAgentId(null);
              onSelectAgent(id);
            }}
            title="Buka Detail & Log Aktivitas"
            className="rounded-lg border border-slate-700 bg-slate-900 px-1.5 py-1 text-xs transition hover:border-sky-400 hover:text-sky-300"
          >
            ℹ️
          </button>
        </div>
      ) : null}

      {/* Hint sudut pandang 3D */}
      <div className="pointer-events-none fixed bottom-16 right-4 z-20 rounded-lg border border-slate-800/80 bg-slate-950/75 px-2.5 py-1 text-[10px] text-slate-400 backdrop-blur-sm">
        🏢 {buildingMode === 'stacked' ? 'Gedung 3 Lantai Kaca' : 'Fokus 1 Lantai'} •{' '}
        <span className="text-sky-300">
          {FLOOR_METADATA[activeFloor].title}
        </span>
      </div>

      {/* Floating Controls Kanan Bawah */}
      <div className="pointer-events-auto fixed bottom-4 right-4 z-20 flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800/90 bg-slate-950/85 p-1.5 shadow-xl backdrop-blur-md">
        <button
          type="button"
          onClick={() =>
            setBuildingMode((m) => (m === 'stacked' ? 'single' : 'stacked'))
          }
          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
            buildingMode === 'stacked'
              ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
              : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
          }`}
          title="Tampilkan seluruh 3 lantai bertingkat sekaligus atau fokus 1 lantai"
        >
          {buildingMode === 'stacked' ? '🏢 Gedung 3L' : '📍 1 Lantai'}
        </button>

        <div className="flex items-center gap-0.5 rounded-lg border border-slate-700/80 bg-slate-900/90 p-0.5 text-[11px]">
          {ALL_FLOORS.map((floorNum) => {
            const isCurrent = activeFloor === floorNum;
            return (
              <button
                key={floorNum}
                type="button"
                onClick={() => switchFloor(floorNum)}
                className={`rounded-md px-2 py-0.5 font-medium transition ${
                  isCurrent
                    ? 'bg-sky-500/25 text-sky-200'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
                title={`Fokus ke ${FLOOR_METADATA[floorNum].title}`}
              >
                L{floorNum}{' '}
                <span className="font-mono text-[10px] opacity-75">
                  {floorCounts[floorNum]}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={cycleWallMode}
          className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-slate-800"
          title="Ganti gaya dinding 3D (Kaca Transparan / Cutaway / Rendah / Penuh)"
        >
          {wallMode === 'glass'
            ? '🪟 Kaca'
            : wallMode === 'cutaway'
              ? '🧱 Cutaway'
              : wallMode === 'low'
                ? '📐 Rendah'
                : '🏢 Penuh'}
        </button>

        <button
          type="button"
          onClick={() => setAmbientEnabled((v) => !v)}
          className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
            ambientEnabled
              ? 'border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
              : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          {ambientEnabled ? '✨ Hidup: ON' : '💤 Hidup: OFF'}
        </button>

        <button
          type="button"
          disabled={demoRunning}
          onClick={runZeroTokenDemo3D}
          className="rounded-lg border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-300 transition hover:bg-sky-500/25 disabled:opacity-45"
        >
          {demoRunning ? '🎬 Demo...' : '🎮 Tes Animasi'}
        </button>

        <button
          type="button"
          onClick={cycleLightingPreset}
          className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-slate-800"
          title="Ganti suasana pencahayaan 3D (Malam / Senja / Siang)"
        >
          {lightingPreset === 'night'
            ? '🌙 Malam'
            : lightingPreset === 'sunset'
              ? '🌅 Senja'
              : '☀️ Siang'}
        </button>

        <button
          type="button"
          onClick={() =>
            setQualityMode((q) => (q === 'balanced' ? 'ultra' : 'balanced'))
          }
          className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-300 transition hover:bg-slate-800"
          title="Mode kualitas GPU laptop (Hemat Baterai/FPS vs Ultra Tajam)"
        >
          {qualityMode === 'balanced' ? '⚡ Hemat' : '✨ Ultra'}
        </button>

        <button
          type="button"
          onClick={resetCamera}
          className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-slate-800"
          title="Kembalikan posisi kamera 3D ke sudut awal"
        >
          🎯 Reset
        </button>

        <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 font-mono text-[10px] text-emerald-300">
          3D • Ready
        </span>
      </div>
    </div>
  );
}
