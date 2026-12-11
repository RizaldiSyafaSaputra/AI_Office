'use client';

import * as Phaser from 'phaser';
import { useEffect, useRef, useState } from 'react';
import { gameEventBus } from './bridge/GameEventBus';
import { CANVAS_HEIGHT, CANVAS_WIDTH } from './config/officeMap.config';
import { OfficeScene } from './scenes/OfficeScene';

export default function OfficeCanvas() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [sceneReady, setSceneReady] = useState(false);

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
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [OfficeScene],
    });

    return () => {
      unsubReady();
      game.destroy(true);
    };
  }, []);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 p-3 shadow-xl">
      <div className="mb-2.5 flex items-center justify-between px-1">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            🕹️ Kantor 2D Pixel Art (Phaser 3 — Phase 4A)
          </h2>
          <p className="text-xs text-slate-400">
            6 Ruangan Interaktif • Grid 24×15 (32px) siap dipasang karakter &amp;
            EasyStar.js di Phase 4B
          </p>
        </div>
        <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] text-emerald-300">
          {sceneReady ? 'Phaser Ready' : 'Loading Canvas...'}
        </span>
      </div>

      <div
        ref={containerRef}
        className="aspect-[16/10] w-full overflow-hidden rounded-xl border border-slate-800/80 bg-[#020617]"
      />
    </div>
  );
}
