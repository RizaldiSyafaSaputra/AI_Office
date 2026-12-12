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
  /** Jika kosong, cocok untuk pasangan agent mana saja */
  preferredPair?: [string, string];
  turns: Array<{ speaker: 0 | 1; text: string }>;
}

/**
 * Titik walkable menarik di sekitar kantor untuk jalan-jalan santai saat IDLE.
 */
export const AMBIENT_WANDER_SPOTS: readonly WanderSpot[] = [
  { tile: { col: 6, row: 2 }, thought: 'Ambil kopi dulu ☕' },
  { tile: { col: 2, row: 3 }, thought: 'Santai dekat sofa...' },
  { tile: { col: 4, row: 4 }, thought: 'Nunggu task dari Boss' },
  { tile: { col: 9, row: 7 }, thought: 'Jalan-jalan di lorong~' },
  { tile: { col: 14, row: 8 }, thought: 'Peregangan dulu biar fresh' },
  { tile: { col: 18, row: 7 }, thought: 'Cek suasana kantor' },
  { tile: { col: 12, row: 2 }, thought: 'Cek catatan whiteboard 📋' },
  { tile: { col: 18, row: 3 }, thought: 'Cek jadwal sprint hari ini' },
  { tile: { col: 6, row: 5 }, thought: 'Tanamannya makin segar 🌿' },
  { tile: { col: 20, row: 11 }, thought: 'Server Rack aman hijau 🖥️' },
];

/**
 * Pasangan tile bersebelahan (walkable) di koridor & lounge untuk obrolan berpasangan.
 */
export const AMBIENT_CHAT_SPOTS: readonly ChatSpotPair[] = [
  { left: { col: 10, row: 7 }, right: { col: 11, row: 7 } },
  { left: { col: 14, row: 8 }, right: { col: 15, row: 8 } },
  { left: { col: 4, row: 4 }, right: { col: 5, row: 4 } },
  { left: { col: 6, row: 8 }, right: { col: 7, row: 8 } },
  { left: { col: 18, row: 8 }, right: { col: 19, row: 8 } },
];

/**
 * Skrip obrolan ringan dev-office berbahasa Indonesia (0 Token Gemini!).
 */
export const AMBIENT_DIALOGUE_SCRIPTS: readonly AmbientDialogueScript[] = [
  {
    preferredPair: ['frontend', 'backend'],
    turns: [
      { speaker: 0, text: 'Tailwind v4 rapi banget ya!' },
      { speaker: 1, text: 'Iya, asal API-ku aman aja 😅' },
      { speaker: 0, text: 'Haha sip, tipe datanya klop!' },
    ],
  },
  {
    preferredPair: ['manager', 'researcher'],
    turns: [
      { speaker: 0, text: 'Docs Context7 aman hari ini?' },
      { speaker: 1, text: 'Aman! Project Memory juga fresh' },
      { speaker: 0, text: 'Mantap, siap terima task Boss!' },
    ],
  },
  {
    preferredPair: ['backend', 'researcher'],
    turns: [
      { speaker: 0, text: 'Git safety branch mulus banget' },
      { speaker: 1, text: 'Iya, Boss tinggal cek Diff & Merge' },
      { speaker: 0, text: 'Anti rusakin kode utama 🔥' },
    ],
  },
  {
    preferredPair: ['manager', 'frontend'],
    turns: [
      { speaker: 0, text: 'Kantor fullscreen kita keren ya!' },
      { speaker: 1, text: 'Zoom touchpad-nya juga mulus ✨' },
      { speaker: 0, text: 'Tinggal tunggu proyek baru Boss' },
    ],
  },
  {
    turns: [
      { speaker: 0, text: 'Ngopi dulu yuk ☕' },
      { speaker: 1, text: 'Gas! Biar ngoding makin ngebut' },
      { speaker: 0, text: 'Siap, semangat tim!' },
    ],
  },
  {
    turns: [
      { speaker: 0, text: 'Token hari ini irit banget lho' },
      { speaker: 1, text: 'Berkat Repo-Map & Surgical Edit!' },
      { speaker: 0, text: 'Boss pasti senang nih 👍' },
    ],
  },
  {
    turns: [
      { speaker: 0, text: 'Lagi santai nih sebelum sprint' },
      { speaker: 1, text: 'Iya, isi energi dulu di lorong' },
      { speaker: 0, text: 'Kalau Telegram bunyi langsung gas!' },
    ],
  },
  {
    turns: [
      { speaker: 0, text: 'Kira-kira fitur berikutnya apa ya?' },
      { speaker: 1, text: 'Dengar-dengar mau ada mode 3D!' },
      { speaker: 0, text: 'Wah seru banget tuh 🧊' },
    ],
  },
];
