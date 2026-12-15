import type { FurnitureKind } from '@/features/office-game/config/officeMap.config';

export interface CustomGlbEntry {
  /** Path relatif dari folder public/, misal '/models/sofa.glb' */
  url: string;
  scale?: number;
  yOffset?: number;
  rotationY?: number;
}

/**
 * Registry opsional untuk mengganti furnitur atau karakter voxel bawaan dengan file `.glb` / `.gltf`.
 * Taruh file `.glb` di `apps/web/public/models/`, lalu daftarkan path-nya di sini.
 * Jika kosong/tidak didaftarkan, sistem otomatis memakai model 3D Low-Poly bawaan (0 error, 0 fetch).
 */
export const CUSTOM_FURNITURE_GLB: Partial<
  Record<FurnitureKind, CustomGlbEntry>
> = {};

export const CUSTOM_CHARACTER_GLB: Partial<Record<string, CustomGlbEntry>> = {};
