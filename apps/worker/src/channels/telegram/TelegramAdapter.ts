import {
  createCommandsRepository,
  createProjectsRepository,
  createTasksRepository,
  type OfficeSupabaseClient,
} from '@office/database';
import { Bot, type InlineKeyboard } from 'grammy';
import { CommandDispatcher } from '../../application/CommandDispatcher';
import type {
  ChannelNotificationPayload,
  ICommandChannel,
  INotifier,
} from '../channel.interface';
import { escapeHtml, formatTaskNotificationHtml } from './formatters';
import {
  buildBranchDecisionKeyboard,
  buildPlanApprovalKeyboard,
  buildProjectPickerKeyboard,
} from './keyboards';

export interface TelegramAdapterConfig {
  botToken: string;
  allowedUserId: number;
}

/**
 * Adapter Bot Telegram (grammY) dengan keamanan Single-Owner Whitelist
 * dan sinkronisasi penuh 2 arah dengan Web Command Console.
 */
export class TelegramAdapter implements ICommandChannel, INotifier {
  public readonly channelName = 'telegram' as const;
  private readonly bot: Bot;
  private readonly projectsRepo;
  private readonly commandsRepo;
  private readonly tasksRepo;

  private activeProjectId: string | null = null;
  private awaitingRevisionTaskId: string | null = null;

  constructor(
    client: OfficeSupabaseClient,
    private readonly dispatcher: CommandDispatcher,
    private readonly config: TelegramAdapterConfig,
  ) {
    this.bot = new Bot(config.botToken);
    this.projectsRepo = createProjectsRepository(client);
    this.commandsRepo = createCommandsRepository(client);
    this.tasksRepo = createTasksRepository(client);

    this.registerMiddlewaresAndHandlers();
  }

  async start(): Promise<void> {
    // Validasi token terlebih dahulu agar tidak menjatuhkan proses Worker jika 401 Unauthorized
    const me = await this.bot.api.getMe();

    const projects = await this.projectsRepo.listActiveProjects();
    if (projects[0]) {
      this.activeProjectId = projects[0].id;
    }

    this.bot.catch((err) => {
      console.error('[TelegramAdapter] Error runtime bot:', err.message);
    });

    void this.bot
      .start({
        onStart: (botInfo) => {
          console.log(
            `[TelegramAdapter] 🟢 Bot @${botInfo.username} (ID: ${me.id}) aktif — Dikunci ke Owner ID: ${this.config.allowedUserId}`,
          );
        },
      })
      .catch((err) => {
        console.error(
          '[TelegramAdapter] Polling Telegram berhenti:',
          err instanceof Error ? err.message : String(err),
        );
      });
  }

  async stop(): Promise<void> {
    await this.bot.stop();
  }

  async notifyTaskUpdate(payload: ChannelNotificationPayload): Promise<void> {
    const html = formatTaskNotificationHtml(payload);
    const chatId = payload.task.telegram_chat_id ?? this.config.allowedUserId;

    let keyboard: InlineKeyboard | undefined;
    if (payload.task.status === 'WAITING_APPROVAL') {
      keyboard = buildPlanApprovalKeyboard(payload.task.id);
    } else if (payload.task.status === 'REVIEW_READY') {
      keyboard = buildBranchDecisionKeyboard(payload.task.id);
    }

    if (payload.task.telegram_message_id && payload.task.telegram_chat_id) {
      try {
        await this.bot.api.editMessageText(
          payload.task.telegram_chat_id,
          payload.task.telegram_message_id,
          html,
          {
            parse_mode: 'HTML',
            reply_markup: keyboard,
          },
        );
        return;
      } catch {
        // Fallback kirim pesan baru jika pesan lama tidak berubah atau terlalu lama
      }
    }

    const sent = await this.bot.api.sendMessage(chatId, html, {
      parse_mode: 'HTML',
      reply_markup: keyboard,
    });

    await this.tasksRepo.linkTelegramMessage(
      payload.task.id,
      chatId,
      sent.message_id,
    );
  }

