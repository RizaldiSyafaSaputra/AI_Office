import type { OfficeZoneTarget } from '@office/contracts';
import EasyStar from 'easystarjs';
import type { TileCoord } from '@/features/office-game/systems/PathfinderSystem';

export const CAMPUS_COLS = 36;
export const CAMPUS_ROWS = 22;

export type CampusTileKind =
  | 'herringbone'
  | 'walnut'
  | 'oak'
  | 'carpet_red'
  | 'slate_dark'
  | 'pantry_tile'
  | 'wall'
  | 'glass_wall';

export type CampusRoomId =
  | 'all'
  | 'central_hub'
  | 'engineering'
  | 'ceo'
  | 'meeting'
  | 'security_server'
  | 'lobby'
  | 'pantry';

export type CampusFurnitureKind =
  | 'reception_desk'
  | 'pool_table'
  | 'exec_desk'
  | 'workstation'
  | 'desk_pedestal'
  | 'security_console'
  | 'conference_table'
  | 'server_cabinet'
  | 'plush_sofa'
  | 'armchair'
  | 'pantry_counter'
  | 'espresso_bar'
  | 'mini_fridge'
  | 'water_dispenser'
  | 'coffee_table'
  | 'wall_screen'
  | 'whiteboard'
  | 'bookcase'
  | 'floor_lamp'
  | 'indoor_plant'
  | 'area_rug'
  | 'beanbag_lounge';

export type CampusFacing = 'north' | 'south' | 'east' | 'west';

export interface CampusFurnitureItem {
  id: string;
  kind: CampusFurnitureKind;
  col: number;
  row: number;
  facing?: CampusFacing;
  solid: boolean;
  extraSolidTiles?: TileCoord[];
  accentColor?: string;
}

export interface CampusDoorDef {
  id: string;
  col: number;
  row: number;
  orientation: 'horizontal' | 'vertical';
  width: number;
}

export interface CampusSeatPose {
  offsetX: number;
  offsetZ: number;
  seatY: number;
  yaw: number;
  isDesk: boolean;
}

export interface CampusWanderSpot {
  tile: TileCoord;
  thought: string;
}

export interface CampusRoomLabel {
  id: string;
  title: string;
  col: number;
  row: number;
  accent: string;
}

export interface CampusCameraPreset {
  id: CampusRoomId;
  label: string;
  target: [number, number, number];
}

/** Konversi koordinat grid 36×22 menjadi posisi dunia Three.js (center = [0, 0, 0]) */
export function campusTileToWorld(col: number, row: number): [number, number] {
  return [col - CAMPUS_COLS / 2 + 0.5, row - CAMPUS_ROWS / 2 + 0.5];
}

/** 14 Penghuni Aktif Single-Floor Campus (4 AI Utama + 10 NPC Spesialis) */
export const CAMPUS_RESIDENT_IDS = new Set<string>([
  'manager',
  'researcher',
  'frontend',
  'backend',
  'npc_nadia',
  'npc_dika',
  'npc_sari',
  'npc_reza',
  'npc_lina',
  'npc_tomi',
  'npc_kiki',
  'npc_maya',
  'npc_fajar',
  'npc_nisa',
]);

