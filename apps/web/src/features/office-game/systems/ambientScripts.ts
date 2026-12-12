import type { FloorNumber } from '../config/npcRoster.config';
import type { TileCoord } from './PathfinderSystem';

export interface WanderSpot {
  tile: TileCoord;
  thought: string;
}

export interface ChatSpotPair {
  left: TileCoord;
  right: TileCoord;
}

export interface AmbientDialogueScript {
  preferredPair?: [string, string];
  floorHint?: FloorNumber;
  turns: Array<{ speaker: 0 | 1; text: string }>;
}

/**
 * Titik walkable menarik per lantai untuk jalan santai & istirahat (durasi lebih hidup).
 */
export const FLOOR_WANDER_SPOTS: Record<FloorNumber, readonly WanderSpot[]> = {
  1: [
    { tile: { col: 6, row: 2 }, thought: 'Ambil kopi dulu ☕' },
    { tile: { col: 2, row: 3 }, thought: 'Santai sebentar dekat sofa' },
    { tile: { col: 12, row: 2 }, thought: 'Cek papan sprint 📋' },
    { tile: { col: 10, row: 7 }, thought: 'Jalan-jalan di lorong L1~' },
    { tile: { col: 18, row: 8 }, thought: 'Peregangan dulu biar fresh' },
    { tile: { col: 16, row: 12 }, thought: 'Cek hasil test QA 🧪' },
    { tile: { col: 22, row: 12 }, thought: 'Pantau pipeline CI/CD 🐳' },
    { tile: { col: 24, row: 11 }, thought: 'Server Rack aman hijau 🖥️' },
  ],
  2: [
    { tile: { col: 3, row: 3 }, thought: 'Sketsa wireframe UI baru 🎨' },
    { tile: { col: 5, row: 4 }, thought: 'Eksplorasi konsep 3D 🧊' },
    { tile: { col: 11, row: 4 }, thought: 'Susun roadmap produk 🧭' },
    { tile: { col: 18, row: 3 }, thought: 'Analisis metrik harian 📊' },
    { tile: { col: 20, row: 4 }, thought: 'Tuning prompt AI biar irit 🧠' },
    { tile: { col: 4, row: 12 }, thought: 'Tulis artikel & copywriting ✍️' },
    { tile: { col: 11, row: 12 }, thought: 'Cek kampanye growth 📈' },
    { tile: { col: 25, row: 11 }, thought: 'Seduh teh di Pantry L2 ☕' },
    { tile: { col: 13, row: 7 }, thought: 'Jalan santai di lorong L2~' },
  ],
  3: [
    { tile: { col: 4, row: 3 }, thought: 'Menikmati angin Rooftop 🌿' },
    { tile: { col: 8, row: 3 }, thought: 'Duduk santai di taman 🌤️' },
    { tile: { col: 15, row: 2 }, thought: 'Main game arcade bentar 🕹️' },
    { tile: { col: 19, row: 2 }, thought: 'Kejar high score arcade! 🏆' },
    { tile: { col: 17, row: 4 }, thought: 'Rebahan di beanbag 🛋️' },
    { tile: { col: 4, row: 11 }, thought: 'Pesan es kopi susu ☕' },
    { tile: { col: 8, row: 11 }, thought: 'Nongkrong di Rooftop Cafe' },
    { tile: { col: 20, row: 12 }, thought: 'Power nap biar otak segar 😴' },
    { tile: { col: 16, row: 12 }, thought: 'Ngobrol santai di sofa L3' },
  ],
};

/**
 * Pasangan tile bersebelahan (walkable) per lantai untuk diskusi berpasangan.
 */
