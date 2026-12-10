export const OFFICE_REALTIME_CHANNEL = 'office:events' as const;
export const OFFICE_PRESENCE_CHANNEL = 'office:presence' as const;
export const WORKER_PRESENCE_KEY = 'local-worker' as const;

export const DEFAULT_MAX_TOKENS_PER_TASK = 150_000;
export const DEFAULT_MAX_AGENT_STEPS = 8;

export const OFFICE_ZONES = {
  lounge: { label: 'Lounge & Coffee Area', tile: { x: 4, y: 4 } },
  meeting: { label: 'Meeting Room', tile: { x: 12, y: 4 } },
  desk: { label: 'Personal Workstation', tile: { x: 0, y: 0 } },
  server_rack: { label: 'Build & Server Corner', tile: { x: 18, y: 11 } },
} as const;

export type OfficeZoneId = keyof typeof OFFICE_ZONES;
