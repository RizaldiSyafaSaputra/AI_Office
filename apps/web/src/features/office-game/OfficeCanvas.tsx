'use client';

import type { TaskStatus } from '@office/contracts';
import * as Phaser from 'phaser';
import { useEffect, useRef, useState } from 'react';
import type { LiveAgentRuntimeState } from '@/hooks/useOfficeRealtime';
import { gameEventBus } from './bridge/GameEventBus';
import {
  type FloorNumber,
  MAX_CHARACTERS_PER_FLOOR,
} from './config/npcRoster.config';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  FLOOR_METADATA,
} from './config/officeMap.config';
import { OfficeScene } from './scenes/OfficeScene';

export interface OfficeCanvasProps {
  agentStates: Record<string, LiveAgentRuntimeState>;
  activeTaskStatus?: TaskStatus | 'IDLE';
  fullscreen?: boolean;
}

export default function OfficeCanvas({
  agentStates,
  activeTaskStatus = 'IDLE',
  fullscreen = true,
}: OfficeCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const demoTimersRef = useRef<number[]>([]);
  const [sceneReady, setSceneReady] = useState(false);
  const [demoRunning, setDemoRunning] = useState(false);
  const [ambientEnabled, setAmbientEnabled] = useState(true);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [activeFloor, setActiveFloor] = useState<FloorNumber>(1);
  const [floorCounts, setFloorCounts] = useState<Record<FloorNumber, number>>({
    1: 10,
    2: 10,
    3: 0,
  });

  useEffect(() => {
    const unsubReady = gameEventBus.on('SCENE_READY', () => {
      setSceneReady(true);
    });
    const unsubZoom = gameEventBus.on('CAMERA_ZOOM_CHANGED', ({ zoom }) => {
      setZoomLevel(zoom);
    });
    const unsubFloor = gameEventBus.on(
      'FLOOR_OCCUPANCY_SYNC',
      ({ activeFloor: nextActive, counts }) => {
        setActiveFloor(nextActive);
        setFloorCounts(counts);
      },
    );

    const el = containerRef.current;
    if (!el) {
      return () => {
        unsubReady();
        unsubZoom();
        unsubFloor();
      };
    }

    // Tangkap gesture touchpad pinch-to-zoom (ctrlKey + wheel) & scroll wheel di atas kanvas
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const step = e.ctrlKey ? -e.deltaY * 0.012 : -e.deltaY * 0.0025;
      const clampedStep = Math.max(-0.25, Math.min(0.25, step));
      if (Math.abs(clampedStep) > 0.005) {
        gameEventBus.emit('CAMERA_ZOOM_COMMAND', {
          action: 'DELTA',
          delta: clampedStep,
        });
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: el,
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      backgroundColor: '#020617',
      pixelArt: true,
      antialias: false,
      audio: {
        noAudio: true,
        disableWebAudio: true,
      },
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [OfficeScene],
    });

    return () => {
      unsubReady();
      unsubZoom();
      unsubFloor();
      el.removeEventListener('wheel', handleWheel);
      demoTimersRef.current.forEach((id) => window.clearTimeout(id));
      demoTimersRef.current = [];
      game.destroy(true);
    };
  }, []);

  // Sinkronkan status live dari Supabase Realtime ke Phaser 3
  useEffect(() => {
    if (!sceneReady) return;
    for (const [agentId, st] of Object.entries(agentStates)) {
      gameEventBus.emit('AGENT_STATE_SYNC', {
        agentId,
        state: st.state,
        zone: st.zone,
        bubbleText: st.bubbleText,
      });
    }
  }, [sceneReady, agentStates]);

  // Sinkronkan warna lampu LED Server Rack terhadap status tiket aktif
  useEffect(() => {
    if (!sceneReady) return;
    gameEventBus.emit('SERVER_STATUS_SYNC', { status: activeTaskStatus });
  }, [sceneReady, activeTaskStatus]);

  function changeFloor(nextFloor: FloorNumber) {
    if (!sceneReady) return;
    setActiveFloor(nextFloor);
    gameEventBus.emit('FLOOR_CHANGE_COMMAND', { floor: nextFloor });
  }

  function runZeroTokenDemo() {
    if (!sceneReady || demoRunning) return;
    setDemoRunning(true);
    changeFloor(1);

    const schedule = (ms: number, fn: () => void) => {
      const id = window.setTimeout(fn, ms);
      demoTimersRef.current.push(id);
    };

    const emitDemo = (
      agentId: string,
      state: LiveAgentRuntimeState['state'],
      zone: LiveAgentRuntimeState['zone'],
      bubbleText?: string,
    ) => {
      gameEventBus.emit('AGENT_STATE_SYNC', {
        agentId,
        state,
        zone,
        bubbleText,
      });
      gameEventBus.emit('DEMO_FEED_EVENT', {
        type: 'AGENT_STATE_CHANGED',
        taskId: 'demo',
        agentId,
        state,
        targetZone: zone,
        bubbleText,
        timestamp: new Date().toISOString(),
      });
    };

    gameEventBus.emit('DEMO_FEED_EVENT', {
      type: 'TASK_STATUS_CHANGED',
      taskId: 'demo',
      projectId: 'demo',
      status: 'IN_PROGRESS',
      summary: 'Simulasi demo: Tim AI memulai rapat & pembagian tugas (0 token).',
      timestamp: new Date().toISOString(),
    });

    for (const id of ['manager', 'researcher', 'frontend', 'backend']) {
      emitDemo(
        id,
        'BRIEFING',
        'meeting',
        id === 'manager'
          ? 'Briefing pembagian tugas!'
          : 'Siap menerima tugas!',
      );
    }

    schedule(3200, () => {
      emitDemo('manager', 'WORKING', 'desk', 'Memantau progres tim...');
      emitDemo('researcher', 'WORKING', 'desk', 'MCP Context7: cek docs...');
      emitDemo('frontend', 'WORKING', 'desk', 'Edit komponen UI...');
      emitDemo('backend', 'WORKING', 'desk', 'Implementasi API...');
    });

    schedule(7000, () => {
      gameEventBus.emit('DEMO_FEED_EVENT', {
        type: 'TASK_STATUS_CHANGED',
        taskId: 'demo',
        projectId: 'demo',
        status: 'VERIFYING',
        summary: 'Bima sedang mengecek kompilasi TypeScript di Server Rack.',
        timestamp: new Date().toISOString(),
      });
      emitDemo('backend', 'WORKING', 'server_rack', 'Cek tsc --noEmit...');
    });

    schedule(10200, () => {
      gameEventBus.emit('DEMO_FEED_EVENT', {
        type: 'TASK_STATUS_CHANGED',
        taskId: 'demo',
        projectId: 'demo',
        status: 'REVIEW_READY',
        summary: 'Simulasi selesai! Kode siap direview & di-merge.',
        timestamp: new Date().toISOString(),
      });
      for (const id of ['manager', 'researcher', 'frontend', 'backend']) {
        emitDemo(id, 'CELEBRATING', 'lounge', 'Tugas selesai! Siap Merge!');
      }
    });

    schedule(13200, () => {
      for (const id of ['manager', 'researcher', 'frontend', 'backend']) {
        emitDemo(id, 'IDLE', 'lounge');
      }
      setDemoRunning(false);
    });
  }

  return (
    <div
      className={
        fullscreen
          ? 'relative h-full w-full overflow-hidden bg-[#020617]'
          : 'relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 p-3 shadow-xl'
      }
    >
      {/* Floating Controls (Lantai + Zoom + Demo + Ready) di pojok kanan bawah agar bersih & tidak menutup ruangan */}
      <div className="pointer-events-auto fixed bottom-4 right-4 z-20 flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800/90 bg-slate-950/85 p-1.5 shadow-xl backdrop-blur-md">
        <div
          className="flex items-center gap-0.5 rounded-lg border border-slate-700/80 bg-slate-900/90 p-0.5 text-[11px]"
          title={FLOOR_METADATA[activeFloor].title}
        >
          {([1, 2, 3] as const).map((floorNum) => {
            const isCurrent = activeFloor === floorNum;
            const count = floorCounts[floorNum] ?? 0;
            return (
              <button
                key={floorNum}
                type="button"
                disabled={!sceneReady}
                onClick={() => changeFloor(floorNum)}
                className={`rounded-md px-1.5 py-0.5 font-medium transition ${
                  isCurrent
                    ? 'bg-sky-500/25 text-sky-200'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
                title={`${FLOOR_METADATA[floorNum].title} (${count}/${MAX_CHARACTERS_PER_FLOOR} karakter)`}
              >
                L{floorNum}{' '}
                <span className="font-mono text-[10px] opacity-75">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center rounded-lg border border-slate-700/80 bg-slate-900/90 text-[11px]">
          <button
            type="button"
            onClick={() =>
              gameEventBus.emit('CAMERA_ZOOM_COMMAND', { action: 'OUT' })
            }
            className="px-2 py-1 text-slate-300 hover:bg-slate-800 hover:text-white"
            title="Zoom Out"
          >
            −
          </button>
          <button
            type="button"
            onClick={() =>
              gameEventBus.emit('CAMERA_ZOOM_COMMAND', { action: 'RESET' })
            }
            className="border-x border-slate-700/80 px-2 py-1 font-mono text-slate-200 hover:bg-slate-800"
            title="Reset Zoom 100%"
          >
            {Math.round(zoomLevel * 100)}%
          </button>
          <button
            type="button"
            onClick={() =>
              gameEventBus.emit('CAMERA_ZOOM_COMMAND', { action: 'IN' })
            }
            className="px-2 py-1 text-slate-300 hover:bg-slate-800 hover:text-white"
            title="Zoom In"
          >
            +
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            const next = !ambientEnabled;
            setAmbientEnabled(next);
            gameEventBus.emit('AMBIENT_LIFE_TOGGLE', { enabled: next });
          }}
          className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
            ambientEnabled
              ? 'border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
              : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
          title="Aktifkan/matikan jalan santai & obrolan otomatis saat kantor IDLE (0 token)"
        >
          {ambientEnabled ? '✨ Hidup: ON' : '💤 Hidup: OFF'}
        </button>

        <button
          type="button"
          disabled={!sceneReady || demoRunning}
          onClick={runZeroTokenDemo}
          className="rounded-lg border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-300 transition hover:bg-sky-500/25 disabled:opacity-45"
        >
          {demoRunning ? '🎬 Demo...' : '🎮 Tes Animasi'}
        </button>

        <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 font-mono text-[10px] text-emerald-300">
          {sceneReady ? 'Ready' : '...'}
        </span>
      </div>

      <div
        ref={containerRef}
        className={
          fullscreen
            ? 'h-full w-full bg-[#020617]'
            : 'aspect-[16/10] w-full overflow-hidden rounded-xl border border-slate-800/80 bg-[#020617]'
        }
      />
    </div>
  );
}
