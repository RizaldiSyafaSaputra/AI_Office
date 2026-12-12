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
      <div className="flex h-full w-full items-center justify-center bg-[#020617] text-xs text-slate-400">
        🕹️ Memuat mesin Kantor 2D Pixel Art (Phaser 3)...
      </div>
    ),
  },
);
