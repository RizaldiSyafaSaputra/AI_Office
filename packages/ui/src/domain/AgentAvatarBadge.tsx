import type { AgentProfile, AgentVisualState } from '@office/contracts';

export function AgentAvatarBadge({
  agent,
  state = 'IDLE',
  bubbleText,
}: {
  agent: AgentProfile;
  state?: AgentVisualState;
  bubbleText?: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
      <div
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-lg"
        style={{
          backgroundColor: `${agent.accentColor}22`,
          border: `1px solid ${agent.accentColor}66`,
        }}
      >
        {agent.avatarEmoji}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm font-semibold text-slate-100">
            {agent.displayName}
          </p>
          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
            {state}
          </span>
        </div>
        <p className="text-xs text-slate-400">
          {agent.roleTitle} •{' '}
          <span className="font-mono text-[11px] text-slate-500">
            {agent.model}
          </span>
        </p>
        {bubbleText ? (
          <p className="mt-1.5 truncate rounded bg-slate-950/80 px-2 py-1 text-xs text-sky-300">
            💬 {bubbleText}
          </p>
        ) : null}
      </div>
    </div>
  );
}
