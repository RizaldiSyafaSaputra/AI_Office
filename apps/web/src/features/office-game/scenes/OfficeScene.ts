import * as Phaser from 'phaser';
import { gameEventBus } from '../bridge/GameEventBus';
import {
  buildOfficeFloorGrid,
  MAP_COLS,
  MAP_ROWS,
  OFFICE_FURNITURE,
  OFFICE_ROOM_LABELS,
  TILE_SIZE,
} from '../config/officeMap.config';
import { generateOfficePixelTextures } from '../textures/PixelArtFactory';

/**
 * Scene utama Kantor 2D Pixel Art (Phaser 3).
 * Phase 4A: Merender seluruh peta 24x15 ruangan, furnitur pixel art, label zona,
 * serta animasi lampu LED berkedip pada Server Rack.
 */
export class OfficeScene extends Phaser.Scene {
  private serverLeds: Phaser.GameObjects.Rectangle[] = [];
  private ledPhase = 0;

  constructor() {
    super({ key: 'OfficeScene' });
  }

  create(): void {
    generateOfficePixelTextures(this);
    this.renderFloorAndWalls();
    this.renderFurniture();
    this.renderRoomLabels();
    this.setupServerRackLeds();

    gameEventBus.emit('SCENE_READY', {
      cols: MAP_COLS,
      rows: MAP_ROWS,
    });
  }

  private renderFloorAndWalls(): void {
    const floorGrid = buildOfficeFloorGrid();

    for (let r = 0; r < MAP_ROWS; r++) {
      const row = floorGrid[r];
      if (!row) continue;

      for (let c = 0; c < MAP_COLS; c++) {
        const tileKind = row[c] ?? 'wall';
        this.add
          .image(
            c * TILE_SIZE + TILE_SIZE / 2,
            r * TILE_SIZE + TILE_SIZE / 2,
            `floor_${tileKind}`,
          )
          .setDepth(0);
      }
    }
  }

  private renderFurniture(): void {
    for (const item of OFFICE_FURNITURE) {
      this.add
        .image(
          item.col * TILE_SIZE + TILE_SIZE / 2,
          item.row * TILE_SIZE + TILE_SIZE / 2,
          `furn_${item.kind}`,
        )
        .setDepth(10);
    }
  }

  private renderRoomLabels(): void {
    for (const label of OFFICE_ROOM_LABELS) {
      const x = label.col * TILE_SIZE + 4;
      const y = label.row * TILE_SIZE + 2;

      this.add
        .text(x, y, label.title, {
          fontFamily: 'monospace',
          fontSize: '9px',
          color: label.accent,
          backgroundColor: '#020617cc',
          padding: { x: 4, y: 2 },
        })
        .setDepth(25);
    }
  }

  private setupServerRackLeds(): void {
    const racks = OFFICE_FURNITURE.filter((f) => f.kind === 'server_rack');
    this.serverLeds = [];

    for (const rack of racks) {
      const baseX = rack.col * TILE_SIZE;
      const baseY = rack.row * TILE_SIZE;
      const led1 = this.add
        .rectangle(baseX + 22, baseY + 7, 3, 3, 0x38bdf8)
        .setDepth(15);
      const led2 = this.add
        .rectangle(baseX + 22, baseY + 15, 3, 3, 0x10b981)
        .setDepth(15);
      this.serverLeds.push(led1, led2);
    }

    this.time.addEvent({
      delay: 650,
      loop: true,
      callback: () => {
        this.ledPhase = (this.ledPhase + 1) % 2;
        this.serverLeds.forEach((led, idx) => {
          led.setAlpha((idx + this.ledPhase) % 2 === 0 ? 1 : 0.35);
        });
      },
    });
  }
}
