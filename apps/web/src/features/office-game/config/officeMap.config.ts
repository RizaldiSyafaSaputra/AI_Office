export const TILE_SIZE = 32;
export const MAP_COLS = 24;
export const MAP_ROWS = 15;
export const CANVAS_WIDTH = MAP_COLS * TILE_SIZE; // 768
export const CANVAS_HEIGHT = MAP_ROWS * TILE_SIZE; // 480

export type FloorTileKind = 'wood' | 'carpet' | 'hall' | 'tech' | 'wall';

export interface FurniturePlacement {
  kind:
    | 'sofa'
    | 'coffee_machine'
    | 'plant'
    | 'meeting_table'
    | 'whiteboard'
    | 'desk_monitor'
    | 'bookshelf'
    | 'server_rack';
  col: number;
  row: number;
  solid: boolean;
}

export interface RoomLabelSpec {
  title: string;
  col: number;
  row: number;
  accent: string;
}

/**
 * Definisi lantai 24x15:
 * Baris 0 & 14 = dinding luar
 * Baris 1..5   = Ruang atas (Lounge col 1..7 | Meeting col 9..15 | Manager col 17..22)
 * Baris 6      = Dinding pemisah dengan pintu 2-tile di tiap ruangan
 * Baris 7..8   = Koridor tengah (Hallway) penghubung semua ruangan
 * Baris 9      = Dinding pemisah bawah dengan pintu 2-tile
 * Baris 10..13 = Ruang bawah (Frontend col 1..7 | Backend col 9..14 | Research & Server col 16..22)
 */
export function buildOfficeFloorGrid(): FloorTileKind[][] {
  const grid: FloorTileKind[][] = [];

  for (let r = 0; r < MAP_ROWS; r++) {
    const row: FloorTileKind[] = [];
    for (let c = 0; c < MAP_COLS; c++) {
      // Dinding luar
      if (r === 0 || r === MAP_ROWS - 1 || c === 0 || c === MAP_COLS - 1) {
        row.push('wall');
        continue;
      }

      // Dinding pemisah vertikal atas (col 8 dan col 16)
      if (r >= 1 && r <= 6 && (c === 8 || c === 16)) {
        row.push('wall');
        continue;
      }

      // Dinding pemisah horizontal atas (baris 6) kecuali pintu 2-tile
      if (r === 6) {
        const isDoor =
          c === 4 || c === 5 || c === 12 || c === 13 || c === 19 || c === 20;
        row.push(isDoor ? 'hall' : 'wall');
        continue;
      }

      // Koridor tengah (baris 7..8)
      if (r === 7 || r === 8) {
        row.push('hall');
        continue;
      }

      // Dinding pemisah horizontal bawah (baris 9) kecuali pintu 2-tile
      if (r === 9) {
        const isDoor =
          c === 4 || c === 5 || c === 11 || c === 12 || c === 18 || c === 19;
        row.push(isDoor ? 'hall' : 'wall');
        continue;
      }

      // Dinding pemisah vertikal bawah (col 8 dan col 15)
      if (r >= 10 && r <= 13 && (c === 8 || c === 15)) {
        row.push('wall');
        continue;
      }

      // Jenis lantai per ruangan
      if (r >= 1 && r <= 5) {
        if (c <= 7) row.push('wood'); // Lounge
        else if (c <= 15) row.push('carpet'); // Meeting Room
        else row.push('wood'); // Manager Office
      } else {
        // Baris 10..13
        if (c <= 14) row.push('tech'); // Frontend & Backend Pods
        else row.push('carpet'); // Research & Server Corner
      }
    }
    grid.push(row);
  }

  return grid;
}

