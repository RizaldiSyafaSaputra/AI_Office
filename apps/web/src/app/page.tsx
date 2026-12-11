'use client';

import { DEFAULT_OFFICE_STAFF } from '@office/contracts';
import {
  createOfficeBrowserClient,
  createProjectsRepository,
  type ProjectRow,
} from '@office/database';
import {
  AgentAvatarBadge,
  formatShortTime,
  TokenMeterBar,
} from '@office/ui';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CommandInputBar } from '@/features/command-console/CommandInputBar';
import { PlanApprovalPanel } from '@/features/command-console/PlanApprovalPanel';
import { gameEventBus } from '@/features/office-game/bridge/GameEventBus';
import { OfficeCanvasLoader } from '@/features/office-game/OfficeCanvasLoader';
import { OfficeStagePreview } from '@/features/office-game/OfficeStagePreview';
import { AgentInspectorDrawer } from '@/features/telemetry/AgentInspectorDrawer';
import { WorkerStatusBadge } from '@/features/telemetry/WorkerStatusBadge';
import { useActiveTask } from '@/hooks/useActiveTask';
import { useOfficeRealtime } from '@/hooks/useOfficeRealtime';

export default function OfficeDashboardPage() {
  const {
    supabaseConfigured,
    isWorkerOnline,
    agentStates,
    tokenStats,
    recentEvents,
  } = useOfficeRealtime();

  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [ownerEmail, setOwnerEmail] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'pixel' | 'grid'>('pixel');
  const [inspectedAgentId, setInspectedAgentId] = useState<string | null>(null);
  const { activeTask, activeSteps } = useActiveTask(selectedProjectId);

  useEffect(() => {
    return gameEventBus.on('AGENT_CLICKED', ({ agentId }) => {
      setInspectedAgentId(agentId);
    });
  }, []);

  const inspectedAgent = inspectedAgentId
    ? (DEFAULT_OFFICE_STAFF.find((a) => a.id === inspectedAgentId) ?? null)
    : null;

  useEffect(() => {
    if (!supabaseConfigured) return;

    const client = createOfficeBrowserClient();
    client.auth.getUser().then(({ data }) => {
      setOwnerEmail(data.user?.email ?? null);
    });

    const repo = createProjectsRepository(client);

    repo
      .listActiveProjects()
      .then((rows) => {
        setProjects(rows);
        if (rows[0]) {
          setSelectedProjectId(rows[0].id);
        }
      })
      .catch(() => {
        // Akan kosong jika belum login atau migrasi SQL belum dijalankan
      });
  }, [supabaseConfigured]);

  return (
    <main className="mx-auto flex min-h-screen max-w-7xl flex-col gap-5 p-4 md:p-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 px-5 py-3.5">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-white">
            🕹️ AI Pixel Office
          </h1>
          <p className="text-xs text-slate-400">
            Multi-Agent Virtual Software House • Gemini-First Modular Stack
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <WorkerStatusBadge
            supabaseConfigured={supabaseConfigured}
            isWorkerOnline={isWorkerOnline}
          />
          {ownerEmail ? (
            <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs text-sky-300">
              👤 {ownerEmail}
            </span>
          ) : (
            <Link
              href="/login"
              className="rounded-full bg-sky-600 px-3.5 py-1 text-xs font-semibold text-white hover:bg-sky-500"
            >
              🔐 Login Owner
            </Link>
          )}
        </div>
      </header>

      {/* Main Grid: Stage + Command Console (Kiri) & Roster + Telemetry (Kanan) */}
      <div className="grid flex-1 grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="flex flex-col gap-4 lg:col-span-8">
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setViewMode('pixel')}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                viewMode === 'pixel'
                  ? 'bg-sky-600 text-white'
                  : 'border border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              🕹️ 2D Pixel Office
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                viewMode === 'grid'
                  ? 'bg-sky-600 text-white'
                  : 'border border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              📋 Zone Grid
            </button>
          </div>

          {viewMode === 'pixel' ? (
            <OfficeCanvasLoader
              agentStates={agentStates}
              activeTaskStatus={activeTask?.status ?? 'IDLE'}
            />
          ) : (
            <OfficeStagePreview agentStates={agentStates} />
          )}

          <CommandInputBar
            projects={projects}
            selectedProjectId={selectedProjectId}
            onSelectProject={setSelectedProjectId}
            onProjectCreated={(created) =>
              setProjects((prev) =>
                [...prev, created].sort((a, b) => a.name.localeCompare(b.name)),
              )
            }
          />
          <PlanApprovalPanel task={activeTask} steps={activeSteps} />
        </section>

        <aside className="flex flex-col gap-4 lg:col-span-4">
          <TokenMeterBar
            inputTokens={Math.max(
              tokenStats.inputTokens,
              activeTask?.total_input_tokens ?? 0,
            )}
            outputTokens={Math.max(
              tokenStats.outputTokens,
              activeTask?.total_output_tokens ?? 0,
            )}
            cachedTokens={Math.max(
              tokenStats.cachedTokens,
              activeTask?.total_cached_tokens ?? 0,
            )}
          />

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
              👥 Tim Karyawan AI (4 Staff)
            </h3>
            <div className="space-y-2.5">
              {DEFAULT_OFFICE_STAFF.map((agent) => {
                const st = agentStates[agent.id];
                return (
                  <button
                    key={agent.id}
                    type="button"
                    onClick={() => setInspectedAgentId(agent.id)}
                    className="block w-full text-left transition hover:scale-[1.01]"
                  >
                    <AgentAvatarBadge
                      agent={agent}
                      state={st?.state ?? 'IDLE'}
                      bubbleText={st?.bubbleText}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
              📡 Live Event Stream
            </h3>
            {recentEvents.length === 0 ? (
              <p className="text-xs text-slate-500">
                Belum ada aktivitas real-time. Nyalakan Local Worker &amp; kirim
                tugas dari Web atau Telegram.
              </p>
            ) : (
              <ul className="space-y-1.5 font-mono text-[11px] text-slate-300">
                {recentEvents.slice(0, 8).map((ev, idx) => (
                  <li
                    key={`${ev.timestamp}-${idx}`}
                    className="rounded bg-slate-950/70 px-2 py-1"
                  >
                    <span className="text-slate-500">
                      [{formatShortTime(ev.timestamp)}]
                    </span>{' '}
                    {ev.type}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
      {inspectedAgent ? (
        <AgentInspectorDrawer
          agent={inspectedAgent}
          runtimeState={agentStates[inspectedAgent.id]}
          activeTaskId={activeTask?.id ?? null}
          onClose={() => setInspectedAgentId(null)}
        />
      ) : null}
    </main>
  );
}