/** Peta lantai arsitektur 8 ruangan Campus (36×22) dengan bukaan pintu 2–3 tile */
export function buildCampusFloorGrid(): CampusTileKind[][] {
  const grid: CampusTileKind[][] = Array.from({ length: CAMPUS_ROWS }, () =>
    Array.from({ length: CAMPUS_COLS }, () => 'oak' as CampusTileKind),
  );

  const paintRect = (
    c1: number,
    r1: number,
    c2: number,
    r2: number,
    kind: CampusTileKind,
  ) => {
    for (let r = r1; r <= r2; r++) {
      const rowArr = grid[r];
      if (!rowArr) continue;
      for (let c = c1; c <= c2; c++) {
        if (c >= 0 && c < CAMPUS_COLS) {
          rowArr[c] = kind;
        }
      }
    }
  };

  const setTile = (c: number, r: number, kind: CampusTileKind) => {
    const rowArr = grid[r];
    if (rowArr && c >= 0 && c < CAMPUS_COLS) {
      rowArr[c] = kind;
    }
  };

  // 1. Cat lantai masing-masing ruangan terlebih dahulu
  // Ruang Rapat (kiri atas)
  paintRect(1, 1, 10, 7, 'oak');
  // Ruang Pantry (kiri tengah)
  paintRect(1, 9, 10, 13, 'pantry_tile');
  // Lobby / Reception AGENT OFFICE (kiri bawah)
  paintRect(1, 15, 10, 20, 'herringbone');
  // Ruang CEO / Manager (atas tengah-kiri)
  paintRect(12, 1, 18, 7, 'walnut');
  // Ruang Security & Monitoring (atas tengah-kanan)
  paintRect(20, 1, 26, 6, 'slate_dark');
  // Ruang Server (pojok kanan atas)
  paintRect(28, 1, 34, 6, 'slate_dark');
  // Ruang Tengah Sosial & Game Hub
  paintRect(12, 9, 20, 20, 'oak');
  // Ruang Software Engineering Hall (kanan bawah luas)
  paintRect(22, 10, 34, 20, 'carpet_red');

  // 2. Dinding Keliling Luar Gedung
  paintRect(0, 0, CAMPUS_COLS - 1, 0, 'wall');
  paintRect(0, CAMPUS_ROWS - 1, CAMPUS_COLS - 1, CAMPUS_ROWS - 1, 'wall');
  paintRect(0, 0, 0, CAMPUS_ROWS - 1, 'wall');
  paintRect(CAMPUS_COLS - 1, 0, CAMPUS_COLS - 1, CAMPUS_ROWS - 1, 'wall');
  // Jendela kaca storefront depan Lobby & samping kanan Engineering
  paintRect(4, 21, 7, 21, 'glass_wall');
  paintRect(14, 21, 18, 21, 'glass_wall');
  paintRect(25, 21, 31, 21, 'glass_wall');

  // 3. Sekat Ruangan & Partisi Kaca Berbingkai Hitam
  // Meeting Room: sekat kanan solid (col 11) + partisi kaca depan (row 8), pintu di col 5..6
  paintRect(11, 1, 11, 8, 'wall');
  paintRect(1, 8, 10, 8, 'glass_wall');
  setTile(5, 8, 'oak');
  setTile(6, 8, 'oak');

  // Pantry: partisi kaca kanan (col 11, row 9..13), pintu di row 10..11
  paintRect(11, 9, 11, 13, 'glass_wall');
  setTile(11, 10, 'pantry_tile');
  setTile(11, 11, 'pantry_tile');

  // Dinding aksen kayu solid 'AGENT OFFICE' pemisah Pantry & Lobby (row 14)
  paintRect(1, 14, 11, 14, 'wall');

  // Lobby: partisi kaca kanan (col 11, row 15..20), pintu kaca geser lebar di row 16..18
  paintRect(11, 15, 11, 20, 'glass_wall');
  setTile(11, 16, 'herringbone');
  setTile(11, 17, 'herringbone');
  setTile(11, 18, 'herringbone');

  // Ruang CEO: sekat kanan solid (col 19, row 1..7) + partisi kaca depan (row 8), pintu di col 14..15
  paintRect(19, 1, 19, 7, 'wall');
  paintRect(12, 8, 18, 8, 'glass_wall');
  setTile(14, 8, 'walnut');
  setTile(15, 8, 'walnut');

  // Ruang Security: sekat kanan solid (col 27, row 1..7) + partisi kaca depan (row 7), pintu di col 22..23
  paintRect(27, 1, 27, 7, 'wall');
  paintRect(20, 7, 26, 7, 'glass_wall');
  setTile(22, 7, 'slate_dark');
  setTile(23, 7, 'slate_dark');

  // Ruang Server: partisi kaca depan (row 7), pintu di col 30..31
  paintRect(28, 7, 34, 7, 'glass_wall');
  setTile(30, 7, 'slate_dark');
  setTile(31, 7, 'slate_dark');

  // Ruang Software Engineering Hall: partisi kaca atas (row 9) & kiri (col 21)
  paintRect(21, 9, 34, 9, 'glass_wall');
  setTile(27, 9, 'carpet_red');
  setTile(28, 9, 'carpet_red');

  paintRect(21, 10, 21, 20, 'glass_wall');
  setTile(21, 14, 'carpet_red');
  setTile(21, 15, 'carpet_red');
  setTile(21, 16, 'carpet_red');

  return grid;
}

/** Pintu kaca geser otomatis di seluruh bukaan ruangan */
export const CAMPUS_DOORS: readonly CampusDoorDef[] = [
  { id: 'door-meeting', col: 5.5, row: 8, orientation: 'horizontal', width: 2 },
  { id: 'door-pantry', col: 11, row: 10.5, orientation: 'vertical', width: 2 },
  { id: 'door-lobby', col: 11, row: 17, orientation: 'vertical', width: 3 },
  { id: 'door-ceo', col: 14.5, row: 8, orientation: 'horizontal', width: 2 },
  { id: 'door-security', col: 22.5, row: 7, orientation: 'horizontal', width: 2 },
  { id: 'door-server', col: 30.5, row: 7, orientation: 'horizontal', width: 2 },
  { id: 'door-eng-left', col: 21, row: 15, orientation: 'vertical', width: 3 },
  { id: 'door-eng-top', col: 27.5, row: 9, orientation: 'horizontal', width: 2 },
];

