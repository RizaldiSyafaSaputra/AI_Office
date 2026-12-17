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
  | 'easel'
  | 'floor_lamp'
  | 'rug'
  | 'cabinet'
  | 'water_cooler'
  | 'tv_screen'
  | 'bar_counter';

export interface FurniturePlacement {
  kind: FurnitureKind;
  col: number;
  row: number;
  solid: boolean;
  /** Opsional: arah hadap eksplisit ('south'=+Z, 'north'=-Z, 'east'=+X, 'west'=-X) */
  facing?: 'south' | 'north' | 'east' | 'west';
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

/** Titik walkable tepat di depan anak tangga (dalam ruang tangga) untuk naik/turun lantai */
export const STAIRS_PORTAL_TILE = { col: 25, row: 3 } as const;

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
      // Dinding luar (black-framed loft windows)
      if (r === 0 || r === MAP_ROWS - 1 || c === 0 || c === MAP_COLS - 1) {
        row.push('wall');
        continue;
      }
      // OPEN-PLAN: Hanya Meeting Room (col 9..16, row 1..5) & ruang Tangga (col 25..26, row 1..5) yang berpartisi kaca!
      if (r >= 1 && r <= 6 && (c === 8 || c === 17 || c === 24)) {
        row.push('wall');
        continue;
      }
      if (r === 6 && c >= 9 && c <= 16) {
        const isDoor = c === 12 || c === 13;
        row.push(isDoor ? 'hall' : 'wall');
        continue;
      }
      if (r === 6 && c >= 25 && c <= 26) {
        row.push('hall'); // Bukaan ruang tangga
        continue;
      }

      // Zona lantai kayu oak hangat di Meeting Room & Lounge kiri, sisanya lantai studio open-plan lega!
      if (r >= 1 && r <= 5 && c >= 9 && c <= 16) {
        row.push('wood'); // Meeting Room (lantai kayu oak terang)
      } else if (r >= 1 && r <= 5 && c <= 7) {
        row.push('wood'); // Cozy Lounge sudut kiri atas
      } else if (r >= 1 && r <= 5 && c >= 25) {
        row.push('hall'); // Area Tangga
      } else {
        row.push('hall'); // Ruang Open-Plan utama yang sangat lega tanpa sekat tembok!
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
      // OPEN-PLAN L2: Hanya Product & Strategy Glass Room (col 9..16, row 1..5) & Tangga (col 25..26) yang berpartisi
      if (r >= 1 && r <= 6 && (c === 8 || c === 17 || c === 24)) {
        row.push('wall');
        continue;
      }
      if (r === 6 && c >= 9 && c <= 16) {
        const isDoor = c === 12 || c === 13;
        row.push(isDoor ? 'hall' : 'wall');
        continue;
      }
      if (r === 6 && c >= 25 && c <= 26) {
        row.push('hall');
        continue;
      }

      if (r >= 1 && r <= 5 && c >= 9 && c <= 16) {
        row.push('wood'); // Glass Strategy Room (kayu oak)
      } else if (r >= 10 && r <= 14 && c >= 22) {
        row.push('cafe_tile'); // Mini Pantry sudut kanan bawah
      } else if (r >= 1 && r <= 5 && c <= 7) {
        row.push('wood'); // UI/UX & 3D Studio hangat
      } else {
        row.push('hall'); // Area Open-Plan Creative Studio lega!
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
      // OPEN-AIR ROOFTOP: Tanpa sekat tembok tengah — hanya partisi kecil ruang tangga (col 24, row 1..5)
      if (r >= 1 && r <= 5 && c === 24) {
        row.push('wall');
        continue;
      }

      if (r >= 1 && r <= 6 && c <= 12) {
        row.push('grass'); // Rooftop Garden hijau terbuka
      } else if (r >= 1 && r <= 6 && c >= 13 && c <= 23) {
        row.push('wood'); // Deck kayu Arcade & Pergola
      } else if (r >= 10 && r <= 14 && c <= 12) {
        row.push('cafe_tile'); // Rooftop Cafe Bar
      } else if (r >= 10 && r <= 14 && c >= 13) {
        row.push('wood'); // Beanbag & Nap Deck
      } else {
        row.push('hall');
      }
    }
    grid.push(row);
  }
  return grid;
}

