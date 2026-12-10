import {
  createOfficeAdminClient,
  registerWorkerPresence,
} from '@office/database';
import { CommandDispatcher } from './application/CommandDispatcher';
import { WebQueueSubscriber } from './channels/web-queue/WebQueueSubscriber';
import { loadWorkerEnv } from './config/env';
import { ACTIVE_OFFICE_STAFF } from './config/staff.registry';

async function bootstrap(): Promise<void> {
  console.log('====================================================');
  console.log(' 🏢 AI PIXEL OFFICE — LOCAL AGENT WORKER (PHASE 1)');
  console.log('====================================================');
  console.log(
    `Tim Aktif (${ACTIVE_OFFICE_STAFF.length} Agent): ${ACTIVE_OFFICE_STAFF.map((a) => `${a.avatarEmoji} ${a.displayName} (${a.id})`).join(', ')}`,
  );

  const envResult = loadWorkerEnv();
  if (!envResult.ok) {
    console.warn(
      '\n⚠️  Worker belum terhubung ke Supabase karena file apps/worker/.env belum diisi.',
    );
    console.warn('Silakan lengkapi kredensial berikut di apps/worker/.env:');
    for (const hint of envResult.missingHints) {
      console.warn(`  - ${hint}`);
    }
    console.warn(
      '\nSetelah diisi, jalankan ulang `npm run dev:worker` untuk menyalakan Worker.\n',
    );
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

  const dispatcher = new CommandDispatcher(supabaseAdmin);
  const webSubscriber = new WebQueueSubscriber(supabaseAdmin, dispatcher);
  await webSubscriber.start();

  console.log(
    `🟢 Worker ONLINE (${env.WORKER_MODE}) — Workspace Root: ${env.WORKSPACE_ROOT_DIR}`,
  );

  const shutdown = async () => {
    console.log('\nMematikan Local Worker dengan aman...');
    stopPresence();
    await webSubscriber.stop();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

void bootstrap();
