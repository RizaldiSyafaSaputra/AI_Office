'use client';

import { useGLTF } from '@react-three/drei';
import { Component, Suspense, useMemo, type ReactNode } from 'react';
import type { CustomGlbEntry } from './customModels.config';

interface GlbErrorBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

interface GlbErrorBoundaryState {
  hasError: boolean;
}

class GlbErrorBoundary extends Component<
  GlbErrorBoundaryProps,
  GlbErrorBoundaryState
> {
  constructor(props: GlbErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): GlbErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function GlbSceneMesh({ entry }: { entry: CustomGlbEntry }) {
  const { scene } = useGLTF(entry.url);
  const cloned = useMemo(() => scene.clone(true), [scene]);

  return (
    <primitive
      object={cloned}
      scale={entry.scale ?? 1}
      position={[0, entry.yOffset ?? 0, 0]}
      rotation={[0, entry.rotationY ?? 0, 0]}
    />
  );
}

/**
 * Loader opsional untuk file `.glb` / `.gltf` kustom (Phase 6B-5).
 * Otomatis fallback ke `fallback` (model Voxel bawaan) jika file belum tersedia atau gagal dimuat.
 */
export function CustomGlbModel({
  entry,
  fallback,
}: {
  entry?: CustomGlbEntry;
  fallback: ReactNode;
}) {
  if (!entry) {
    return <>{fallback}</>;
  }

  return (
    <GlbErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <GlbSceneMesh entry={entry} />
      </Suspense>
    </GlbErrorBoundary>
  );
}
