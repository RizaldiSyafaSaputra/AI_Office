import type { TaskStatus } from '@office/contracts';

const STATUS_STYLES: Record<
  TaskStatus,
  { label: string; className: string }
> = {
  PLANNING: {
    label: 'Menyusun Plan',
    className: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  WAITING_APPROVAL: {
    label: 'Menunggu Approval',
    className: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/40',
  },
  IN_PROGRESS: {
    label: 'Sedang Dikerjakan',
    className: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  VERIFYING: {
    label: 'Cek Build / Types',
    className: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  },
  REVIEW_READY: {
    label: 'Siap Merge',
    className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  },
  MERGED: {
    label: 'Merged',
    className: 'bg-green-500/20 text-green-300 border-green-500/40',
  },
  ROLLED_BACK: {
    label: 'Rolled Back',
    className: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
  },
  FAILED: {
    label: 'Gagal',
    className: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  },
  CANCELLED: {
    label: 'Dibatalkan',
    className: 'bg-zinc-500/20 text-zinc-400 border-zinc-500/30',
  },
};

export function StatusPill({ status }: { status: TaskStatus }) {
  const cfg = STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${cfg.className}`}
    >
      {cfg.label}
    </span>
  );
}
