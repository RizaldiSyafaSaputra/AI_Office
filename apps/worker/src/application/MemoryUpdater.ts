import {
  createProjectsRepository,
  type OfficeSupabaseClient,
  type ProjectRow,
  type TaskRow,
} from '@office/database';
import { PathSandbox, RepoMapBuilder } from '@office/workspace-tools';

/**
 * Memperbarui Project Memory di Supabase secara otomatis setelah tugas di-Merge
 * TANPA memanggil LLM tambahan (0 token Gemini terpakai!).
 */
export class AutoMemoryUpdater {
  private readonly projectsRepo;

  constructor(client: OfficeSupabaseClient) {
    this.projectsRepo = createProjectsRepository(client);
  }

  async refreshAfterMerge(params: {
    project: ProjectRow;
    task: TaskRow;
  }): Promise<void> {
    try {
      const sandbox = new PathSandbox(params.project.local_path);
      const mapper = new RepoMapBuilder(sandbox);
      const compactMap = await mapper.buildCompactMap({
        maxDepth: 3,
        maxFiles: 35,
      });

      if (compactMap.trim()) {
        await this.projectsRepo.upsertProjectMemory({
          projectId: params.project.id,
          memoryKey: 'repo_structure',
          content: compactMap.slice(0, 2000),
          updatedByAgent: 'manager',
        });
      }

      const existing = await this.projectsRepo.getProjectMemories(
        params.project.id,
      );
      const prevRecent =
        existing.find((m) => m.memory_key === 'recent_changes')?.content ?? '';

      const newEntry = `- [${new Date().toISOString().slice(0, 10)}] ${params.task.prompt.slice(0, 140)}`;
      const mergedLines = [
        newEntry,
        ...prevRecent
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
      ].slice(0, 8);

      await this.projectsRepo.upsertProjectMemory({
        projectId: params.project.id,
        memoryKey: 'recent_changes',
        content: mergedLines.join('\n'),
        updatedByAgent: 'manager',
      });
    } catch (err) {
      console.warn(
        '[AutoMemoryUpdater] Gagal memperbarui Project Memory:',
        err instanceof Error ? err.message : String(err),
      );
    }
  }
}
