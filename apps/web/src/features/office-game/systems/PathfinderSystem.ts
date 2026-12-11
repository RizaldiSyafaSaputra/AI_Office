import EasyStar from 'easystarjs';
import { buildWalkableCollisionGrid } from '../config/officeMap.config';

export interface TileCoord {
  col: number;
  row: number;
}

/**
 * Sistem A* Pathfinding berbasis EasyStar.js di atas grid walkable 24x15.
 * Karakter otomatis melewati pintu dan memutari meja/tembok tanpa menabrak furnitur.
 */
export class PathfinderSystem {
  private readonly easystar: InstanceType<typeof EasyStar.js>;

  constructor() {
    this.easystar = new EasyStar.js();
    this.easystar.setGrid(buildWalkableCollisionGrid());
    this.easystar.setAcceptableTiles([0]);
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
        // Lewati titik awal (index 0) karena karakter sudah berdiri di sana
        resolve(path.slice(1).map((pt) => ({ col: pt.x, row: pt.y })));
      });
      this.easystar.calculate();
    });
  }
}
