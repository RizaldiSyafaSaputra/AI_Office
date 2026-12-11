import { McpManager } from '@office/ai-core';
import {
  createOfficeAdminClient,
  registerWorkerPresence,
} from '@office/database';
import { CommandDispatcher } from './application/CommandDispatcher';
import { NotificationHub } from './application/NotificationHub';
import { TelegramAdapter } from './channels/telegram/TelegramAdapter';
import { WebQueueSubscriber } from './channels/web-queue/WebQueueSubscriber';
import { loadWorkerEnv } from './config/env';
import { ACTIVE_OFFICE_STAFF } from './config/staff.registry';

async function bootstrap(): Promise<void> {
  console.log('====================================================');
  console.log(' 🏢 AI PIXEL OFFICE — LOCAL AGENT WORKER (PHASE 3C)');
  console.log('====================================================');
  console.log(
    `Tim Aktif (${ACTIVE_OFFICE_STAFF.length} Agent): ${ACTIVE_OFFICE_STAFF.map((a) => `${a.avatarEmoji} ${a.displayName} (${a.id})`).join(', ')}`,
  );

  const envResult = loadWorkerEnv();
  if (!envResult.ok) {
    console.warn(
      '\n⚠️  Worker belum terhubung ke Supabase karena file apps/worker/.env belum lengkap.',
    );
    for (const hint of envResult.missingHints) {
      console.warn(`  - ${hint}`);
    }
    return;
  }

  const { env } = envResult;
  const supabaseAdmin = createOfficeAdminClient({
    supabaseUrl: env.SUPABASE_URL,
    supabaseSecretKey: env.SUPABASE_SECRET_KEY,
  });

  const stopPresence = registerWorkerPresence(supabaseAdmin, {
    workerId: 'laptop-primary',
    mode: env.WORKER_MODE,
    workspaceRoot: env.WORKSPACE_ROOT_DIR,
    onlineAt: new Date().toISOString(),
  });

  const mcpManager = new McpManager();
  if (env.ENABLE_CONTEXT7_MCP.toLowerCase() === 'true') {
    mcpManager.registerServer('context7', {
      command: 'npx',
      args: ['-y', '@upstash/context7-mcp'],
      enabled: true,
    });
  }
  if (env.ENABLE_SERENA_LSP_MCP.toLowerCase() === 'true') {
    mcpManager.registerServer('serena', {
      command: 'uvx',
      args: [
        '--from',
        'git+https://github.com/oraios/serena',
        'serena-mcp-server',
      ],
      enabled: true,
    });
  }

  const enabledMcps = mcpManager.listEnabledServers();
  if (enabledMcps.length > 0) {
    console.log(
      `🔌 [McpManager] Plugin MCP siap (lazy-connect): ${enabledMcps.join(', ')}`,
    );
  }

  const hub = new NotificationHub(supabaseAdmin);
  const dispatcher = new CommandDispatcher(supabaseAdmin, hub, {
    googleApiKey: env.GOOGLE_GENERATIVE_AI_API_KEY,
    maxTokensPerTask: env.MAX_TOKENS_PER_TASK,
    mcpManager,
  });

  if (env.GOOGLE_GENERATIVE_AI_API_KEY && env.GOOGLE_GENERATIVE_AI_API_KEY !== 'AIzaSy...') {
    console.log(
      `🧠 [AriaManagerAgent] Gemini AI Planner aktif (Model hemat: gemini-2.5-flash, Cap: ${env.MAX_TOKENS_PER_TASK.toLocaleString()} token/task).`,
    );
  } else {
    console.log(
      'ℹ️  GOOGLE_GENERATIVE_AI_API_KEY belum diisi — berjalan dalam mode fallback planner.',
    );
  }

  const webSubscriber = new WebQueueSubscriber(supabaseAdmin, dispatcher);
  await webSubscriber.start();

  let telegramAdapter: TelegramAdapter | null = null;
  const allowedUid = Number(env.TELEGRAM_ALLOWED_USER_ID);

  if (env.TELEGRAM_BOT_TOKEN && Number.isInteger(allowedUid) && allowedUid > 0) {
    const candidateBot = new TelegramAdapter(
      supabaseAdmin,
      dispatcher,
      {
        botToken: env.TELEGRAM_BOT_TOKEN.trim().replace(/^bot(?=\d+:)/i, ''),
        allowedUserId: allowedUid,
      },
    );

    try {
      await candidateBot.start();
      telegramAdapter = candidateBot;
      hub.registerNotifier(telegramAdapter);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(
        `❌ [TelegramAdapter] Gagal menyambung ke Telegram (${msg}).`,
      );
      console.error(
        '   -> Cek kembali TELEGRAM_BOT_TOKEN di apps/worker/.env (kemungkinan token sudah di-revoke di @BotFather atau ada karakter terpotong).',
      );
      console.error(
        '   -> Local Worker & Web Command Console TETAP BERJALAN normal!',
      );
    }
  } else {
    console.log(
      'ℹ️  Telegram Bot belum diaktifkan (isi TELEGRAM_BOT_TOKEN & TELEGRAM_ALLOWED_USER_ID di apps/worker/.env untuk kontrol via HP). Web Command Console tetap aktif penuh!',
    );
  }

  console.log(
    `🟢 Worker ONLINE (${env.WORKER_MODE}) — Workspace Root: ${env.WORKSPACE_ROOT_DIR}`,
  );

  const shutdown = async () => {
    console.log('\nMematikan Local Worker dengan aman...');
    stopPresence();
    await webSubscriber.stop();
    if (telegramAdapter) {
      await telegramAdapter.stop();
    }
    await mcpManager.closeAll();
    await hub.close();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

void bootstrap();
