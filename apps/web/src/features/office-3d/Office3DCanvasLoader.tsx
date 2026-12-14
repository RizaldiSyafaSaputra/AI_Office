'use client';

import dynamic from 'next/dynamic';
import type { Office3DCanvasProps } from './Office3DCanvas';

const Office3DCanvas = dynamic(() => import('./Office3DCanvas'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#020617] text-xs text-slate-400">
      🧊 Memuat Kantor 3D (Three.js + Voxel Characters)...
    </div>
  ),
});

export function Office3DCanvasLoader(props: Office3DCanvasProps) {
  return <Office3DCanvas {...props} />;
}
