import type {
  AgentVisualState,
  OfficeRealtimeEvent,
  OfficeZoneTarget,
  TaskStatus,
} from '@office/contracts';
import type { FloorNumber } from '../config/npcRoster.config';

export type BossInteractionType = 'praise' | 'scold' | 'coffee' | 'greet';

export type GameBusEventMap = {
  AGENT_STATE_SYNC: {
    agentId: string;
    state: AgentVisualState;
    zone: OfficeZoneTarget;
    bubbleText?: string;
  };
  DEMO_FEED_EVENT: OfficeRealtimeEvent;
  SERVER_STATUS_SYNC: {
    status: TaskStatus | 'IDLE';
  };
  AGENT_CLICKED: {
    agentId: string;
  };
  BOSS_INTERACT_AGENT: {
    agentId: string;
    action: BossInteractionType;
  };
  CAMERA_ZOOM_COMMAND: {
    action: 'IN' | 'OUT' | 'RESET' | 'DELTA';
    delta?: number;
  };
  CAMERA_ZOOM_CHANGED: {
    zoom: number;
  };
  AMBIENT_LIFE_TOGGLE: {
    enabled: boolean;
  };
  FLOOR_CHANGE_COMMAND: {
    floor: FloorNumber;
  };
  FLOOR_OCCUPANCY_SYNC: {
    activeFloor: FloorNumber;
    counts: Record<FloorNumber, number>;
  };
  CHARACTER_PROFILE_UPDATED: {
    agentId: string;
    displayName: string;
    homeFloor: FloorNumber;
  };
  SCENE_READY: {
    cols: number;
    rows: number;
  };
};

type Listener<T> = (payload: T) => void;

/**
 * Event Bus ringan penghubung React <-> Phaser 3 agar engine game 100% terpisah dari React tree.
 */
class OfficeGameEventBus {
  private readonly listeners = new Map<
    keyof GameBusEventMap,
    Set<Listener<unknown>>
  >();

  on<K extends keyof GameBusEventMap>(
    event: K,
    cb: Listener<GameBusEventMap[K]>,
  ): () => void {
    let bucket = this.listeners.get(event);
    if (!bucket) {
      bucket = new Set();
      this.listeners.set(event, bucket);
    }
    bucket.add(cb as Listener<unknown>);
    return () => {
      bucket?.delete(cb as Listener<unknown>);
    };
  }

  emit<K extends keyof GameBusEventMap>(
    event: K,
    payload: GameBusEventMap[K],
  ): void {
    const bucket = this.listeners.get(event);
    if (!bucket) return;
    for (const cb of bucket) {
      cb(payload);
    }
  }
}

export const gameEventBus = new OfficeGameEventBus();
