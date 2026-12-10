'use client';

import {
  DEFAULT_OFFICE_STAFF,
  type OfficeZoneTarget,
} from '@office/contracts';
import type { LiveAgentRuntimeState } from '@/hooks/useOfficeRealtime';

const ROOM_CARDS: Array<{
  zone: OfficeZoneTarget;
  title: string;
  subtitle: string;
  accent: string;
}> = [
  {
    zone: 'lounge',
    title: '☕ Lounge & Break Room',
    subtitle: 'Area istirahat saat status IDLE',
    accent: 'border-amber-500/30 bg-amber-950/10',
  },
  {
    zone: 'meeting',
    title: '📋 Meeting Room',
    subtitle: 'Briefing & pembagian sub-task',
    accent: 'border-sky-500/30 bg-sky-950/10',
  },
  {
    zone: 'desk',
    title: '💻 Specialist & Manager Pods',
    subtitle: 'Meja kerja Aria, Rian, Fira, & Bima',
    accent: 'border-indigo-500/30 bg-indigo-950/10',
  },
  {
    zone: 'server_rack',
    title: '🖥️ Build & Server Rack',
    subtitle: 'Verifikasi tsc / lint / build',
    accent: 'border-emerald-500/30 bg-emerald-950/10',
  },
];

/**
 * Stage kantor 2D Phase 1 (Floorplan Live Zone Preview).
 * Pada Phase 4 komponen ini di-upgrade menjadi Phaser 3 Tilemap + EasyStar.js Pathfinding
 * dengan tetap menggunakan kontrak agentStates yang sama persis.
 */
export function OfficeStagePreview({
  agentStates,
}: {
  agentStates: Record<string, LiveAgentRuntimeState>;
}) {
  return (
    <div className="relative flex min-h-[420px] flex-col justify-between rounded-2xl border border-slate-800 bg-slate-950 p-5">
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            🏢 Floorplan Kantor Virtual (Phase 1 Live Zone Stage)
          </h2>
          <p className="text-xs text-slate-400">
            Siap dipasang Phaser 3 Canvas &amp; EasyStar Pathfinding pada Phase 4
          </p>
        </div>
        <span className="rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1 font-mono text-[11px] text-slate-400">
          32x32 Grid Ready
        </span>
      </div>

      <div className="my-4 grid flex-1 grid-cols-1 gap-4 md:grid-cols-2">
        {ROOM_CARDS.map((room) => {
          const occupants = DEFAULT_OFFICE_STAFF.filter(
            (agent) => (agentStates[agent.id]?.zone ?? 'lounge') === room.zone,
          );

          return (
            <div
              key={room.zone}
              className={`flex flex-col justify-between rounded-xl border p-4 ${room.accent}`}
            >
              <div>
                <h3 className="text-sm font-semibold text-slate-200">
                  {room.title}
                </h3>
                <p className="text-xs text-slate-400">{room.subtitle}</p>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {occupants.length === 0 ? (
                  <span className="text-xs italic text-slate-600">
                    Ruangan kosong
                  </span>
                ) : (
                  occupants.map((agent) => {
                    const st = agentStates[agent.id];
                    return (
                      <div
                        key={agent.id}
                        className="flex items-center gap-2 rounded-lg border border-slate-700/80 bg-slate-900/90 px-2.5 py-1.5 text-xs shadow"
                      >
                        <span>{agent.avatarEmoji}</span>
                        <span className="font-semibold text-slate-100">
                          {agent.displayName}
                        </span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-sky-300">
                          {st?.state ?? 'IDLE'}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
