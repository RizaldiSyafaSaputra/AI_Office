import type * as Phaser from 'phaser';
import { TILE_SIZE } from '../config/officeMap.config';

function makeTex(
  scene: Phaser.Scene,
  key: string,
  draw: (g: Phaser.GameObjects.Graphics) => void,
): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  draw(g);
  g.generateTexture(key, TILE_SIZE, TILE_SIZE);
  g.destroy();
}

/**
 * Generator tekstur Pixel Art 32x32 prosedural yang tajam & bebas broken-asset link.
 * Semua aset ruangan & furnitur digambar sekali saat Scene create().
 */
export function generateOfficePixelTextures(scene: Phaser.Scene): void {
  // 1. Lantai Kayu Hangat (Lounge & Manager)
  makeTex(scene, 'floor_wood', (g) => {
    g.fillStyle(0x3a2d24);
    g.fillRect(0, 0, 32, 32);
    g.fillStyle(0x45352a);
    g.fillRect(0, 0, 32, 7);
    g.fillRect(0, 16, 32, 7);
    g.fillStyle(0x2c211a);
    g.fillRect(0, 7, 32, 1);
    g.fillRect(0, 15, 32, 1);
    g.fillRect(0, 23, 32, 1);
    g.fillRect(0, 31, 32, 1);
    g.fillRect(14, 0, 1, 8);
    g.fillRect(24, 8, 1, 8);
    g.fillRect(8, 16, 1, 8);
    g.fillRect(20, 24, 1, 8);
  });

  // 2. Karpet Slate-Biru (Meeting Room & Research)
  makeTex(scene, 'floor_carpet', (g) => {
    g.fillStyle(0x1e293b);
    g.fillRect(0, 0, 32, 32);
    g.fillStyle(0x243247);
    for (let y = 2; y < 32; y += 6) {
      for (let x = 2; x < 32; x += 6) {
        g.fillRect(x, y, 2, 2);
      }
    }
    g.lineStyle(1, 0x172030, 0.5);
    g.strokeRect(0, 0, 32, 32);
  });

  // 3. Lantai Studio Tech (Frontend & Backend Pods)
  makeTex(scene, 'floor_tech', (g) => {
    g.fillStyle(0x161f30);
    g.fillRect(0, 0, 32, 32);
    g.fillStyle(0x1c273b);
    g.fillRect(1, 1, 14, 14);
    g.fillRect(17, 17, 14, 14);
    g.fillStyle(0x0f172a);
    g.fillRect(0, 15, 32, 1);
    g.fillRect(15, 0, 1, 32);
  });

  // 4. Koridor Tengah (Hallway)
  makeTex(scene, 'floor_hall', (g) => {
    g.fillStyle(0x273142);
    g.fillRect(0, 0, 32, 32);
    g.fillStyle(0x303c50);
    g.fillRect(2, 2, 28, 28);
    g.fillStyle(0x1e2636);
    g.fillRect(0, 0, 32, 1);
    g.fillRect(0, 31, 32, 1);
  });

  // 5. Dinding Retro Beveled
  makeTex(scene, 'floor_wall', (g) => {
    g.fillStyle(0x0f172a);
    g.fillRect(0, 0, 32, 32);
    g.fillStyle(0x334155);
    g.fillRect(0, 0, 32, 22);
    g.fillStyle(0x475569);
    g.fillRect(0, 0, 32, 4);
    g.fillStyle(0x1e293b);
    g.fillRect(0, 22, 32, 10);
    g.fillStyle(0x64748b);
    g.fillRect(2, 6, 12, 2);
    g.fillRect(18, 12, 12, 2);
  });

  // 6. Sofa Lounge (Amber / Coklat Hangat)
  makeTex(scene, 'furn_sofa', (g) => {
    g.fillStyle(0x92400e);
    g.fillRect(2, 6, 28, 22);
    g.fillStyle(0xb45309);
    g.fillRect(4, 8, 24, 10);
    g.fillStyle(0xd97706);
    g.fillRect(4, 18, 24, 8);
    g.fillStyle(0x78350f);
    g.fillRect(2, 14, 4, 14);
    g.fillRect(26, 14, 4, 14);
  });

  // 7. Mesin Kopi
  makeTex(scene, 'furn_coffee_machine', (g) => {
    g.fillStyle(0x475569);
    g.fillRect(6, 4, 20, 24);
    g.fillStyle(0x94a3b8);
    g.fillRect(8, 6, 16, 8);
    g.fillStyle(0x0f172a);
    g.fillRect(10, 16, 12, 8);
    g.fillStyle(0xfef3c7);
    g.fillRect(13, 19, 6, 5); // cangkir kopi
    g.fillStyle(0xef4444);
    g.fillRect(20, 8, 2, 2); // lampu power
  });

  // 8. Tanaman Pot Pixel
  makeTex(scene, 'furn_plant', (g) => {
    g.fillStyle(0x9a3412);
    g.fillRect(10, 20, 12, 10);
    g.fillStyle(0xc2410c);
    g.fillRect(8, 18, 16, 3);
    g.fillStyle(0x15803d);
    g.fillRect(8, 8, 16, 10);
    g.fillStyle(0x22c55e);
    g.fillRect(10, 4, 12, 8);
    g.fillRect(6, 10, 6, 6);
    g.fillRect(20, 10, 6, 6);
  });

  // 9. Meja Meeting
  makeTex(scene, 'furn_meeting_table', (g) => {
    g.fillStyle(0x334155);
    g.fillRect(0, 6, 32, 22);
    g.fillStyle(0x475569);
    g.fillRect(1, 8, 30, 16);
    g.fillStyle(0x64748b);
    g.fillRect(2, 9, 28, 3);
    g.fillStyle(0xe2e8f0);
    g.fillRect(10, 14, 6, 5); // kertas catatan
    g.fillStyle(0x38bdf8);
    g.fillRect(19, 15, 4, 3); // sticky note
  });

  // 10. Papan Tulis Meeting Room
  makeTex(scene, 'furn_whiteboard', (g) => {
    g.fillStyle(0x64748b);
    g.fillRect(0, 6, 32, 18);
    g.fillStyle(0xf8fafc);
    g.fillRect(2, 8, 28, 14);
    g.fillStyle(0x0284c7);
    g.fillRect(5, 11, 8, 3);
    g.fillStyle(0x10b981);
    g.fillRect(17, 11, 10, 3);
    g.fillStyle(0xf59e0b);
    g.fillRect(8, 16, 16, 2);
  });

  // 11. Meja Kerja + Monitor Menyala
  makeTex(scene, 'furn_desk_monitor', (g) => {
    g.fillStyle(0x573b26);
    g.fillRect(1, 10, 30, 20);
    g.fillStyle(0x6e4c32);
    g.fillRect(2, 11, 28, 15);
    // Monitor
    g.fillStyle(0x0f172a);
    g.fillRect(6, 4, 20, 13);
    g.fillStyle(0x0ea5e9);
    g.fillRect(8, 6, 16, 9);
    g.fillStyle(0xbae6fd);
    g.fillRect(10, 8, 8, 2);
    g.fillRect(10, 11, 12, 2);
    // Keyboard
    g.fillStyle(0x1e293b);
    g.fillRect(9, 20, 14, 4);
  });

  // 12. Rak Buku
  makeTex(scene, 'furn_bookshelf', (g) => {
    g.fillStyle(0x451a03);
    g.fillRect(2, 2, 28, 28);
    g.fillStyle(0x78350f);
    g.fillRect(4, 4, 24, 10);
    g.fillRect(4, 16, 24, 10);
    // Buku warna-warni
    g.fillStyle(0xef4444);
    g.fillRect(6, 5, 4, 8);
    g.fillStyle(0x3b82f6);
    g.fillRect(11, 6, 4, 7);
    g.fillStyle(0x10b981);
    g.fillRect(16, 5, 5, 8);
    g.fillStyle(0xf59e0b);
    g.fillRect(22, 6, 4, 7);
    g.fillStyle(0xa855f7);
    g.fillRect(6, 17, 5, 8);
    g.fillStyle(0x06b6d4);
    g.fillRect(13, 18, 6, 7);
  });

  // 13. Server Rack (Build & Verification Corner)
  makeTex(scene, 'furn_server_rack', (g) => {
    g.fillStyle(0x0f172a);
    g.fillRect(4, 2, 24, 28);
    g.fillStyle(0x1e293b);
    g.fillRect(6, 4, 20, 6);
    g.fillRect(6, 12, 20, 6);
    g.fillRect(6, 20, 20, 6);
    g.fillStyle(0x334155);
    g.fillRect(8, 6, 10, 2);
    g.fillRect(8, 14, 10, 2);
    g.fillRect(8, 22, 10, 2);
  });

  // 14. Lantai Rumput Taman Hijau (Lantai 3 Rooftop Garden)
  makeTex(scene, 'floor_grass', (g) => {
    g.fillStyle(0x14532d);
    g.fillRect(0, 0, 32, 32);
    g.fillStyle(0x166534);
    g.fillRect(2, 2, 12, 12);
    g.fillRect(16, 16, 14, 14);
    g.fillStyle(0x22c55e);
    g.fillRect(5, 6, 2, 3);
    g.fillRect(22, 10, 2, 3);
    g.fillRect(11, 23, 2, 3);
    g.fillStyle(0xfef08a); // bunga kecil
    g.fillRect(24, 24, 2, 2);
  });

  // 15. Lantai Studio Kreatif (Ungu-Indigo Cerah)
  makeTex(scene, 'floor_creative', (g) => {
    g.fillStyle(0x2e1065);
    g.fillRect(0, 0, 32, 32);
    g.fillStyle(0x3b0764);
    g.fillRect(1, 1, 14, 14);
    g.fillRect(17, 17, 14, 14);
    g.fillStyle(0x4c1d95);
    g.fillRect(17, 1, 14, 14);
    g.fillRect(1, 17, 14, 14);
  });

  // 16. Lantai Arcade Neon (Gelap dengan grid magenta/cyan tipis)
  makeTex(scene, 'floor_arcade_floor', (g) => {
    g.fillStyle(0x1e1b4b);
    g.fillRect(0, 0, 32, 32);
    g.fillStyle(0x312e81);
    g.fillRect(2, 2, 28, 28);
    g.fillStyle(0xe879f9, 0.35);
    g.fillRect(6, 6, 3, 3);
    g.fillStyle(0x38bdf8, 0.35);
    g.fillRect(22, 20, 3, 3);
  });

  // 17. Lantai Kafe Checker Hangat
  makeTex(scene, 'floor_cafe_tile', (g) => {
    g.fillStyle(0x422006);
    g.fillRect(0, 0, 32, 32);
    g.fillStyle(0x713f12);
    g.fillRect(0, 0, 16, 16);
    g.fillRect(16, 16, 16, 16);
  });

  // 18. Tangga Naik & Tangga Turun
  makeTex(scene, 'furn_stairs_up', (g) => {
    g.fillStyle(0x334155);
    g.fillRect(2, 2, 28, 28);
    for (let i = 0; i < 5; i++) {
      g.fillStyle(i % 2 === 0 ? 0x64748b : 0x94a3b8);
      g.fillRect(4, 4 + i * 5, 24, 4);
    }
    g.fillStyle(0x38bdf8); // panah naik
    g.fillTriangle(16, 6, 10, 14, 22, 14);
  });

  makeTex(scene, 'furn_stairs_down', (g) => {
    g.fillStyle(0x1e293b);
    g.fillRect(2, 2, 28, 28);
    for (let i = 0; i < 5; i++) {
      g.fillStyle(i % 2 === 0 ? 0x475569 : 0x64748b);
      g.fillRect(4, 4 + i * 5, 24, 4);
    }
    g.fillStyle(0xfbbf24); // panah turun
    g.fillTriangle(16, 26, 10, 18, 22, 18);
  });

  // 19. Mesin Arcade Warna-Warni
  makeTex(scene, 'furn_arcade_machine', (g) => {
    g.fillStyle(0x701a75);
    g.fillRect(5, 2, 22, 28);
    g.fillStyle(0xd946ef);
    g.fillRect(7, 4, 18, 4);
    g.fillStyle(0x0f172a);
    g.fillRect(7, 9, 18, 11);
    g.fillStyle(0x38bdf8);
    g.fillRect(9, 11, 14, 7);
    g.fillStyle(0xfef08a);
    g.fillRect(11, 13, 3, 3);
    g.fillStyle(0xef4444);
    g.fillRect(10, 22, 3, 3); // joystick
    g.fillStyle(0x22c55e);
    g.fillRect(18, 22, 3, 3); // tombol
  });

  // 20. Beanbag Santai Warna Cerah
  makeTex(scene, 'furn_beanbag', (g) => {
    g.fillStyle(0x0284c7);
    g.fillEllipse(16, 18, 24, 20);
    g.fillStyle(0x38bdf8);
    g.fillEllipse(16, 15, 18, 14);
    g.fillStyle(0xbae6fd);
    g.fillRect(12, 11, 8, 3);
  });

  // 21. Bangku Taman Kayu
  makeTex(scene, 'furn_park_bench', (g) => {
    g.fillStyle(0x78350f);
    g.fillRect(2, 8, 28, 14);
    g.fillStyle(0xb45309);
    g.fillRect(3, 9, 26, 4);
    g.fillRect(3, 15, 26, 5);
    g.fillStyle(0x1e293b);
    g.fillRect(4, 22, 3, 6);
    g.fillRect(25, 22, 3, 6);
  });

  // 22. Meja Kafe Bulat + Cangkir
  makeTex(scene, 'furn_cafe_table', (g) => {
    g.fillStyle(0x92400e);
    g.fillEllipse(16, 16, 26, 22);
    g.fillStyle(0xd97706);
    g.fillEllipse(16, 15, 22, 18);
    g.fillStyle(0xffffff);
    g.fillRect(11, 12, 4, 4);
    g.fillRect(18, 14, 4, 4);
  });

  // 23. Easel / Kanvas Lukis UI Studio
  makeTex(scene, 'furn_easel', (g) => {
    g.fillStyle(0x92400e);
    g.fillRect(14, 4, 4, 24);
    g.fillRect(8, 22, 16, 3);
    g.fillStyle(0xf8fafc);
    g.fillRect(6, 5, 20, 16);
    g.fillStyle(0xec4899);
    g.fillRect(8, 8, 7, 5);
    g.fillStyle(0x38bdf8);
    g.fillRect(16, 12, 7, 6);
  });

  // 24. Lampu Berdiri Cozy
  makeTex(scene, 'furn_floor_lamp', (g) => {
    g.fillStyle(0x94a3b8);
    g.fillRect(14, 14, 4, 14);
    g.fillRect(10, 26, 12, 3);
    g.fillStyle(0xfef08a);
    g.fillRect(8, 4, 16, 10);
  });

  // 25. Karpet Tenun Lembut
  makeTex(scene, 'furn_rug', (g) => {
    g.fillStyle(0x78716c, 0.55);
    g.fillRect(2, 2, 28, 28);
    g.fillStyle(0xd6d3d1, 0.45);
    g.fillRect(5, 5, 22, 22);
  });

  // 26. Lemari Kabinet Kayu
  makeTex(scene, 'furn_cabinet', (g) => {
    g.fillStyle(0xb45309);
    g.fillRect(3, 4, 26, 24);
    g.fillStyle(0xd97706);
    g.fillRect(5, 6, 10, 20);
    g.fillRect(17, 6, 10, 20);
  });

  // 27. Dispenser Air Minum
  makeTex(scene, 'furn_water_cooler', (g) => {
    g.fillStyle(0xe2e8f0);
    g.fillRect(8, 12, 16, 16);
    g.fillStyle(0x38bdf8);
    g.fillRect(10, 3, 12, 10);
  });

  // 28. Layar TV / Dashboard Besar
  makeTex(scene, 'furn_tv_screen', (g) => {
    g.fillStyle(0x0f172a);
    g.fillRect(2, 6, 28, 18);
    g.fillStyle(0x38bdf8);
    g.fillRect(4, 8, 24, 14);
  });

  // 29. Meja Bar Kafe Kayu
  makeTex(scene, 'furn_bar_counter', (g) => {
    g.fillStyle(0x92400e);
    g.fillRect(1, 6, 30, 20);
    g.fillStyle(0xfde68a);
    g.fillRect(2, 7, 28, 6);
  });
}