/** Tata letak furnitur arsitektur premium di 8 ruangan */
export const CAMPUS_FURNITURE: readonly CampusFurnitureItem[] = [
  // === 1. RUANG RAPAT (Meeting Room, col 1..10, row 1..7) ===
  {
    id: 'rug-meeting',
    kind: 'area_rug',
    col: 5,
    row: 4,
    solid: false,
    accentColor: '#475569',
  },
  {
    id: 'conf-table-main',
    kind: 'conference_table',
    col: 4,
    row: 4,
    facing: 'south',
    solid: true,
    extraSolidTiles: [
      { col: 5, row: 4 },
      { col: 6, row: 4 },
      { col: 7, row: 4 },
    ],
  },
  {
    id: 'screen-meeting',
    kind: 'wall_screen',
    col: 5,
    row: 1,
    facing: 'south',
    solid: true,
    extraSolidTiles: [{ col: 6, row: 1 }],
  },
  { id: 'wb-meeting', kind: 'whiteboard', col: 9, row: 1, facing: 'south', solid: true },
  { id: 'plant-meeting-1', kind: 'indoor_plant', col: 1, row: 1, solid: true },
  { id: 'plant-meeting-2', kind: 'indoor_plant', col: 10, row: 1, solid: true },

  // === 2. RUANG PANTRY & CAFE (col 1..10, row 9..13) ===
  { id: 'fridge-pantry', kind: 'mini_fridge', col: 1, row: 13, facing: 'north', solid: true },
  { id: 'pantry-cnt-1', kind: 'pantry_counter', col: 2, row: 13, facing: 'north', solid: true },
  { id: 'pantry-cnt-2', kind: 'pantry_counter', col: 3, row: 13, facing: 'north', solid: true },
  { id: 'espresso-pantry', kind: 'espresso_bar', col: 4, row: 13, facing: 'north', solid: true },
  { id: 'water-pantry', kind: 'water_dispenser', col: 6, row: 13, facing: 'north', solid: true },
  { id: 'snack-shelf-pantry', kind: 'bookcase', col: 7, row: 13, facing: 'north', solid: true },
  { id: 'cafe-table-pantry', kind: 'coffee_table', col: 5, row: 10, solid: true },
  { id: 'plant-pantry', kind: 'indoor_plant', col: 1, row: 9, solid: true },

  // === 3. LOBBY & RECEPTION 'AGENT OFFICE' (col 1..10, row 15..20) ===
  {
    id: 'rug-lobby',
    kind: 'area_rug',
    col: 5,
    row: 18,
    solid: false,
    accentColor: '#7c2d12',
  },
  {
    id: 'reception-main',
    kind: 'reception_desk',
    col: 5,
    row: 17,
    facing: 'south',
    solid: true,
    extraSolidTiles: [
      { col: 4, row: 17 },
      { col: 6, row: 17 },
    ],
  },
  { id: 'lobby-chair-w', kind: 'armchair', col: 2, row: 19, facing: 'east', solid: true },
  { id: 'lobby-chair-e', kind: 'armchair', col: 8, row: 19, facing: 'west', solid: true },
  { id: 'lobby-table', kind: 'coffee_table', col: 2, row: 17, solid: true },
  { id: 'lobby-lamp', kind: 'floor_lamp', col: 9, row: 15, solid: true },
  { id: 'plant-lobby-1', kind: 'indoor_plant', col: 1, row: 15, solid: true },
  { id: 'plant-lobby-2', kind: 'indoor_plant', col: 10, row: 15, solid: true },

  // === 4. RUANG CEO / MANAGER ARIA (col 12..18, row 1..7) ===
  {
    id: 'rug-ceo',
    kind: 'area_rug',
    col: 15,
    row: 4,
    solid: false,
    accentColor: '#334155',
  },
  {
    id: 'ceo-exec-desk',
    kind: 'exec_desk',
    col: 15,
    row: 3,
    facing: 'north',
    solid: true,
    extraSolidTiles: [
      { col: 14, row: 3 },
      { col: 16, row: 3 },
    ],
  },
  { id: 'ceo-guest-1', kind: 'armchair', col: 13, row: 5, facing: 'north', solid: true },
  { id: 'ceo-guest-2', kind: 'armchair', col: 17, row: 5, facing: 'north', solid: true },
  { id: 'ceo-book-1', kind: 'bookcase', col: 13, row: 1, facing: 'south', solid: true },
  { id: 'ceo-book-2', kind: 'bookcase', col: 15, row: 1, facing: 'south', solid: true },
  { id: 'ceo-book-3', kind: 'bookcase', col: 17, row: 1, facing: 'south', solid: true },
  { id: 'plant-ceo-1', kind: 'indoor_plant', col: 12, row: 1, solid: true },
  { id: 'plant-ceo-2', kind: 'indoor_plant', col: 18, row: 1, solid: true },

  // === 5. RUANG SECURITY & MONITORING (col 20..26, row 1..6) ===
  {
    id: 'sec-console',
    kind: 'security_console',
    col: 23,
    row: 3,
    facing: 'south',
    solid: true,
    extraSolidTiles: [
      { col: 22, row: 3 },
      { col: 24, row: 3 },
    ],
  },
  {
    id: 'sec-cctv-wall',
    kind: 'wall_screen',
    col: 23,
    row: 1,
    facing: 'south',
    solid: true,
    extraSolidTiles: [{ col: 24, row: 1 }],
  },
  { id: 'sec-dvr-rack', kind: 'server_cabinet', col: 20, row: 1, facing: 'south', solid: true },
  { id: 'plant-sec', kind: 'indoor_plant', col: 26, row: 1, solid: true },

  // === 6. RUANG SERVER (col 28..34, row 1..6) ===
  { id: 'srv-rack-1', kind: 'server_cabinet', col: 29, row: 2, facing: 'south', solid: true },
  { id: 'srv-rack-2', kind: 'server_cabinet', col: 31, row: 2, facing: 'south', solid: true },
  { id: 'srv-rack-3', kind: 'server_cabinet', col: 33, row: 2, facing: 'south', solid: true },
  { id: 'srv-rack-4', kind: 'server_cabinet', col: 34, row: 4, facing: 'west', solid: true },

  // === 7. RUANG TENGAH SOSIAL & GAME HUB (col 12..20, row 9..20) ===
  {
    id: 'rug-pool-1',
    kind: 'area_rug',
    col: 14,
    row: 12,
    solid: false,
    accentColor: '#1e3a5f',
  },
  {
    id: 'pool-table-1',
    kind: 'pool_table',
    col: 14,
    row: 12,
    facing: 'east',
    solid: true,
    extraSolidTiles: [{ col: 15, row: 12 }],
  },
  {
    id: 'rug-pool-2',
    kind: 'area_rug',
    col: 18,
    row: 15,
    solid: false,
    accentColor: '#92400e',
  },
  {
    id: 'pool-table-2',
    kind: 'pool_table',
    col: 18,
    row: 15,
    facing: 'east',
    solid: true,
    extraSolidTiles: [{ col: 19, row: 15 }],
  },
  {
    id: 'rug-hub-sofa',
    kind: 'area_rug',
    col: 15,
    row: 18,
    solid: false,
    accentColor: '#4338ca',
  },
  {
    id: 'hub-sofa-1',
    kind: 'plush_sofa',
    col: 14,
    row: 19,
    facing: 'north',
    solid: true,
    extraSolidTiles: [{ col: 15, row: 19 }],
    accentColor: '#7c2d12',
  },
  {
    id: 'hub-armchair-1',
    kind: 'armchair',
    col: 18,
    row: 19,
    facing: 'north',
    solid: true,
    accentColor: '#475569',
  },
  { id: 'hub-coffee-table', kind: 'coffee_table', col: 16, row: 17, solid: true },
  {
    id: 'hub-beanbag-1',
    kind: 'beanbag_lounge',
    col: 18,
    row: 10,
    facing: 'south',
    solid: true,
    accentColor: '#d97706',
  },
  {
    id: 'hub-beanbag-2',
    kind: 'beanbag_lounge',
    col: 12,
    row: 14,
    facing: 'east',
    solid: true,
    accentColor: '#dc2626',
  },
  { id: 'hub-bookcase', kind: 'bookcase', col: 12, row: 10, facing: 'south', solid: true },
  { id: 'hub-lamp', kind: 'floor_lamp', col: 20, row: 10, solid: true },
  { id: 'plant-hub-1', kind: 'indoor_plant', col: 12, row: 19, solid: true },
  { id: 'plant-hub-2', kind: 'indoor_plant', col: 20, row: 19, solid: true },

  // === 8. RUANG SOFTWARE ENGINEERING HALL (col 22..34, row 10..20) ===
  // Pulau Meja 1 — Baris Utara (Kursi di row 12; celah tengah diisi kabinet konektor solid)
  { id: 'ws-rian', kind: 'workstation', col: 24, row: 13, facing: 'north', solid: true },
  { id: 'ped-i1-n1', kind: 'desk_pedestal', col: 25, row: 13, facing: 'north', solid: true },
  { id: 'ws-fira', kind: 'workstation', col: 26, row: 13, facing: 'north', solid: true },
  { id: 'ped-i1-n2', kind: 'desk_pedestal', col: 27, row: 13, facing: 'north', solid: true },
  { id: 'ws-bima', kind: 'workstation', col: 28, row: 13, facing: 'north', solid: true },
  // Pulau Meja 1 — Baris Selatan (Kursi di row 15)
  { id: 'ws-nadia', kind: 'workstation', col: 24, row: 14, facing: 'south', solid: true },
  { id: 'ped-i1-s1', kind: 'desk_pedestal', col: 25, row: 14, facing: 'south', solid: true },
  { id: 'ws-dika', kind: 'workstation', col: 26, row: 14, facing: 'south', solid: true },
  { id: 'ped-i1-s2', kind: 'desk_pedestal', col: 27, row: 14, facing: 'south', solid: true },
  { id: 'ws-lina', kind: 'workstation', col: 28, row: 14, facing: 'south', solid: true },
  // Pulau Meja 2 — Baris Utara (Kursi di row 17)
  { id: 'ws-sari', kind: 'workstation', col: 24, row: 18, facing: 'north', solid: true },
  { id: 'ped-i2-n1', kind: 'desk_pedestal', col: 25, row: 18, facing: 'north', solid: true },
  { id: 'ws-tomi', kind: 'workstation', col: 26, row: 18, facing: 'north', solid: true },
  { id: 'ped-i2-n2', kind: 'desk_pedestal', col: 27, row: 18, facing: 'north', solid: true },
  { id: 'ws-kiki', kind: 'workstation', col: 28, row: 18, facing: 'north', solid: true },
  { id: 'ped-i2-n3', kind: 'desk_pedestal', col: 29, row: 18, facing: 'north', solid: true },
  { id: 'ws-fajar', kind: 'workstation', col: 30, row: 18, facing: 'north', solid: true },

  // Aksen Ruang Engineering
  {
    id: 'eng-kpi-screen',
    kind: 'wall_screen',
    col: 34,
    row: 14,
    facing: 'west',
    solid: true,
    extraSolidTiles: [{ col: 34, row: 15 }],
  },
  { id: 'eng-whiteboard', kind: 'whiteboard', col: 34, row: 17, facing: 'west', solid: true },
  { id: 'eng-book-1', kind: 'bookcase', col: 34, row: 11, facing: 'west', solid: true },
  { id: 'eng-book-2', kind: 'bookcase', col: 34, row: 12, facing: 'west', solid: true },
  { id: 'eng-lamp', kind: 'floor_lamp', col: 33, row: 19, solid: true },
  { id: 'plant-eng-1', kind: 'indoor_plant', col: 22, row: 10, solid: true },
  { id: 'plant-eng-2', kind: 'indoor_plant', col: 34, row: 10, solid: true },
  { id: 'plant-eng-3', kind: 'indoor_plant', col: 22, row: 20, solid: true },
  { id: 'plant-eng-4', kind: 'indoor_plant', col: 34, row: 20, solid: true },
];

