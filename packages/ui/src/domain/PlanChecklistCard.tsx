import type { StepStatus } from '@office/contracts';

export interface PlanChecklistStep {
  id: number | string;
  stepOrder: number;
  assignedAgent: string;
  title: string;
  status: StepStatus;
}

export function PlanChecklistCard({
  steps,
  onApprove,
  onRejectOrCancel,
  showApprovalActions = false,
}: {
  steps: PlanChecklistStep[];
  onApprove?: () => void;
  onRejectOrCancel?: () => void;
  showApprovalActions?: boolean;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
        Pembagian Sub-Task Tim AI
      </h4>
      <ul className="mt-2.5 space-y-2">
        {steps.map((step) => (
          <li
            key={step.id}
            className="flex items-start justify-between gap-2 rounded-lg bg-slate-950/60 px-2.5 py-2 text-xs"
          >
            <div>
              <span className="font-mono text-slate-500">
                #{step.stepOrder}{' '}
              </span>
              <span className="font-medium text-slate-200">{step.title}</span>
              <span className="ml-2 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-sky-300">
                @{step.assignedAgent}
              </span>
            </div>
            <span className="shrink-0 font-mono text-[10px] text-slate-400">
              {step.status}
            </span>
          </li>
        ))}
      </ul>

      {showApprovalActions ? (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={onApprove}
            className="flex-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            ✅ Jalankan Plan
          </button>
          <button
            type="button"
            onClick={onRejectOrCancel}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            ❌ Batalkan
          </button>
        </div>
      ) : null}
    </div>
  );
}
