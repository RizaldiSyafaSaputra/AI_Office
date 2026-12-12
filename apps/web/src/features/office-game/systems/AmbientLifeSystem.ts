import type * as Phaser from 'phaser';
import {
  MAX_CHARACTERS_PER_FLOOR,
  type FloorNumber,
} from '../config/npcRoster.config';
import { STAIRS_PORTAL_TILE } from '../config/officeMap.config';
import type { BaseCharacterSprite } from '../entities/BaseCharacterSprite';
import {
  AMBIENT_DIALOGUE_SCRIPTS,
  FLOOR_CHAT_SPOTS,
  FLOOR_WANDER_SPOTS,
  type AmbientDialogueScript,
} from './ambientScripts';
import type { PathfinderSystem } from './PathfinderSystem';

function pickRandom<T>(arr: readonly T[]): T | undefined {
  if (arr.length === 0) return undefined;
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Sistem kehidupan gedung 3 lantai otomatis (0 Token Gemini):
 * - Semua 4 AI Utama & 16 NPC memiliki aktivitas mandiri di lantainya masing-masing.
 * - Karakter L1 & L2 dapat naik-turun tangga secara acak ke Lantai 3 (Rooftop Chill)
 *   atau mengunjungi lantai lain dengan batas ketat maksimal 10 karakter per lantai.
 * - Durasi istirahat (6.5–9.5 dtk) & diskusi (3.5 dtk/giliran) dibuat lebih santai & hidup.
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
    private readonly characterFloors: Map<string, FloorNumber>,
    private readonly homeFloors: Map<string, FloorNumber>,
    private readonly onFloorChanged: (agentId: string, nextFloor: FloorNumber) => void,
  ) {}

  start(): void {
    if (this.destroyed) return;

    // Tick awal cepat (1.8 detik) agar langsung terlihat hidup di semua lantai
    this.scheduleOnce(1800, () => {
      if (this.enabled && !this.destroyed) {
        this.runAmbientTick();
        this.runAmbientTick();
      }
    });

    this.loopTimer = this.scene.time.addEvent({
      delay: 3600,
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

  setAgentRealTaskBusy(agentId: string, isBusy: boolean): void {
    if (isBusy) {
      this.realTaskBusy.add(agentId);
      this.ambientBusy.delete(agentId);
    } else {
      this.realTaskBusy.delete(agentId);
    }
  }

  countOnFloor(floor: FloorNumber): number {
    let count = 0;
    for (const f of this.characterFloors.values()) {
      if (f === floor) count += 1;
    }
    return count;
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

  private getAvailableIdleAgentsOnFloor(floor: FloorNumber): string[] {
    const ids: string[] = [];
    for (const [id, f] of this.characterFloors.entries()) {
      if (
        f === floor &&
        !this.realTaskBusy.has(id) &&
        !this.ambientBusy.has(id)
      ) {
        ids.push(id);
      }
    }
    return ids;
  }

  private runAmbientTick(): void {
    // Pilih lantai secara acak yang punya karakter idle
    const floors: FloorNumber[] = [1, 2, 3].sort(() => Math.random() - 0.5) as FloorNumber[];
    const chosenFloor = floors.find(
      (f) => this.getAvailableIdleAgentsOnFloor(f).length > 0,
    );
    if (!chosenFloor) return;

    const idleIds = this.getAvailableIdleAgentsOnFloor(chosenFloor);
    const roll = Math.random();

    // 1. Pindah lantai lewat Tangga (~30% peluang, jaga maks 10 karakter per lantai)
    if (roll < 0.3) {
      const moverId = pickRandom(idleIds);
      if (moverId) {
        const destFloor = this.pickDestinationFloor(moverId, chosenFloor);
        if (destFloor && this.countOnFloor(destFloor) < MAX_CHARACTERS_PER_FLOOR) {
          this.startCrossFloorTravel(moverId, chosenFloor, destFloor);
          return;
        }
      }
    }

    // 2. Diskusi Berpasangan (~38% peluang jika minimal 2 karakter idle di lantai ini)
    if (idleIds.length >= 2 && roll < 0.68) {
      const shuffled = [...idleIds].sort(() => Math.random() - 0.5);
      const a = shuffled[0];
      const b = shuffled[1];
      if (a && b) {
        this.startPairChat(a, b, chosenFloor);
        return;
      }
    }

    // 3. Jalan santai & istirahat agak lama di lantai saat ini
    const chosenId = pickRandom(idleIds);
    if (chosenId) {
      this.startSoloWander(chosenId, chosenFloor);
    }
  }

  private pickDestinationFloor(
    agentId: string,
    currentFloor: FloorNumber,
  ): FloorNumber | null {
    const home = this.homeFloors.get(agentId) ?? 1;

    if (currentFloor === 3) {
      // Dari Rooftop kembali ke lantai kerja asal (atau mampir ke lantai lain)
      return Math.random() < 0.78 ? home : home === 1 ? 2 : 1;
    }

    // Dari L1 atau L2: 75% naik ke L3 Rooftop Chill, 25% mampir antar L1 <-> L2
    if (Math.random() < 0.75) {
      return 3;
    }
    return currentFloor === 1 ? 2 : 1;
  }

  private startCrossFloorTravel(
    agentId: string,
    fromFloor: FloorNumber,
    toFloor: FloorNumber,
  ): void {
    const char = this.characters.get(agentId);
    if (!char) return;

    this.ambientBusy.add(agentId);
    const travelMsg =
      toFloor === 3
        ? 'Naik ke Rooftop Chill 🌿'
        : toFloor > fromFloor
          ? `Naik tangga ke L${toFloor} ⬆️`
          : `Turun tangga ke L${toFloor} ⬇️`;

    void this.pathfinder
      .findTilePath(char.getTileCoord(), STAIRS_PORTAL_TILE, fromFloor)
      .then((pathToStairs) => {
        if (this.destroyed || !this.enabled || this.realTaskBusy.has(agentId)) {
          this.ambientBusy.delete(agentId);
          return;
        }

        char.walkAlongPath(pathToStairs, 'IDLE', travelMsg, () => {
          if (
            this.destroyed ||
            !this.enabled ||
            this.realTaskBusy.has(agentId) ||
            this.countOnFloor(toFloor) >= MAX_CHARACTERS_PER_FLOOR
          ) {
            this.ambientBusy.delete(agentId);
            return;
          }

          // Pindah lantai!
          this.characterFloors.set(agentId, toFloor);
          char.teleportToTile(STAIRS_PORTAL_TILE);
          this.onFloorChanged(agentId, toFloor);

          // Jalan ke titik santai di lantai tujuan dan istirahat agak lama
          const destSpot = pickRandom(FLOOR_WANDER_SPOTS[toFloor]);
          if (!destSpot) {
            this.ambientBusy.delete(agentId);
            return;
          }

          void this.pathfinder
            .findTilePath(STAIRS_PORTAL_TILE, destSpot.tile, toFloor)
            .then((destPath) => {
              if (
                this.destroyed ||
                !this.enabled ||
                this.realTaskBusy.has(agentId)
              ) {
                this.ambientBusy.delete(agentId);
                return;
              }

              char.walkAlongPath(destPath, 'IDLE', destSpot.thought, () => {
                if (this.destroyed || this.realTaskBusy.has(agentId)) {
                  this.ambientBusy.delete(agentId);
                  return;
                }
                char.showAmbientBubble(`💭 ${destSpot.thought}`);
                const lingerMs = 7000 + Math.floor(Math.random() * 2600);
                this.scheduleOnce(lingerMs, () => {
                  if (!this.destroyed && !this.realTaskBusy.has(agentId)) {
                    char.clearAmbientBubble();
                  }
                  this.ambientBusy.delete(agentId);
                });
              });
            });
        });
      });
  }

  private startSoloWander(agentId: string, floor: FloorNumber): void {
    const char = this.characters.get(agentId);
    const spot = pickRandom(FLOOR_WANDER_SPOTS[floor]);
    if (!char || !spot) return;

    this.ambientBusy.add(agentId);

    void this.pathfinder
      .findTilePath(char.getTileCoord(), spot.tile, floor)
      .then((path) => {
        if (this.destroyed || !this.enabled || this.realTaskBusy.has(agentId)) {
          this.ambientBusy.delete(agentId);
          return;
        }

        char.walkAlongPath(path, 'IDLE', spot.thought, () => {
          if (this.destroyed || this.realTaskBusy.has(agentId)) {
            this.ambientBusy.delete(agentId);
            return;
          }

          char.showAmbientBubble(`💭 ${spot.thought}`);
          // Durasi istirahat / menikmati suasana dibuat lebih lama (6.5 - 9 detik)
          const lingerMs = 6500 + Math.floor(Math.random() * 2500);
          this.scheduleOnce(lingerMs, () => {
            if (!this.destroyed && !this.realTaskBusy.has(agentId)) {
              char.clearAmbientBubble();
            }
            this.ambientBusy.delete(agentId);
          });
        });
      });
  }

  private startPairChat(
    agentAId: string,
    agentBId: string,
    floor: FloorNumber,
  ): void {
    const charA = this.characters.get(agentAId);
    const charB = this.characters.get(agentBId);
    const spot = pickRandom(FLOOR_CHAT_SPOTS[floor]);
    if (!charA || !charB || !spot) return;

    const script = this.pickDialogueForPair(agentAId, agentBId, floor);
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

      charA.faceTowardsCol(spot.right.col);
      charB.faceTowardsCol(spot.left.col);

      // Durasi tiap giliran obrolan 3.5 detik (total ~11-15 detik agar terasa hidup!)
      const turnDurationMs = 3500;
      script.turns.forEach((turn, idx) => {
        this.scheduleOnce(idx * turnDurationMs + 300, () => {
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

      const totalDuration = script.turns.length * turnDurationMs + 2200;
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
      .findTilePath(charA.getTileCoord(), spot.left, floor)
      .then((pathA) => {
        if (this.destroyed || !this.enabled || this.realTaskBusy.has(agentAId)) {
          this.ambientBusy.delete(agentAId);
          return;
        }
        charA.walkAlongPath(pathA, 'IDLE', 'Ngobrol bentar...', onOneArrived);
      });

    void this.pathfinder
      .findTilePath(charB.getTileCoord(), spot.right, floor)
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
    floor: FloorNumber,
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

    const floorMatches = AMBIENT_DIALOGUE_SCRIPTS.filter(
      (s) => s.floorHint === floor,
    );
    if (floorMatches.length > 0 && Math.random() < 0.65) {
      return pickRandom(floorMatches);
    }

    const generic = AMBIENT_DIALOGUE_SCRIPTS.filter(
      (s) => !s.preferredPair && !s.floorHint,
    );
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