/** Peta koordinat duduk presisi berdasarkan orientasi furnitur (0 = +Z South, PI = -Z North) */
export function buildCampusSeatMap(): Map<string, CampusSeatPose> {
  const map = new Map<string, CampusSeatPose>();

  for (const item of CAMPUS_FURNITURE) {
    switch (item.kind) {
      case 'workstation':
      case 'security_console': {
        if (item.facing === 'north') {
          map.set(`${item.col},${item.row - 1}`, {
            offsetX: 0,
            offsetZ: 0.14,
            seatY: -0.03,
            yaw: 0,
            isDesk: true,
          });
        } else {
          map.set(`${item.col},${item.row + 1}`, {
            offsetX: 0,
            offsetZ: -0.14,
            seatY: -0.03,
            yaw: Math.PI,
            isDesk: true,
          });
        }
        break;
      }

      case 'exec_desk': {
        // Aria duduk di row 2 menghadap South (+Z) ke ruangan & tamu
        map.set(`${item.col},${item.row - 1}`, {
          offsetX: 0,
          offsetZ: 0.16,
          seatY: -0.02,
          yaw: 0,
          isDesk: true,
        });
        break;
      }

      case 'reception_desk': {
        // Maya duduk di row 16 (utara meja resepsionis) menghadap South (+Z) menyambut tamu
        map.set(`${item.col},${item.row - 1}`, {
          offsetX: 0,
          offsetZ: 0.16,
          seatY: -0.02,
          yaw: 0,
          isDesk: true,
        });
        break;
      }

      case 'conference_table': {
        const spanCols = [item.col, ...(item.extraSolidTiles?.map((t) => t.col) ?? [])];
        for (const c of spanCols) {
          map.set(`${c},${item.row - 1}`, {
            offsetX: 0,
            offsetZ: 0.16,
            seatY: -0.03,
            yaw: 0,
            isDesk: true,
          });
          map.set(`${c},${item.row + 1}`, {
            offsetX: 0,
            offsetZ: -0.16,
            seatY: -0.03,
            yaw: Math.PI,
            isDesk: true,
          });
        }
        map.set(`${item.col - 1},${item.row}`, {
          offsetX: 0.18,
          offsetZ: 0,
          seatY: -0.03,
          yaw: Math.PI / 2,
          isDesk: true,
        });
        const maxCol = Math.max(...spanCols);
        map.set(`${maxCol + 1},${item.row}`, {
          offsetX: -0.18,
          offsetZ: 0,
          seatY: -0.03,
          yaw: -Math.PI / 2,
          isDesk: true,
        });
        break;
      }

      case 'plush_sofa': {
        const spanCols = [item.col, ...(item.extraSolidTiles?.map((t) => t.col) ?? [])];
        for (const c of spanCols) {
          map.set(`${c},${item.row - 1}`, {
            offsetX: 0,
            offsetZ: 0.88,
            seatY: 0.02,
            yaw: Math.PI,
            isDesk: false,
          });
        }
        break;
      }

      case 'armchair': {
        if (item.facing === 'north') {
          map.set(`${item.col},${item.row - 1}`, {
            offsetX: 0,
            offsetZ: 0.86,
            seatY: 0.02,
            yaw: Math.PI,
            isDesk: false,
          });
        } else if (item.facing === 'east') {
          map.set(`${item.col + 1},${item.row}`, {
            offsetX: -0.86,
            offsetZ: 0,
            seatY: 0.02,
            yaw: Math.PI / 2,
            isDesk: false,
          });
        } else if (item.facing === 'west') {
          map.set(`${item.col - 1},${item.row}`, {
            offsetX: 0.86,
            offsetZ: 0,
            seatY: 0.02,
            yaw: -Math.PI / 2,
            isDesk: false,
          });
        }
        break;
      }

      case 'beanbag_lounge': {
        if (item.facing === 'south') {
          map.set(`${item.col},${item.row + 1}`, {
            offsetX: 0,
            offsetZ: -0.92,
            seatY: -0.02,
            yaw: 0,
            isDesk: false,
          });
        } else if (item.facing === 'east') {
          map.set(`${item.col + 1},${item.row}`, {
            offsetX: -0.92,
            offsetZ: 0,
            seatY: -0.02,
            yaw: Math.PI / 2,
            isDesk: false,
          });
        }
        break;
      }

      default:
        break;
    }
  }

  return map;
}

