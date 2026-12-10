'use client';

import type { TaskRow } from '@office/database';
import { useOfficeCommand } from '@/hooks/useOfficeCommand';

export function BranchDecisionBar({ task }: { task: TaskRow }) {
  const { sendCommand, isSending, lastError } = useOfficeCommand();

  const isFailedWithBranch = task.status === 'FAILED' && Boolean(task.git_branch);
  if (task.status !== 'REVIEW_READY' && !isFailedWithBranch) return null;

  return (
    <div
      className={`rounded-xl border p-3.5 ${
        isFailedWithBranch
          ? 'border-rose-500/30 bg-rose-950/20'
          : 'border-emerald-500/30 bg-emerald-950/20'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p
            className={`text-xs font-semibold ${
              isFailedWithBranch ? 'text-rose-300' : 'text-emerald-300'
            }`}
          >
            {isFailedWithBranch
              ? '⚠️ Eksekusi Terhenti — Branch AI Siap Di-Rollback'
              : '🌿 Hasil Eksekusi Siap Direview'}
          </p>
          {task.git_branch ? (
            <p className="mt-0.5 text-xs text-slate-300">
              Safety Branch:{' '}
              <code className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-sky-300">
                {task.git_branch}
              </code>
            </p>
          ) : null}
        </div>

        <div className="flex gap-2">
          {!isFailedWithBranch ? (
            <button
              type="button"
              disabled={isSending}
              onClick={() =>
                void sendCommand({
                  projectId: task.project_id,
                  taskId: task.id,
                  commandType: 'MERGE_BRANCH',
                })
              }
              className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              🔀 Merge ke Branch Utama
            </button>
          ) : null}
          <button
            type="button"
            disabled={isSending}
            onClick={() =>
              void sendCommand({
                projectId: task.project_id,
                taskId: task.id,
                commandType: 'ROLLBACK_BRANCH',
              })
            }
            className="rounded-lg border border-rose-500/40 bg-rose-950/40 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-900/50 disabled:opacity-50"
          >
            ⏪ Rollback
          </button>
        </div>
      </div>

      {task.result_summary ? (
        <pre className="mt-2.5 overflow-x-auto rounded-lg bg-slate-950/80 p-2.5 font-mono text-[11px] text-slate-300">
          {task.result_summary}
        </pre>
      ) : null}

      {lastError ? (
        <p className="mt-2 text-xs text-rose-400">⚠️ {lastError}</p>
      ) : null}
    </div>
  );
}
