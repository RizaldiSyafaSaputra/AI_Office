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
import type { LiveAgentRuntimeState } from '@/hooks/useOfficeRealtime';
import { CampusExterior } from './CampusExterior';
import {
  CampusFloorAndWalls,
  type CampusWallMode,
} from './CampusFloorAndWalls';
import { CampusOccupancyManager } from './CampusOccupancyManager';
import {
  CAMPUS_CAMERA_PRESETS,
  CAMPUS_RESIDENT_IDS,
  CampusPathfinder,
  resolveCampusZoneTile,
  type CampusRoomId,
} from './campusMap.config';
import { CampusPremiumFurniture } from './CampusPremiumFurniture';
import type { CharacterWorldPos } from './Office3DFloorPlane';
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

function resolveAutoLightingPreset(): LightingPreset {
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 16) return 'day';
  if (hour >= 16 && hour < 19) return 'sunset';
  return 'night';
}

/** Menggeser fokus kamera ke ruangan pilihan tanpa melawan kontrol manual OrbitControls */
function SmoothCameraController({
  controlsRef,
  targetVec,
  transitioningRef,
}: {
  controlsRef: React.MutableRefObject<OrbitControlsImpl | null>;
  targetVec: [number, number, number];
  transitioningRef: React.MutableRefObject<boolean>;
}) {
  useFrame((_, delta) => {
    if (!transitioningRef.current) return;
    const ctrl = controlsRef.current;
    if (!ctrl) return;

    const [tx, ty, tz] = targetVec;
    const dx = tx - ctrl.target.x;
    const dy = ty - ctrl.target.y;
    const dz = tz - ctrl.target.z;

    if (Math.hypot(dx, dy, dz) < 0.06) {
      ctrl.target.set(tx, ty, tz);
      ctrl.update();
      transitioningRef.current = false;
      return;
    }

    const alpha = Math.min(1, delta * 6.5);
    ctrl.target.x += dx * alpha;
    ctrl.target.y += dy * alpha;
    ctrl.target.z += dz * alpha;
    ctrl.update();
  });

  return null;
}

