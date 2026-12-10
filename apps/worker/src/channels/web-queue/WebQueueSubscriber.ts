import type { OfficeSupabaseClient } from '@office/database';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { CommandDispatcher } from '../../application/CommandDispatcher';
import type { ICommandChannel } from '../channel.interface';

/**
 * Mendengarkan perintah baru dari Web Command Console (maupun antrean Supabase) secara real-time
 * tanpa memerlukan port-forwarding atau ngrok di laptop.
 */
export class WebQueueSubscriber implements ICommandChannel {
  public readonly channelName = 'web' as const;
  private channel: RealtimeChannel | null = null;

  constructor(
    private readonly client: OfficeSupabaseClient,
    private readonly dispatcher: CommandDispatcher,
  ) {}

  async start(): Promise<void> {
    // Sapu antrean PENDING yang mungkin masuk saat laptop sempat offline
    await this.dispatcher.processPendingQueue();

    this.channel = this.client
      .channel('worker:task_commands_listener')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'task_commands',
        },
        (payload) => {
          const newId = (payload.new as { id?: string } | undefined)?.id;
          if (newId) {
            void this.dispatcher.handleSingleCommand(newId);
          }
        },
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log(
            '[WebQueueSubscriber] Mendengarkan perintah real-time dari Web Command Console.',
          );
        }
      });
  }

  async stop(): Promise<void> {
    if (this.channel) {
      await this.client.removeChannel(this.channel);
      this.channel = null;
    }
  }
}
