'use client';

import {
  createOfficeBrowserClient,
  createTasksRepository,
  resolvePublicSupabaseEnv,
  type TaskRow,
  type TaskStepRow,
} from '@office/database';
import { useCallback, useEffect, useState } from 'react';

export function useActiveTask(projectId: string) {
  const [recentTasks, setRecentTasks] = useState<TaskRow[]>([]);
  const [activeSteps, setActiveSteps] = useState<TaskStepRow[]>([]);
  const [loading, setLoading] = useState(false);

  const activeTask = recentTasks[0] ?? null;

  const refresh = useCallback(async () => {
    if (!projectId || !resolvePublicSupabaseEnv().isConfigured) return;

    setLoading(true);
    try {
      const client = createOfficeBrowserClient();
      const repo = createTasksRepository(client);
      const tasks = await repo.listRecentTasks(projectId, 5);
      setRecentTasks(tasks);

      if (tasks[0]) {
        const steps = await repo.listTaskSteps(tasks[0].id);
        setActiveSteps(steps);
      } else {
        setActiveSteps([]);
      }
    } catch {
      // Abaikan jika belum login
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!projectId || !resolvePublicSupabaseEnv().isConfigured) return;

    const client = createOfficeBrowserClient();
    const channel = client
      .channel(`web:tasks_sync:${projectId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tasks',
          filter: `project_id=eq.${projectId}`,
        },
        () => {
          void refresh();
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'task_steps',
        },
        () => {
          void refresh();
        },
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [projectId, refresh]);

  return {
    activeTask,
    activeSteps,
    recentTasks,
    loading,
    refresh,
  };
}
