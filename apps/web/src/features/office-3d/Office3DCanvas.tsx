'use client';

import type { AgentProfile, TaskStatus } from '@office/contracts';
import type { OfficeCharacterRow } from '@office/database';
import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useMemo, useRef, useState } from 'react';
import type * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  OFFICE_NPC_ROSTER,
  type FloorNumber,
} from '@/features/office-game/config/npcRoster.config';
import {
  AGENT_ZONE_TILES,
  FLOOR_METADATA,
} from '@/features/office-game/config/officeMap.config';
import type { LiveAgentRuntimeState } from '@/hooks/useOfficeRealtime';
import {
  Office3DFloorPlane,
  type WallDisplayMode,
} from './Office3DFloorPlane';
import { Office3DFurniture } from './Office3DFurniture';
import { VoxelCharacter3D } from './VoxelCharacter3D';

export interface Office3DCanvasProps {
  residents: AgentProfile[];
  dbCharacters: OfficeCharacterRow[];
  agentStates: Record<string, LiveAgentRuntimeState>;
  activeTaskStatus?: TaskStatus | 'IDLE';
  onSelectAgent: (agentId: string) => void;
}

const CORE_IDS = new Set(['manager', 'researcher', 'frontend', 'backend']);

/** Wrapper animasi transisi vertikal halus saat pindah lantai di 3D */
function AnimatedFloorGroup({
  transitionOffset,
  children,
}: {
  transitionOffset: number;
  children: React.ReactNode;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const offsetRef = useRef(transitionOffset);

  if (transitionOffset !== 0 && Math.abs(offsetRef.current) < 0.01) {
    offsetRef.current = transitionOffset;
  }

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    offsetRef.current += (0 - offsetRef.current) * Math.min(1, delta * 10);
    if (Math.abs(offsetRef.current) < 0.005) offsetRef.current = 0;
    groupRef.current.position.y = offsetRef.current;
  });

  return <group ref={groupRef}>{children}</group>;
}

export default function Office3DCanvas({
  residents,
  dbCharacters,
  agentStates,
  activeTaskStatus = 'IDLE',
  onSelectAgent,
}: Office3DCanvasProps) {
  const [activeFloor, setActiveFloor] = useState<FloorNumber>(1);
  const [floorAnimDir, setFloorAnimDir] = useState<number>(0);
  const [wallMode, setWallMode] = useState<WallDisplayMode>('cutaway');
  const [ambientEnabled, setAmbientEnabled] = useState(true);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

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

  const floorCounts = useMemo(() => {
    const counts: Record<FloorNumber, number> = { 1: 0, 2: 0, 3: 0 };
    for (const r of residentsWithFloor) {
      counts[r.homeFloor] += 1;
    }
    return counts;
  }, [residentsWithFloor]);

  const visibleResidents = useMemo(
    () => residentsWithFloor.filter((r) => r.homeFloor === activeFloor),
    [residentsWithFloor, activeFloor],
  );

  function switchFloor(nextFloor: FloorNumber) {
    if (nextFloor === activeFloor) return;
    setFloorAnimDir(nextFloor > activeFloor ? -1.4 : 1.4);
    setActiveFloor(nextFloor);
  }

  function cycleWallMode() {
    setWallMode((prev) =>
      prev === 'cutaway' ? 'low' : prev === 'low' ? 'full' : 'cutaway',
    );
  }

  function resetCamera() {
    controlsRef.current?.reset();
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#020617]">
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ position: [0, 14.5, 16.5], fov: 42, near: 0.1, far: 120 }}
      >
        <color attach="background" args={['#020617']} />
        <fog attach="fog" args={['#020617', 30, 68]} />

        {/* Pencahayaan lembut & hemat GPU */}
        <ambientLight intensity={0.72} />
        <hemisphereLight args={['#bae6fd', '#0f172a', 0.58]} />
        <directionalLight
          position={[12, 22, 12]}
          intensity={1.2}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-camera-left={-18}
          shadow-camera-right={18}
          shadow-camera-top={12}
          shadow-camera-bottom={-12}
        />

        <AnimatedFloorGroup
          key={`floor-group-${activeFloor}`}
          transitionOffset={floorAnimDir}
        >
          {/* Lantai Bertekstur + Dinding 3D Cutaway + Pagar Rooftop */}
          <Office3DFloorPlane floor={activeFloor} wallMode={wallMode} />

          {/* 15 Jenis Furnitur 3D + Tangga 3D Interaktif + LED Server Rack */}
          <Office3DFurniture
            floor={activeFloor}
            activeTaskStatus={activeTaskStatus}
            onStairClick={switchFloor}
          />

          {/* Karakter 3D Voxel */}
          {visibleResidents.map(({ profile, isCore, initialTile }) => {
            const live = agentStates[profile.id];
            return (
              <VoxelCharacter3D
                key={`${activeFloor}-${profile.id}`}
                profile={profile}
                isCoreAgent={isCore}
                floor={activeFloor}
                initialTile={initialTile}
                state={live?.state ?? 'IDLE'}
                bubbleText={live?.bubbleText}
                ambientEnabled={ambientEnabled}
                onSelect={onSelectAgent}
              />
            );
          })}
        </AnimatedFloorGroup>

        {/* OrbitControls 360 derajat + Pinch/Scroll Zoom */}
        <OrbitControls
          ref={controlsRef}
          makeDefault
          enableDamping
          dampingFactor={0.08}
          minDistance={6.5}
          maxDistance={38}
          maxPolarAngle={Math.PI / 2 - 0.08}
          target={[0, 0.4, 0]}
        />
      </Canvas>

      {/* Hint sudut pandang 3D (kecil & tidak menutupi ruangan) */}
      <div className="pointer-events-none fixed bottom-16 right-4 z-20 rounded-lg border border-slate-800/80 bg-slate-950/75 px-2.5 py-1 text-[10px] text-slate-400 backdrop-blur-sm">
        🧊 Drag: Putar 360° • Klik Tangga 3D: Naik/Turun •{' '}
        <span className="text-sky-300">
          {FLOOR_METADATA[activeFloor].title}
        </span>
      </div>

      {/* Floating Controls Kanan Bawah */}
      <div className="pointer-events-auto fixed bottom-4 right-4 z-20 flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800/90 bg-slate-950/85 p-1.5 shadow-xl backdrop-blur-md">
        <div className="flex items-center gap-0.5 rounded-lg border border-slate-700/80 bg-slate-900/90 p-0.5 text-[11px]">
          {([1, 2, 3] as const).map((floorNum) => {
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
                title={FLOOR_METADATA[floorNum].title}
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
          title="Ganti tinggi dinding 3D (Cutaway ala The Sims / Rendah / Penuh)"
        >
          🧱{' '}
          {wallMode === 'cutaway'
            ? 'Cutaway'
            : wallMode === 'low'
              ? 'Rendah'
              : 'Penuh'}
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
          onClick={resetCamera}
          className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-slate-800"
          title="Kembalikan posisi kamera 3D ke sudut awal"
        >
          🎯 Reset
        </button>

        <span className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-2 py-1 font-mono text-[10px] text-sky-300">
          3D • 6B-2
        </span>
      </div>
    </div>
  );
}
