import { createServerClient, type CookieOptions } from '@supabase/ssr';
import type { Database } from '../database.types';
import {
  resolvePublicSupabaseEnv,
  type OfficeSupabaseClient,
} from './browser.client';

export interface CookieItemToSet {
  name: string;
  value: string;
  options: CookieOptions;
}

export interface CookieStoreAdapter {
  getAll(): Array<{ name: string; value: string }>;
  setAll?(cookiesToSet: CookieItemToSet[]): void;
}

/**
 * Factory SSR Supabase Client yang tidak mengikat @office/database ke Next.js secara langsung,
 * sehingga package ini tetap ringan untuk dipakai di Worker maupun Web.
 */
export function createOfficeServerClient(
  cookieAdapter: CookieStoreAdapter,
): OfficeSupabaseClient {
  const { url, publishableKey } = resolvePublicSupabaseEnv();

  return createServerClient<Database>(
    url || 'https://placeholder.supabase.co',
    publishableKey || 'placeholder-publishable-key',
    {
      cookies: {
        getAll() {
          return cookieAdapter.getAll();
        },
        setAll(cookiesToSet: CookieItemToSet[]) {
          cookieAdapter.setAll?.(cookiesToSet);
        },
      },
    },
  ) as unknown as OfficeSupabaseClient;
}
