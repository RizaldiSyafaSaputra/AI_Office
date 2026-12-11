'use client';

import type { TaskStatus } from '@office/contracts';
import * as Phaser from 'phaser';
import { useEffect, useRef, useState } from 'react';
import type { LiveAgentRuntimeState } from '@/hooks/useOfficeRealtime';
import { gameEventBus } from './bridge/GameEventBus';
import { CANVAS_HEIGHT, CANVAS_WIDTH } from './config/officeMap.config';
import { OfficeScene } from './scenes/OfficeScene';

export interface OfficeCanvasProps {
  agentStates: Record<string, LiveAgentRuntimeState>;
  activeTaskStatus?: TaskStatus | 'IDLE';
}

export default function OfficeCanvas({
  agentStates,
  activeTaskStatus = 'IDLE',
}: OfficeCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const demoTimersRef = useRef<number[]>([]);
  const [sceneReady, setSceneReady] = useState(false);
  const [demoRunning, setDemoRunning] = useState(false);

  useEffect(() => {
    const unsubReady = gameEventBus.on('SCENE_READY', () => {
      setSceneReady(true);
    });

    if (!containerRef.current) {
      return () => unsubReady();
    }

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: containerRef.current,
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

  function runZeroTokenDemo() {
    if (!sceneReady || demoRunning) return;
    setDemoRunning(true);

    const schedule = (ms: number, fn: () => void) => {
      const id = window.setTimeout(fn, ms);
      demoTimersRef.current.push(id);
    };

    // Tahap 1: Rapat di Meeting Room
    for (const id of ['manager', 'researcher', 'frontend', 'backend']) {
      gameEventBus.emit('AGENT_STATE_SYNC', {
        agentId: id,
        state: 'BRIEFING',
        zone: 'meeting',
        bubbleText:
          id === 'manager'
            ? 'Briefing pembagian tugas!'
            : 'Siap menerima tugas!',
      });
    }

    // Tahap 2: Jalan ke Meja Kerja masing-masing
    schedule(3200, () => {
      gameEventBus.emit('AGENT_STATE_SYNC', {
        agentId: 'manager',
        state: 'WORKING',
        zone: 'desk',
        bubbleText: 'Memantau progres tim...',
      });
      gameEventBus.emit('AGENT_STATE_SYNC', {
        agentId: 'researcher',
        state: 'WORKING',
        zone: 'desk',
        bubbleText: 'MCP Context7: cek docs...',
      });
      gameEventBus.emit('AGENT_STATE_SYNC', {
        agentId: 'frontend',
        state: 'WORKING',
        zone: 'desk',
        bubbleText: 'Edit komponen UI...',
      });
      gameEventBus.emit('AGENT_STATE_SYNC', {
        agentId: 'backend',
        state: 'WORKING',
        zone: 'desk',
        bubbleText: 'Implementasi API...',
      });
    });

    // Tahap 3: Bima cek build di Server Rack
    schedule(7000, () => {
      gameEventBus.emit('AGENT_STATE_SYNC', {
        agentId: 'backend',
        state: 'WORKING',
        zone: 'server_rack',
        bubbleText: 'Cek tsc --noEmit...',
      });
    });

    // Tahap 4: Rayakan & kembali santai ke Lounge
    schedule(10200, () => {
      for (const id of ['manager', 'researcher', 'frontend', 'backend']) {
        gameEventBus.emit('AGENT_STATE_SYNC', {
          agentId: id,
          state: 'CELEBRATING',
          zone: 'lounge',
          bubbleText: 'Tugas selesai! Siap Merge!',
        });
      }
    });

    schedule(13200, () => {
      for (const id of ['manager', 'researcher', 'frontend', 'backend']) {
        gameEventBus.emit('AGENT_STATE_SYNC', {
          agentId: id,
          state: 'IDLE',
          zone: 'lounge',
        });
      }
      setDemoRunning(false);
    });
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 p-3 shadow-xl">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-1">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            🕹️ Kantor 2D Pixel Art (Phaser 3 + EasyStar.js)
          </h2>
          <p className="text-xs text-slate-400">
            Karakter berjalan otomatis melewati pintu &amp; memutari meja secara
            real-time
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!sceneReady || demoRunning}
            onClick={runZeroTokenDemo}
            className="rounded-md border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-300 transition hover:bg-sky-500/25 disabled:opacity-45"
          >
            {demoRunning ? '🎬 Demo Berjalan...' : '🎮 Tes Animasi (0 Token)'}
          </button>
          <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] text-emerald-300">
            {sceneReady ? 'Phaser Ready' : 'Loading...'}
          </span>
        </div>
      </div>

      <div
        ref={containerRef}
        className="aspect-[16/10] w-full overflow-hidden rounded-xl border border-slate-800/80 bg-[#020617]"
      />
    </div>
  );
}
