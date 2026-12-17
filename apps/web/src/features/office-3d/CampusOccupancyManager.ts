import type { TileCoord } from '@/features/office-game/systems/PathfinderSystem';
import {
  buildCampusCollisionGrid,
  CAMPUS_COLS,
  CAMPUS_ROWS,
  type CampusWanderSpot,
} from './campusMap.config';

export interface LiveCharacterPose {
  x: number;
  z: number;
  vx: number;
  vz: number;
  isMoving: boolean;
  isSeated: boolean;
  isIdle: boolean;
}

function hashAgentAngle(agentId: string): number {
  let h = 2166136261;
  for (let i = 0; i < agentId.length; i++) {
    h ^= agentId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 360) * (Math.PI / 180);
}

/**
 * Pengelola okupansi kursi, reservasi ubin tujuan, serta steering jarak personal
 * (anti-tabrakan & anti-tumpang-tindih) untuk 14 penghuni Campus (Phase 9C).
 * Seluruh update berlangsung di memori mutable agar 0 React re-render per frame.
 */
export class CampusOccupancyManager {
  private readonly collisionGrid: number[][];
  private readonly reservedTileToAgent = new Map<string, string>();
  private readonly agentToReservedTile = new Map<string, string>();
  private readonly recentSpotsByAgent = new Map<string, string[]>();
  private readonly livePoses = new Map<string, LiveCharacterPose>();

  constructor() {
    this.collisionGrid = buildCampusCollisionGrid();
  }

  tileKey(tile: TileCoord): string {
    return `${tile.col},${tile.row}`;
  }

  isWalkableTile(col: number, row: number): boolean {
    if (col < 0 || col >= CAMPUS_COLS || row < 0 || row >= CAMPUS_ROWS) {
      return false;
    }
    const rowArr = this.collisionGrid[row];
    if (!rowArr) return false;
    return rowArr[col] === 0;
  }

  /** Cek apakah koordinat dunia (x, z) + radius bantalan bebas dari dinding & furnitur solid */
  isWalkableWorldPoint(x: number, z: number, pad = 0.22): boolean {
    const offsets: readonly [number, number][] = [
      [pad, pad],
      [pad, -pad],
      [-pad, pad],
      [-pad, -pad],
    ];
    for (const [ox, oz] of offsets) {
      const col = Math.floor(x + ox + CAMPUS_COLS / 2);
      const row = Math.floor(z + oz + CAMPUS_ROWS / 2);
      if (!this.isWalkableTile(col, row)) {
        return false;
      }
    }
    return true;
  }

  /**
   * Memesan ubin kursi/tujuan agar tidak ada dua karakter yang memilih kursi atau spot berhenti yang sama.
   * Prioritas 'task' berhak mengambil alih kursi dari karakter yang hanya 'wander'.
   */
  reserveTile(
    agentId: string,
    tile: TileCoord,
    priority: 'task' | 'wander' = 'wander',
  ): boolean {
    if (!this.isWalkableTile(tile.col, tile.row)) {
      return false;
    }
    const key = this.tileKey(tile);
    const currentOwner = this.reservedTileToAgent.get(key);

    if (currentOwner && currentOwner !== agentId) {
      if (priority !== 'task') {
        return false;
      }
      this.agentToReservedTile.delete(currentOwner);
    }

    const prevKey = this.agentToReservedTile.get(agentId);
    if (prevKey && prevKey !== key) {
      if (this.reservedTileToAgent.get(prevKey) === agentId) {
        this.reservedTileToAgent.delete(prevKey);
      }
    }

    this.reservedTileToAgent.set(key, agentId);
    this.agentToReservedTile.set(agentId, key);
    return true;
  }