export const OFFICE_FURNITURE: readonly FurniturePlacement[] = [
  // Lounge & Break Room
  { kind: 'sofa', col: 2, row: 2, solid: true },
  { kind: 'sofa', col: 3, row: 2, solid: true },
  { kind: 'coffee_machine', col: 6, row: 1, solid: true },
  { kind: 'plant', col: 1, row: 1, solid: true },
  { kind: 'plant', col: 7, row: 5, solid: true },

  // Meeting Room
  { kind: 'whiteboard', col: 11, row: 1, solid: true },
  { kind: 'whiteboard', col: 12, row: 1, solid: true },
  { kind: 'whiteboard', col: 13, row: 1, solid: true },
  { kind: 'meeting_table', col: 11, row: 3, solid: true },
  { kind: 'meeting_table', col: 12, row: 3, solid: true },
  { kind: 'meeting_table', col: 13, row: 3, solid: true },

  // Manager Room (Aria)
  { kind: 'bookshelf', col: 17, row: 1, solid: true },
  { kind: 'bookshelf', col: 22, row: 1, solid: true },
  { kind: 'desk_monitor', col: 19, row: 2, solid: true },
  { kind: 'desk_monitor', col: 20, row: 2, solid: true },
  { kind: 'plant', col: 22, row: 5, solid: true },

  // Frontend Pod (Fira)
  { kind: 'desk_monitor', col: 3, row: 11, solid: true },
  { kind: 'desk_monitor', col: 4, row: 11, solid: true },
  { kind: 'plant', col: 1, row: 13, solid: true },

  // Backend Pod (Bima)
  { kind: 'desk_monitor', col: 11, row: 11, solid: true },
  { kind: 'desk_monitor', col: 12, row: 11, solid: true },
  { kind: 'bookshelf', col: 14, row: 10, solid: true },

  // Research & Build/Server Corner (Rian + Server Rack)
  { kind: 'bookshelf', col: 16, row: 10, solid: true },
  { kind: 'desk_monitor', col: 17, row: 11, solid: true },
  { kind: 'server_rack', col: 21, row: 10, solid: true },
  { kind: 'server_rack', col: 22, row: 10, solid: true },
  { kind: 'server_rack', col: 22, row: 11, solid: true },
];

export const OFFICE_ROOM_LABELS: readonly RoomLabelSpec[] = [
  { title: '☕ LOUNGE', col: 4.5, row: 0, accent: '#fbbf24' },
  { title: '📋 MEETING ROOM', col: 12.5, row: 0, accent: '#38bdf8' },
  { title: '👔 MANAGER (ARIA)', col: 20, row: 0, accent: '#fcd34d' },
  { title: '🎨 FRONTEND (FIRA)', col: 4.5, row: 9, accent: '#f472b6' },
  { title: '⚙️ BACKEND (BIMA)', col: 12, row: 9, accent: '#34d399' },
  { title: '📚 RESEARCH & SERVER', col: 19.5, row: 9, accent: '#a5b4fc' },
];

/**
 * Grid walkable (0 = bisa dilewati, 1 = tembok/furnitur solid)
 * yang akan langsung dipakai oleh EasyStar.js pada Phase 4B.
 */
export function buildWalkableCollisionGrid(): number[][] {
  const floor = buildOfficeFloorGrid();
  const grid = floor.map((row) => row.map((tile) => (tile === 'wall' ? 1 : 0)));

  for (const item of OFFICE_FURNITURE) {
    if (item.solid && grid[item.row]?.[item.col] !== undefined) {
      grid[item.row]![item.col] = 1;
    }
  }

  return grid;
}

/**
 * Titik berdiri/duduk walkable presisi untuk tiap agent di setiap zona
 * (dipergunakan oleh PathfinderSystem pada Phase 4B).
 */
export const AGENT_ZONE_TILES: Record<
  string,
  {
    lounge: { col: number; row: number };
    meeting: { col: number; row: number };
    desk: { col: number; row: number };
    server_rack: { col: number; row: number };
  }
> = {
  manager: {
    lounge: { col: 2, row: 4 },
    meeting: { col: 12, row: 2 },
    desk: { col: 19, row: 3 },
    server_rack: { col: 20, row: 12 },
  },
  researcher: {
    lounge: { col: 4, row: 4 },
    meeting: { col: 10, row: 3 },
    desk: { col: 17, row: 12 },
    server_rack: { col: 20, row: 11 },
  },
  frontend: {
    lounge: { col: 5, row: 3 },
    meeting: { col: 11, row: 4 },
    desk: { col: 3, row: 12 },
    server_rack: { col: 21, row: 12 },
  },
  backend: {
    lounge: { col: 6, row: 4 },
    meeting: { col: 13, row: 4 },
    desk: { col: 11, row: 12 },
    server_rack: { col: 21, row: 11 },
  },
};
