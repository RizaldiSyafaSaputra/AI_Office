import { DEFAULT_MAX_TOKENS_PER_TASK } from '@office/contracts';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const WorkerEnvSchema = z.object({
  WORKER_MODE: z.enum(['LOCAL', 'CLOUD_GIT']).default('LOCAL'),
  WORKSPACE_ROOT_DIR: z.string().default('D:/Project Experiment'),
  MAX_TOKENS_PER_TASK: z.coerce
    .number()
    .int()
    .positive()
    .default(DEFAULT_MAX_TOKENS_PER_TASK),
  SUPABASE_URL: z.string().url(),
  SUPABASE_SECRET_KEY: z.string().min(15),
  GOOGLE_GENERATIVE_AI_API_KEY: z.string().optional().default(''),
  TELEGRAM_BOT_TOKEN: z.string().optional().default(''),
  TELEGRAM_ALLOWED_USER_ID: z.string().optional().default(''),
  ENABLE_CONTEXT7_MCP: z.string().optional().default('true'),
  ENABLE_SERENA_LSP_MCP: z.string().optional().default('false'),
});

export type WorkerEnv = z.infer<typeof WorkerEnvSchema>;

export function loadWorkerEnv():
  | { ok: true; env: WorkerEnv }
  | { ok: false; missingHints: string[] } {
  const rawSecret =
    process.env.SUPABASE_SECRET_KEY ??
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    '';

  const candidate = {
    ...process.env,
    SUPABASE_SECRET_KEY: rawSecret,
  };

  const parsed = WorkerEnvSchema.safeParse(candidate);

  if (
    !parsed.success ||
    parsed.data.SUPABASE_URL.includes('YOUR_PROJECT_REF') ||
    parsed.data.SUPABASE_SECRET_KEY.includes('xxx')
  ) {
    return {
      ok: false,
      missingHints: [
        'SUPABASE_URL (URL project Supabase baru untuk AI Pixel Office)',
        'SUPABASE_SECRET_KEY (Secret key / Service Role key dari Settings -> API Keys)',
        'GOOGLE_GENERATIVE_AI_API_KEY (API Key dari Google AI Studio - diperlukan mulai Phase 3)',
        'TELEGRAM_BOT_TOKEN & TELEGRAM_ALLOWED_USER_ID (Dari @BotFather - diperlukan mulai Phase 2)',
      ],
    };
  }

  return { ok: true, env: parsed.data };
}
