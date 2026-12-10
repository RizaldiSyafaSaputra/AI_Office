import {
  createCommandsRepository,
  createOfficeEventBroadcaster,
  createTasksRepository,
  type OfficeSupabaseClient,
  type TaskCommandRow,
} from '@office/database';
import { CreateTaskPayloadSchema } from '@office/contracts';

/**
 * Satu pintu pemroses seluruh perintah (baik dari Web Command Console maupun Telegram Bot).
 * Pada Phase 1 menangani antrean dasar & broadcast status; pada Phase 2-3 disambungkan penuh ke Git & 4 Agent AI.
 */
export class CommandDispatcher {
  private readonly commandsRepo;
  private readonly tasksRepo;
  private readonly broadcaster;

  constructor(client: OfficeSupabaseClient) {
    this.commandsRepo = createCommandsRepository(client);
    this.tasksRepo = createTasksRepository(client);
    this.broadcaster = createOfficeEventBroadcaster(client);
  }

  async processPendingQueue(): Promise<void> {
    const pending = await this.commandsRepo.listPendingCommands(5);
    for (const cmd of pending) {
      await this.handleSingleCommand(cmd.id);
    }
  }

  async handleSingleCommand(commandId: string): Promise<void> {
    const claimed = await this.commandsRepo.claimCommand(commandId);
    if (!claimed) return; // Sudah diproses secara idempotent

    try {
      await this.dispatchClaimed(claimed);
      await this.commandsRepo.markCommandExecuted(claimed.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[CommandDispatcher] Gagal memproses ${claimed.id}:`, msg);
      await this.commandsRepo.markCommandFailed(claimed.id, msg);
    }
  }

  private async dispatchClaimed(cmd: TaskCommandRow): Promise<void> {
    console.log(
      `[CommandDispatcher] Menjalankan ${cmd.command_type} dari channel '${cmd.source_channel}'`,
    );

    if (cmd.command_type === 'CREATE_TASK') {
      const payload = CreateTaskPayloadSchema.parse(cmd.payload);
      const task = await this.tasksRepo.createTask({
        projectId: cmd.project_id,
        originChannel: cmd.source_channel,
        prompt: payload.prompt,
        telegramChatId: payload.telegramChatId ?? null,
        telegramMessageId: payload.telegramMessageId ?? null,
      });

      await this.broadcaster.broadcast({
        type: 'AGENT_STATE_CHANGED',
        taskId: task.id,
        agentId: 'manager',
        state: 'WORKING',
        targetZone: 'desk',
        bubbleText: `Menerima tugas baru dari ${cmd.source_channel.toUpperCase()}...`,
        timestamp: new Date().toISOString(),
      });

      await this.broadcaster.broadcast({
        type: 'TASK_STATUS_CHANGED',
        taskId: task.id,
        projectId: cmd.project_id,
        status: 'PLANNING',
        summary: `Tiket dibuat: "${payload.prompt.slice(0, 80)}"`,
        timestamp: new Date().toISOString(),
      });
    } else if (cmd.task_id && cmd.command_type === 'CANCEL_TASK') {
      await this.tasksRepo.updateTaskStatus({
        taskId: cmd.task_id,
        status: 'CANCELLED',
      });

      await this.broadcaster.broadcast({
        type: 'AGENT_STATE_CHANGED',
        taskId: cmd.task_id,
        agentId: 'manager',
        state: 'IDLE',
        targetZone: 'lounge',
        bubbleText: 'Tugas dibatalkan oleh Boss.',
        timestamp: new Date().toISOString(),
      });
    }
  }
}
