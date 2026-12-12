import EasyStar from 'easystarjs';
import type { FloorNumber } from '../config/npcRoster.config';
import { buildWalkableCollisionGridForFloor } from '../config/officeMap.config';

export interface TileCoord {
  col: number;
  row: number;
}

/**
 * Sistem A* Pathfinding berbasis EasyStar.js yang mendukung 3 lantai independen.
 */
export class PathfinderSystem {
  private readonly finders = new Map<
    FloorNumber,
    InstanceType<typeof EasyStar.js>
  >();

  constructor() {
    for (const floor of [1, 2, 3] as FloorNumber[]) {
      const es = new EasyStar.js();
      es.setGrid(buildWalkableCollisionGridForFloor(floor));
      es.setAcceptableTiles([0]);
      es.disableDiagonals();
      this.finders.set(floor, es);
    }
  }

  findTilePath(
    from: TileCoord,
    to: TileCoord,
    floor: FloorNumber = 1,
  ): Promise<TileCoord[]> {
    if (from.col === to.col && from.row === to.row) {
      return Promise.resolve([]);
    }

    const es = this.finders.get(floor);
    if (!es) return Promise.resolve([]);

    return new Promise((resolve) => {
      es.findPath(from.col, from.row, to.col, to.row, (path) => {
        if (!path || path.length <= 1) {
          resolve([]);
          return;
        }
        resolve(path.slice(1).map((pt) => ({ col: pt.x, row: pt.y })));
      });
      es.calculate();
    });
  }
}
