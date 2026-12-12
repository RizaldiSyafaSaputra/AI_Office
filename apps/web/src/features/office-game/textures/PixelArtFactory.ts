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
