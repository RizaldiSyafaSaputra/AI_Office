import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  Database,
  OfficeAiProviderRow,
  OfficeCharacterRow,
} from '../database.types';

export type UpsertProviderInput = {
  id: string;
  display_name: string;
  sdk_type: 'google' | 'anthropic' | 'openai-compatible';
  base_url?: string | null;
  env_key_name: string;
  models: string[];
  is_enabled?: boolean;
};

export type UpdateCharacterInput = {
  display_name?: string;
  role_title?: string;
  division?: string;
  home_floor?: number;
  is_ai_worker?: boolean;
  provider_id?: string | null;
  model_id?: string;
  system_prompt_hint?: string | null;
};

export function createOfficeSettingsRepository(
  client: SupabaseClient<Database>,
) {
  return {
    async listProviders(): Promise<OfficeAiProviderRow[]> {
      const { data, error } = await client
        .from('office_ai_providers')
        .select('*')
        .order('created_at', { ascending: true });

      if (error) throw error;
      return (data ?? []).map((row) => ({
        ...row,
        models: Array.isArray(row.models) ? row.models : [],
      }));
    },

    async upsertProvider(
      input: UpsertProviderInput,
    ): Promise<OfficeAiProviderRow> {
      const cleanId = input.id
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '-');

      const { data, error } = await client
        .from('office_ai_providers')
        .upsert(
          {
            id: cleanId,
            display_name: input.display_name.trim(),
            sdk_type: input.sdk_type,
            base_url: input.base_url?.trim() || null,
            env_key_name: input.env_key_name.trim().toUpperCase(),
            models: input.models.map((m) => m.trim()).filter(Boolean),
            is_enabled: input.is_enabled ?? true,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' },
        )
        .select('*')
        .single();

      if (error) throw error;
      return {
        ...data,
        models: Array.isArray(data.models) ? data.models : [],
      };
    },

    async deleteProvider(id: string): Promise<void> {
      const { error } = await client
        .from('office_ai_providers')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },

    async listCharacters(): Promise<OfficeCharacterRow[]> {
      const { data, error } = await client
        .from('office_characters')
        .select('*')
        .order('is_core_agent', { ascending: false })
        .order('home_floor', { ascending: true })
        .order('display_name', { ascending: true });

      if (error) throw error;
      return data ?? [];
    },

    async listActiveAiWorkers(): Promise<OfficeCharacterRow[]> {
      const { data, error } = await client
        .from('office_characters')
        .select('*')
        .eq('is_ai_worker', true)
        .order('is_core_agent', { ascending: false })
        .order('display_name', { ascending: true });

      if (error) throw error;
      return data ?? [];
    },

    async updateCharacter(
      id: string,
      patch: UpdateCharacterInput,
    ): Promise<OfficeCharacterRow> {
      const { data, error } = await client
        .from('office_characters')
        .update({
          ...patch,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select('*')
        .single();

      if (error) throw error;
      return data;
    },
  };
}