export const CAMPUS_SEAT_MAP: Map<string, CampusSeatPose> = buildCampusSeatMap();

/** Mapping zona unik per 14 penghuni Campus saat Idle/Briefing/Working/Verifying */
export const CAMPUS_AGENT_ZONES: Record<
  string,
  {
    desk: TileCoord;
    meeting: TileCoord;
    lounge: TileCoord;
    server_rack: TileCoord;
  }
> = {
  manager: {
    desk: { col: 15, row: 2 },
    meeting: { col: 3, row: 4 },
    lounge: { col: 14, row: 18 },
    server_rack: { col: 29, row: 3 },
  },
  researcher: {
    desk: { col: 24, row: 12 },
    meeting: { col: 4, row: 3 },
    lounge: { col: 16, row: 12 },
    server_rack: { col: 30, row: 3 },
  },
  frontend: {
    desk: { col: 26, row: 12 },
    meeting: { col: 5, row: 3 },
    lounge: { col: 15, row: 18 },
    server_rack: { col: 31, row: 3 },
  },
  backend: {
    desk: { col: 28, row: 12 },
    meeting: { col: 6, row: 3 },
    lounge: { col: 17, row: 15 },
    server_rack: { col: 32, row: 3 },
  },
  npc_nadia: {
    desk: { col: 24, row: 15 },
    meeting: { col: 7, row: 3 },
    lounge: { col: 13, row: 12 },
    server_rack: { col: 33, row: 3 },
  },
  npc_dika: {
    desk: { col: 26, row: 15 },
    meeting: { col: 4, row: 5 },
    lounge: { col: 19, row: 13 },
    server_rack: { col: 31, row: 4 },
  },
  npc_lina: {
    desk: { col: 28, row: 15 },
    meeting: { col: 5, row: 5 },
    lounge: { col: 18, row: 18 },
    server_rack: { col: 33, row: 4 },
  },
  npc_sari: {
    desk: { col: 24, row: 17 },
    meeting: { col: 6, row: 5 },
    lounge: { col: 13, row: 16 },
    server_rack: { col: 29, row: 4 },
  },
  npc_tomi: {
    desk: { col: 26, row: 17 },
    meeting: { col: 7, row: 5 },
    lounge: { col: 18, row: 11 },
    server_rack: { col: 30, row: 4 },
  },
  npc_kiki: {
    desk: { col: 28, row: 17 },
    meeting: { col: 8, row: 4 },
    lounge: { col: 16, row: 11 },
    server_rack: { col: 32, row: 4 },
  },
  npc_fajar: {
    desk: { col: 30, row: 17 },
    meeting: { col: 4, row: 2 },
    lounge: { col: 13, row: 14 },
    server_rack: { col: 31, row: 5 },
  },
  npc_reza: {
    desk: { col: 23, row: 4 },
    meeting: { col: 5, row: 2 },
    lounge: { col: 21, row: 5 },
    server_rack: { col: 29, row: 5 },
  },
  npc_maya: {
    desk: { col: 5, row: 16 },
    meeting: { col: 6, row: 2 },
    lounge: { col: 3, row: 19 },
    server_rack: { col: 33, row: 5 },
  },
  npc_nisa: {
    desk: { col: 8, row: 11 },
    meeting: { col: 7, row: 2 },
    lounge: { col: 5, row: 11 },
    server_rack: { col: 30, row: 5 },
  },
};

