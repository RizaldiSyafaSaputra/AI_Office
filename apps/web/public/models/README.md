# Folder Aset 3D Kustom (`.glb` / `.gltf`) — Phase 6B-5

Secara default, **AI Pixel Office 3D** merender seluruh gedung 3 lantai, furnitur, dan 20 karakter secara *procedural* (Low-Poly / Voxel) yang super ringan di laptop tanpa perlu mengunduh file eksternal.

Jika suatu saat kamu ingin mengganti salah satu furnitur atau karakter dengan model 3D buatan sendiri (Blender) atau aset gratis (misal dari **Kenney.nl**, **Mixamo**, atau **Sketchfab**):

1. Ekspor / taruh file `.glb` di folder ini (`apps/web/public/models/`), misalnya:
   - `apps/web/public/models/desk_monitor.glb`
   - `apps/web/public/models/sofa.glb`
2. Daftarkan path-nya di `apps/web/src/features/office-3d/customModels.config.ts`:
   ```ts
   export const CUSTOM_FURNITURE_GLB = {
     sofa: { url: '/models/sofa.glb', scale: 0.8, yOffset: 0 },
   };
   ```
3. *Refresh* browser — jika file `.glb` valid akan langsung tampil di 3D, dan jika dihapus/gagal dimuat akan otomatis kembali (*fallback*) ke model Voxel bawaan tanpa error.
