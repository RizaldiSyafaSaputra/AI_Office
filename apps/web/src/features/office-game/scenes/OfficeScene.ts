import { DEFAULT_OFFICE_STAFF } from '@office/contracts';
import * as Phaser from 'phaser';
import { gameEventBus } from '../bridge/GameEventBus';
import {
  AGENT_ZONE_TILES,
  buildOfficeFloorGrid,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  MAP_COLS,
  MAP_ROWS,
  OFFICE_FURNITURE,
  OFFICE_ROOM_LABELS,
  TILE_SIZE,
} from '../config/officeMap.config';
import { BaseCharacterSprite } from '../entities/BaseCharacterSprite';
import { AmbientLifeSystem } from '../systems/AmbientLifeSystem';
import { PathfinderSystem } from '../systems/PathfinderSystem';
import { generateOfficePixelTextures } from '../textures/PixelArtFactory';

/**
 * Scene utama Kantor 2D Pixel Art (Phaser 3 — Phase 4B).
 * Merender peta 24x15, furnitur, 4+ karakter pixel art reusable, dan A* Pathfinding EasyStar.js.
 */
export class OfficeScene extends Phaser.Scene {
  private serverLeds: Phaser.GameObjects.Rectangle[] = [];
  private ledPhase = 0;
  private pathfinder!: PathfinderSystem;
  private ambientLife: AmbientLifeSystem | null = null;
  private characters = new Map<string, BaseCharacterSprite>();
  private realBusyAgents = new Set<string>();
  private unsubAgentBus: (() => void) | null = null;
  private unsubServerBus: (() => void) | null = null;
  private unsubZoomBus: (() => void) | null = null;
  private unsubAmbientBus: (() => void) | null = null;
  private unsubInteractBus: (() => void) | null = null;
  private isDestroyed = false;
  private isPanning = false;
  private panStartX = 0;
  private panStartY = 0;
  private camStartScrollX = 0;
  private camStartScrollY = 0;

  constructor() {
    super({ key: 'OfficeScene' });
  }

  create(): void {
    generateOfficePixelTextures(this);
    this.renderFloorAndWalls();
    this.renderFurniture();
    this.renderRoomLabels();
    this.setupServerRackLeds();

    this.isDestroyed = false;
    this.pathfinder = new PathfinderSystem();
    this.spawnOfficeStaff();
    this.ambientLife = new AmbientLifeSystem(
      this,
      this.pathfinder,
      this.characters,
    );
    this.ambientLife.start();
    this.setupCameraZoomAndPan();
    this.bindRealtimeBridge();

    // Tutup action bubble karakter lain saat satu karakter dibuka, atau saat klik area kosong
    this.events.on('CHARACTER_BUBBLE_OPENED', (openedAgentId: string) => {
      for (const [id, char] of this.characters.entries()) {
        if (id !== openedAgentId) {
          char.closeActionBubble();
        }
      }
    });

    this.input.on('pointerdown', () => {
      for (const char of this.characters.values()) {
        char.closeActionBubble();
      }
    });

    const cleanup = () => {
      this.isDestroyed = true;
      this.ambientLife?.destroy();
      this.ambientLife = null;
      this.unsubAgentBus?.();
      this.unsubAgentBus = null;
      this.unsubServerBus?.();
      this.unsubServerBus = null;
      this.unsubZoomBus?.();
      this.unsubZoomBus = null;
      this.unsubAmbientBus?.();
      this.unsubAmbientBus = null;
      this.unsubInteractBus?.();
      this.unsubInteractBus = null;
      this.realBusyAgents.clear();
      this.characters.clear();
    };

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup);