export function resolveCampusZoneTile(
  agentId: string,
  zone: OfficeZoneTarget,
): TileCoord {
  const entry = CAMPUS_AGENT_ZONES[agentId];
  if (entry) {
    return entry[zone];
  }
  return { col: 16, row: 15 };
}

/** Spot jalan-jalan & duduk merata di SELURUH meja kerja, kursi rapat, & zona santai 8 ruangan */
export const CAMPUS_WANDER_SPOTS: readonly CampusWanderSpot[] = [
  // Ruang Tengah Sosial & Game Hub
  { tile: { col: 13, row: 12 }, thought: 'Main billiard sebentar biar fresh 🎱' },
  { tile: { col: 16, row: 12 }, thought: 'Siapa berani tanding 8-ball? 🎱' },
  { tile: { col: 17, row: 15 }, thought: 'Bidik sudut kanan dulu... 🎯' },
  { tile: { col: 14, row: 18 }, thought: 'Rebahan di sofa Ruang Tengah ✨' },
  { tile: { col: 15, row: 18 }, thought: 'Diskusi ide fitur sambil santai 💡' },
  { tile: { col: 18, row: 18 }, thought: 'Baca catatan sprint di armchair 📖' },
  { tile: { col: 18, row: 11 }, thought: 'Duduk santai di beanbag dulu 🛋️' },
  { tile: { col: 13, row: 14 }, thought: 'Recharge energi di beanbag ⚡' },
  // Ruang Pantry & Cafe
  { tile: { col: 4, row: 12 }, thought: 'Seduh espresso hangat dulu ☕' },
  { tile: { col: 6, row: 12 }, thought: 'Ambil air mineral di Pantry 💧' },
  { tile: { col: 4, row: 10 }, thought: 'Ngemil snack sore di Pantry 🍪' },
  { tile: { col: 8, row: 11 }, thought: 'Cek stok kopi & logistik Pantry 📦' },
  // Lobby & Reception
  { tile: { col: 5, row: 16 }, thought: 'Cek jadwal tamu di resepsionis 📋' },
  { tile: { col: 3, row: 19 }, thought: 'Menunggu tamu di kursi Lobby 🛎️' },
  { tile: { col: 7, row: 19 }, thought: 'Suasana Lobby AGENT OFFICE adem ✨' },
  // Ruang Rapat (seluruh 10 kursi meja konferensi!)
  { tile: { col: 3, row: 4 }, thought: 'Review arsitektur di kursi pimpinan 📝' },
  { tile: { col: 4, row: 3 }, thought: 'Catat poin penting rapat 📌' },
  { tile: { col: 5, row: 3 }, thought: 'Pantau slide presentasi layar besar 📊' },
  { tile: { col: 6, row: 3 }, thought: 'Diskusi sprint backlog bersama tim 🧠' },
  { tile: { col: 7, row: 3 }, thought: 'Siapkan notulensi desain sistem ✍️' },
  { tile: { col: 4, row: 5 }, thought: 'Evaluasi UX fitur terbaru 🎨' },
  { tile: { col: 5, row: 5 }, thought: 'Sinkron timeline rilis aplikasi 🗓️' },
  { tile: { col: 6, row: 5 }, thought: 'Review rencana test integrasi 🧪' },
  { tile: { col: 7, row: 5 }, thought: 'Cek papan tulis arsitektur 🧠' },
  { tile: { col: 8, row: 4 }, thought: 'Presentasi progres mingguan 🚀' },
  // Ruang CEO / Manager
  { tile: { col: 15, row: 2 }, thought: 'Review OKR di meja eksekutif CEO 👔' },
  { tile: { col: 13, row: 4 }, thought: 'Koordinasi strategi bareng Aria 🤝' },
  { tile: { col: 17, row: 4 }, thought: 'Laporan performa kuartal ini 📈' },
  // Ruang Security & Server
  { tile: { col: 23, row: 4 }, thought: 'Pantau kamera CCTV & firewall 🛡️' },
  { tile: { col: 29, row: 3 }, thought: 'Cek suhu & status rak server 1 🗄️' },
  { tile: { col: 31, row: 4 }, thought: 'Latensi 9Router Proxy aman 0ms ⚡' },
  { tile: { col: 33, row: 3 }, thought: 'Audit kesehatan node database 🔒' },
  // Ruang Software Engineering Hall (SELURUH 10 kursi workstation terpakai!)
  { tile: { col: 24, row: 12 }, thought: 'Riset dokumentasi SDK terbaru 📚' },
  { tile: { col: 26, row: 12 }, thought: 'Polish komponen UI & animasi 🎨' },
  { tile: { col: 28, row: 12 }, thought: 'Refactor endpoint API & tipe data ⚙️' },
  { tile: { col: 24, row: 15 }, thought: 'Jalankan unit test & QA check 🧪' },
  { tile: { col: 26, row: 15 }, thought: 'Pantau container & CI pipeline 🐳' },
  { tile: { col: 28, row: 15 }, thought: 'Optimasi query indeks database 🗄️' },
  { tile: { col: 24, row: 17 }, thought: 'Tes responsif tampilan mobile 📱' },
  { tile: { col: 26, row: 17 }, thought: 'Debugging integrasi fullstack ⚡' },
  { tile: { col: 28, row: 17 }, thought: 'Rapikan token warna & tipografi ✨' },
  { tile: { col: 30, row: 17 }, thought: 'Analisis log & metrik performa 📊' },
  { tile: { col: 32, row: 14 }, thought: 'Lihat KPI Sprint di layar besar 📊' },
];

