import type { FloorNumber } from './npcRoster.config';

export const TILE_SIZE = 32;
export const MAP_COLS = 28;
export const MAP_ROWS = 16;
export const CANVAS_WIDTH = MAP_COLS * TILE_SIZE; // 896
export const CANVAS_HEIGHT = MAP_ROWS * TILE_SIZE; // 512

export type FloorTileKind =
  | 'wood'
  | 'carpet'
  | 'hall'
  | 'tech'
  | 'wall'
  | 'grass'
  | 'creative'
  | 'arcade_floor'
  | 'cafe_tile';

export type FurnitureKind =
  | 'sofa'
  | 'coffee_machine'
  | 'plant'
  | 'meeting_table'
  | 'whiteboard'
  | 'desk_monitor'
  | 'bookshelf'
  | 'server_rack'
  | 'stairs_up'
  | 'stairs_down'
  | 'arcade_machine'
  | 'beanbag'
  | 'park_bench'
  | 'cafe_table'
  | 'easel';

export interface FurniturePlacement {
  kind: FurnitureKind;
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

export interface FloorMetadata {
  floor: FloorNumber;
  shortName: string;
  title: string;
  subtitle: string;
  accent: string;
}

export const FLOOR_METADATA: Record<FloorNumber, FloorMetadata> = {
  1: {
    floor: 1,
    shortName: 'L1',
    title: 'Lantai 1 — Software Engineering',
    subtitle: '4 AI Utama + 6 NPC Engineering',
    accent: '#38bdf8',
  },
  2: {
    floor: 2,
    shortName: 'L2',
    title: 'Lantai 2 — Creative & Future Specialists',
    subtitle: '10 NPC Design, Product, Data & Growth',
    accent: '#f472b6',
  },
  3: {
    floor: 3,
    shortName: 'L3',
    title: 'Lantai 3 — Rooftop Chill & Recreation',
    subtitle: 'Taman Hijau, Arcade Zone, Cafe & Nap Lounge',
    accent: '#34d399',
  },
};

/** Titik walkable tangga di setiap lantai (semua karakter menuju sini untuk naik/turun lantai) */
export const STAIRS_PORTAL_TILE = { col: 25, row: 8 } as const;

export function buildFloorGrid(floor: FloorNumber): FloorTileKind[][] {
  if (floor === 3) return buildRooftopFloorGrid();
  if (floor === 2) return buildCreativeFloorGrid();
  return buildEngineeringFloorGrid();
}

function buildEngineeringFloorGrid(): FloorTileKind[][] {
  const grid: FloorTileKind[][] = [];
  for (let r = 0; r < MAP_ROWS; r++) {
    const row: FloorTileKind[] = [];
    for (let c = 0; c < MAP_COLS; c++) {
      if (r === 0 || r === MAP_ROWS - 1 || c === 0 || c === MAP_COLS - 1) {
        row.push('wall');
        continue;
      }
      // Dinding pemisah atas: Lounge(1..7) | Meeting(9..15) | Manager(17..23) | Stairs(25..26)
      if (r >= 1 && r <= 6 && (c === 8 || c === 16 || c === 24)) {
        row.push('wall');
        continue;
      }
      if (r === 6) {
        const isDoor =
          c === 4 || c === 5 || c === 12 || c === 13 || c === 20 || c === 21 || c === 25 || c === 26;
        row.push(isDoor ? 'hall' : 'wall');
        continue;
      }
      // Koridor tengah
      if (r === 7 || r === 8) {
        row.push('hall');
        continue;
      }
      // Dinding pemisah bawah: Frontend(1..7) | Backend(9..14) | QA&Mobile(16..20) | DevOps&Server(22..26)
      if (r === 9) {
        const isDoor =
          c === 4 || c === 5 || c === 11 || c === 12 || c === 18 || c === 19 || c === 24 || c === 25;
        row.push(isDoor ? 'hall' : 'wall');
        continue;
      }
      if (r >= 10 && r <= 14 && (c === 8 || c === 15 || c === 21)) {
        row.push('wall');
        continue;
      }

      if (r >= 1 && r <= 5) {
        if (c <= 7) row.push('wood');
        else if (c <= 15) row.push('carpet');
        else if (c <= 23) row.push('wood');
        else row.push('hall');
      } else {
        if (c <= 14) row.push('tech');
        else if (c <= 20) row.push('creative');
        else row.push('carpet');
      }
    }
    grid.push(row);
  }
  return grid;
}

function buildCreativeFloorGrid(): FloorTileKind[][] {
  const grid: FloorTileKind[][] = [];
  for (let r = 0; r < MAP_ROWS; r++) {
    const row: FloorTileKind[] = [];
    for (let c = 0; c < MAP_COLS; c++) {
      if (r === 0 || r === MAP_ROWS - 1 || c === 0 || c === MAP_COLS - 1) {
        row.push('wall');
        continue;
      }
      if (r >= 1 && r <= 6 && (c === 8 || c === 16 || c === 24)) {
        row.push('wall');
        continue;
      }
      if (r === 6) {
        const isDoor =
          c === 4 || c === 5 || c === 12 || c === 13 || c === 20 || c === 21 || c === 25 || c === 26;
        row.push(isDoor ? 'hall' : 'wall');
        continue;
      }
      if (r === 7 || r === 8) {
        row.push('hall');
        continue;
      }
      if (r === 9) {
        const isDoor =
          c === 4 || c === 5 || c === 11 || c === 12 || c === 18 || c === 19 || c === 24 || c === 25;
        row.push(isDoor ? 'hall' : 'wall');
        continue;
      }
      if (r >= 10 && r <= 14 && (c === 8 || c === 15 || c === 22)) {
        row.push('wall');
        continue;
      }

      if (r >= 1 && r <= 5) {
        if (c <= 7) row.push('creative'); // UI/UX & 3D Studio
        else if (c <= 15) row.push('wood'); // Product & Strategy
        else if (c <= 23) row.push('tech'); // Data & AI Lab
        else row.push('hall');
      } else {
        if (c <= 7) row.push('wood'); // Content & Copywriting
        else if (c <= 14) row.push('creative'); // Growth & Marketing
        else if (c <= 21) row.push('carpet'); // Operations & Architecture
        else row.push('cafe_tile'); // Mini Pantry
      }
    }
    grid.push(row);
  }
  return grid;
}

function buildRooftopFloorGrid(): FloorTileKind[][] {
  const grid: FloorTileKind[][] = [];
  for (let r = 0; r < MAP_ROWS; r++) {
    const row: FloorTileKind[] = [];
    for (let c = 0; c < MAP_COLS; c++) {
      if (r === 0 || r === MAP_ROWS - 1 || c === 0 || c === MAP_COLS - 1) {
        row.push('wall');
        continue;
      }
      // Rooftop lebih terbuka (open-air) dengan pembatas tipis antar-zona
      if (r >= 1 && r <= 6 && (c === 13 || c === 24)) {
        row.push('wall');
        continue;
      }
      if (r === 6) {
        const isDoor =
          c === 5 || c === 6 || c === 7 || c === 18 || c === 19 || c === 25 || c === 26;
        row.push(isDoor ? 'hall' : 'wall');
        continue;
      }
      if (r === 7 || r === 8) {
        row.push('hall');
        continue;
      }
      if (r === 9) {
        const isDoor = c === 6 || c === 7 || c === 17 || c === 18 || c === 24 || c === 25;
        row.push(isDoor ? 'hall' : 'wall');
        continue;
      }
      if (r >= 10 && r <= 14 && c === 13) {
        row.push('wall');
        continue;
      }

      if (r >= 1 && r <= 5) {
        if (c <= 12) row.push('grass'); // Rooftop Garden
        else if (c <= 23) row.push('arcade_floor'); // Arcade & Game Zone
        else row.push('hall');
      } else {
        if (c <= 12) row.push('cafe_tile'); // Rooftop Cafe Bar
        else row.push('wood'); // Beanbag & Nap Lounge
      }
    }
    grid.push(row);
  }
  return grid;
}

export const FLOOR_FURNITURE: Record<FloorNumber, readonly FurniturePlacement[]> = {
  1: [
    // Lounge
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
    // Manager Room
    { kind: 'bookshelf', col: 17, row: 1, solid: true },
    { kind: 'bookshelf', col: 23, row: 1, solid: true },
    { kind: 'desk_monitor', col: 19, row: 2, solid: true },
    { kind: 'desk_monitor', col: 20, row: 2, solid: true },
    { kind: 'plant', col: 23, row: 5, solid: true },
    // Tangga Naik
    { kind: 'stairs_up', col: 25, row: 2, solid: true },
    { kind: 'stairs_up', col: 26, row: 2, solid: true },
    // Frontend Pod (Fira + Tomi)
    { kind: 'desk_monitor', col: 3, row: 11, solid: true },
    { kind: 'desk_monitor', col: 4, row: 11, solid: true },
    { kind: 'plant', col: 1, row: 14, solid: true },
    // Backend Pod (Bima + Lina)
    { kind: 'desk_monitor', col: 10, row: 11, solid: true },
    { kind: 'desk_monitor', col: 11, row: 11, solid: true },
    { kind: 'bookshelf', col: 14, row: 10, solid: true },
    // QA & Mobile Pod (Nadia + Sari)
    { kind: 'desk_monitor', col: 16, row: 11, solid: true },
    { kind: 'desk_monitor', col: 17, row: 11, solid: true },
    { kind: 'bookshelf', col: 20, row: 10, solid: true },
    // Research, DevOps, Security & Server Rack (Rian + Dika + Reza)
    { kind: 'desk_monitor', col: 22, row: 11, solid: true },
    { kind: 'desk_monitor', col: 23, row: 11, solid: true },
    { kind: 'server_rack', col: 25, row: 10, solid: true },
    { kind: 'server_rack', col: 26, row: 10, solid: true },
    { kind: 'server_rack', col: 26, row: 11, solid: true },
  ],
  2: [
    // UI/UX & 3D Creative Studio
    { kind: 'easel', col: 1, row: 1, solid: true },
    { kind: 'desk_monitor', col: 3, row: 2, solid: true },
    { kind: 'desk_monitor', col: 5, row: 2, solid: true },
    { kind: 'plant', col: 7, row: 5, solid: true },
    // Product & Strategy Room
    { kind: 'whiteboard', col: 11, row: 1, solid: true },
    { kind: 'whiteboard', col: 12, row: 1, solid: true },
    { kind: 'meeting_table', col: 11, row: 3, solid: true },
    { kind: 'meeting_table', col: 12, row: 3, solid: true },
    { kind: 'bookshelf', col: 15, row: 1, solid: true },
    // Data & AI Lab
    { kind: 'desk_monitor', col: 18, row: 2, solid: true },
    { kind: 'desk_monitor', col: 20, row: 2, solid: true },
    { kind: 'server_rack', col: 23, row: 1, solid: true },
    // Tangga Naik & Turun
    { kind: 'stairs_up', col: 25, row: 2, solid: true },
    { kind: 'stairs_down', col: 26, row: 2, solid: true },
    // Content & Copywriting
    { kind: 'bookshelf', col: 1, row: 10, solid: true },
    { kind: 'desk_monitor', col: 3, row: 11, solid: true },
    { kind: 'sofa', col: 6, row: 13, solid: true },
    // Growth & Marketing
    { kind: 'desk_monitor', col: 10, row: 11, solid: true },
    { kind: 'desk_monitor', col: 12, row: 11, solid: true },
    { kind: 'plant', col: 9, row: 14, solid: true },
    // Operations & Architecture
    { kind: 'desk_monitor', col: 17, row: 11, solid: true },
    { kind: 'desk_monitor', col: 19, row: 11, solid: true },
    { kind: 'bookshelf', col: 21, row: 10, solid: true },
    // Mini Pantry
    { kind: 'coffee_machine', col: 25, row: 10, solid: true },
    { kind: 'cafe_table', col: 24, row: 12, solid: true },
    { kind: 'plant', col: 26, row: 14, solid: true },
  ],
  3: [
    // Rooftop Garden
    { kind: 'plant', col: 2, row: 1, solid: true },
    { kind: 'plant', col: 11, row: 1, solid: true },
    { kind: 'park_bench', col: 4, row: 2, solid: true },
    { kind: 'park_bench', col: 5, row: 2, solid: true },
    { kind: 'park_bench', col: 8, row: 2, solid: true },
    { kind: 'park_bench', col: 9, row: 2, solid: true },
    { kind: 'plant', col: 2, row: 5, solid: true },
    { kind: 'plant', col: 11, row: 5, solid: true },
    // Arcade & Game Zone
    { kind: 'arcade_machine', col: 15, row: 1, solid: true },
    { kind: 'arcade_machine', col: 17, row: 1, solid: true },
    { kind: 'arcade_machine', col: 19, row: 1, solid: true },
    { kind: 'arcade_machine', col: 21, row: 1, solid: true },
    { kind: 'beanbag', col: 16, row: 4, solid: true },
    { kind: 'beanbag', col: 20, row: 4, solid: true },
    // Tangga Turun
    { kind: 'stairs_down', col: 25, row: 2, solid: true },
    { kind: 'stairs_down', col: 26, row: 2, solid: true },
    // Rooftop Cafe Bar
    { kind: 'coffee_machine', col: 2, row: 10, solid: true },
    { kind: 'coffee_machine', col: 3, row: 10, solid: true },
    { kind: 'cafe_table', col: 4, row: 12, solid: true },
    { kind: 'cafe_table', col: 8, row: 12, solid: true },
    { kind: 'plant', col: 11, row: 10, solid: true },
    // Beanbag & Nap Chill Lounge
    { kind: 'sofa', col: 16, row: 11, solid: true },
    { kind: 'sofa', col: 17, row: 11, solid: true },
    { kind: 'beanbag', col: 20, row: 11, solid: true },
    { kind: 'beanbag', col: 22, row: 11, solid: true },
    { kind: 'beanbag', col: 24, row: 13, solid: true },
    { kind: 'plant', col: 26, row: 10, solid: true },
  ],
};

export const FLOOR_ROOM_LABELS: Record<FloorNumber, readonly RoomLabelSpec[]> = {
  1: [
    { title: '☕ LOUNGE', col: 4.5, row: 0, accent: '#fbbf24' },
    { title: '📋 MEETING ROOM', col: 12.5, row: 0, accent: '#38bdf8' },
    { title: '👔 MANAGER (ARIA)', col: 20.5, row: 0, accent: '#fcd34d' },
    { title: '🪜 TANGGA', col: 25.8, row: 0, accent: '#cbd5e1' },
    { title: '🎨 FRONTEND (FIRA)', col: 4.5, row: 9, accent: '#f472b6' },
    { title: '⚙️ BACKEND (BIMA)', col: 12, row: 9, accent: '#34d399' },
    { title: '🧪 QA & MOBILE', col: 18.5, row: 9, accent: '#22d3ee' },
    { title: '📚 DEVOPS & SERVER', col: 24.5, row: 9, accent: '#a5b4fc' },
  ],
  2: [
    { title: '🎨 UI/UX & 3D STUDIO', col: 4.5, row: 0, accent: '#f472b6' },
    { title: '🧭 PRODUCT & STRATEGY', col: 12.5, row: 0, accent: '#fbbf24' },
    { title: '🧠 DATA & AI LAB', col: 20.5, row: 0, accent: '#38bdf8' },
    { title: '🪜 TANGGA', col: 25.8, row: 0, accent: '#cbd5e1' },
    { title: '✍️ CONTENT STUDIO', col: 4.5, row: 9, accent: '#fb7185' },
    { title: '📈 GROWTH & BRAND', col: 12, row: 9, accent: '#4ade80' },
    { title: '🏗️ OPS & ARCHITECT', col: 19, row: 9, accent: '#2dd4bf' },
    { title: '☕ PANTRY', col: 25, row: 9, accent: '#fdba74' },
  ],
  3: [
    { title: '🌿 ROOFTOP GARDEN', col: 7, row: 0, accent: '#4ade80' },
    { title: '🕹️ ARCADE & GAME ZONE', col: 19, row: 0, accent: '#e879f9' },
    { title: '🪜 TANGGA', col: 25.8, row: 0, accent: '#cbd5e1' },
    { title: '☕ ROOFTOP CAFE BAR', col: 7, row: 9, accent: '#fbbf24' },
    { title: '🛋️ BEANBAG & NAP LOUNGE', col: 20.5, row: 9, accent: '#38bdf8' },
  ],
};

export function buildWalkableCollisionGridForFloor(
  floor: FloorNumber,
): number[][] {
  const floorGrid = buildFloorGrid(floor);
  const grid = floorGrid.map((row) =>
    row.map((tile) => (tile === 'wall' ? 1 : 0)),
  );

  for (const item of FLOOR_FURNITURE[floor]) {
    if (item.solid && grid[item.row]?.[item.col] !== undefined) {
      grid[item.row]![item.col] = 1;
    }
  }

  return grid;
}

/** Kompatibilitas backward untuk Lantai 1 */
export function buildWalkableCollisionGrid(): number[][] {
  return buildWalkableCollisionGridForFloor(1);
}

/** Titik walkable untuk 4 AI Utama di Lantai 1 */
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
    lounge: { col: 2, row: 3 },
    meeting: { col: 12, row: 2 },
    desk: { col: 19, row: 3 },
    server_rack: { col: 24, row: 12 },
  },
  researcher: {
    lounge: { col: 4, row: 3 },
    meeting: { col: 10, row: 3 },
    desk: { col: 22, row: 12 },
    server_rack: { col: 24, row: 11 },
  },
  frontend: {
    lounge: { col: 5, row: 4 },
    meeting: { col: 11, row: 4 },
    desk: { col: 3, row: 12 },
    server_rack: { col: 25, row: 12 },
  },
  backend: {
    lounge: { col: 6, row: 3 },
    meeting: { col: 13, row: 4 },
    desk: { col: 10, row: 12 },
    server_rack: { col: 25, row: 11 },
  },
};
