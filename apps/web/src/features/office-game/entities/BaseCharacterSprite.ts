import type { AgentProfile, AgentVisualState } from '@office/contracts';
import * as Phaser from 'phaser';
import { gameEventBus } from '../bridge/GameEventBus';
import { TILE_SIZE } from '../config/officeMap.config';
import type { TileCoord } from '../systems/PathfinderSystem';
import { ensureCharacterPixelTexture } from '../textures/PixelArtFactory';

const STATE_DOT_COLOR: Record<AgentVisualState, number> = {
  IDLE: 0x94a3b8,
  WALKING: 0x38bdf8,
  BRIEFING: 0x60a5fa,
  WORKING: 0x10b981,
  ERROR_FIXING: 0xf43f5e,
  CELEBRATING: 0xfacc15,
};

const STATE_ICON: Record<AgentVisualState, string> = {
  IDLE: '',
  WALKING: '🚶',
  BRIEFING: '📋',
  WORKING: '💻',
  ERROR_FIXING: '⚠️',
  CELEBRATING: '🎉',
};

/**
 * Kelas karakter pixel art reusable untuk setiap karyawan AI di Phaser 3.
 * Mendukung perpindahan mulus mengikuti jalur EasyStar.js, animasi kerja/celebrating,
 * speech bubble otomatis, dan klik interaksi (siap untuk Inspector Drawer di Phase 4C).
 */
export class BaseCharacterSprite {
  private readonly container: Phaser.GameObjects.Container;
  private readonly sprite: Phaser.GameObjects.Image;
  private readonly statusDot: Phaser.GameObjects.Arc;
  private readonly bubbleTextObj: Phaser.GameObjects.Text;