export const CAMPUS_ROOM_LABELS: readonly CampusRoomLabel[] = [
  { id: 'lbl-meeting', title: '📋 RUANG RAPAT', col: 5.5, row: 7.4, accent: '#38bdf8' },
  { id: 'lbl-pantry', title: '☕ PANTRY & CAFE', col: 5.5, row: 9.4, accent: '#f59e0b' },
  { id: 'lbl-lobby', title: '🛎️ LOBBY OFFICE', col: 5.5, row: 19.6, accent: '#fbbf24' },
  { id: 'lbl-ceo', title: '👔 RUANG CEO (ARIA)', col: 15, row: 7.4, accent: '#818cf8' },
  { id: 'lbl-sec', title: '🛡️ SECURITY', col: 23, row: 6.4, accent: '#38bdf8' },
  { id: 'lbl-srv', title: '🗄️ RUANG SERVER', col: 31, row: 6.4, accent: '#34d399' },
  { id: 'lbl-hub', title: '🎱 RUANG TENGAH', col: 16, row: 10.1, accent: '#f472b6' },
  { id: 'lbl-eng', title: '💻 SOFTWARE ENG', col: 28, row: 10.2, accent: '#fb7185' },
];

export const CAMPUS_CAMERA_PRESETS: readonly CampusCameraPreset[] = [
  { id: 'all', label: '🏢 Semua', target: [0, 0.4, 0.5] },
  { id: 'central_hub', label: '🎱 Tengah', target: [-1.5, 0.4, 3.5] },
  { id: 'engineering', label: '💻 Eng', target: [10, 0.4, 4] },
  { id: 'ceo', label: '👔 CEO', target: [-2.5, 0.4, -7] },
  { id: 'meeting', label: '📋 Rapat', target: [-12, 0.4, -7] },
  { id: 'security_server', label: '🛡️ Sec/Srv', target: [9, 0.4, -7.5] },
  { id: 'lobby', label: '🛎️ Lobby', target: [-12, 0.4, 6.5] },
];

