'use client';

import type { TaskRow } from '@office/database';
import { useState } from 'react';
import { useOfficeCommand } from '@/hooks/useOfficeCommand';
import { DiffReviewModal } from './DiffReviewModal';

export function BranchDecisionBar({ task }: { task: TaskRow }) {
  const { sendCommand, isSending, lastError } = useOfficeCommand();
  const [showDiffModal, setShowDiffModal] = useState(false);

  const isFailedWithBranch =
    task.status === 'FAILED' && Boolean(task.git_branch);
  const isMergedWithDiff =
    task.status === 'MERGED' && Boolean(task.diff_patch);

  if (
    task.status !== 'REVIEW_READY' &&
    !isFailedWithBranch &&
    !isMergedWithDiff
  ) {
    return null;
  }

  const handleMerge = () =>
    void sendCommand({
      projectId: task.project_id,
      taskId: task.id,
      commandType: 'MERGE_BRANCH',
    });

  const handleRollback = () =>
    void sendCommand({
      projectId: task.project_id,
      taskId: task.id,
      commandType: 'ROLLBACK_BRANCH',
    });

  if (isMergedWithDiff) {
    return (
      <>
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2">
          <span className="text-xs text-slate-400">
            ✅ Kode sudah di-merge ke branch utama.
          </span>
          <button
            type="button"
            onClick={() => setShowDiffModal(true)}
            className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300 hover:bg-sky-500/20"
          >
            👁️ Lihat Diff Hasil Merge
          </button>
        </div>

        {showDiffModal ? (
          <DiffReviewModal
            task={task}
            isSending={isSending}
            onClose={() => setShowDiffModal(false)}
          />
        ) : null}
      </>
    );
  }

  return (
    <>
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

          <div className="flex flex-wrap gap-2">
            {!isFailedWithBranch ? (
              <button
                type="button"
                onClick={() => setShowDiffModal(true)}
                className="rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25"
              >
                👁️ Lihat Diff Kode
              </button>
            ) : null}

            {!isFailedWithBranch ? (
              <button
                type="button"
                disabled={isSending}
                onClick={handleMerge}
                className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                🔀 Merge ke Branch Utama
              </button>
            ) : null}

            <button
              type="button"
              disabled={isSending}
              onClick={handleRollback}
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

      {showDiffModal ? (
        <DiffReviewModal
          task={task}
          isSending={isSending}
          onMerge={handleMerge}
          onRollback={handleRollback}
          onClose={() => setShowDiffModal(false)}
        />
      ) : null}
    </>
  );
}
