import { DEFAULT_MAX_TOKENS_PER_TASK } from '@office/contracts';
import { formatTokenCount } from '../utils/formatters';

export function TokenMeterBar({
  inputTokens,
  outputTokens,
  cachedTokens = 0,
  maxTokens = DEFAULT_MAX_TOKENS_PER_TASK,
}: {
  inputTokens: number;
  outputTokens: number;
  cachedTokens?: number;
  maxTokens?: number;
}) {
  const used = inputTokens + outputTokens;
  const pct = Math.min(100, Math.round((used / Math.max(1, maxTokens)) * 100));

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-300">Pemakaian Token</span>
        <span className="font-mono text-slate-200">
          {formatTokenCount(used)} / {formatTokenCount(maxTokens)} ({pct}%)
        </span>
      </div>
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className={`h-full transition-all ${
            pct > 85
              ? 'bg-rose-500'
              : pct > 60
                ? 'bg-amber-400'
                : 'bg-emerald-400'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-slate-400">
        <span>In: {formatTokenCount(inputTokens)}</span>
        <span>Out: {formatTokenCount(outputTokens)}</span>
        <span className="text-emerald-400">
          Cached: {formatTokenCount(cachedTokens)}
        </span>
      </div>
    </div>
  );
}