export const FLOOR_FURNITURE: Record<FloorNumber, readonly FurniturePlacement[]> = {
  1: [
    // === LOUNGE COZY (Kiri Atas) ===
    { kind: 'rug', col: 2.5, row: 3, solid: false },
    { kind: 'sofa', col: 2, row: 2, solid: true },
    { kind: 'sofa', col: 3, row: 2, solid: true },
    { kind: 'floor_lamp', col: 1, row: 2, solid: true },
    { kind: 'plant', col: 1, row: 1, solid: true },
    { kind: 'cabinet', col: 5, row: 1, solid: true },
    { kind: 'coffee_machine', col: 6, row: 1, solid: true },
    { kind: 'water_cooler', col: 7, row: 1, solid: true },
    { kind: 'plant', col: 7, row: 5, solid: true },

    // === MEETING ROOM KACA (Tengah Atas) ===
    { kind: 'rug', col: 12.5, row: 3, solid: false },
    { kind: 'whiteboard', col: 11, row: 1, solid: true },
    { kind: 'tv_screen', col: 13, row: 1, solid: true },
    { kind: 'whiteboard', col: 15, row: 1, solid: true },
    { kind: 'meeting_table', col: 11, row: 3, solid: true },
    { kind: 'meeting_table', col: 12, row: 3, solid: true },
    { kind: 'meeting_table', col: 13, row: 3, solid: true },
    { kind: 'meeting_table', col: 14, row: 3, solid: true },
    { kind: 'plant', col: 9, row: 1, solid: true },

    // === MANAGER ZONE (Kanan Atas) ===
    { kind: 'bookshelf', col: 18, row: 1, solid: true },
    { kind: 'cabinet', col: 19, row: 1, solid: true },
    { kind: 'desk_monitor', col: 20, row: 2, solid: true },
    { kind: 'desk_monitor', col: 21, row: 2, solid: true },
    { kind: 'floor_lamp', col: 22, row: 1, solid: true },
    { kind: 'plant', col: 23, row: 1, solid: true },

    // === TANGGA NAIK ===
    { kind: 'stairs_up', col: 25, row: 2, solid: true },
    { kind: 'stairs_up', col: 26, row: 2, solid: true },

    // === WORKSTATION ISLANDS BERHADAPAN (Back-to-Back seperti Studio Modern!) ===
    // Island 1: Frontend (row 10 hadap utara + row 11 hadap selatan)
    { kind: 'plant', col: 1, row: 9, solid: true },
    { kind: 'cabinet', col: 1, row: 11, solid: true },
    { kind: 'floor_lamp', col: 1, row: 14, solid: true },
    { kind: 'desk_monitor', col: 3, row: 10, solid: true, facing: 'north' },
    { kind: 'desk_monitor', col: 4, row: 10, solid: true, facing: 'north' },
    { kind: 'desk_monitor', col: 5, row: 10, solid: true, facing: 'north' },
    { kind: 'desk_monitor', col: 6, row: 10, solid: true, facing: 'north' },
    { kind: 'desk_monitor', col: 3, row: 11, solid: true },
    { kind: 'desk_monitor', col: 4, row: 11, solid: true },
    { kind: 'desk_monitor', col: 5, row: 11, solid: true },
    { kind: 'desk_monitor', col: 6, row: 11, solid: true },
    { kind: 'bookshelf', col: 8, row: 14, solid: true },

    // Island 2 & 3: Backend + QA & Mobile (saling berhadapan)
    { kind: 'desk_monitor', col: 10, row: 10, solid: true, facing: 'north' },
    { kind: 'desk_monitor', col: 11, row: 10, solid: true, facing: 'north' },
    { kind: 'desk_monitor', col: 12, row: 10, solid: true, facing: 'north' },
    { kind: 'desk_monitor', col: 10, row: 11, solid: true },
    { kind: 'desk_monitor', col: 11, row: 11, solid: true },
    { kind: 'desk_monitor', col: 12, row: 11, solid: true },
    { kind: 'desk_monitor', col: 15, row: 10, solid: true, facing: 'north' },
    { kind: 'desk_monitor', col: 16, row: 10, solid: true, facing: 'north' },
    { kind: 'desk_monitor', col: 17, row: 10, solid: true, facing: 'north' },
    { kind: 'desk_monitor', col: 15, row: 11, solid: true },
    { kind: 'desk_monitor', col: 16, row: 11, solid: true },
    { kind: 'desk_monitor', col: 17, row: 11, solid: true },
    { kind: 'cabinet', col: 13, row: 14, solid: true },
    { kind: 'plant', col: 14, row: 14, solid: true },

    // Area Kolaborasi & Diskusi (Kanan Tengah)
    { kind: 'rug', col: 20, row: 12, solid: false },
    { kind: 'cafe_table', col: 20, row: 12, solid: true },
    { kind: 'whiteboard', col: 20, row: 9, solid: true },
    { kind: 'floor_lamp', col: 19, row: 14, solid: true },

    // DevOps Desk + Server Rack RAPI menempel dinding kanan (col 26, row 10..12)
    { kind: 'desk_monitor', col: 22, row: 11, solid: true },
    { kind: 'desk_monitor', col: 23, row: 11, solid: true },
    { kind: 'server_rack', col: 26, row: 10, solid: true },
    { kind: 'server_rack', col: 26, row: 11, solid: true },
    { kind: 'server_rack', col: 26, row: 12, solid: true },
    { kind: 'plant', col: 26, row: 14, solid: true },
  ],
  2: [
    // === UI/UX & 3D CREATIVE STUDIO (Kiri Atas) ===
    { kind: 'easel', col: 1, row: 1, solid: true },
    { kind: 'easel', col: 2, row: 1, solid: true },
    { kind: 'desk_monitor', col: 3, row: 2, solid: true },
    { kind: 'desk_monitor', col: 4, row: 2, solid: true },
    { kind: 'desk_monitor', col: 5, row: 2, solid: true },
    { kind: 'cabinet', col: 6, row: 1, solid: true },
    { kind: 'floor_lamp', col: 7, row: 1, solid: true },
    { kind: 'plant', col: 7, row: 5, solid: true },

    // === PRODUCT & STRATEGY GLASS ROOM (Tengah Atas) ===
    { kind: 'rug', col: 12, row: 3, solid: false },
    { kind: 'whiteboard', col: 11, row: 1, solid: true },
    { kind: 'tv_screen', col: 13, row: 1, solid: true },
    { kind: 'bookshelf', col: 15, row: 1, solid: true },
    { kind: 'meeting_table', col: 11, row: 3, solid: true },
    { kind: 'meeting_table', col: 12, row: 3, solid: true },
    { kind: 'meeting_table', col: 13, row: 3, solid: true },
    { kind: 'plant', col: 9, row: 1, solid: true },

    // === DATA & AI LAB (Kanan Atas) ===
    { kind: 'desk_monitor', col: 18, row: 2, solid: true },
    { kind: 'desk_monitor', col: 19, row: 2, solid: true },
    { kind: 'desk_monitor', col: 20, row: 2, solid: true },
    { kind: 'server_rack', col: 23, row: 1, solid: true, facing: 'west' },
    { kind: 'server_rack', col: 23, row: 2, solid: true, facing: 'west' },

    // === TANGGA NAIK & TURUN ===
    { kind: 'stairs_up', col: 25, row: 2, solid: true },
    { kind: 'stairs_down', col: 26, row: 2, solid: true },

    // === OPEN-PLAN CREATIVE, GROWTH & OPS WORKSTATION ISLANDS BERHADAPAN (Bawah) ===
    { kind: 'bookshelf', col: 1, row: 10, solid: true },
    { kind: 'cabinet', col: 1, row: 12, solid: true },
    { kind: 'floor_lamp', col: 1, row: 14, solid: true },
    { kind: 'desk_monitor', col: 3, row: 10, solid: true, facing: 'north' },
    { kind: 'desk_monitor', col: 4, row: 10, solid: true, facing: 'north' },
    { kind: 'desk_monitor', col: 5, row: 10, solid: true, facing: 'north' },
    { kind: 'desk_monitor', col: 3, row: 11, solid: true },
    { kind: 'desk_monitor', col: 4, row: 11, solid: true },
    { kind: 'desk_monitor', col: 5, row: 11, solid: true },
    { kind: 'sofa', col: 6, row: 14, solid: true },
    { kind: 'sofa', col: 7, row: 14, solid: true },

    // Growth & Marketing Island (Berhadapan)
    { kind: 'desk_monitor', col: 10, row: 10, solid: true, facing: 'north' },
    { kind: 'desk_monitor', col: 11, row: 10, solid: true, facing: 'north' },
    { kind: 'desk_monitor', col: 12, row: 10, solid: true, facing: 'north' },
    { kind: 'desk_monitor', col: 10, row: 11, solid: true },
    { kind: 'desk_monitor', col: 11, row: 11, solid: true },
    { kind: 'desk_monitor', col: 12, row: 11, solid: true },
    { kind: 'whiteboard', col: 14, row: 10, solid: true },
    { kind: 'plant', col: 9, row: 14, solid: true },

    // Operations & Architecture Island (Berhadapan)
    { kind: 'desk_monitor', col: 16, row: 10, solid: true, facing: 'north' },
    { kind: 'desk_monitor', col: 17, row: 10, solid: true, facing: 'north' },
    { kind: 'desk_monitor', col: 18, row: 10, solid: true, facing: 'north' },
    { kind: 'desk_monitor', col: 19, row: 10, solid: true, facing: 'north' },
    { kind: 'desk_monitor', col: 16, row: 11, solid: true },
    { kind: 'desk_monitor', col: 17, row: 11, solid: true },
    { kind: 'desk_monitor', col: 18, row: 11, solid: true },
    { kind: 'desk_monitor', col: 19, row: 11, solid: true },
    { kind: 'bookshelf', col: 20, row: 14, solid: true },

    // Mini Pantry Cozy (Kanan Bawah — sejajar rapi menghadap ke depan +Z)
    { kind: 'bar_counter', col: 23, row: 10, solid: true, facing: 'south' },
    { kind: 'bar_counter', col: 24, row: 10, solid: true, facing: 'south' },
    { kind: 'coffee_machine', col: 25, row: 10, solid: true, facing: 'south' },
    { kind: 'water_cooler', col: 26, row: 10, solid: true, facing: 'south' },
    { kind: 'cafe_table', col: 24, row: 13, solid: true },
    { kind: 'plant', col: 26, row: 14, solid: true },
  ],
  3: [
    // === ROOFTOP GARDEN (Kiri Atas) ===
    { kind: 'plant', col: 1, row: 1, solid: true },
    { kind: 'plant', col: 2, row: 1, solid: true },
    { kind: 'plant', col: 11, row: 1, solid: true },
    { kind: 'park_bench', col: 4, row: 2, solid: true },
    { kind: 'park_bench', col: 5, row: 2, solid: true },
    { kind: 'park_bench', col: 8, row: 2, solid: true },
    { kind: 'park_bench', col: 9, row: 2, solid: true },
    { kind: 'floor_lamp', col: 6, row: 1, solid: true },
    { kind: 'plant', col: 1, row: 5, solid: true },
    { kind: 'plant', col: 11, row: 5, solid: true },

    // === ARCADE & GAME DECK (Tengah Atas) ===
    { kind: 'arcade_machine', col: 15, row: 1, solid: true },
    { kind: 'arcade_machine', col: 17, row: 1, solid: true },
    { kind: 'arcade_machine', col: 19, row: 1, solid: true },
    { kind: 'arcade_machine', col: 21, row: 1, solid: true },
    { kind: 'tv_screen', col: 23, row: 1, solid: true },
    { kind: 'beanbag', col: 16, row: 4, solid: true, facing: 'north' },
    { kind: 'beanbag', col: 20, row: 4, solid: true, facing: 'north' },

    // === TANGGA TURUN ===
    { kind: 'stairs_down', col: 25, row: 2, solid: true },
    { kind: 'stairs_down', col: 26, row: 2, solid: true },

    // === ROOFTOP CAFE BAR (Kiri Bawah) ===
    { kind: 'bar_counter', col: 2, row: 10, solid: true },
    { kind: 'bar_counter', col: 3, row: 10, solid: true },
    { kind: 'bar_counter', col: 4, row: 10, solid: true },
    { kind: 'coffee_machine', col: 5, row: 10, solid: true },
    { kind: 'water_cooler', col: 6, row: 10, solid: true },
    { kind: 'cafe_table', col: 4, row: 13, solid: true },
    { kind: 'cafe_table', col: 8, row: 13, solid: true },
    { kind: 'floor_lamp', col: 1, row: 10, solid: true },
    { kind: 'plant', col: 11, row: 10, solid: true },

    // === BEANBAG & NAP CHILL LOUNGE (Kanan Bawah) ===
    { kind: 'rug', col: 17, row: 12, solid: false },
    { kind: 'sofa', col: 16, row: 11, solid: true },
    { kind: 'sofa', col: 17, row: 11, solid: true },
    { kind: 'sofa', col: 18, row: 11, solid: true },
    { kind: 'floor_lamp', col: 15, row: 11, solid: true },
    { kind: 'beanbag', col: 21, row: 11, solid: true },
    { kind: 'beanbag', col: 23, row: 11, solid: true },
    { kind: 'beanbag', col: 22, row: 13, solid: true },
    { kind: 'cafe_table', col: 25, row: 13, solid: true },
    { kind: 'plant', col: 26, row: 10, solid: true },
    { kind: 'plant', col: 26, row: 14, solid: true },
  ],
};

