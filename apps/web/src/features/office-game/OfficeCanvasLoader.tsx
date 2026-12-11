'use client';

import dynamic from 'next/dynamic';
import type { OfficeCanvasProps } from './OfficeCanvas';

/**
 * Wrapper SSR-safe agar Phaser 3 (yang membutuhkan window/canvas)
 * tidak pernah menyebabkan error hidrasi atau `window is not defined` di Next.js App Router.
 */
export const OfficeCanvasLoader = dynamic<OfficeCanvasProps>(
  () => import('./OfficeCanvas'),
  {
    ssr: false,
    loading: () => (
      <div className="flex aspect-[16/10] w-full items-center justify-center rounded-2xl border border-slate-800 bg-slate-950 text-xs text-slate-400">
        🕹️ Memuat mesin Kantor 2D Pixel Art (Phaser 3)...
      </div>
    ),
  },
);
