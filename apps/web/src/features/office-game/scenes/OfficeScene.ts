import { DEFAULT_OFFICE_STAFF } from '@office/contracts';
import * as Phaser from 'phaser';
import { gameEventBus } from '../bridge/GameEventBus';
import {
  OFFICE_NPC_ROSTER,
  type FloorNumber,
} from '../config/npcRoster.config';
import {
  AGENT_ZONE_TILES,
  buildFloorGrid,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  FLOOR_FURNITURE,
  FLOOR_METADATA,
  FLOOR_ROOM_LABELS,
  MAP_COLS,
  MAP_ROWS,
  STAIRS_PORTAL_TILE,
  TILE_SIZE,
} from '../config/officeMap.config';
import { BaseCharacterSprite } from '../entities/BaseCharacterSprite';
import { AmbientLifeSystem } from '../systems/AmbientLifeSystem';
import { PathfinderSystem } from '../systems/PathfinderSystem';
import { generateOfficePixelTextures } from '../textures/PixelArtFactory';

/**
 * Scene utama Gedung Kantor 3 Lantai 2D Pixel Art (Phaser 3 — Phase 6A).
 * - Lantai 1: 4 AI Utama + 6 NPC Software Engineering (10 penghuni awal)
 * - Lantai 2: 10 NPC Creative, Product, Data & Future Specialists
 * - Lantai 3: Rooftop Chill, Garden, Arcade & Cafe Lounge (lintas lantai via Tangga)
 */
export class OfficeScene extends Phaser.Scene {
  private activeFloor: FloorNumber = 1;
  private floorContainers = new Map<FloorNumber, Phaser.GameObjects.Container>();
  private floorToastContainer: Phaser.GameObjects.Container | null = null;
  private serverLeds: Phaser.GameObjects.Rectangle[] = [];
  private ledPhase = 0;

  private pathfinder!: PathfinderSystem;
  private ambientLife: AmbientLifeSystem | null = null;
  private characters = new Map<string, BaseCharacterSprite>();
  private characterFloors = new Map<string, FloorNumber>();
  private homeFloors = new Map<string, FloorNumber>();
  private realBusyAgents = new Set<string>();

  private unsubAgentBus: (() => void) | null = null;
  private unsubServerBus: (() => void) | null = null;
  private unsubZoomBus: (() => void) | null = null;
  private unsubAmbientBus: (() => void) | null = null;
  private unsubInteractBus: (() => void) | null = null;
  private unsubFloorBus: (() => void) | null = null;
  private unsubProfileBus: (() => void) | null = null;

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
    this.buildAllThreeFloors();
    this.setupServerLedBlink();

    this.isDestroyed = false;
    this.pathfinder = new PathfinderSystem();
    this.spawnAllOfficeResidents();

    this.ambientLife = new AmbientLifeSystem(
      this,
      this.pathfinder,
      this.characters,
      this.characterFloors,
      this.homeFloors,
      (agentId, nextFloor) => {
        const char = this.characters.get(agentId);
        char?.setFloorVisibility(nextFloor === this.activeFloor);
        this.emitFloorOccupancy();
      },
    );
    this.ambientLife.start();

