import { createClient } from '@supabase/supabase-js';
import type { Database } from '../database.types';
import type { OfficeSupabaseClient } from './browser.client';

/**
 * Admin client khusus Local/Server Worker (menggunakan Secret / Service Role Key).
 * JANGAN PERNAH di-import di komponen browser Next.js.
 */
export function createOfficeAdminClient(params: {
  supabaseUrl: string;
  supabaseSecretKey: string;
}): OfficeSupabaseClient {
  return createClient<Database>(params.supabaseUrl, params.supabaseSecretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
