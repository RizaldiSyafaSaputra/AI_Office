'use client';

import type { TaskRow, TaskStepRow } from '@office/database';
import { PlanChecklistCard, StatusPill } from '@office/ui';
import { useState } from 'react';
import { useOfficeCommand } from '@/hooks/useOfficeCommand';
import { BranchDecisionBar } from './BranchDecisionBar';

export function PlanApprovalPanel({
  task,
  steps,
}: {
  task: TaskRow | null;
  steps: TaskStepRow[];
}) {
  const { sendCommand, isSending, lastError } = useOfficeCommand();
  const [showReviseBox, setShowReviseBox] = useState(false);
  const [revisionNote, setRevisionNote] = useState('');

  if (!task) return null;

  const isWaitingApproval = task.status === 'WAITING_APPROVAL';
  const isRunning =
    task.status === 'PLANNING' ||
    task.status === 'IN_PROGRESS' ||
    task.status === 'VERIFYING';

  async function handleSendRevision(e: React.FormEvent) {
    e.preventDefault();
    if (!task || !revisionNote.trim()) return;

    const ok = await sendCommand({
      projectId: task.project_id,
      taskId: task.id,
      commandType: 'REVISE_PLAN',
      payload: { feedback: revisionNote.trim() },
    });

    if (ok) {
      setRevisionNote('');
      setShowReviseBox(false);
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] uppercase text-slate-400">
              Tiket Terkini ({task.origin_channel.toUpperCase()})
            </span>
            <StatusPill status={task.status} />
            {task.git_branch ? (
              <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-sky-300">
                🌿 {task.git_branch}
              </span>
            ) : null}
          </div>
          <p className="mt-1.5 text-sm font-medium text-slate-100">
            {task.prompt}
          </p>
        </div>

        {isRunning ? (
          <button
            type="button"
            disabled={isSending}
            onClick={() =>
              void sendCommand({
                projectId: task.project_id,
                taskId: task.id,
                commandType: 'CANCEL_TASK',
              })
            }
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1 text-xs text-slate-300 hover:bg-slate-700"
          >
            🛑 Stop
          </button>
        ) : null}
      </div>

      {steps.length > 0 ? (
        <PlanChecklistCard
          steps={steps.map((s) => ({
            id: s.id,
            stepOrder: s.step_order,
            assignedAgent: s.assigned_agent,
            title: s.title,
            status: s.status,
          }))}
          showApprovalActions={isWaitingApproval}
          onApprove={() =>
            void sendCommand({
              projectId: task.project_id,
              taskId: task.id,
              commandType: 'APPROVE_PLAN',
            })
          }
          onRejectOrCancel={() =>
            void sendCommand({
              projectId: task.project_id,
              taskId: task.id,
              commandType: 'CANCEL_TASK',
            })
          }
        />
      ) : null}

      {isWaitingApproval ? (
        <div>
          <button
            type="button"
            onClick={() => setShowReviseBox((v) => !v)}
            className="text-xs font-medium text-sky-400 hover:text-sky-300"
          >
            {showReviseBox
              ? 'Tutup Form Revisi'
              : '✏️ Ingin merevisi rencana kerja sebelum dijalankan?'}
          </button>

          {showReviseBox ? (
            <form onSubmit={handleSendRevision} className="mt-2 flex gap-2">
              <input
                type="text"
                value={revisionNote}
                onChange={(e) => setRevisionNote(e.target.value)}
                placeholder="Ketik catatan revisi rencana..."
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isSending || !revisionNote.trim()}
                className="rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
              >
                Kirim Revisi
              </button>
            </form>
          ) : null}
        </div>
      ) : null}

      <BranchDecisionBar task={task} />

      {lastError ? (
        <p className="text-xs text-rose-400">⚠️ {lastError}</p>
      ) : null}
    </div>
  );
}
