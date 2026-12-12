import type {
  CommandChannel,
  PlannedStepItem,
  StepStatus,
  TaskStatus,
} from '@office/contracts';
import type { OfficeSupabaseClient } from '../clients/browser.client';
import type { TaskRow, TaskStepRow } from '../database.types';

export function createTasksRepository(client: OfficeSupabaseClient) {
  return {
    async createTask(input: {
      projectId: string;
      originChannel: CommandChannel;
      prompt: string;
      telegramChatId?: number | null;
      telegramMessageId?: number | null;
    }): Promise<TaskRow> {
      const { data, error } = await client
        .from('tasks')
        .insert({
          project_id: input.projectId,
          origin_channel: input.originChannel,
          prompt: input.prompt,
          telegram_chat_id: input.telegramChatId ?? null,
          telegram_message_id: input.telegramMessageId ?? null,
          status: 'PLANNING',
        })
        .select('*')
        .single();

      if (error) throw error;
      return data as TaskRow;
    },

    async getTaskById(taskId: string): Promise<TaskRow | null> {
      const { data, error } = await client
        .from('tasks')
        .select('*')
        .eq('id', taskId)
        .maybeSingle();

      if (error) throw error;
      return (data as TaskRow | null) ?? null;
    },

    async getLatestActiveTask(projectId?: string): Promise<TaskRow | null> {
      let query = client
        .from('tasks')
        .select('*')
        .in('status', [
          'PLANNING',
          'WAITING_APPROVAL',
          'IN_PROGRESS',
          'VERIFYING',
          'REVIEW_READY',
        ])
        .order('created_at', { ascending: false })
        .limit(1);

      if (projectId) {
        query = query.eq('project_id', projectId);
      }

      const { data, error } = await query.maybeSingle();
      if (error) throw error;
      return (data as TaskRow | null) ?? null;
    },

    async listRecentTasks(projectId: string, limit = 15): Promise<TaskRow[]> {
      const { data, error } = await client
        .from('tasks')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;
      return (data ?? []) as TaskRow[];
    },

    async listTaskSteps(taskId: string): Promise<TaskStepRow[]> {
      const { data, error } = await client
        .from('task_steps')
        .select('*')
        .eq('task_id', taskId)
        .order('step_order', { ascending: true });

      if (error) throw error;
      return (data ?? []) as TaskStepRow[];
    },

    async clearTaskSteps(taskId: string): Promise<void> {
      const { error } = await client
        .from('task_steps')
        .delete()
        .eq('task_id', taskId);
      if (error) throw error;
    },

    async updateTaskPrompt(taskId: string, prompt: string): Promise<void> {
      const { error } = await client
        .from('tasks')
        .update({ prompt, status: 'PLANNING' })
        .eq('id', taskId);
      if (error) throw error;
    },

    async linkTelegramMessage(
      taskId: string,
      telegramChatId: number,
      telegramMessageId: number,
    ): Promise<void> {
      const { error } = await client
        .from('tasks')
        .update({
          telegram_chat_id: telegramChatId,
          telegram_message_id: telegramMessageId,
        })
        .eq('id', taskId);
      if (error) throw error;
    },

    async saveTaskPlanAndSteps(input: {
      taskId: string;
      planMarkdown: string;
      steps: PlannedStepItem[];
    }): Promise<void> {
      const { error: taskError } = await client
        .from('tasks')
        .update({
          plan_markdown: input.planMarkdown,
          status: 'WAITING_APPROVAL',
        })
        .eq('id', input.taskId);

      if (taskError) throw taskError;

      if (input.steps.length > 0) {
        const rows = input.steps.map((s) => ({
          task_id: input.taskId,
          step_order: s.stepOrder,
          assigned_agent: s.assignedAgent,
          title: s.title,
          target_files: s.targetFiles,
          status: 'PENDING' as const,
        }));

        const { error: stepsError } = await client
          .from('task_steps')
          .insert(rows);
        if (stepsError) throw stepsError;
      }
    },

    async updateTaskStatus(input: {
      taskId: string;
      status: TaskStatus;
      gitBranch?: string | null;
      resultSummary?: string;
      diffPatch?: string | null;
    }): Promise<void> {
      const isTerminal =
        input.status === 'MERGED' ||
        input.status === 'ROLLED_BACK' ||
        input.status === 'CANCELLED' ||
        input.status === 'FAILED';

      const { error } = await client
        .from('tasks')
        .update({
          status: input.status,
          ...(input.gitBranch !== undefined
            ? { git_branch: input.gitBranch }
            : {}),
          ...(input.resultSummary
            ? { result_summary: input.resultSummary }
            : {}),
          ...(input.diffPatch !== undefined
            ? { diff_patch: input.diffPatch }
            : {}),
          ...(isTerminal ? { completed_at: new Date().toISOString() } : {}),
        })
        .eq('id', input.taskId);

      if (error) throw error;
    },

    async updateStepStatus(input: {
      stepId: number;
      status: StepStatus;
      outputNotes?: string;
    }): Promise<void> {
      const now = new Date().toISOString();
      const { error } = await client
        .from('task_steps')
        .update({
          status: input.status,
          ...(input.outputNotes ? { output_notes: input.outputNotes } : {}),
          ...(input.status === 'RUNNING' ? { started_at: now } : {}),
          ...(input.status === 'DONE' || input.status === 'FAILED'
            ? { finished_at: now }
            : {}),
        })
        .eq('id', input.stepId);

      if (error) throw error;
    },

    async addTaskTokenUsage(input: {
      taskId: string;
      inputTokens: number;
      outputTokens: number;
      cachedTokens?: number;
    }): Promise<void> {
      const current = await this.getTaskById(input.taskId);
      if (!current) return;

      const { error } = await client
        .from('tasks')
        .update({
          total_input_tokens: current.total_input_tokens + input.inputTokens,
          total_output_tokens: current.total_output_tokens + input.outputTokens,
          total_cached_tokens:
            current.total_cached_tokens + (input.cachedTokens ?? 0),
        })
        .eq('id', input.taskId);

      if (error) throw error;
    },
  };
}
