import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../database.types';

export type OfficeSupabaseClient = SupabaseClient<Database>;

export function resolvePublicSupabaseEnv(): {
  url: string;
  publishableKey: string;
  isConfigured: boolean;
} {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    '';

  const isConfigured =
    url.startsWith('https://') &&
    !url.includes('YOUR_PROJECT_REF') &&
    publishableKey.length > 15 &&
    !publishableKey.includes('xxx');

  return { url, publishableKey, isConfigured };
}

export function createOfficeBrowserClient(): OfficeSupabaseClient {
  const { url, publishableKey } = resolvePublicSupabaseEnv();
  return createBrowserClient<Database>(
    url || 'https://placeholder.supabase.co',
    publishableKey || 'placeholder-publishable-key',
  ) as unknown as OfficeSupabaseClient;
}