export default function Office3DCanvas({
  residents,
  dbCharacters: _dbCharacters,
  agentStates,
  activeTaskStatus = 'IDLE',
  onSelectAgent,
}: Office3DCanvasProps) {
  const [focusRoom, setFocusRoom] = useState<CampusRoomId>('all');
  const [wallMode, setWallMode] = useState<CampusWallMode>('cutaway');
  const [lightingMode, setLightingMode] = useState<'auto' | LightingPreset>(
    'auto',
  );
  const [autoPreset, setAutoPreset] = useState<LightingPreset>(() =>
    resolveAutoLightingPreset(),
  );
  const [qualityMode, setQualityMode] =
    useState<RenderQualityMode>('balanced');
  const [ambientEnabled, setAmbientEnabled] = useState(true);
  const [showRoomLabels, setShowRoomLabels] = useState(true);
  const [isDisplayMenuOpen, setIsDisplayMenuOpen] = useState(false);
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [bossReactions, setBossReactions] = useState<
    Record<string, BossReactionPayload>
  >({});
  const [demoOverrides, setDemoOverrides] = useState<
    Record<string, LiveAgentRuntimeState>
  >({});
  const [demoRunning, setDemoRunning] = useState(false);

  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const transitioningRef = useRef(false);
  const bubbleOverlayRef = useRef<HTMLDivElement | null>(null);
  const demoTimersRef = useRef<number[]>([]);
  const characterPositionsRef = useRef<Map<string, CharacterWorldPos>>(
    new Map(),
  );

  // Pathfinder & Occupancy Manager tunggal untuk seluruh 8 ruangan Campus (36×22)
  const pathfinder = useMemo(() => new CampusPathfinder(), []);
  const occupancy = useMemo(() => new CampusOccupancyManager(), []);

  useEffect(() => {
    if (lightingMode !== 'auto') return;
    setAutoPreset(resolveAutoLightingPreset());
    const id = window.setInterval(() => {
      setAutoPreset(resolveAutoLightingPreset());
    }, 60_000);
    return () => window.clearInterval(id);
  }, [lightingMode]);

  const effectiveLightingPreset: LightingPreset =
    lightingMode === 'auto' ? autoPreset : lightingMode;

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

  // Filter ke 14 penghuni Campus (4 AI Utama + 10 NPC)
  const campusResidents = useMemo(() => {
    return residents
      .filter((profile) => CAMPUS_RESIDENT_IDS.has(profile.id))
      .map((profile) => ({
        profile,
        isCore: CORE_IDS.has(profile.id),
        initialTile: resolveCampusZoneTile(profile.id, 'lounge'),
      }));
  }, [residents]);

  const selectedResident = useMemo(
    () =>
      selectedAgentId
        ? (campusResidents.find((r) => r.profile.id === selectedAgentId) ??
          null)
        : null,
    [campusResidents, selectedAgentId],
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

  const activePresetTarget = useMemo<[number, number, number]>(() => {
    const found = CAMPUS_CAMERA_PRESETS.find((p) => p.id === focusRoom);
    return found ? found.target : [0, 0.4, 0.5];
  }, [focusRoom]);

  function selectRoomFocus(roomId: CampusRoomId) {
    setFocusRoom(roomId);
    transitioningRef.current = true;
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
        bubbleText: 'Briefing di Ruang Rapat!',
      },
      researcher: {
        state: 'BRIEFING',
        zone: 'meeting',
        bubbleText: 'Otw Ruang Rapat!',
      },
      frontend: {
        state: 'BRIEFING',
        zone: 'meeting',
        bubbleText: 'Siap meeting Boss!',
      },
      backend: {
        state: 'BRIEFING',
        zone: 'meeting',
        bubbleText: 'Menuju Ruang Rapat!',
      },
    });

    schedule(5200, () => {
      setTeam({
        manager: {
          state: 'WORKING',
          zone: 'desk',
          bubbleText: 'Pantau KPI di Ruang CEO...',
        },
        researcher: {
          state: 'WORKING',
          zone: 'desk',
          bubbleText: 'Riset Context7 di Eng Hall...',
        },
        frontend: {
          state: 'WORKING',
          zone: 'desk',
          bubbleText: 'Racik UI Sims-Style...',
        },
        backend: {
          state: 'WORKING',
          zone: 'desk',
          bubbleText: 'Bangun API & DB...',
        },
      });
    });

    schedule(10500, () => {
      setDemoOverrides((prev) => ({
        ...prev,
        backend: {
          state: 'WORKING',
          zone: 'server_rack',
          bubbleText: 'Cek kesehatan Ruang Server...',
        },
      }));
    });

    schedule(14800, () => {
      setTeam({
        manager: {
          state: 'CELEBRATING',
          zone: 'lounge',
          bubbleText: 'Mantap! Kumpul di Ruang Tengah!',
        },
        researcher: {
          state: 'CELEBRATING',
          zone: 'lounge',
          bubbleText: 'Main billiard yuk! 🎱',
        },
        frontend: {
          state: 'CELEBRATING',
          zone: 'lounge',
          bubbleText: 'UI Campus mulus! ✨',
        },
        backend: {
          state: 'CELEBRATING',
          zone: 'lounge',
          bubbleText: '0 Error, gas merge! ✅',
        },
      });
    });

    schedule(18800, () => {
      setDemoOverrides({});
      setDemoRunning(false);
    });
  }

  function cycleWallMode() {
    setWallMode((prev) =>
      prev === 'cutaway' ? 'low' : prev === 'low' ? 'full' : 'cutaway',
    );
  }

  function cycleLightingMode() {
    setLightingMode((prev) =>
      prev === 'auto'
        ? 'night'
        : prev === 'night'
          ? 'sunset'
          : prev === 'sunset'
            ? 'day'
            : 'auto',
    );
  }

  function resetCamera() {
    setFocusRoom('all');
    transitioningRef.current = false;
    controlsRef.current?.reset();
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0c1218]">
      <Canvas
        shadows="percentage"
        dpr={qualityMode === 'ultra' ? [1, 2] : [1, 1.5]}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.06,
        }}
        camera={{ position: [0, 23, 25], fov: 38, near: 0.1, far: 160 }}
        onPointerMissed={() => {
          setSelectedAgentId(null);
          setIsDisplayMenuOpen(false);
        }}
      >
        <Office3DLighting
          preset={effectiveLightingPreset}
          quality={qualityMode}
        />

        {/* Lingkungan Eksterior Campus (Rumput, Trotoar, Cemara, Lampu Jalan, Pergola) */}
        <CampusExterior />

        {/* Lantai 8 Ruangan, Dinding Cutaway, Partisi Kaca, Papan AGENT OFFICE, & Pintu Geser */}
        <CampusFloorAndWalls
          wallMode={wallMode}
          showLabels={showRoomLabels}
          characterPositionsRef={characterPositionsRef}
        />

        {/* Furnitur Arsitektur Premium */}
        <CampusPremiumFurniture
          activeTaskStatus={demoRunning ? 'IN_PROGRESS' : activeTaskStatus}
        />

        {/* 14 Penghuni Aktif Single-Floor Campus */}
        {campusResidents.map(({ profile, isCore, initialTile }) => {
          const live = demoOverrides[profile.id] ?? agentStates[profile.id];
          const isSel = selectedAgentId === profile.id;

          return (
            <VoxelCharacter3D
              key={profile.id}
              profile={profile}
              isCoreAgent={isCore}
              initialTile={initialTile}
              pathfinder={pathfinder}
              occupancy={occupancy}
              state={live?.state ?? 'IDLE'}
              targetZone={live?.zone ?? 'lounge'}
              bubbleText={live?.bubbleText}
              ambientEnabled={ambientEnabled}
              isVisible
              isSelected={isSel}
              characterPositionsRef={characterPositionsRef}
              bossReaction={bossReactions[profile.id] ?? null}
              onSelect={(id) =>
                setSelectedAgentId((prev) => (prev === id ? null : id))
              }
              onSelectedScreenPos={isSel ? handleSelectedScreenPos : undefined}
            />
          );
        })}

        <SmoothCameraController
          controlsRef={controlsRef}
          targetVec={activePresetTarget}
          transitioningRef={transitioningRef}
        />

        <OrbitControls
          ref={controlsRef}
          makeDefault
          enableDamping
          dampingFactor={0.08}
          minDistance={8}
          maxDistance={58}
          maxPolarAngle={Math.PI / 2 - 0.06}
          target={[0, 0.4, 0.5]}
          onStart={() => {
            transitioningRef.current = false;
          }}
        />
      </Canvas>

      {/* Floating Action Bubble di atas kepala karakter yang diklik */}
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

      {/* Popover Tampilan 3D */}
      {isDisplayMenuOpen ? (
        <div className="pointer-events-auto fixed bottom-16 right-4 z-30 w-64 space-y-2.5 rounded-2xl border border-slate-700/90 bg-slate-950/95 p-3 shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
            <span className="text-[11px] font-bold text-slate-200">
              🎨 Pengaturan Tampilan 3D
            </span>
            <button
              type="button"
              onClick={() => setIsDisplayMenuOpen(false)}
              className="text-[11px] text-slate-400 hover:text-white"
            >
              ✕
            </button>
          </div>

          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Gaya Dinding</span>
            <button
              type="button"
              onClick={cycleWallMode}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-medium text-slate-200 hover:bg-slate-800"
            >
              {wallMode === 'cutaway'
                ? '🧱 Cutaway'
                : wallMode === 'low'
                  ? '📐 Rendah'
                  : '🏢 Penuh'}
            </button>
          </div>

          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Pencahayaan</span>
            <button
              type="button"
              onClick={cycleLightingMode}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-medium text-slate-200 hover:bg-slate-800"
            >
              {lightingMode === 'auto'
                ? `🕒 Auto (${effectiveLightingPreset === 'day' ? 'Siang' : effectiveLightingPreset === 'sunset' ? 'Senja' : 'Malam'})`
                : lightingMode === 'night'
                  ? '🌙 Malam'
                  : lightingMode === 'sunset'
                    ? '🌅 Senja'
                    : '☀️ Siang'}
            </button>
          </div>

          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Kualitas GPU</span>
            <button
              type="button"
              onClick={() =>
                setQualityMode((q) => (q === 'balanced' ? 'ultra' : 'balanced'))
              }
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-medium text-slate-200 hover:bg-slate-800"
            >
              {qualityMode === 'balanced' ? '⚡ Hemat' : '✨ Ultra'}
            </button>
          </div>

          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Label Ruangan</span>
            <button
              type="button"
              onClick={() => setShowRoomLabels((v) => !v)}
              className={`rounded-lg border px-2.5 py-1 font-medium transition ${
                showRoomLabels
                  ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
              }`}
            >
              {showRoomLabels ? '🏷️ Label: ON' : '🏷️ Label: OFF'}
            </button>
          </div>

          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Kehidupan Kantor</span>
            <button
              type="button"
              onClick={() => setAmbientEnabled((v) => !v)}
              className={`rounded-lg border px-2.5 py-1 font-medium transition ${
                ambientEnabled
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
              }`}
            >
              {ambientEnabled ? '✨ Hidup: ON' : '💤 Hidup: OFF'}
            </button>
          </div>
        </div>
      ) : null}

      {/* Floating Controls Kanan Bawah: Fokus Ruangan Campus + Demo + Tampilan */}
      <div className="pointer-events-auto fixed bottom-4 right-4 z-20 flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800/90 bg-slate-950/85 p-1.5 shadow-xl backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-0.5 rounded-lg border border-slate-700/80 bg-slate-900/90 p-0.5 text-[11px]">
          {CAMPUS_CAMERA_PRESETS.map((preset) => {
            const active = focusRoom === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => selectRoomFocus(preset.id)}
                className={`rounded-md px-2 py-0.5 font-medium transition ${
                  active
                    ? 'bg-sky-500/25 text-sky-200'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={demoRunning}
          onClick={runZeroTokenDemo3D}
          className="rounded-lg border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-300 transition hover:bg-sky-500/25 disabled:opacity-45"
        >
          {demoRunning ? '🎬 Demo...' : '🎮 Demo'}
        </button>

        <button
          type="button"
          onClick={() => setIsDisplayMenuOpen((v) => !v)}
          className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
            isDisplayMenuOpen
              ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
              : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
          }`}
          title="Pengaturan Dinding, Pencahayaan, Kualitas GPU, Label & Ambient"
        >
          🎨 Tampilan
        </button>

        <button
          type="button"
          onClick={resetCamera}
          className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-slate-800"
          title="Reset posisi kamera"
        >
          🎯
        </button>
      </div>
    </div>
  );
}