function hexStringToNumber(hex: string, fallback = 0x38bdf8): number {
  const clean = hex.replace('#', '').trim();
  const parsed = Number.parseInt(clean, 16);
  return Number.isNaN(parsed) ? fallback : parsed;
}

const HAIR_PALETTE: Record<string, number> = {
  manager: 0x1e1b4b,
  researcher: 0x451a03,
  frontend: 0x581c87,
  backend: 0x0f172a,
};

export type CharacterExpression = 'normal' | 'happy' | 'nervous' | 'focused';

/**
 * Generator tekstur karakter pixel art 32x32 yang reusable untuk setiap karyawan AI
 * dengan 4 varian ekspresi wajah (normal, happy, nervous, focused).
 */
export function ensureCharacterPixelTexture(
  scene: Phaser.Scene,
  agentId: string,
  accentHex: string,
  expression: CharacterExpression = 'normal',
): string {
  const texKey =
    expression === 'normal' ? `char_${agentId}` : `char_${agentId}_${expression}`;
  if (scene.textures.exists(texKey)) return texKey;

  const shirtColor = hexStringToNumber(accentHex);
  const hairColor = HAIR_PALETTE[agentId] ?? 0x1e293b;

  makeTex(scene, texKey, (g) => {
    // Bayangan di lantai
    g.fillStyle(0x000000, 0.45);
    g.fillEllipse(16, 29, 18, 6);

    // 1px Dark Outline siluet agar karakter menonjol tajam di atas lantai
    g.fillStyle(0x020617);
    g.fillRect(8, 2, 16, 13);
    g.fillRect(6, 14, 20, 11);
    g.fillRect(10, 24, 12, 6);

    // Kaki & sepatu
    g.fillStyle(0x1e293b);
    g.fillRect(11, 24, 4, 5);
    g.fillRect(17, 24, 4, 5);

    // Baju / Jaket sesuai warna aksen role
    g.fillStyle(shirtColor);
    g.fillRect(9, 15, 14, 9);
    g.fillRect(7, 16, 3, 7);
    g.fillRect(22, 16, 3, 7);
    // Kerah putih kecil
    g.fillStyle(0xffffff);
    g.fillRect(14, 15, 4, 2);

    // Kepala (kulit cerah)
    g.fillStyle(0xfef08a);
    g.fillRect(10, 5, 12, 9);

    // Rambut
    g.fillStyle(hairColor);
    g.fillRect(9, 3, 14, 4);
    g.fillRect(9, 5, 2, 5);
    g.fillRect(21, 5, 2, 5);

    // Ekspresi Wajah Pixel
    if (expression === 'happy') {
      // Mata tersenyum (^ ^) + pipi merona + senyum lebar
      g.fillStyle(0x020617);
      g.fillRect(12, 8, 3, 1);
      g.fillRect(17, 8, 3, 1);
      g.fillStyle(0xf472b6);
      g.fillRect(11, 10, 2, 2);
      g.fillRect(19, 10, 2, 2);
      g.fillStyle(0x991b1b);
      g.fillRect(14, 11, 4, 2);
    } else if (expression === 'nervous') {
      // Mata cemas melebar + tetesan keringat biru + mulut tegang
      g.fillStyle(0xffffff);
      g.fillRect(11, 8, 3, 3);
      g.fillRect(18, 8, 3, 3);
      g.fillStyle(0x020617);
      g.fillRect(12, 9, 2, 2);
      g.fillRect(18, 9, 2, 2);
      g.fillStyle(0x38bdf8);
      g.fillRect(21, 6, 2, 3); // keringat
      g.fillStyle(0x475569);
      g.fillRect(14, 12, 4, 1);
    } else if (expression === 'focused') {
      // Alis tajam fokus + mata tegas
      g.fillStyle(0x020617);
      g.fillRect(11, 8, 4, 1);
      g.fillRect(17, 8, 4, 1);
      g.fillRect(12, 9, 2, 2);
      g.fillRect(18, 9, 2, 2);
      g.fillStyle(0x92400e);
      g.fillRect(14, 12, 4, 1);
    } else {
      // Normal: Mata pixel tegas
      g.fillStyle(0x020617);
      g.fillRect(12, 9, 2, 2);
      g.fillRect(18, 9, 2, 2);
    }
  });

  return texKey;
}
