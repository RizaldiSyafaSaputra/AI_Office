'use client';

import { useGLTF } from '@react-three/drei';
import { Component, Suspense, useMemo, type ReactNode } from 'react';
import * as THREE from 'three';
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

/**
 * Otomatis memusatkan model GLB secara horizontal (X/Z = 0), menempelkan alasnya
 * tepat di lantai (y = 0), menyetel skala proporsional, & mengaktifkan bayangan.
 */
function GlbSceneMesh({
  entry,
  position = [0, 0, 0],
}: {
  entry: CustomGlbEntry;
  position?: [number, number, number];
}) {
  const { scene } = useGLTF(entry.url);

  const normalized = useMemo(() => {
    const wrapper = new THREE.Group();
    const cloned = scene.clone(true);

    cloned.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });

    const box = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    // Pindahkan pivot model agar tepat di tengah X/Z dan alasnya di y = 0
    cloned.position.set(-center.x, -box.min.y, -center.z);
    wrapper.add(cloned);

    let computedScale = entry.scale ?? 1;
    const maxXZ = Math.max(size.x, size.z, 0.001);
    if (entry.fitMaxXZ && entry.fitHeight && size.y > 0.001) {
      computedScale =
        Math.min(entry.fitMaxXZ / maxXZ, entry.fitHeight / size.y) *
        (entry.scale ?? 1);
    } else if (entry.fitMaxXZ) {
      computedScale = (entry.fitMaxXZ / maxXZ) * (entry.scale ?? 1);
    } else if (entry.fitHeight && size.y > 0.001) {
      computedScale = (entry.fitHeight / size.y) * (entry.scale ?? 1);
    }

    wrapper.scale.setScalar(computedScale);
    return wrapper;
  }, [scene, entry.fitMaxXZ, entry.fitHeight, entry.scale]);

  return (
    <primitive
      object={normalized}
      position={[position[0], position[1] + (entry.yOffset ?? 0), position[2]]}
      rotation={[0, entry.rotationY ?? 0, 0]}
    />
  );
}

/**
 * Loader opsional untuk file `.glb` / `.gltf` kustom (Kenney Furniture Kit / Blender).
 * Otomatis fallback ke `fallback` (model Voxel bawaan) jika file belum tersedia atau gagal dimuat.
 */
export function CustomGlbModel({
  entry,
  position,
  fallback,
}: {
  entry?: CustomGlbEntry;
  position?: [number, number, number];
  fallback: ReactNode;
}) {
  if (!entry) {
    return <>{fallback}</>;
  }

  return (
    <GlbErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <GlbSceneMesh entry={entry} position={position} />
      </Suspense>
    </GlbErrorBoundary>
  );
}