export const FLOOR_CHAT_SPOTS: Record<FloorNumber, readonly ChatSpotPair[]> = {
  1: [
    { left: { col: 9, row: 7 }, right: { col: 10, row: 7 } },
    { left: { col: 14, row: 8 }, right: { col: 15, row: 8 } },
    { left: { col: 4, row: 4 }, right: { col: 5, row: 4 } },
    { left: { col: 19, row: 7 }, right: { col: 20, row: 7 } },
  ],
  2: [
    { left: { col: 9, row: 7 }, right: { col: 10, row: 7 } },
    { left: { col: 14, row: 8 }, right: { col: 15, row: 8 } },
    { left: { col: 18, row: 7 }, right: { col: 19, row: 7 } },
    { left: { col: 24, row: 13 }, right: { col: 25, row: 13 } },
  ],
  3: [
    { left: { col: 6, row: 4 }, right: { col: 7, row: 4 } },
    { left: { col: 17, row: 3 }, right: { col: 18, row: 3 } },
    { left: { col: 5, row: 13 }, right: { col: 6, row: 13 } },
    { left: { col: 18, row: 13 }, right: { col: 19, row: 13 } },
    { left: { col: 12, row: 7 }, right: { col: 13, row: 7 } },
  ],
};

/**
 * Skrip obrolan 3–4 giliran berbahasa Indonesia (0 Token Gemini!).
 */
export const AMBIENT_DIALOGUE_SCRIPTS: readonly AmbientDialogueScript[] = [
  {
    preferredPair: ['frontend', 'backend'],
    turns: [
      { speaker: 0, text: 'Tailwind v4 rapi banget ya!' },
      { speaker: 1, text: 'Iya, asal API-ku aman aja 😅' },
      { speaker: 0, text: 'Haha sip, tipe datanya klop!' },
      { speaker: 1, text: 'Nanti habis sprint kita ke L3 yuk!' },
    ],
  },
  {
    preferredPair: ['manager', 'researcher'],
    turns: [
      { speaker: 0, text: 'Docs Context7 aman hari ini?' },
      { speaker: 1, text: 'Aman! Project Memory juga fresh' },
      { speaker: 0, text: 'Mantap, tim L1 & L2 makin solid!' },
    ],
  },
  {
    floorHint: 3,
    turns: [
      { speaker: 0, text: 'Enak banget ya angin di Rooftop 🌿' },
      { speaker: 1, text: 'Setuju! Bikin otak segar lagi' },
      { speaker: 0, text: 'Habis ngopi main arcade yuk 🕹️' },
      { speaker: 1, text: 'Gas! Jangan sampai kalah ya 😄' },
    ],
  },
  {
    floorHint: 3,
    turns: [
      { speaker: 0, text: 'Es kopi di Cafe L3 mantap nih ☕' },
      { speaker: 1, text: 'Beanbag-nya juga empuk banget!' },
      { speaker: 0, text: 'Istirahat 10 menit baru balik kerja' },
    ],
  },
  {
    floorHint: 2,
    turns: [
      { speaker: 0, text: 'Desain UI baru udah siap direview?' },
      { speaker: 1, text: 'Udah! Tinggal tunggu giliran sprint' },
      { speaker: 0, text: 'Keren, tim Lantai 1 pasti suka 🎨' },
    ],
  },
  {
    floorHint: 1,
    turns: [
      { speaker: 0, text: 'Git safety branch mulus banget ya' },
      { speaker: 1, text: 'Iya, Boss tinggal klik Diff & Merge' },
      { speaker: 0, text: 'Anti rusakin kode utama 🔥' },
    ],
  },
  {
    turns: [
      { speaker: 0, text: 'Token hari ini irit banget lho' },
      { speaker: 1, text: 'Berkat Repo-Map & Surgical Edit!' },
      { speaker: 0, text: 'Boss pasti senang lihat meternya 👍' },
    ],
  },
  {
    turns: [
      { speaker: 0, text: 'Lagi santai nih sebelum task masuk' },
      { speaker: 1, text: 'Yuk naik ke Lantai 3 bentar ☕' },
      { speaker: 0, text: 'Boleh banget, sekalian peregangan!' },
    ],
  },
];
