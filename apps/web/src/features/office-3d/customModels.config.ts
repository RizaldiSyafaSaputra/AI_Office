import type { FurnitureKind } from '@/features/office-game/config/officeMap.config';

export interface CustomGlbEntry {
  /** Path relatif dari folder public/, misal '/models/kenney/pottedPlant.glb' */
  url: string;
  /** Skala manual jika tidak memakai auto-fit, atau pengali setelah auto-fit */
  scale?: number;
  /** Lebar/panjang maksimal target (dalam satuan tile 1.0) agar proporsional otomatis */
  fitMaxXZ?: number;
  /** Tinggi target opsional (dalam satuan unit 3D) */
  fitHeight?: number;
  yOffset?: number;
  rotationY?: number;
}

/**
 * Mapping otomatis aset 3D Kenney Furniture Kit (CC0) di `apps/web/public/models/kenney/`.
 * Konvensi Kenney: bagian depan semua model menghadap +Z pada rotationY = 0.
 * - Furnitur dinding/sofa/bangku/meja: rotationY = 0 (otomatis diputar oleh getWallFacingRotationY).
 * - Kursi yang duduk menghadap meja (-Z): rotationY = Math.PI.
 */
export const CUSTOM_FURNITURE_GLB: Partial<
  Record<FurnitureKind, CustomGlbEntry>
> = {
  sofa: {
    url: '/models/kenney/loungeDesignSofa.glb',
    fitMaxXZ: 0.96,
    rotationY: 0,
  },
  bookshelf: {
    url: '/models/kenney/bookcaseOpen.glb',
    fitMaxXZ: 0.88,
    fitHeight: 1.32,
    rotationY: 0,
  },
  cabinet: {
    url: '/models/kenney/kitchenCabinetDrawer.glb',
    fitMaxXZ: 0.88,
    fitHeight: 0.86,
    rotationY: 0,
  },
  plant: {
    url: '/models/kenney/pottedPlant.glb',
    fitMaxXZ: 0.65,
    fitHeight: 0.92,
  },
  floor_lamp: {
    url: '/models/kenney/lampRoundFloor.glb',
    fitMaxXZ: 0.55,
    fitHeight: 1.38,
  },
  rug: {
    url: '/models/kenney/rugRectangle.glb',
    fitMaxXZ: 2.35,
    yOffset: 0.008,
  },
  beanbag: {
    url: '/models/kenney/loungeChairRelax.glb',
    fitMaxXZ: 0.86,
    rotationY: 0,
  },
  park_bench: {
    url: '/models/kenney/benchCushion.glb',
    fitMaxXZ: 0.94,
    rotationY: 0,
  },
  bar_counter: {
    url: '/models/kenney/kitchenBar.glb',
    fitMaxXZ: 0.98,
    fitHeight: 0.95,
    rotationY: 0,
  },
  water_cooler: {
    url: '/models/kenney/kitchenFridgeSmall.glb',
    fitMaxXZ: 0.72,
    fitHeight: 1.05,
    rotationY: 0,
  },
};

export const KENNEY_PARTS = {
  desk: {
    url: '/models/kenney/desk.glb',
    fitMaxXZ: 0.94,
    fitHeight: 0.54,
    rotationY: 0,
  } satisfies CustomGlbEntry,
  monitor: {
    url: '/models/kenney/computerScreen.glb',
    fitMaxXZ: 0.52,
    yOffset: 0.52,
    rotationY: 0,
  } satisfies CustomGlbEntry,
  keyboard: {
    url: '/models/kenney/computerKeyboard.glb',
    fitMaxXZ: 0.36,
    yOffset: 0.52,
    rotationY: 0,
  } satisfies CustomGlbEntry,
  chairDesk: {
    url: '/models/kenney/chairDesk.glb',
    fitMaxXZ: 0.52,
    fitHeight: 0.78,
    rotationY: Math.PI, // Menghadap layar meja (-Z)
  } satisfies CustomGlbEntry,
  meetingTable: {
    url: '/models/kenney/table.glb',
    fitMaxXZ: 0.96,
    fitHeight: 0.52,
  } satisfies CustomGlbEntry,
  meetingChair: {
    url: '/models/kenney/chairModernCushion.glb',
    fitMaxXZ: 0.48,
    fitHeight: 0.76,
    rotationY: Math.PI, // Menghadap meja rapat (-Z)
  } satisfies CustomGlbEntry,
  cafeTable: {
    url: '/models/kenney/tableRound.glb',
    fitMaxXZ: 0.86,
    fitHeight: 0.54,
  } satisfies CustomGlbEntry,
  cafeStool: {
    url: '/models/kenney/stoolBar.glb',
    fitMaxXZ: 0.38,
    fitHeight: 0.44,
  } satisfies CustomGlbEntry,
  coffeeBase: {
    url: '/models/kenney/kitchenCabinet.glb',
    fitMaxXZ: 0.82,
    fitHeight: 0.74,
    rotationY: 0,
  } satisfies CustomGlbEntry,
  coffeeMachine: {
    url: '/models/kenney/kitchenCoffeeMachine.glb',
    fitMaxXZ: 0.46,
    yOffset: 0.73,
    rotationY: 0,
  } satisfies CustomGlbEntry,
  tvStand: {
    url: '/models/kenney/cabinetTelevision.glb',
    fitMaxXZ: 0.96,
    fitHeight: 0.48,
    rotationY: 0,
  } satisfies CustomGlbEntry,
  tvScreen: {
    url: '/models/kenney/televisionModern.glb',
    fitMaxXZ: 0.92,
    yOffset: 0.47,
    rotationY: 0,
  } satisfies CustomGlbEntry,
};

export const CUSTOM_CHARACTER_GLB: Partial<Record<string, CustomGlbEntry>> = {};
