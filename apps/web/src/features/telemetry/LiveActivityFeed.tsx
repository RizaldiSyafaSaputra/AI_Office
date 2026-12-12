'use client';

import {
  DEFAULT_OFFICE_STAFF,
  type OfficeRealtimeEvent,
  type OfficeZoneTarget,
  type TaskStatus,
} from '@office/contracts';
import { formatShortTime, formatTokenCount } from '@office/ui';
import { useMemo, useState } from 'react';

type FeedFilter = 'all' | 'agent' | 'task' | 'token';

interface FormattedFeedItem {
  key: string;
  category: Exclude<FeedFilter, 'all'>;
  icon: string;
  title: string;
  description: string;
  badgeText: string;
  badgeClass: string;
  timestamp: string;
  repeatCount: number;
}

const ZONE_LABELS: Record<OfficeZoneTarget, string> = {
  lounge: 'Lounge',
  meeting: 'Ruang Meeting',
  desk: 'Meja Kerja',
  server_rack: 'Server Rack',
};

const TASK_STATUS_META: Record<
  TaskStatus,
  { icon: string; label: string; badgeClass: string }
> = {
  PLANNING: {
    icon: '📝',
    label: 'Menyusun Rencana',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  WAITING_APPROVAL: {
    icon: '⏳',
    label: 'Menunggu Approval',
    badgeClass: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/40',
  },
  IN_PROGRESS: {
    icon: '🚀',
    label: 'Sedang Dikerjakan',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  VERIFYING: {
    icon: '🧪',
    label: 'Verifikasi Kode',
    badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  },
  REVIEW_READY: {
    icon: '🌿',
    label: 'Siap Review & Merge',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  },
  MERGED: {
    icon: '✅',
    label: 'Berhasil Di-Merge',
    badgeClass: 'bg-green-500/20 text-green-300 border-green-500/40',
  },
  ROLLED_BACK: {
    icon: '⏪',
    label: 'Di-Rollback',
    badgeClass: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
  },
  FAILED: {
    icon: '❌',
    label: 'Eksekusi Terhenti',
    badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  },
  CANCELLED: {
    icon: '🛑',
    label: 'Dibatalkan',
    badgeClass: 'bg-zinc-500/20 text-zinc-400 border-zinc-500/30',
  },
};

function formatRealtimeEvent(ev: OfficeRealtimeEvent): Omit<FormattedFeedItem, 'key' | 'repeatCount'> {
  if (ev.type === 'AGENT_STATE_CHANGED') {
    const profile = DEFAULT_OFFICE_STAFF.find((a) => a.id === ev.agentId);
    const name = profile?.displayName ?? ev.agentId;
    const icon = profile?.avatarEmoji ?? '🤖';
    const zoneLabel = ZONE_LABELS[ev.targetZone] ?? ev.targetZone;

    let description = ev.bubbleText?.trim() ?? '';
    if (!description) {
      if (ev.state === 'IDLE') description = `Kembali bersantai di ${zoneLabel}.`;
      else if (ev.state === 'BRIEFING')
        description = `Mengikuti briefing tugas di ${zoneLabel}.`;
      else if (ev.state === 'CELEBRATING')
        description = `Menyelesaikan tugas dengan sukses!`;
      else if (ev.state === 'ERROR_FIXING')
        description = `Menangani kendala eksekusi di ${zoneLabel}.`;
      else description = `Sedang bekerja di ${zoneLabel}.`;
    }

    const badgeClass =
      ev.state === 'WORKING'
        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
        : ev.state === 'BRIEFING'
          ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
          : ev.state === 'ERROR_FIXING'
            ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
            : ev.state === 'CELEBRATING'
              ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
              : 'bg-slate-700/40 text-slate-400 border-slate-700';

    return {
      category: 'agent',
      icon,
      title: `${name} • ${zoneLabel}`,
      description,
      badgeText: ev.state,
      badgeClass,
      timestamp: ev.timestamp,
    };
  }

  if (ev.type === 'TASK_STATUS_CHANGED') {
    const meta = TASK_STATUS_META[ev.status];
    return {
      category: 'task',
      icon: meta.icon,
      title: `Status Tiket: ${meta.label}`,
      description:
        ev.summary?.trim() || `Tiket berpindah ke status ${meta.label}.`,
      badgeText: meta.label,
      badgeClass: meta.badgeClass,
      timestamp: ev.timestamp,
    };
  }

  // TOKEN_UPDATED
  const profile = DEFAULT_OFFICE_STAFF.find((a) => a.id === ev.agentId);
  const name = profile?.displayName ?? ev.agentId;
  const total = ev.inputTokens + ev.outputTokens;
  return {
    category: 'token',
    icon: '🪙',
    title: `Token Dipakai oleh ${name}`,
    description: `+${formatTokenCount(total)} token (In: ${formatTokenCount(ev.inputTokens)}, Out: ${formatTokenCount(ev.outputTokens)}${ev.cachedTokens > 0 ? `, Cached: ${formatTokenCount(ev.cachedTokens)}` : ''})`,
    badgeText: `+${formatTokenCount(total)}`,
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    timestamp: ev.timestamp,
  };
}

/**
 * Live Activity Feed modern dengan bahasa Indonesia yang jelas, ikon peran/status,
 * filter kategori, dan pengelompokan otomatis untuk mencegah spam log berulang.
 */
export function LiveActivityFeed({
  events,
  onClear,
}: {
  events: OfficeRealtimeEvent[];
  onClear?: () => void;
}) {
  const [filter, setFilter] = useState<FeedFilter>('all');

  const items = useMemo(() => {
    const grouped: FormattedFeedItem[] = [];

    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (!ev) continue;
      const formatted = formatRealtimeEvent(ev);
      if (filter !== 'all' && formatted.category !== filter) continue;

      const prev = grouped[grouped.length - 1];
      if (
        prev &&
        prev.title === formatted.title &&
        prev.description === formatted.description &&
        prev.badgeText === formatted.badgeText
      ) {
        prev.repeatCount += 1;
        continue;
      }

      grouped.push({
        ...formatted,
        key: `${ev.timestamp}-${i}`,
        repeatCount: 1,
      });
    }

    return grouped.slice(0, 15);
  }, [events, filter]);

  const filterButtons: Array<{ id: FeedFilter; label: string }> = [
    { id: 'all', label: 'Semua' },
    { id: 'agent', label: 'Tim AI' },
    { id: 'task', label: 'Tiket' },
    { id: 'token', label: 'Token' },
  ];

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-3.5">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
          📡 Aktivitas Kantor Live
        </h3>
        {events.length > 0 && onClear ? (
          <button
            type="button"
            onClick={onClear}
            className="text-[11px] text-slate-500 hover:text-slate-300"
          >
            Bersihkan
          </button>
        ) : null}
      </div>

      <div className="mb-3 flex flex-wrap gap-1">
        {filterButtons.map((btn) => (
          <button
            key={btn.id}
            type="button"
            onClick={() => setFilter(btn.id)}
            className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
              filter === btn.id
                ? 'bg-sky-600 text-white'
                : 'border border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 p-3 text-center text-xs text-slate-500">
          Belum ada aktivitas pada filter ini. Kirim perintah atau klik{' '}
          <span className="text-sky-400">🎮 Tes Animasi</span> untuk melihat
          aliran aktivitas live.
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li
              key={item.key}
              className="rounded-xl border border-slate-800/80 bg-slate-950/75 p-2.5 transition hover:border-slate-700"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="text-sm leading-none">{item.icon}</span>
                  <span className="truncate text-xs font-semibold text-slate-100">
                    {item.title}
                  </span>
                  {item.repeatCount > 1 ? (
                    <span className="rounded bg-slate-800 px-1 font-mono text-[10px] text-slate-300">
                      ×{item.repeatCount}
                    </span>
                  ) : null}
                </div>
                <span className="shrink-0 font-mono text-[10px] text-slate-500">
                  {formatShortTime(item.timestamp)}
                </span>
              </div>

              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                {item.description}
              </p>

              <div className="mt-1.5">
                <span
                  className={`inline-block rounded-full border px-2 py-0.5 font-mono text-[9px] font-medium ${item.badgeClass}`}
                >
                  {item.badgeText}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
