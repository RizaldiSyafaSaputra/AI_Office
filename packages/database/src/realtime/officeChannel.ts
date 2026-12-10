import {
  OFFICE_PRESENCE_CHANNEL,
  OFFICE_REALTIME_CHANNEL,
  OfficeRealtimeEventSchema,
  WORKER_PRESENCE_KEY,
  type OfficeRealtimeEvent,
  type WorkerPresencePayload,
} from '@office/contracts';
import type { RealtimeChannel } from '@supabase/supabase-js';
import type { OfficeSupabaseClient } from '../clients/browser.client';

/**
 * Helper terpusat untuk memancarkan & mendengarkan event animasi Kantor 2D
 * serta status Online/Offline Local Worker via Supabase Presence.
 */
export function createOfficeEventBroadcaster(client: OfficeSupabaseClient) {
  const channel: RealtimeChannel = client.channel(OFFICE_REALTIME_CHANNEL, {
    config: { broadcast: { self: true } },
  });

  let subscribed = false;

  async function ensureSubscribed(): Promise<void> {
    if (subscribed) return;
    await new Promise<void>((resolve) => {
      channel.subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          subscribed = true;
          resolve();
        }
      });
    });
  }

  return {
    async broadcast(event: OfficeRealtimeEvent): Promise<void> {
      const validated = OfficeRealtimeEventSchema.parse(event);
      await ensureSubscribed();
      await channel.send({
        type: 'broadcast',
        event: 'office_event',
        payload: validated,
      });
    },
    async close(): Promise<void> {
      await client.removeChannel(channel);
      subscribed = false;
    },
  };
}

export function subscribeToOfficeEvents(
  client: OfficeSupabaseClient,
  onEvent: (event: OfficeRealtimeEvent) => void,
): () => void {
  const channel = client
    .channel(OFFICE_REALTIME_CHANNEL)
    .on('broadcast', { event: 'office_event' }, ({ payload }) => {
      const parsed = OfficeRealtimeEventSchema.safeParse(payload);
      if (parsed.success) {
        onEvent(parsed.data);
      }
    })
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}

export function registerWorkerPresence(
  client: OfficeSupabaseClient,
  presencePayload: WorkerPresencePayload,
): () => void {
  const channel = client.channel(OFFICE_PRESENCE_CHANNEL, {
    config: { presence: { key: WORKER_PRESENCE_KEY } },
  });

  channel.subscribe(async (status) => {
    if (status === 'SUBSCRIBED') {
      await channel.track(presencePayload);
    }
  });

  return () => {
    void client.removeChannel(channel);
  };
}

export function subscribeWorkerPresence(
  client: OfficeSupabaseClient,
  onPresenceChange: (workers: WorkerPresencePayload[]) => void,
): () => void {
  const channel = client.channel(OFFICE_PRESENCE_CHANNEL);

  channel
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState<WorkerPresencePayload>();
      const workers = Object.values(state).flat();
      onPresenceChange(workers);
    })
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