export const FLOOR_ROOM_LABELS: Record<FloorNumber, readonly RoomLabelSpec[]> = {
  1: [
    { title: '☕ LOUNGE', col: 4.5, row: 0, accent: '#fbbf24' },
    { title: '📋 MEETING ROOM', col: 12.5, row: 0, accent: '#38bdf8' },
    { title: '👔 MANAGER', col: 20.5, row: 0, accent: '#fcd34d' },
    { title: '🪜 TANGGA', col: 25.8, row: 0, accent: '#cbd5e1' },
    { title: '🎨 FRONTEND', col: 4.5, row: 9, accent: '#f472b6' },
    { title: '⚙️ BACKEND', col: 11.5, row: 9, accent: '#34d399' },
    { title: '🧪 QA & MOBILE', col: 16.5, row: 9, accent: '#22d3ee' },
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
    desk: { col: 20, row: 3 },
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

const NPC_MEETING_SLOTS: readonly { col: number; row: number }[] = [
  { col: 11, row: 2 },
  { col: 13, row: 2 },
  { col: 14, row: 4 },
  { col: 12, row: 4 },
  { col: 10, row: 4 },
];

/**
 * Mengembalikan koordinat walkable di Lantai 1 untuk SEMUA agent (4 AI Utama maupun 16 NPC AI Worker).
 * Mencegah NPC seperti Nadia terjebak tanpa target saat menerima BRIEFING / WORKING / IDLE.
 */
export function resolveAgentZoneTile(
  agentId: string,
  zone: 'lounge' | 'meeting' | 'desk' | 'server_rack',
  fallbackDeskTile?: { x: number; y: number },
  homeFloor: FloorNumber = 1,
): { col: number; row: number } {
  const core = AGENT_ZONE_TILES[agentId];
  if (core) {
    return core[zone];
  }

  let hash = 0;
  for (let i = 0; i < agentId.length; i++) {
    hash = (hash * 31 + agentId.charCodeAt(i)) >>> 0;
  }

  if (zone === 'meeting') {
    return NPC_MEETING_SLOTS[hash % NPC_MEETING_SLOTS.length]!;
  }
  if (zone === 'server_rack') {
    return { col: 25, row: 12 };
  }
  if (zone === 'lounge') {
    return { col: 2 + (hash % 5), row: 4 };
  }
  // zone === 'desk'
  if (homeFloor === 1 && fallbackDeskTile) {
    return { col: fallbackDeskTile.x, row: fallbackDeskTile.y };
  }
  return { col: 15 + (hash % 3), row: 12 };
}