  /** Mencari & memesan ubin bebas terdekat jika ubin tujuan utama sedang dipakai karakter lain */
  findNearestFreeTile(
    agentId: string,
    desired: TileCoord,
    priority: 'task' | 'wander' = 'task',
  ): TileCoord {
    if (this.reserveTile(agentId, desired, priority)) {
      return desired;
    }

    const visited = new Set<string>([this.tileKey(desired)]);
    const queue: TileCoord[] = [{ ...desired }];
    const dirs: readonly [number, number][] = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    let iterations = 0;
    while (queue.length > 0 && iterations < 80) {
      iterations += 1;
      const cur = queue.shift()!;
      for (const [dc, dr] of dirs) {
        const nc = cur.col + dc;
        const nr = cur.row + dr;
        const key = `${nc},${nr}`;
        if (visited.has(key)) continue;
        visited.add(key);

        if (!this.isWalkableTile(nc, nr)) continue;
        const candidate: TileCoord = { col: nc, row: nr };
        if (this.reserveTile(agentId, candidate, priority)) {
          return candidate;
        }
        queue.push(candidate);
      }
    }

    return desired;
  }

  /** Memilih spot jalan-jalan idle yang tidak dipesan & tidak sedang ditempati karakter lain */
  pickFreeWanderSpot(
    agentId: string,
    spots: readonly CampusWanderSpot[],
    currentTile: TileCoord,
  ): CampusWanderSpot | null {
    const candidates = spots.filter((spot) => {
      if (
        spot.tile.col === currentTile.col &&
        spot.tile.row === currentTile.row
      ) {
        return false;
      }
      const key = this.tileKey(spot.tile);
      const owner = this.reservedTileToAgent.get(key);
      if (owner && owner !== agentId) {
        return false;
      }
      // Pastikan juga tidak ada karakter lain berdiri persis di atas ubin tersebut
      const worldX = spot.tile.col - CAMPUS_COLS / 2 + 0.5;
      const worldZ = spot.tile.row - CAMPUS_ROWS / 2 + 0.5;
      for (const [otherId, pose] of this.livePoses.entries()) {
        if (otherId === agentId) continue;
        if (Math.hypot(pose.x - worldX, pose.z - worldZ) < 0.72) {
          return false;
        }
      }
      return true;
    });

    // Prioritaskan spot yang belum baru saja dikunjungi agar karakter memakai seluruh kursi/meja bergantian
    const recent = this.recentSpotsByAgent.get(agentId) ?? [];
    const recentSet = new Set(recent);
    const freshCandidates = candidates.filter(
      (s) => !recentSet.has(this.tileKey(s.tile)),
    );

    const pool =
      freshCandidates.length > 0
        ? freshCandidates
        : candidates.length > 0
          ? candidates
          : spots;
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    for (const chosen of shuffled) {
      if (this.reserveTile(agentId, chosen.tile, 'wander')) {
        const nextRecent = [...recent, this.tileKey(chosen.tile)].slice(-6);
        this.recentSpotsByAgent.set(agentId, nextRecent);
        return chosen;
      }
    }
    return null;
  }

  /** True jika ubin kursi yang sedang diduduki sekarang dipesan oleh agent tugas lain */
  isEvicted(agentId: string, currentTile: TileCoord): boolean {
    const owner = this.reservedTileToAgent.get(this.tileKey(currentTile));
    return Boolean(owner && owner !== agentId);
  }

  updateLivePose(agentId: string, pose: LiveCharacterPose): void {
    this.livePoses.set(agentId, pose);
  }