  private currentTile: TileCoord;
  private activeWalkTween: Phaser.Tweens.Tween | null = null;
  private activeIdleTween: Phaser.Tweens.Tween | null = null;
  private walkToken = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    public readonly profile: AgentProfile,
    spawnTile: TileCoord,
  ) {
    this.currentTile = { ...spawnTile };
    const startX = spawnTile.col * TILE_SIZE + TILE_SIZE / 2;
    const startY = spawnTile.row * TILE_SIZE + TILE_SIZE / 2;

    const texKey = ensureCharacterPixelTexture(
      scene,
      profile.id,
      profile.accentColor,
    );

    this.sprite = scene.add.image(0, -4, texKey).setOrigin(0.5, 0.5);

    const nameTag = scene.add
      .text(0, 15, profile.displayName, {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: '#020617f2',
        padding: { x: 5, y: 2 },
      })
      .setOrigin(0.5, 0.5)
      .setResolution(2);

    this.statusDot = scene.add.circle(
      nameTag.width / 2 + 5,
      15,
      3.5,
      STATE_DOT_COLOR.IDLE,
    );

    this.bubbleTextObj = scene.add
      .text(0, -28, '', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#f0f9ff',
        backgroundColor: '#0f172af5',
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0.5, 1)
      .setResolution(2)
      .setVisible(false);

    this.container = scene.add
      .container(startX, startY, [
        this.sprite,
        nameTag,
        this.statusDot,
        this.bubbleTextObj,
      ])
      .setDepth(30)
      .setSize(TILE_SIZE, TILE_SIZE)
      .setInteractive({ useHandCursor: true });

    this.container.on('pointerdown', () => {
      gameEventBus.emit('AGENT_CLICKED', { agentId: this.profile.id });
    });
  }

  getTileCoord(): TileCoord {
    return { ...this.currentTile };
  }

  faceTowardsCol(targetCol: number): void {
    if (!this.isAlive()) return;
    if (targetCol < this.currentTile.col) {
      this.sprite.setFlipX(true);
    } else if (targetCol > this.currentTile.col) {
      this.sprite.setFlipX(false);
    }
  }

  showAmbientBubble(text: string): void {
    if (!this.isAlive()) return;
    this.showBubble(text);
  }

  clearAmbientBubble(): void {
    if (!this.isAlive()) return;
    this.hideBubble();
  }

  /**
   * Menggerakkan karakter menyusuri jalur tile dari EasyStar.js secara bertahap,
   * lalu menerapkan state akhir (WORKING / BRIEFING / IDLE / CELEBRATING) saat tiba.
   */
  private isAlive(): boolean {
    return Boolean(
      this.scene?.sys?.isActive() &&
        this.container?.active &&
        this.bubbleTextObj?.active &&
        this.bubbleTextObj?.scene,
    );
  }

  walkAlongPath(
    path: TileCoord[],
    finalState: AgentVisualState,
    bubbleText?: string,
    onArrived?: () => void,
  ): void {
    if (!this.isAlive()) return;
    this.walkToken += 1;
    const myToken = this.walkToken;

    this.stopAllTweens();

    if (path.length === 0) {
      this.applyVisualState(finalState, bubbleText);
      onArrived?.();
      return;
    }

    this.statusDot.setFillStyle(STATE_DOT_COLOR.WALKING);
    this.showBubble(bubbleText ? `🚶 ${bubbleText}` : '🚶 Menuju lokasi...');

    const stepNext = (index: number) => {
      if (myToken !== this.walkToken || !this.isAlive()) return;
      const target = path[index];
      if (!target) {
        this.applyVisualState(finalState, bubbleText);
        onArrived?.();
        return;
      }

      const destX = target.col * TILE_SIZE + TILE_SIZE / 2;
      const destY = target.row * TILE_SIZE + TILE_SIZE / 2;

      // Flip ringan sesuai arah horizontal
      if (target.col < this.currentTile.col) {
        this.sprite.setFlipX(true);
      } else if (target.col > this.currentTile.col) {
        this.sprite.setFlipX(false);
      }

      this.currentTile = { ...target };
      this.container.setDepth(30 + target.row);

      this.activeWalkTween = this.scene.tweens.add({
        targets: this.container,
        x: destX,
        y: destY,
        duration: 115,
        ease: 'Linear',
        onStart: () => {
          this.sprite.setY(index % 2 === 0 ? -6 : -3);
        },
        onComplete: () => {
          this.sprite.setY(-4);
          stepNext(index + 1);
        },
      });
    };

    stepNext(0);
  }

  applyVisualState(state: AgentVisualState, bubbleText?: string): void {
    if (!this.isAlive()) return;
    this.stopIdleTween();
    this.sprite.setY(-4);
    this.statusDot.setFillStyle(STATE_DOT_COLOR[state]);

    const icon = STATE_ICON[state];
    if (bubbleText && bubbleText.trim().length > 0) {
      this.showBubble(`${icon ? `${icon} ` : ''}${bubbleText}`);
    } else if (state === 'IDLE') {
      this.hideBubble();
    } else if (icon) {
      this.showBubble(`${icon} ${state}`);
    }

    if (state === 'WORKING') {
      // Animasi mengetik halus
      this.activeIdleTween = this.scene.tweens.add({
        targets: this.sprite,
        y: -6,
        duration: 240,
        yoyo: true,
        repeat: -1,
      });
    } else if (state === 'CELEBRATING') {
      // Lompat kecil merayakan tugas selesai
      this.activeIdleTween = this.scene.tweens.add({
        targets: this.sprite,
        y: -11,
        duration: 200,
        yoyo: true,
        repeat: 4,
      });
    } else if (state === 'ERROR_FIXING') {
      this.activeIdleTween = this.scene.tweens.add({
        targets: this.sprite,
        alpha: 0.55,
        duration: 260,
        yoyo: true,
        repeat: -1,
      });
    } else {
      this.sprite.setAlpha(1);
    }
  }

  private showBubble(rawText: string): void {
    if (!this.isAlive()) return;
    const trimmed =
      rawText.length > 34 ? `${rawText.slice(0, 32)}..` : rawText;
    this.bubbleTextObj.setText(trimmed).setVisible(true);
  }

  private hideBubble(): void {
    if (!this.isAlive()) return;
    this.bubbleTextObj.setVisible(false);
  }

  private stopIdleTween(): void {
    if (this.activeIdleTween) {
      this.activeIdleTween.stop();
      this.activeIdleTween = null;
    }
    this.sprite.setAlpha(1);
  }

  private stopAllTweens(): void {
    if (this.activeWalkTween) {
      this.activeWalkTween.stop();
      this.activeWalkTween = null;
    }
    this.stopIdleTween();
  }
}
