import type {
  AgentVisualState,
  OfficeZoneTarget,
  TaskStatus,
} from '@office/contracts';
import {
  createOfficeEventBroadcaster,
  type OfficeSupabaseClient,
} from '@office/database';
import type {
  ChannelNotificationPayload,
  INotifier,
} from '../channels/channel.interface';

/**
 * Pusat penyiaran lintas-channel (Supabase Realtime 2D Office + Telegram / Channel Notifiers).
 * Menjamin apa pun yang terjadi di Worker langsung tampil serentak di Web dan HP Boss.
 */
export class NotificationHub {
  private readonly broadcaster;
  private readonly notifiers: INotifier[] = [];

  constructor(client: OfficeSupabaseClient) {
    this.broadcaster = createOfficeEventBroadcaster(client);
  }

  registerNotifier(notifier: INotifier): void {
    this.notifiers.push(notifier);
  }

  async emitAgentVisualState(params: {
    taskId: string | null;
    agentId: string;
    state: AgentVisualState;
    targetZone: OfficeZoneTarget;
    bubbleText?: string;
  }): Promise<void> {
    await this.broadcaster.broadcast({
      type: 'AGENT_STATE_CHANGED',
      taskId: params.taskId,
      agentId: params.agentId,
      state: params.state,
      targetZone: params.targetZone,
      bubbleText: params.bubbleText,
      timestamp: new Date().toISOString(),
    });
  }

  async emitTaskStatusChanged(params: {
    taskId: string;
    projectId: string;
    status: TaskStatus;
    summary?: string;
  }): Promise<void> {
    await this.broadcaster.broadcast({
      type: 'TASK_STATUS_CHANGED',
      taskId: params.taskId,
      projectId: params.projectId,
      status: params.status,
      summary: params.summary,
      timestamp: new Date().toISOString(),
    });
  }

  async emitTokenUpdated(params: {
    taskId: string;
    agentId: string;
    inputTokens: number;
    outputTokens: number;
    cachedTokens?: number;
  }): Promise<void> {
    await this.broadcaster.broadcast({
      type: 'TOKEN_UPDATED',
      taskId: params.taskId,
      agentId: params.agentId,
      inputTokens: params.inputTokens,
      outputTokens: params.outputTokens,
      cachedTokens: params.cachedTokens ?? 0,
      timestamp: new Date().toISOString(),
    });
  }

  async notifyAllChannels(payload: ChannelNotificationPayload): Promise<void> {
    await this.emitTaskStatusChanged({
      taskId: payload.task.id,
      projectId: payload.project.id,
      status: payload.task.status,
      summary: payload.headline,
    });

    for (const notifier of this.notifiers) {
      try {
        await notifier.notifyTaskUpdate(payload);
      } catch (err) {
        console.error('[NotificationHub] Gagal mengirim ke salah satu notifier:', err);
      }
    }
  }

  async close(): Promise<void> {
    await this.broadcaster.close();
  }
}
