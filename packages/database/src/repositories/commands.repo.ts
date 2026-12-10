import {
  EnqueueCommandInputSchema,
  type EnqueueCommandInput,
} from '@office/contracts';
import type { OfficeSupabaseClient } from '../clients/browser.client';
import type { TaskCommandRow } from '../database.types';

export function createCommandsRepository(client: OfficeSupabaseClient) {
  return {
    /**
     * Satu fungsi terpusat untuk memasukkan perintah baik dari Web UI maupun Telegram.
     */
    async enqueueCommand(rawInput: EnqueueCommandInput): Promise<TaskCommandRow> {
      const input = EnqueueCommandInputSchema.parse(rawInput);

      const { data, error } = await client
        .from('task_commands')
        .insert({
          project_id: input.projectId,
          task_id: input.taskId ?? null,
          created_by: input.createdBy ?? null,
          source_channel: input.sourceChannel,
          command_type: input.commandType,
          payload: input.payload,
          status: 'PENDING',
        })
        .select('*')
        .single();

      if (error) throw error;
      return data as TaskCommandRow;
    },

    async listPendingCommands(limit = 10): Promise<TaskCommandRow[]> {
      const { data, error } = await client
        .from('task_commands')
        .select('*')
        .eq('status', 'PENDING')
        .order('created_at', { ascending: true })
        .limit(limit);

      if (error) throw error;
      return (data ?? []) as TaskCommandRow[];
    },

    /**
     * Klaim command secara atomik (hanya berhasil jika status masih PENDING)
     * agar tidak pernah dieksekusi ganda.
     */
    async claimCommand(commandId: string): Promise<TaskCommandRow | null> {
      const { data, error } = await client
        .from('task_commands')
        .update({ status: 'PROCESSING' })
        .eq('id', commandId)
        .eq('status', 'PENDING')
        .select('*')
        .maybeSingle();

      if (error) throw error;
      return (data as TaskCommandRow | null) ?? null;
    },

    async markCommandExecuted(commandId: string): Promise<void> {
      const { error } = await client
        .from('task_commands')
        .update({
          status: 'EXECUTED',
          processed_at: new Date().toISOString(),
        })
        .eq('id', commandId);

      if (error) throw error;
    },

    async markCommandFailed(
      commandId: string,
      errorMessage: string,
    ): Promise<void> {
      const { error } = await client
        .from('task_commands')
        .update({
          status: 'FAILED',
          error_message: errorMessage,
          processed_at: new Date().toISOString(),
        })
        .eq('id', commandId);

      if (error) throw error;
    },
  };
}
