import type { OfficeSupabaseClient } from '../clients/browser.client';
import type { AgentActivityLogRow } from '../database.types';

export function createLogsRepository(client: OfficeSupabaseClient) {
  return {
    async appendActivityLog(input: {
      taskId: string;
      agentId: string;
      provider?: string;
      model: string;
      actionType: string;
      message: string;
      inputTokens?: number;
      outputTokens?: number;
      cachedTokens?: number;
    }): Promise<void> {
      const { error } = await client.from('agent_activity_logs').insert({
        task_id: input.taskId,
        agent_id: input.agentId,
        provider: input.provider ?? 'google',
        model: input.model,
        action_type: input.actionType,
        message: input.message,
        input_tokens: input.inputTokens ?? 0,
        output_tokens: input.outputTokens ?? 0,
        cached_tokens: input.cachedTokens ?? 0,
      });

      if (error) throw error;
    },

    async listTaskLogs(
      taskId: string,
      limit = 50,
    ): Promise<AgentActivityLogRow[]> {
      const { data, error } = await client
        .from('agent_activity_logs')
        .select('*')
        .eq('task_id', taskId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;
      return (data ?? []) as AgentActivityLogRow[];
    },
  };
}