    this.switchActiveFloor(1);
    this.setupCameraZoomAndPan();
    this.bindRealtimeBridge();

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
      this.unsubFloorBus?.();
      this.unsubFloorBus = null;
      this.unsubProfileBus?.();
      this.unsubProfileBus = null;
      this.realBusyAgents.clear();
      this.characters.clear();
      this.characterFloors.clear();
      this.homeFloors.clear();
      this.floorContainers.clear();
      this.floorToastContainer = null;
    };

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup);

    gameEventBus.emit('SCENE_READY', {
      cols: MAP_COLS,
      rows: MAP_ROWS,
    });
  }

  private buildAllThreeFloors(): void {
    this.serverLeds = [];

    for (const floor of [1, 2, 3] as FloorNumber[]) {
      const layer = this.add.container(0, 0).setDepth(0);
      const floorGrid = buildFloorGrid(floor);

      for (let r = 0; r < MAP_ROWS; r++) {
        const row = floorGrid[r];
        if (!row) continue;
        for (let c = 0; c < MAP_COLS; c++) {
          const tileKind = row[c] ?? 'wall';
          const img = this.add.image(
            c * TILE_SIZE + TILE_SIZE / 2,
            r * TILE_SIZE + TILE_SIZE / 2,
            `floor_${tileKind}`,
          );
          layer.add(img);
        }
      }

      for (const item of FLOOR_FURNITURE[floor]) {
        const furn = this.add.image(
          item.col * TILE_SIZE + TILE_SIZE / 2,
          item.row * TILE_SIZE + TILE_SIZE / 2,
          `furn_${item.kind}`,
        );
        if (item.kind === 'stairs_up' && floor < 3) {
          furn
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', (pointer: Phaser.Input.Pointer) => {
              pointer.event.stopPropagation();
              this.switchActiveFloor((floor + 1) as FloorNumber, true);
            });
        } else if (item.kind === 'stairs_down' && floor > 1) {
          furn
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', (pointer: Phaser.Input.Pointer) => {
              pointer.event.stopPropagation();
              this.switchActiveFloor((floor - 1) as FloorNumber, true);
            });
        }
        layer.add(furn);

        if (item.kind === 'server_rack') {
          const baseX = item.col * TILE_SIZE;
          const baseY = item.row * TILE_SIZE;
          const led1 = this.add.rectangle(baseX + 22, baseY + 7, 3, 3, 0x38bdf8);
          const led2 = this.add.rectangle(baseX + 22, baseY + 15, 3, 3, 0x10b981);
          layer.add([led1, led2]);
          if (floor === 1) {
            this.serverLeds.push(led1, led2);
          }
        }
      }

      for (const label of FLOOR_ROOM_LABELS[floor]) {
        const txt = this.add
          .text(
            label.col * TILE_SIZE,
            label.row * TILE_SIZE + TILE_SIZE / 2,
            label.title,
            {
              fontFamily:
                'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
              fontSize: '10px',
              fontStyle: 'bold',
              color: label.accent,
              backgroundColor: '#020617ee',
              padding: { x: 6, y: 2 },
            },
          )
          .setOrigin(0.5, 0.5)
          .setResolution(2);
        layer.add(txt);
      }

      // Tombol interaktif Naik / Turun Tangga langsung di dekat area tangga (col 25..26)
      this.addInWorldStairControls(layer, floor);

      layer.setVisible(floor === this.activeFloor);
      this.floorContainers.set(floor, layer);
    }
  }

  private addInWorldStairControls(
    layer: Phaser.GameObjects.Container,
    floor: FloorNumber,
  ): void {
    const centerX = 25.5 * TILE_SIZE + TILE_SIZE / 2;
    const makeStairBtn = (
      y: number,
      label: string,
      targetFloor: FloorNumber,
      borderHex: number,
      textColor: string,
    ) => {
      const btn = this.add.container(centerX, y);
      const bg = this.add
        .rectangle(0, 0, 52, 18, 0x0f172a, 0.94)
        .setStrokeStyle(1.2, borderHex, 0.95);
      const txt = this.add
        .text(0, 0, label, {
          fontFamily:
            'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          fontSize: '9px',
          fontStyle: 'bold',
          color: textColor,
        })
        .setOrigin(0.5, 0.5)
        .setResolution(2);

      btn.add([bg, txt]);
      btn.setSize(52, 18);
      btn.setInteractive({ useHandCursor: true });

      btn.on('pointerover', () => {
        bg.setFillStyle(0x1e293b, 1);
        btn.setScale(1.06);
      });
      btn.on('pointerout', () => {
        bg.setFillStyle(0x0f172a, 0.94);
        btn.setScale(1);
      });
      btn.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        pointer.event.stopPropagation();
        this.switchActiveFloor(targetFloor, true);
      });

      layer.add(btn);
    };

    if (floor === 1) {
      makeStairBtn(4.65 * TILE_SIZE, '⬆ L2', 2, 0x38bdf8, '#7dd3fc');
    } else if (floor === 2) {
      makeStairBtn(4.3 * TILE_SIZE, '⬆ L3', 3, 0x34d399, '#6ee7b7');
      makeStairBtn(5.15 * TILE_SIZE, '⬇ L1', 1, 0x38bdf8, '#7dd3fc');
    } else if (floor === 3) {
      makeStairBtn(4.65 * TILE_SIZE, '⬇ L2', 2, 0xf472b6, '#f9a8d4');
    }
  }

  private spawnAllOfficeResidents(): void {
    // 1. Spawn 4 Karakter AI Utama di Lantai 1
    for (const profile of DEFAULT_OFFICE_STAFF) {
      const zoneTiles = AGENT_ZONE_TILES[profile.id] ?? {
        lounge: { col: 3, row: 4 },
        meeting: { col: 12, row: 4 },
        desk: { col: 10, row: 12 },
        server_rack: { col: 24, row: 12 },
      };

      const charSprite = new BaseCharacterSprite(
        this,
        profile,
        zoneTiles.lounge,
      );
      this.characters.set(profile.id, charSprite);
      this.characterFloors.set(profile.id, 1);
      this.homeFloors.set(profile.id, 1);
    }

    // 2. Spawn 16 NPC (6 Engineering di Lantai 1 + 10 Creative/Divisi Lain di Lantai 2)
    for (const npc of OFFICE_NPC_ROSTER) {
      const spawnTile = { col: npc.deskTile.x, row: npc.deskTile.y };
      const charSprite = new BaseCharacterSprite(this, npc, spawnTile);
      this.characters.set(npc.id, charSprite);
      this.characterFloors.set(npc.id, npc.homeFloor);
      this.homeFloors.set(npc.id, npc.homeFloor);
    }
  }

  private switchActiveFloor(targetFloor: FloorNumber, animate = false): void {
    const prevFloor = this.activeFloor;
    this.activeFloor = targetFloor;

    for (const [floor, container] of this.floorContainers.entries()) {
      const isTarget = floor === targetFloor;
      container.setVisible(isTarget);
      if (isTarget) {
        this.tweens.killTweensOf(container);
        if (animate && prevFloor !== targetFloor) {
          const goingUp = targetFloor > prevFloor;
          container.setY(goingUp ? 16 : -16);
          container.setAlpha(0.45);
          this.tweens.add({
            targets: container,
            y: 0,
            alpha: 1,
            duration: 200,
            ease: 'Cubic.easeOut',
          });
        } else {
          container.setY(0);
          container.setAlpha(1);
        }
      }
    }

    for (const [id, char] of this.characters.entries()) {
      const f = this.characterFloors.get(id) ?? 1;
      char.setFloorVisibility(f === targetFloor);
    }

    if (animate && prevFloor !== targetFloor) {
      this.showFloorTransitionToast(targetFloor, targetFloor > prevFloor);
    }

    this.emitFloorOccupancy();
  }

  private showFloorTransitionToast(
    floor: FloorNumber,
    goingUp: boolean,
  ): void {
    if (this.isDestroyed || !this.sys?.isActive()) return;
    if (this.floorToastContainer) {
      this.tweens.killTweensOf(this.floorToastContainer);
      this.floorToastContainer.destroy();
      this.floorToastContainer = null;
    }

    const meta = FLOOR_METADATA[floor];
    const arrow = goingUp ? '⬆️' : '⬇️';
    const textLabel = `${arrow} ${meta.title}`;

    const toast = this.add
      .container(CANVAS_WIDTH / 2, 26)
      .setDepth(500)
      .setAlpha(0);

    const txt = this.add
      .text(0, 0, textLabel, {
        fontFamily:
          'ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0.5, 0.5)
      .setResolution(2);

    const padX = 14;
    const bgW = txt.width + padX * 2;
    const bg = this.add
      .rectangle(0, 0, bgW, 24, 0x020617, 0.92)
      .setStrokeStyle(1.2, Phaser.Display.Color.HexStringToColor(meta.accent).color, 0.9);

    toast.add([bg, txt]);
    this.floorToastContainer = toast;

    this.tweens.add({
      targets: toast,
      alpha: 1,
      y: 34,
      duration: 160,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (this.isDestroyed || !toast.active) return;
        this.tweens.add({
          targets: toast,
          alpha: 0,
          y: 26,
          delay: 950,
          duration: 260,
          ease: 'Cubic.easeIn',
          onComplete: () => {
            if (toast.active) toast.destroy();
            if (this.floorToastContainer === toast) {
              this.floorToastContainer = null;
            }
          },
        });
      },
    });
  }

  private emitFloorOccupancy(): void {
    const counts: Record<FloorNumber, number> = { 1: 0, 2: 0, 3: 0 };
    for (const f of this.characterFloors.values()) {
      counts[f] = (counts[f] ?? 0) + 1;
    }
    gameEventBus.emit('FLOOR_OCCUPANCY_SYNC', {
      activeFloor: this.activeFloor,
      counts,
    });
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
      if (cmd.action === 'RESET') applyZoom(1);
      else if (cmd.action === 'IN') applyZoom(cam.zoom + 0.25);
      else if (cmd.action === 'OUT') applyZoom(cam.zoom - 0.25);
      else if (cmd.action === 'DELTA' && typeof cmd.delta === 'number') {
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

      if (!isNowBusy && !wasBusy && !payload.bubbleText) {
        return;
      }

      // Jika 4 AI Utama sedang santai di L2/L3 saat ada tugas nyata, langsung panggil balik ke Lantai 1!
      const currentFloor = this.characterFloors.get(payload.agentId) ?? 1;
      if (isNowBusy && currentFloor !== 1) {
        this.characterFloors.set(payload.agentId, 1);
        char.teleportToTile(STAIRS_PORTAL_TILE);
        char.setFloorVisibility(this.activeFloor === 1);
        this.emitFloorOccupancy();
      }

      const zoneMap = AGENT_ZONE_TILES[payload.agentId];
      const targetTile = zoneMap?.[payload.zone];
      if (!targetTile) {
        char.applyVisualState(payload.state, payload.bubbleText);
        return;
      }

      const currentTile = char.getTileCoord();
      void this.pathfinder
        .findTilePath(currentTile, targetTile, 1)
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

    this.unsubFloorBus = gameEventBus.on('FLOOR_CHANGE_COMMAND', ({ floor }) => {
      if (this.isDestroyed || !this.sys?.isActive()) return;
      this.switchActiveFloor(floor, true);
    });

    this.unsubProfileBus = gameEventBus.on(
      'CHARACTER_PROFILE_UPDATED',
      ({ agentId, displayName, homeFloor }) => {
        if (this.isDestroyed || !this.sys?.isActive()) return;
        const char = this.characters.get(agentId);
        if (!char) return;
        char.updateDisplayName(displayName);
        const prevHome = this.homeFloors.get(agentId);
        this.homeFloors.set(agentId, homeFloor);
        if (
          prevHome !== homeFloor &&
          !this.realBusyAgents.has(agentId)
        ) {
          this.characterFloors.set(agentId, homeFloor);
          char.teleportToTile(STAIRS_PORTAL_TILE);
          char.setFloorVisibility(homeFloor === this.activeFloor);
          this.emitFloorOccupancy();
        }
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

  private setupServerLedBlink(): void {
    this.time.addEvent({
      delay: 650,
      loop: true,
      callback: () => {
        this.ledPhase = (this.ledPhase + 1) % 2;
        this.serverLeds.forEach((led, idx) => {
          if (led.active) {
            led.setAlpha((idx + this.ledPhase) % 2 === 0 ? 1 : 0.35);
          }
        });
      },
    });
  }
}