  /**
   * Menghitung offset pemisahan (sepX, sepZ) terbaru bebas osilasi & bebas tembus tembok
   * agar karakter tidak pernah bertabrakan atau menumpuk saat berjalan maupun mengobrol.
   */
  computeSafeSeparationOffset(
    agentId: string,
    baseX: number,
    baseZ: number,
    curSepX: number,
    curSepZ: number,
    vx: number,
    vz: number,
    isMoving: boolean,
    isSeated: boolean,
    dt: number,
  ): { sepX: number; sepZ: number } {
    if (isSeated) {
      const relax = Math.min(1, dt * 10);
      return {
        sepX: curSepX * (1 - relax),
        sepZ: curSepZ * (1 - relax),
      };
    }

    const curX = baseX + curSepX;
    const curZ = baseZ + curSepZ;
    const minDist = isMoving ? 0.78 : 0.86;
    const maxOffset = 0.48;

    let forceX = 0;
    let forceZ = 0;
    let nearestDist = Infinity;

    const speed = Math.hypot(vx, vz);
    const dirX = speed > 0.01 ? vx / speed : 0;
    const dirZ = speed > 0.01 ? vz / speed : 0;

    for (const [otherId, other] of this.livePoses.entries()) {
      if (otherId === agentId) continue;
      const rx = curX - other.x;
      const rz = curZ - other.z;
      const dist = Math.hypot(rx, rz);
      if (dist < nearestDist) {
        nearestDist = dist;
      }

      if (dist < minDist) {
        let nx: number;
        let nz: number;
        if (dist < 0.002) {
          const baseAngle = hashAgentAngle(agentId);
          const angle = agentId < otherId ? baseAngle : baseAngle + Math.PI;
          nx = Math.cos(angle);
          nz = Math.sin(angle);
        } else {
          nx = rx / dist;
          nz = rz / dist;
        }

        const weight = (minDist - dist) / minDist;
        forceX += nx * weight * 1.9;
        forceZ += nz * weight * 1.9;

        // Aturan menghindar ke sisi kanan saat berpapasan di lorong/pintu
        if (isMoving && other.isMoving && speed > 0.05) {
          forceX += -dirZ * weight * 0.95;
          forceZ += dirX * weight * 0.95;
        }
      }
    }

    let nextSepX = curSepX;
    let nextSepZ = curSepZ;

    if (forceX !== 0 || forceZ !== 0) {
      nextSepX += forceX * dt;
      nextSepZ += forceZ * dt;
    } else if (nearestDist > minDist + 0.14) {
      // Kembali halus ke jalur tengah setelah jarak aman tercapai (zero jitter!)
      const relax = Math.min(1, dt * 4.5);
      nextSepX *= 1 - relax;
      nextSepZ *= 1 - relax;
    }

    // Batasi radius penyimpangan agar tetap dekat jalur A*
    const offsetMag = Math.hypot(nextSepX, nextSepZ);
    if (offsetMag > maxOffset) {
      const ratio = maxOffset / offsetMag;
      nextSepX *= ratio;
      nextSepZ *= ratio;
    }

    // Proyeksi aman anti tembus tembok & furnitur solid
    if (this.isWalkableWorldPoint(baseX + nextSepX, baseZ + nextSepZ)) {
      return { sepX: nextSepX, sepZ: nextSepZ };
    }
    if (this.isWalkableWorldPoint(baseX + nextSepX, baseZ + curSepZ)) {
      return { sepX: nextSepX, sepZ: curSepZ };
    }
    if (this.isWalkableWorldPoint(baseX + curSepX, baseZ + nextSepZ)) {
      return { sepX: curSepX, sepZ: nextSepZ };
    }
    if (this.isWalkableWorldPoint(baseX, baseZ)) {
      return { sepX: 0, sepZ: 0 };
    }

    return { sepX: curSepX, sepZ: curSepZ };
  }

  /** Mengembalikan sudut yaw agar karakter berdiri santai menghadap rekan terdekat saat mengobrol */
  findNearbyChatPeerYaw(
    agentId: string,
    x: number,
    z: number,
  ): number | null {
    let bestDist = 1.9;
    let bestYaw: number | null = null;

    for (const [otherId, other] of this.livePoses.entries()) {
      if (otherId === agentId || other.isMoving) continue;
      const dist = Math.hypot(other.x - x, other.z - z);
      if (dist > 0.45 && dist < bestDist) {
        bestDist = dist;
        bestYaw = Math.atan2(other.x - x, other.z - z);
      }
    }

    return bestYaw;
  }

  releaseAgent(agentId: string): void {
    const key = this.agentToReservedTile.get(agentId);
    if (key && this.reservedTileToAgent.get(key) === agentId) {
      this.reservedTileToAgent.delete(key);
    }
    this.agentToReservedTile.delete(agentId);
    this.recentSpotsByAgent.delete(agentId);
    this.livePoses.delete(agentId);
  }
}
