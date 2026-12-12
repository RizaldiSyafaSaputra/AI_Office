'use client';

import type { AgentProfile } from '@office/contracts';
import {
  createLogsRepository,
  createOfficeBrowserClient,
  type AgentActivityLogRow,
} from '@office/database';
import { formatShortTime, formatTokenCount } from '@office/ui';
import { useEffect, useState } from 'react';
import {
  gameEventBus,
  type BossInteractionType,
} from '@/features/office-game/bridge/GameEventBus';
import type { LiveAgentRuntimeState } from '@/hooks/useOfficeRealtime';

const INTERACTION_BUTTONS: Array<{
  action: BossInteractionType;
  label: string;
  deltaLabel: string;
  moraleDelta: number;
  className: string;
  feedback: string;
}> = [
  {
    action: 'praise',
    label: '👏 Puji',
    deltaLabel: '+10%',
    moraleDelta: 10,
    className:
      'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25',
    feedback: 'Kamu memuji kerjanya — ekspresi Happy ❤️✨!',
  },
  {
    action: 'coffee',
    label: '☕ Traktir Kopi',
    deltaLabel: '+12%',
    moraleDelta: 12,
    className:
      'border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25',
    feedback: 'Kopi terkirim — ekspresi Focused & Energized ☕🔥!',
  },
  {
    action: 'greet',
    label: '👋 Sapa',
    deltaLabel: '+5%',
    moraleDelta: 5,
    className:
      'border-sky-500/40 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25',
    feedback: 'Kamu menyapa ramah — melambai balik 👋😊!',
  },
  {
    action: 'scold',
    label: '😤 Tegur',
    deltaLabel: '-12%',
    moraleDelta: -12,
    className:
      'border-rose-500/40 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25',
    feedback: 'Kamu menegurnya — ekspresi Nervous 💦⚡!',
  },
];

export function AgentInspectorDrawer({
  agent,
  runtimeState,
  activeTaskId,
  morale = 85,
  onMoraleChange,
  onClose,
}: {
  agent: AgentProfile;
  runtimeState?: LiveAgentRuntimeState;
  activeTaskId: string | null;
  morale?: number;
  onMoraleChange?: (agentId: string, nextMorale: number) => void;
  onClose: () => void;
}) {
  const [logs, setLogs] = useState<AgentActivityLogRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [lastInteractionNote, setLastInteractionNote] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (!activeTaskId) {
      setLogs([]);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const client = createOfficeBrowserClient();
    const repo = createLogsRepository(client);

    repo
      .listTaskLogs(activeTaskId, 40)
      .then((rows) => {
        if (!cancelled) {
          setLogs(rows.filter((r) => r.agent_id === agent.id));
        }
      })
      .catch(() => {
        if (!cancelled) setLogs([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeTaskId, agent.id]);

  function handleBossAction(
    btn: (typeof INTERACTION_BUTTONS)[number],
  ): void {
    gameEventBus.emit('BOSS_INTERACT_AGENT', {
      agentId: agent.id,
      action: btn.action,
    });
    setLastInteractionNote(btn.feedback);
  }

  const moodLabel =
    morale >= 80
      ? '😊 Semangat Tinggi'
      : morale >= 50
        ? '🙂 Normal'
        : '😰 Perlu Disemangati';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/25"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l border-slate-800 bg-slate-950 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div
              className="flex h-12 w-12 items-center justify-center rounded-xl text-2xl"
              style={{
                backgroundColor: `${agent.accentColor}22`,
                border: `1px solid ${agent.accentColor}66`,
              }}
            >
              {agent.avatarEmoji}
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                {agent.displayName}{' '}
                <span className="font-mono text-xs font-normal text-slate-400">
                  @{agent.id}
                </span>
              </h3>
              <p className="text-xs text-slate-400">{agent.roleTitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-xs text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
            <p className="text-[10px] uppercase text-slate-500">Status Live</p>
            <p className="mt-1 font-mono font-semibold text-sky-300">
              {runtimeState?.state ?? 'IDLE'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
            <p className="text-[10px] uppercase text-slate-500">Lokasi Zona</p>
            <p className="mt-1 font-mono font-semibold text-emerald-300">
              {runtimeState?.zone ?? 'lounge'}
            </p>
          </div>
          <div className="col-span-2 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
            <p className="text-[10px] uppercase text-slate-500">
              Model AI &amp; Provider
            </p>
            <p className="mt-1 font-mono text-slate-200">
              {agent.provider} / {agent.model}
            </p>
            {agent.allowedMcpServers.length > 0 ? (
              <p className="mt-1 text-[11px] text-purple-300">
                🔌 MCP: {agent.allowedMcpServers.join(', ')}
              </p>
            ) : null}
          </div>
        </div>

        {/* Panel Interaksi Boss & Morale Meter (Phase 6D — 0 Token) */}
        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-900/75 p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200">
              🎮 Interaksi Boss
            </span>
            <span className="font-mono text-[11px] text-slate-300">
              Morale: {morale}% ({moodLabel})
            </span>
          </div>

          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full transition-all duration-300 ${
                morale >= 80
                  ? 'bg-emerald-400'
                  : morale >= 50
                    ? 'bg-amber-400'
                    : 'bg-rose-500'
              }`}
              style={{ width: `${morale}%` }}
            />
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            {INTERACTION_BUTTONS.map((btn) => (
              <button
                key={btn.action}
                type="button"
                onClick={() => handleBossAction(btn)}
                className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs font-medium transition active:scale-95 ${btn.className}`}
              >
                <span>{btn.label}</span>
                <span className="font-mono text-[10px] opacity-80">
                  {btn.deltaLabel}
                </span>
              </button>
            ))}
          </div>

          {lastInteractionNote ? (
            <p className="mt-2 text-[11px] text-sky-300">
              ✨ {lastInteractionNote}
            </p>
          ) : null}
        </div>

        {runtimeState?.bubbleText ? (
          <div className="mt-3 rounded-xl border border-sky-500/30 bg-sky-950/30 px-3 py-2 text-xs text-sky-200">
            💬 {runtimeState.bubbleText}
          </div>
        ) : null}

        <div className="mt-5 flex min-h-0 flex-1 flex-col">
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            📜 Activity Log pada Tiket Terkini
          </h4>
          <div className="flex-1 space-y-2 overflow-y-auto pr-1">
            {loading ? (
              <p className="text-xs text-slate-500">Memuat log aktivitas...</p>
            ) : logs.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-800 p-3 text-xs text-slate-500">
                Belum ada catatan aktivitas dari {agent.displayName} pada tiket
                ini.
              </p>
            ) : (
              logs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl border border-slate-800 bg-slate-900/60 p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
                    <span className="text-sky-300">{log.action_type}</span>
                    <span>
                      {formatShortTime(log.created_at)} •{' '}
                      {formatTokenCount(log.input_tokens + log.output_tokens)}{' '}
                      tok
                    </span>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-slate-300">
                    {log.message}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
