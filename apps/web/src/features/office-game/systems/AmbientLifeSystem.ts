import type * as Phaser from 'phaser';
import type { BaseCharacterSprite } from '../entities/BaseCharacterSprite';
import {
  AMBIENT_CHAT_SPOTS,
  AMBIENT_DIALOGUE_SCRIPTS,
  AMBIENT_WANDER_SPOTS,
  type AmbientDialogueScript,
} from './ambientScripts';
import type { PathfinderSystem } from './PathfinderSystem';

function pickRandom<T>(arr: readonly T[]): T | undefined {
  if (arr.length === 0) return undefined;
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Sistem kehidupan kantor otomatis saat karakter berstatus IDLE (0 Token Gemini).
 * Menjalankan jalan santai di lorong/kantor dan diskusi berpasangan (watercooler chat),
 * serta langsung berhenti (auto-preempt) begitu ada tugas nyata masuk.
 */
export class AmbientLifeSystem {
  private readonly realTaskBusy = new Set<string>();
  private readonly ambientBusy = new Set<string>();
  private readonly activeTimers = new Set<Phaser.Time.TimerEvent>();
  private loopTimer: Phaser.Time.TimerEvent | null = null;
  private enabled = true;
  private destroyed = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly pathfinder: PathfinderSystem,
    private readonly characters: Map<string, BaseCharacterSprite>,
  ) {}

  start(): void {
    if (this.destroyed) return;

    // Tick pertama cepat (2.2 detik) supaya kantor langsung terasa hidup
    this.scheduleOnce(2200, () => {
      if (this.enabled && !this.destroyed) {
        this.runAmbientTick();
      }
    });

    this.loopTimer = this.scene.time.addEvent({
      delay: 5800,
      loop: true,
      callback: () => {
        if (this.enabled && !this.destroyed) {
          this.runAmbientTick();
        }
      },
    });
  }

  setEnabled(nextEnabled: boolean): void {
    this.enabled = nextEnabled;
    if (!nextEnabled) {
      this.ambientBusy.clear();
      for (const [id, char] of this.characters.entries()) {
        if (!this.realTaskBusy.has(id)) {
          char.clearAmbientBubble();
        }
      }
    }
  }

  /**
   * Dipanggil oleh OfficeScene setiap kali AGENT_STATE_SYNC datang.
   * Jika agent sedang mengerjakan tugas nyata (bukan IDLE), langsung preempt aktivitas ambient.
   */
  setAgentRealTaskBusy(agentId: string, isBusy: boolean): void {
    if (isBusy) {
      this.realTaskBusy.add(agentId);
      this.ambientBusy.delete(agentId);
    } else {
      this.realTaskBusy.delete(agentId);
    }
  }

  destroy(): void {
    this.destroyed = true;
    this.loopTimer?.remove(false);
    this.loopTimer = null;
    for (const t of this.activeTimers) {
      t.remove(false);
    }
    this.activeTimers.clear();
    this.ambientBusy.clear();
    this.realTaskBusy.clear();
  }

  private getAvailableIdleAgentIds(): string[] {
    const ids: string[] = [];
    for (const id of this.characters.keys()) {
      if (!this.realTaskBusy.has(id) && !this.ambientBusy.has(id)) {
        ids.push(id);
      }
    }
    return ids;
  }

  private runAmbientTick(): void {
    const idleIds = this.getAvailableIdleAgentIds();
    if (idleIds.length === 0) return;

    // 48% peluang diskusi berpasangan jika minimal 2 karakter sedang santai
    if (idleIds.length >= 2 && Math.random() < 0.48) {
      const shuffled = [...idleIds].sort(() => Math.random() - 0.5);
      const firstId = shuffled[0];
      const secondId = shuffled[1];
      if (firstId && secondId) {
        this.startPairChat(firstId, secondId);
        return;
      }
    }

    // Sisanya: 1 karakter berjalan santai ke titik menarik
    const chosenId = pickRandom(idleIds);
    if (chosenId) {
      this.startSoloWander(chosenId);
    }
  }

  private startSoloWander(agentId: string): void {
    const char = this.characters.get(agentId);
    const spot = pickRandom(AMBIENT_WANDER_SPOTS);
    if (!char || !spot) return;

    this.ambientBusy.add(agentId);

    void this.pathfinder
      .findTilePath(char.getTileCoord(), spot.tile)
      .then((path) => {
        if (
          this.destroyed ||
          !this.enabled ||
          this.realTaskBusy.has(agentId)
        ) {
          this.ambientBusy.delete(agentId);
          return;
        }

        char.walkAlongPath(path, 'IDLE', spot.thought, () => {
          if (this.destroyed || this.realTaskBusy.has(agentId)) {
            this.ambientBusy.delete(agentId);
            return;
          }

          char.showAmbientBubble(`💭 ${spot.thought}`);
          this.scheduleOnce(3400, () => {
            if (!this.destroyed && !this.realTaskBusy.has(agentId)) {
              char.clearAmbientBubble();
            }
            this.ambientBusy.delete(agentId);
          });
        });
      });
  }

  private startPairChat(agentAId: string, agentBId: string): void {
    const charA = this.characters.get(agentAId);
    const charB = this.characters.get(agentBId);
    const spot = pickRandom(AMBIENT_CHAT_SPOTS);
    if (!charA || !charB || !spot) return;

    const script = this.pickDialogueForPair(agentAId, agentBId);
    if (!script) return;

    this.ambientBusy.add(agentAId);
    this.ambientBusy.add(agentBId);

    let arrivedCount = 0;
    const onOneArrived = () => {
      arrivedCount += 1;
      if (arrivedCount < 2) return;

      if (
        this.destroyed ||
        !this.enabled ||
        this.realTaskBusy.has(agentAId) ||
        this.realTaskBusy.has(agentBId)
      ) {
        this.ambientBusy.delete(agentAId);
        this.ambientBusy.delete(agentBId);
        return;
      }

      // Saling berhadapan di koridor/lounge
      charA.faceTowardsCol(spot.right.col);
      charB.faceTowardsCol(spot.left.col);

      // Putar dialog bergantian 2-3 giliran
      script.turns.forEach((turn, idx) => {
        this.scheduleOnce(idx * 2500 + 250, () => {
          if (
            this.destroyed ||
            !this.enabled ||
            this.realTaskBusy.has(agentAId) ||
            this.realTaskBusy.has(agentBId)
          ) {
            return;
          }

          const speaker = turn.speaker === 0 ? charA : charB;
          const listener = turn.speaker === 0 ? charB : charA;
          listener.clearAmbientBubble();
          speaker.showAmbientBubble(`💬 ${turn.text}`);
        });
      });

      const totalDuration = script.turns.length * 2500 + 1800;
      this.scheduleOnce(totalDuration, () => {
        if (!this.destroyed) {
          if (!this.realTaskBusy.has(agentAId)) charA.clearAmbientBubble();
          if (!this.realTaskBusy.has(agentBId)) charB.clearAmbientBubble();
        }
        this.ambientBusy.delete(agentAId);
        this.ambientBusy.delete(agentBId);
      });
    };

    void this.pathfinder
      .findTilePath(charA.getTileCoord(), spot.left)
      .then((pathA) => {
        if (this.destroyed || !this.enabled || this.realTaskBusy.has(agentAId)) {
          this.ambientBusy.delete(agentAId);
          return;
        }
        charA.walkAlongPath(pathA, 'IDLE', 'Ngobrol bentar...', onOneArrived);
      });

    void this.pathfinder
      .findTilePath(charB.getTileCoord(), spot.right)
      .then((pathB) => {
        if (this.destroyed || !this.enabled || this.realTaskBusy.has(agentBId)) {
          this.ambientBusy.delete(agentBId);
          return;
        }
        charB.walkAlongPath(pathB, 'IDLE', 'Nyusul ngobrol...', onOneArrived);
      });
  }

  private pickDialogueForPair(
    idA: string,
    idB: string,
  ): AmbientDialogueScript | undefined {
    const exactMatch = AMBIENT_DIALOGUE_SCRIPTS.filter(
      (s) =>
        s.preferredPair &&
        ((s.preferredPair[0] === idA && s.preferredPair[1] === idB) ||
          (s.preferredPair[0] === idB && s.preferredPair[1] === idA)),
    );

    if (exactMatch.length > 0 && Math.random() < 0.7) {
      return pickRandom(exactMatch);
    }

    const generic = AMBIENT_DIALOGUE_SCRIPTS.filter((s) => !s.preferredPair);
    return pickRandom(generic) ?? AMBIENT_DIALOGUE_SCRIPTS[0];
  }

  private scheduleOnce(delayMs: number, fn: () => void): void {
    if (this.destroyed) return;
    const timer = this.scene.time.delayedCall(delayMs, () => {
      this.activeTimers.delete(timer);
      fn();
    });
    this.activeTimers.add(timer);
  }
}