    gameEventBus.emit('SCENE_READY', {
      cols: MAP_COLS,
      rows: MAP_ROWS,
    });
  }

  private spawnOfficeStaff(): void {
    for (const profile of DEFAULT_OFFICE_STAFF) {
      const zoneTiles = AGENT_ZONE_TILES[profile.id] ?? {
        lounge: { col: 3, row: 4 },
        meeting: { col: 12, row: 4 },
        desk: { col: 10, row: 12 },
        server_rack: { col: 20, row: 12 },
      };

      const charSprite = new BaseCharacterSprite(
        this,
        profile,
        zoneTiles.lounge,
      );
      this.characters.set(profile.id, charSprite);
    }
  }

  private setupCameraZoomAndPan(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    cam.setZoom(1);

    const applyZoom = (nextZoom: number) => {
      if (this.isDestroyed || !this.sys?.isActive()) return;
      const clamped = Phaser.Math.Clamp(Number(nextZoom.toFixed(2)), 1, 2.5);
      cam.setZoom(clamped);
      if (clamped <= 1.01) {
        cam.centerOn(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
      }
      gameEventBus.emit('CAMERA_ZOOM_CHANGED', { zoom: clamped });
    };

    // Drag-to-pan saat kamera sedang di-zoom in (> 1x)
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (cam.zoom <= 1.01) return;
      this.isPanning = true;
      this.panStartX = pointer.x;
      this.panStartY = pointer.y;
      this.camStartScrollX = cam.scrollX;
      this.camStartScrollY = cam.scrollY;
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.isPanning || !pointer.isDown) return;
      const dx = (this.panStartX - pointer.x) / cam.zoom;
      const dy = (this.panStartY - pointer.y) / cam.zoom;
      cam.scrollX = this.camStartScrollX + dx;
      cam.scrollY = this.camStartScrollY + dy;
    });

    this.input.on('pointerup', () => {
      this.isPanning = false;
    });

    this.unsubZoomBus = gameEventBus.on('CAMERA_ZOOM_COMMAND', (cmd) => {
      if (cmd.action === 'RESET') {
        applyZoom(1);
      } else if (cmd.action === 'IN') {
        applyZoom(cam.zoom + 0.25);
      } else if (cmd.action === 'OUT') {
        applyZoom(cam.zoom - 0.25);
      } else if (cmd.action === 'DELTA' && typeof cmd.delta === 'number') {
        applyZoom(cam.zoom + cmd.delta);
      }
    });
  }

  private bindRealtimeBridge(): void {
    this.unsubAgentBus = gameEventBus.on('AGENT_STATE_SYNC', (payload) => {
      if (this.isDestroyed || !this.sys?.isActive()) return;
      const char = this.characters.get(payload.agentId);
      if (!char) return;

      const isNowBusy = payload.state !== 'IDLE';
      const wasBusy = this.realBusyAgents.has(payload.agentId);

      if (isNowBusy) {
        this.realBusyAgents.add(payload.agentId);
      } else {
        this.realBusyAgents.delete(payload.agentId);
      }

      this.ambientLife?.setAgentRealTaskBusy(payload.agentId, isNowBusy);

      // Jangan tarik paksa karakter saat initial sync IDLE jika memang belum sedang bertugas
      if (!isNowBusy && !wasBusy && !payload.bubbleText) {
        return;
      }

      const zoneMap = AGENT_ZONE_TILES[payload.agentId];
      const targetTile = zoneMap?.[payload.zone];
      if (!targetTile) {
        char.applyVisualState(payload.state, payload.bubbleText);
        return;
      }

      const currentTile = char.getTileCoord();
      void this.pathfinder
        .findTilePath(currentTile, targetTile)
        .then((path) => {
          if (this.isDestroyed || !this.sys?.isActive()) return;
          char.walkAlongPath(path, payload.state, payload.bubbleText);
        });
    });

    this.unsubAmbientBus = gameEventBus.on(
      'AMBIENT_LIFE_TOGGLE',
      ({ enabled }) => {
        this.ambientLife?.setEnabled(enabled);
      },
    );

    this.unsubInteractBus = gameEventBus.on(
      'BOSS_INTERACT_AGENT',
      ({ agentId, action }) => {
        if (this.isDestroyed || !this.sys?.isActive()) return;
        const char = this.characters.get(agentId);
        if (!char) return;
        char.reactToBossInteraction(action);
      },
    );

    this.unsubServerBus = gameEventBus.on('SERVER_STATUS_SYNC', ({ status }) => {
      if (this.isDestroyed || !this.sys?.isActive()) return;
      const color =
        status === 'FAILED'
          ? 0xf43f5e
          : status === 'MERGED' || status === 'REVIEW_READY'
            ? 0x10b981
            : status === 'VERIFYING' || status === 'IN_PROGRESS'
              ? 0xf59e0b
              : 0x38bdf8;

      for (const led of this.serverLeds) {
        if (led.active) {
          led.setFillStyle(color);
        }
      }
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
      const x = label.col * TILE_SIZE;
      const y = label.row * TILE_SIZE + TILE_SIZE / 2;

      this.add
        .text(x, y, label.title, {
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          fontSize: '10px',
          fontStyle: 'bold',
          color: label.accent,
          backgroundColor: '#020617ee',
          padding: { x: 6, y: 2 },
        })
        .setOrigin(0.5, 0.5)
        .setResolution(2)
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
