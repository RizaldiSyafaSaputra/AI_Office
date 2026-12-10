import type { OfficeSupabaseClient } from '../clients/browser.client';
import type { ProjectMemoryRow, ProjectRow } from '../database.types';

export function createProjectsRepository(client: OfficeSupabaseClient) {
  return {
    async listActiveProjects(): Promise<ProjectRow[]> {
      const { data, error } = await client
        .from('projects')
        .select('*')
        .eq('is_active', true)
        .order('name', { ascending: true });

      if (error) throw error;
      return (data ?? []) as ProjectRow[];
    },

    async getProjectById(projectId: string): Promise<ProjectRow | null> {
      const { data, error } = await client
        .from('projects')
        .select('*')
        .eq('id', projectId)
        .maybeSingle();

      if (error) throw error;
      return (data as ProjectRow | null) ?? null;
    },

    async getProjectMemories(projectId: string): Promise<ProjectMemoryRow[]> {
      const { data, error } = await client
        .from('project_memories')
        .select('*')
        .eq('project_id', projectId)
        .order('memory_key', { ascending: true });

      if (error) throw error;
      return (data ?? []) as ProjectMemoryRow[];
    },

    async upsertProjectMemory(input: {
      projectId: string;
      memoryKey: string;
      content: string;
      updatedByAgent?: string;
    }): Promise<void> {
      const { error } = await client.from('project_memories').upsert(
        {
          project_id: input.projectId,
          memory_key: input.memoryKey,
          content: input.content,
          updated_by_agent: input.updatedByAgent ?? 'manager',
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'project_id,memory_key' },
      );

      if (error) throw error;
    },
  };
}