  private registerMiddlewaresAndHandlers(): void {
    // 1. Guard Keamanan: Abaikan siapa pun selain Owner ID!
    this.bot.use(async (ctx, next) => {
      if (ctx.from?.id !== this.config.allowedUserId) {
        return;
      }
      await next();
    });

    // 2. /start & /help
    this.bot.command(['start', 'help'], async (ctx) => {
      const projects = await this.projectsRepo.listActiveProjects();
      if (!this.activeProjectId && projects[0]) {
        this.activeProjectId = projects[0].id;
      }
      const active = projects.find((p) => p.id === this.activeProjectId);

      await ctx.reply(
        [
          '🏢 <b>Selamat datang di AI Pixel Office!</b>',
          'Aria (Manager) dan 3 Spesialis siap menerima tugas.',
          '',
          `📁 <b>Project Aktif:</b> ${escapeHtml(active?.name ?? 'Belum dipilih')}`,
          '',
          '<b>Perintah Cepat:</b>',
          '• /projects — Pilih folder project aktif',
          '• /task &lt;instruksi&gt; — Kirim tugas baru (atau langsung ketik chat biasa)',
          '• /status — Cek status tugas yang sedang berjalan',
          '• /cancel — Batalkan tugas aktif',
        ].join('\n'),
        { parse_mode: 'HTML' },
      );
    });

    // 3. /projects
    this.bot.command('projects', async (ctx) => {
      const projects = await this.projectsRepo.listActiveProjects();
      if (projects.length === 0) {
        await ctx.reply('Belum ada project terdaftar di database Supabase.');
        return;
      }

      if (!this.activeProjectId && projects[0]) {
        this.activeProjectId = projects[0].id;
      }

      await ctx.reply('📁 <b>Pilih Project Workspace Aktif:</b>', {
        parse_mode: 'HTML',
        reply_markup: buildProjectPickerKeyboard(
          projects,
          this.activeProjectId,
        ),
      });
    });

    // 4. /status
    this.bot.command('status', async (ctx) => {
      const activeTask = await this.tasksRepo.getLatestActiveTask(
        this.activeProjectId ?? undefined,
      );
      if (!activeTask) {
        await ctx.reply(
          '✨ Tidak ada tugas yang sedang berjalan. Kantor sedang santai di Lounge.',
        );
        return;
      }
      const project = await this.projectsRepo.getProjectById(
        activeTask.project_id,
      );
      const steps = await this.tasksRepo.listTaskSteps(activeTask.id);
      if (project) {
        await ctx.reply(
          formatTaskNotificationHtml({
            task: activeTask,
            project,
            steps,
            headline: '📊 Status Tugas Aktif Saat Ini',
          }),
          { parse_mode: 'HTML' },
        );
      }
    });

    // 5. /cancel
    this.bot.command('cancel', async (ctx) => {
      const activeTask = await this.tasksRepo.getLatestActiveTask(
        this.activeProjectId ?? undefined,
      );
      if (!activeTask) {
        await ctx.reply('Tidak ada tugas aktif yang perlu dibatalkan.');
        return;
      }
      const cmd = await this.commandsRepo.enqueueCommand({
        projectId: activeTask.project_id,
        taskId: activeTask.id,
        sourceChannel: 'telegram',
        commandType: 'CANCEL_TASK',
        payload: {},
      });
      void this.dispatcher.handleSingleCommand(cmd.id);
    });

    // 6. /task <instruksi>
    this.bot.command('task', async (ctx) => {
      const prompt = ctx.match.trim();
      if (!prompt) {
        await ctx.reply(
          'Gunakan format: <code>/task Tambahkan filter tanggal di halaman laporan</code>\nAtau langsung ketik instruksi Anda.',
          { parse_mode: 'HTML' },
        );
        return;
      }
      await this.submitNewTaskFromTelegram(ctx.chat.id, prompt);
    });

    // 7. Callback Tombol Inline
    this.bot.on('callback_query:data', async (ctx) => {
      const data = ctx.callbackQuery.data;
      const sepIdx = data.indexOf(':');
      if (sepIdx === -1) return;

      const action = data.slice(0, sepIdx);
      const targetId = data.slice(sepIdx + 1);

      if (action === 'proj') {
        const project = await this.projectsRepo.getProjectById(targetId);
        if (!project) {
          await ctx.answerCallbackQuery({ text: 'Project tidak ditemukan.' });
          return;
        }
        this.activeProjectId = project.id;
        const projects = await this.projectsRepo.listActiveProjects();
        await ctx.editMessageText(
          `🟢 <b>Project Aktif:</b> ${escapeHtml(project.name)}\n<code>${escapeHtml(project.local_path)}</code>`,
          {
            parse_mode: 'HTML',
            reply_markup: buildProjectPickerKeyboard(
              projects,
              this.activeProjectId,
            ),
          },
        );
        await ctx.answerCallbackQuery({
          text: `Project aktif: ${project.name}`,
        });
        return;
      }

      const task = await this.tasksRepo.getTaskById(targetId);
      if (!task) {
        await ctx.answerCallbackQuery({ text: 'Task tidak ditemukan.' });
        return;
      }

      if (action === 'revise') {
        this.awaitingRevisionTaskId = task.id;
        await ctx.answerCallbackQuery({ text: 'Silakan ketik catatan revisi' });
        await ctx.reply(
          '✏️ <b>Ketik catatan revisi rencana kerja Anda di pesan berikutnya:</b>',
          { parse_mode: 'HTML' },
        );
        return;
      }

      const mapAction = {
        approve: 'APPROVE_PLAN',
        merge: 'MERGE_BRANCH',
        rollback: 'ROLLBACK_BRANCH',
        cancel: 'CANCEL_TASK',
      } as const;

      const commandType = mapAction[action as keyof typeof mapAction];
      if (!commandType) return;

      await ctx.answerCallbackQuery({ text: `Memproses ${commandType}...` });
      const cmd = await this.commandsRepo.enqueueCommand({
        projectId: task.project_id,
        taskId: task.id,
        sourceChannel: 'telegram',
        commandType,
        payload: {},
      });
      void this.dispatcher.handleSingleCommand(cmd.id);
    });

    // 8. Chat Teks Langsung (Untuk Revisi Plan ATAU Kirim Tugas Cepat)
    this.bot.on('message:text', async (ctx) => {
      const text = ctx.message.text.trim();
      if (!text || text.startsWith('/')) return;

      if (this.awaitingRevisionTaskId) {
        const taskId = this.awaitingRevisionTaskId;
        this.awaitingRevisionTaskId = null;

        const task = await this.tasksRepo.getTaskById(taskId);
        if (task) {
          const cmd = await this.commandsRepo.enqueueCommand({
            projectId: task.project_id,
            taskId: task.id,
            sourceChannel: 'telegram',
            commandType: 'REVISE_PLAN',
            payload: { feedback: text },
          });
          void this.dispatcher.handleSingleCommand(cmd.id);
          return;
        }
      }

      await this.submitNewTaskFromTelegram(ctx.chat.id, text);
    });
  }

  private async submitNewTaskFromTelegram(
    chatId: number,
    prompt: string,
  ): Promise<void> {
    if (!this.activeProjectId) {
      const projects = await this.projectsRepo.listActiveProjects();
      if (!projects[0]) {
        await this.bot.api.sendMessage(
          chatId,
          '⚠️ Belum ada project terdaftar di Supabase.',
        );
        return;
      }
      this.activeProjectId = projects[0].id;
    }

    const ack = await this.bot.api.sendMessage(
      chatId,
      '⏳ <i>Aria sedang memindai Repo-Map &amp; menyusun Rencana Kerja...</i>',
      { parse_mode: 'HTML' },
    );

    const cmd = await this.commandsRepo.enqueueCommand({
      projectId: this.activeProjectId,
      sourceChannel: 'telegram',
      commandType: 'CREATE_TASK',
      payload: {
        prompt,
        telegramChatId: chatId,
        telegramMessageId: ack.message_id,
      },
    });
    void this.dispatcher.handleSingleCommand(cmd.id);
  }
}
