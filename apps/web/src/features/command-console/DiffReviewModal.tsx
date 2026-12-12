'use client';

import type { TaskRow } from '@office/database';
import { CodeDiffViewer, StatusPill } from '@office/ui';

export function DiffReviewModal({
  task,
  isSending,
  onMerge,
  onRollback,
  onClose,
}: {
  task: TaskRow;
  isSending: boolean;
  onMerge?: () => void;
  onRollback?: () => void;
  onClose: () => void;
}) {
  const canDecide = task.status === 'REVIEW_READY';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-4xl flex-col rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-white">
                👁️ Visual Code Diff Viewer
              </h3>
              <StatusPill status={task.status} />
              {task.git_branch ? (
                <code className="rounded bg-slate-950 px-2 py-0.5 font-mono text-[11px] text-sky-300">
                  🌿 {task.git_branch}
                </code>
              ) : null}
            </div>
            <p className="mt-1 truncate text-xs text-slate-400">
              {task.prompt}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-xs text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="my-4 min-h-0 flex-1 overflow-y-auto pr-1">
          <CodeDiffViewer patch={task.diff_patch} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
          <span className="text-[11px] text-slate-500">
            0 Token Gemini • Perbandingan langsung dari Git branch lokal
          </span>

          <div className="flex items-center gap-2">
            {canDecide && onRollback ? (
              <button
                type="button"
                disabled={isSending}
                onClick={() => {
                  onRollback();
                  onClose();
                }}
                className="rounded-lg border border-rose-500/40 bg-rose-950/40 px-3.5 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-900/50 disabled:opacity-50"
              >
                ⏪ Rollback
              </button>
            ) : null}

            {canDecide && onMerge ? (
              <button
                type="button"
                disabled={isSending}
                onClick={() => {
                  onMerge();
                  onClose();
                }}
                className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                🔀 Merge ke Branch Utama
              </button>
            ) : null}

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-3.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