/** Bangun grid kolisi 36×22 (0 = jalan bebas, 1 = tembok/kaca/furnitur solid) */
export function buildCampusCollisionGrid(): number[][] {
  const floorGrid = buildCampusFloorGrid();
  const collision: number[][] = floorGrid.map((row) =>
    row.map((cell) => (cell === 'wall' || cell === 'glass_wall' ? 1 : 0)),
  );

  for (const item of CAMPUS_FURNITURE) {
    if (!item.solid) continue;
    const rowArr = collision[item.row];
    if (rowArr && item.col >= 0 && item.col < CAMPUS_COLS) {
      rowArr[item.col] = 1;
    }
    if (item.extraSolidTiles) {
      for (const extra of item.extraSolidTiles) {
        const extraRow = collision[extra.row];
        if (extraRow && extra.col >= 0 && extra.col < CAMPUS_COLS) {
          extraRow[extra.col] = 1;
        }
      }
    }
  }

  return collision;
}

/**
 * Bangun grid pathfinding 36×22 berbobot biaya:
 * 0 = lorong bebas (cost 1), 1 = tembok/kaca/furnitur solid (blocked),
 * 2 = ubin kursi (cost 14, agar karakter memutari lewat lorong dan hanya masuk kursi saat duduk).
 */
export function buildCampusPathfindingGrid(): number[][] {
  const grid = buildCampusCollisionGrid();
  for (const key of CAMPUS_SEAT_MAP.keys()) {
    const [cStr, rStr] = key.split(',');
    const col = Number(cStr);
    const row = Number(rStr);
    const rowArr = grid[row];
    if (rowArr && rowArr[col] === 0) {
      rowArr[col] = 2;
    }
  }
  return grid;
}

type WeightedEasyStar = InstanceType<typeof EasyStar.js> & {
  setTileCost?: (tileType: number, cost: number) => void;
};

/** A* Pathfinder tunggal lintas seluruh 8 ruangan Campus (hindari menerobos deretan kursi) */
export class CampusPathfinder {
  private readonly easystar: WeightedEasyStar;

  constructor() {
    this.easystar = new EasyStar.js() as WeightedEasyStar;
    this.easystar.setGrid(buildCampusPathfindingGrid());
    this.easystar.setAcceptableTiles([0, 2]);
    this.easystar.setTileCost?.(0, 1);
    this.easystar.setTileCost?.(2, 14);
    this.easystar.disableDiagonals();
  }

  findTilePath(from: TileCoord, to: TileCoord): Promise<TileCoord[]> {
    if (from.col === to.col && from.row === to.row) {
      return Promise.resolve([]);
    }

    return new Promise((resolve) => {
      this.easystar.findPath(from.col, from.row, to.col, to.row, (path) => {
        if (!path || path.length <= 1) {
          resolve([]);
          return;
        }
        resolve(path.slice(1).map((pt) => ({ col: pt.x, row: pt.y })));
      });
      this.easystar.calculate();
    });
  }
}
