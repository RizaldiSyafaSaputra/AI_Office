import type { AgentProfile, AgentVisualState } from '@office/contracts';
import * as Phaser from 'phaser';
import {
  gameEventBus,
  type BossInteractionType,
} from '../bridge/GameEventBus';
import { TILE_SIZE } from '../config/officeMap.config';
import type { TileCoord } from '../systems/PathfinderSystem';
import {
  ensureCharacterPixelTexture,
  type CharacterExpression,
} from '../textures/PixelArtFactory';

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
  private readonly nameTagObj: Phaser.GameObjects.Text;
  private readonly statusDot: Phaser.GameObjects.Arc;
  private readonly bubbleTextObj: Phaser.GameObjects.Text;
  private readonly actionBubble: Phaser.GameObjects.Container;

  private currentTile: TileCoord;
  private currentState: AgentVisualState = 'IDLE';
  private activeWalkTween: Phaser.Tweens.Tween | null = null;
  private activeIdleTween: Phaser.Tweens.Tween | null = null;
  private reactionResetTimer: Phaser.Time.TimerEvent | null = null;
  private actionMenuOpen = false;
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
      'normal',
    );
    // Pre-generate 3 varian ekspresi tambahan agar pergantian ekspresi instan
    ensureCharacterPixelTexture(scene, profile.id, profile.accentColor, 'happy');
    ensureCharacterPixelTexture(
      scene,
      profile.id,
      profile.accentColor,
      'nervous',
    );
    ensureCharacterPixelTexture(
      scene,
      profile.id,
      profile.accentColor,
      'focused',
    );

    this.sprite = scene.add.image(0, -4, texKey).setOrigin(0.5, 0.5);

    this.nameTagObj = scene.add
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
      this.nameTagObj.width / 2 + 5,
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

    this.actionBubble = this.buildFloatingActionBubble(scene);

    this.container = scene.add
      .container(startX, startY, [
        this.sprite,
        this.nameTagObj,
        this.statusDot,
        this.bubbleTextObj,
        this.actionBubble,
      ])
      .setDepth(30)
      .setSize(TILE_SIZE, TILE_SIZE)
      .setInteractive({ useHandCursor: true });

    this.container.on(
      'pointerdown',
      (
        _pointer: Phaser.Input.Pointer,
        _lx: number,
        _ly: number,
        event: Phaser.Types.Input.EventData,
      ) => {
        event.stopPropagation();
        this.toggleActionBubble();
      },
    );
  }

  private buildFloatingActionBubble(
    scene: Phaser.Scene,
  ): Phaser.GameObjects.Container {
    const bubbleW = 124;
    const bubbleH = 26;

    const bg = scene.add.graphics();
    bg.fillStyle(0x0f172a, 0.96);
    bg.lineStyle(1.5, 0x38bdf8, 0.9);
    bg.fillRoundedRect(-bubbleW / 2, -bubbleH, bubbleW, bubbleH, 8);
    bg.strokeRoundedRect(-bubbleW / 2, -bubbleH, bubbleW, bubbleH, 8);
    // Panah segitiga kecil di bawah bubble mengarah ke kepala karakter
    bg.fillStyle(0x0f172a, 0.96);
    bg.fillTriangle(-4, 0, 4, 0, 0, 5);

    const buttons: Array<{
      icon: string;
      action: BossInteractionType | 'info';
    }> = [
      { icon: '👏', action: 'praise' },
      { icon: '☕', action: 'coffee' },
      { icon: '👋', action: 'greet' },
      { icon: '😤', action: 'scold' },
      { icon: 'ℹ️', action: 'info' },
    ];

    const children: Phaser.GameObjects.GameObject[] = [bg];
    const spacing = 23;
    const startX = -((buttons.length - 1) * spacing) / 2;

    buttons.forEach((btn, idx) => {
      const bx = startX + idx * spacing;
      const by = -bubbleH / 2;

      const hitBg = scene.add
        .rectangle(bx, by, 20, 20, 0x1e293b, 0.75)
        .setInteractive({ useHandCursor: true });

      const iconText = scene.add
        .text(bx, by, btn.icon, { fontSize: '11px' })
        .setOrigin(0.5, 0.5)
        .setResolution(2);

      hitBg.on('pointerover', () => hitBg.setFillStyle(0x0284c7, 0.85));
      hitBg.on('pointerout', () => hitBg.setFillStyle(0x1e293b, 0.75));
      hitBg.on(
        'pointerdown',
        (
          _p: Phaser.Input.Pointer,
          _lx: number,
          _ly: number,
          event: Phaser.Types.Input.EventData,
        ) => {
          event.stopPropagation();
          this.closeActionBubble();
          if (btn.action === 'info') {
            gameEventBus.emit('AGENT_CLICKED', { agentId: this.profile.id });
          } else {
            gameEventBus.emit('BOSS_INTERACT_AGENT', {
              agentId: this.profile.id,
              action: btn.action,
            });
          }
        },
      );

      children.push(hitBg, iconText);
    });

    return scene.add
      .container(0, -26, children)
      .setVisible(false);
  }

  toggleActionBubble(): void {
    if (!this.isAlive()) return;
    if (this.actionMenuOpen) {
      this.closeActionBubble();
    } else {
      this.openActionBubble();
    }
  }

  openActionBubble(): void {
    if (!this.isAlive()) return;
    this.actionMenuOpen = true;
    this.bubbleTextObj.setVisible(false);
    this.actionBubble.setVisible(true);
    this.container.setDepth(95);
    this.scene.events.emit('CHARACTER_BUBBLE_OPENED', this.profile.id);
  }

  closeActionBubble(): void {
    if (!this.isAlive()) return;
    this.actionMenuOpen = false;
    this.actionBubble.setVisible(false);
    this.container.setDepth(30 + this.currentTile.row);
  }

  getTileCoord(): TileCoord {
    return { ...this.currentTile };
  }

  setFloorVisibility(visible: boolean): void {
    if (!this.isAlive()) return;
    if (!visible) {
      this.closeActionBubble();
    }
    this.container.setVisible(visible);
  }

  updateDisplayName(nextName: string): void {
    if (!this.isAlive()) return;
    const trimmed = nextName.trim() || this.profile.displayName;
    this.nameTagObj.setText(trimmed);
    this.statusDot.setX(this.nameTagObj.width / 2 + 5);
  }

  teleportToTile(tile: TileCoord): void {
    if (!this.isAlive()) return;
    this.walkToken += 1;
    this.stopAllTweens();
    this.currentTile = { ...tile };
    this.container.setPosition(
      tile.col * TILE_SIZE + TILE_SIZE / 2,
      tile.row * TILE_SIZE + TILE_SIZE / 2,
    );
    this.container.setDepth(30 + tile.row);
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

  setExpression(expression: CharacterExpression): void {
    if (!this.isAlive()) return;
    const key =
      expression === 'normal'
        ? `char_${this.profile.id}`
        : `char_${this.profile.id}_${expression}`;
    if (this.scene.textures.exists(key)) {
      this.sprite.setTexture(key);
    }
  }

  /**
   * Reaksi visual + ekspresi wajah + partikel emote melayang saat Boss berinteraksi.
   */
  reactToBossInteraction(action: BossInteractionType): string {
    if (!this.isAlive()) return '';

    const REACTION_MAP: Record<
      BossInteractionType,
      {
        expression: CharacterExpression;
        emotes: string[];
        replies: Record<string, string>;
        fallbackReply: string;
      }
    > = {
      praise: {
        expression: 'happy',
        emotes: ['❤️', '✨', '⭐'],
        replies: {
          manager: 'Makasih Boss! Tim makin solid!',
          researcher: 'Hehe makasih Boss! Docs siap rapi!',
          frontend: 'Yeay! UI makin kece nih Boss!',
          backend: 'Siap Boss! Server & kode makin ngebut!',
        },
        fallbackReply: 'Terima kasih banyak Boss! 😊',
      },
      scold: {
        expression: 'nervous',
        emotes: ['💦', '⚡', '💢'],
        replies: {
          manager: 'Maaf Boss! Langsung saya evaluasi tim!',
          researcher: 'Aduh maaf Boss, saya cek ulang docs!',
          frontend: 'Waduh siap Boss, langsung saya rapikan!',
          backend: 'Siap Boss! Langsung saya perbaiki bug-nya!',
        },
        fallbackReply: 'Siap Boss, langsung saya bereskan! 💦',
      },
      coffee: {
        expression: 'focused',
        emotes: ['☕', '⚡', '🔥'],
        replies: {
          manager: 'Mantap kopinya Boss! Sprint lancar!',
          researcher: 'Kopi + baca docs = kombinasi terbaik!',
          frontend: 'Asik kopi gratis! Ngoding makin ngebut!',
          backend: 'Energi penuh 100%! Siap gaspol Boss!',
        },
        fallbackReply: 'Makasih kopinya Boss! 🔥',
      },
      greet: {
        expression: 'happy',
        emotes: ['👋', '😊', '✨'],
        replies: {
          manager: 'Halo Boss! Ada proyek baru hari ini?',
          researcher: 'Halo Boss! Siap riset kapan saja!',
          frontend: 'Hai Boss! Siap bikin tampilan keren!',
          backend: 'Halo Boss! Semua sistem aman terkendali!',
        },
        fallbackReply: 'Halo Boss! 👋',
      },
    };

    const cfg = REACTION_MAP[action];
    const replyText = cfg.replies[this.profile.id] ?? cfg.fallbackReply;

    this.reactionResetTimer?.remove(false);
    this.setExpression(cfg.expression);
    this.showBubble(replyText);
    this.spawnFloatingEmotes(cfg.emotes);

    // Animasi fisik sesuai jenis interaksi
    if (action === 'scold') {
      this.scene.tweens.add({
        targets: this.sprite,
        x: 3,
        duration: 55,
        yoyo: true,
        repeat: 4,
        onComplete: () => {
          if (this.isAlive()) this.sprite.setX(0);
        },
      });
    } else if (action === 'praise' || action === 'greet') {
      this.scene.tweens.add({
        targets: this.sprite,
        y: -12,
        duration: 160,
        yoyo: true,
        repeat: action === 'praise' ? 2 : 1,
        onComplete: () => {
          if (this.isAlive()) this.sprite.setY(-4);
        },
      });
    } else if (action === 'coffee') {
      this.scene.tweens.add({
        targets: this.sprite,
        scaleX: 1.12,
        scaleY: 1.12,
        duration: 140,
        yoyo: true,
        repeat: 2,
        onComplete: () => {
          if (this.isAlive()) this.sprite.setScale(1);
        },
      });
    }

    this.reactionResetTimer = this.scene.time.delayedCall(3400, () => {
      if (!this.isAlive()) return;
      this.setExpression(this.expressionForState(this.currentState));
      if (this.currentState === 'IDLE') {
        this.hideBubble();
      }
    });

    return replyText;
  }

  private spawnFloatingEmotes(emotes: string[]): void {
    if (!this.isAlive()) return;

    emotes.forEach((emoji, idx) => {
      const startX = this.container.x + (idx - 1) * 11;
      const startY = this.container.y - 18;
      const particle = this.scene.add
        .text(startX, startY, emoji, {
          fontSize: '12px',
        })
        .setOrigin(0.5, 0.5)
        .setResolution(2)
        .setDepth(80);

      this.scene.tweens.add({
        targets: particle,
        y: startY - 26 - idx * 4,
        alpha: 0,
        duration: 1100 + idx * 180,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          particle.destroy();
        },
      });
    });
  }

  private expressionForState(state: AgentVisualState): CharacterExpression {
    if (state === 'WORKING') return 'focused';
    if (state === 'CELEBRATING') return 'happy';
    if (state === 'ERROR_FIXING') return 'nervous';
    return 'normal';
  }

  applyVisualState(state: AgentVisualState, bubbleText?: string): void {
    if (!this.isAlive()) return;
    this.currentState = state;
    this.stopIdleTween();
    this.sprite.setY(-4);
    this.setExpression(this.expressionForState(state));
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
    if (!this.isAlive() || this.actionMenuOpen) return;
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
