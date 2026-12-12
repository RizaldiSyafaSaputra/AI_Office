'use client';

import { DEFAULT_OFFICE_STAFF, type AgentProfile } from '@office/contracts';
import {
  createOfficeBrowserClient,
  createOfficeSettingsRepository,
  createProjectsRepository,
  type OfficeAiProviderRow,
  type OfficeCharacterRow,
  type ProjectRow,
} from '@office/database';
import { AgentAvatarBadge, TokenMeterBar } from '@office/ui';
import { ChevronLeft, ChevronRight, Settings } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { CommandInputBar } from '@/features/command-console/CommandInputBar';
import { PlanApprovalPanel } from '@/features/command-console/PlanApprovalPanel';
import { gameEventBus } from '@/features/office-game/bridge/GameEventBus';
import {
  OFFICE_NPC_ROSTER,
  type FloorNumber,
} from '@/features/office-game/config/npcRoster.config';
import { OfficeCanvasLoader } from '@/features/office-game/OfficeCanvasLoader';
import { OfficeSettingsModal } from '@/features/settings/OfficeSettingsModal';
import { AgentInspectorDrawer } from '@/features/telemetry/AgentInspectorDrawer';
import { LiveActivityFeed } from '@/features/telemetry/LiveActivityFeed';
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
    clearRecentEvents,
  } = useOfficeRealtime();

  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [ownerEmail, setOwnerEmail] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'pixel' | '3d'>('pixel');
  const [isLeftHudOpen, setIsLeftHudOpen] = useState(true);
  const [isTopBarExpanded, setIsTopBarExpanded] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [officeCharacters, setOfficeCharacters] = useState<
    OfficeCharacterRow[]
  >([]);
  const [aiProviders, setAiProviders] = useState<OfficeAiProviderRow[]>([]);
  const [mounted, setMounted] = useState(false);
  const [inspectedAgentId, setInspectedAgentId] = useState<string | null>(null);
  const [agentMorales, setAgentMorales] = useState<Record<string, number>>(() =>
    Object.fromEntries(
      [...DEFAULT_OFFICE_STAFF, ...OFFICE_NPC_ROSTER].map((a) => [a.id, 85]),
    ),
  );
  const { activeTask, activeSteps } = useActiveTask(selectedProjectId);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const unsubClick = gameEventBus.on('AGENT_CLICKED', ({ agentId }) => {
      setInspectedAgentId(agentId);
    });
    const unsubInteract = gameEventBus.on(
      'BOSS_INTERACT_AGENT',
      ({ agentId, action }) => {
        const deltaMap = {
          praise: 10,
          coffee: 12,
          greet: 5,
          scold: -12,
        } as const;
        setAgentMorales((prev) => ({
          ...prev,
          [agentId]: Math.max(
            15,
            Math.min(100, (prev[agentId] ?? 85) + deltaMap[action]),
          ),
        }));
      },
    );
    return () => {
      unsubClick();
      unsubInteract();
    };
  }, []);

  // Gabungkan profil default dengan pengaturan terbaru dari Supabase (office_characters)
  const mergedResidents = useMemo<AgentProfile[]>(() => {
    const dbMap = new Map(officeCharacters.map((c) => [c.id, c]));
    return [...DEFAULT_OFFICE_STAFF, ...OFFICE_NPC_ROSTER].map((base) => {
      const db = dbMap.get(base.id);
      if (!db) return base;
      return {
        ...base,
        displayName: db.display_name,
        roleTitle: db.is_ai_worker
          ? db.role_title
          : `${db.role_title} (NPC)`,
        provider: db.provider_id ?? 'google',
        model: db.model_id,
      };
    });
  }, [officeCharacters]);

  const activeAiStaff = useMemo<AgentProfile[]>(() => {
    if (officeCharacters.length === 0) return [...DEFAULT_OFFICE_STAFF];
    const activeIds = new Set(
      officeCharacters.filter((c) => c.is_ai_worker).map((c) => c.id),
    );
    return mergedResidents.filter((r) => activeIds.has(r.id));
  }, [mergedResidents, officeCharacters]);

  const inspectedAgent = inspectedAgentId
    ? (mergedResidents.find((a) => a.id === inspectedAgentId) ?? null)
    : null;

  const needsBossAttention =
    activeTask?.status === 'WAITING_APPROVAL' ||
    activeTask?.status === 'REVIEW_READY';

  useEffect(() => {
    if (!supabaseConfigured) return;

    const client = createOfficeBrowserClient();
    client.auth.getUser().then(({ data }) => {
      setOwnerEmail(data.user?.email ?? null);
    });

    const repo = createProjectsRepository(client);
    const settingsRepo = createOfficeSettingsRepository(client);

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

    Promise.all([settingsRepo.listCharacters(), settingsRepo.listProviders()])
      .then(([chars, provs]) => {
        setOfficeCharacters(chars);
        setAiProviders(provs);
      })
      .catch(() => {
        // Fallback ke roster default jika belum login
      });
  }, [supabaseConfigured]);

  // Sinkronkan nama & lantai karakter dari Supabase ke kanvas Phaser 3 saat ready
  useEffect(() => {
    if (officeCharacters.length === 0) return;
    const syncAll = () => {
      for (const c of officeCharacters) {
        gameEventBus.emit('CHARACTER_PROFILE_UPDATED', {
          agentId: c.id,
          displayName: c.display_name,
          homeFloor: (c.home_floor as FloorNumber) || 1,
        });
      }
    };
    syncAll();
    const unsubReady = gameEventBus.on('SCENE_READY', syncAll);
    return () => {
      unsubReady();
    };
  }, [officeCharacters]);

  if (!mounted) {
    return (
      <main className="flex h-screen w-screen items-center justify-center bg-[#020617] text-xs text-slate-400">
        🕹️ Menyiapkan AI Pixel Office...
      </main>
    );
  }

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#020617]">
      {/* FULLSCREEN OFFICE STAGE */}
      <div className="h-full w-full">
        {viewMode === 'pixel' ? (
          <OfficeCanvasLoader
            agentStates={agentStates}
            activeTaskStatus={activeTask?.status ?? 'IDLE'}
            fullscreen
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center p-6">
            <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-950/90 p-7 text-center shadow-2xl backdrop-blur-md">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-sky-500/30 bg-sky-500/10 text-3xl">
                🧊
              </div>
              <span className="inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-300">
                🚧 Phase 6B — Segera Hadir
              </span>
              <h2 className="mt-3 text-base font-bold text-white">
                Tampilan Kantor 3D Masih Dalam Tahap Pengembangan
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Mode 3D Virtual Office (Low-Poly / Voxel dengan OrbitControl
                360° & multi-lantai) sedang disiapkan. Sementara ini kamu bisa
                menggunakan mode 2D Pixel Office 3 Lantai.
              </p>
              <button
                type="button"
                onClick={() => setViewMode('pixel')}
                className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-sky-500"
              >
                🕹️ Kembali ke 2D Pixel Office
              </button>
            </div>
          </div>
        )}
      </div>

      {/* COLLAPSIBLE TOP-RIGHT STATUS & MODE BAR + IKON SETTINGS (Default ringkas agar tidak menutup ruangan atas) */}
      <header className="fixed right-3 top-3 z-20 flex items-center gap-1.5 rounded-xl border border-slate-800/90 bg-slate-950/85 px-2 py-1.5 shadow-xl backdrop-blur-md">
        <button
          type="button"
          onClick={() => setIsSettingsOpen(true)}
          title="Pengaturan Karakter, NPC & Provider AI"
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-300 transition hover:border-sky-500/50 hover:bg-slate-800 hover:text-sky-300"
        >
          <Settings className="h-3.5 w-3.5" />
        </button>

        {isTopBarExpanded ? (
          <>
            <div className="flex items-center rounded-lg border border-slate-800 bg-slate-900 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setViewMode('pixel')}
                className={`rounded-md px-2 py-1 font-medium transition ${
                  viewMode === 'pixel'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                🕹️ 2D
              </button>
              <button
                type="button"
                onClick={() => setViewMode('3d')}
                className={`rounded-md px-2 py-1 font-medium transition ${
                  viewMode === '3d'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                🧊 3D
              </button>
            </div>

            <WorkerStatusBadge
              supabaseConfigured={supabaseConfigured}
              isWorkerOnline={isWorkerOnline}
            />

            {ownerEmail ? (
              <span className="hidden rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-[11px] text-sky-300 md:inline-flex">
                👤 {ownerEmail}
              </span>
            ) : (
              <Link
                href="/login"
                className="rounded-full bg-sky-600 px-3 py-1 text-xs font-semibold text-white hover:bg-sky-500"
              >
                🔐 Login
              </Link>
            )}

            <button
              type="button"
              onClick={() => setIsTopBarExpanded(false)}
              title="Ciutkan Status Bar"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setIsTopBarExpanded(true)}
            title="Buka Status Worker, Mode 2D/3D & Akun"
            className="flex items-center gap-2 rounded-lg px-1.5 py-0.5 text-[11px] font-medium text-slate-200 transition hover:bg-slate-900"
          >
            <ChevronLeft className="h-3.5 w-3.5 text-slate-400" />
            <span
              className={`h-2 w-2 rounded-full ${
                isWorkerOnline ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            <span>{isWorkerOnline ? 'Online' : 'Offline'}</span>
          </button>
        )}
      </header>

      {/* COLLAPSIBLE LEFT HUD PANEL + FLOATING ARROW TOGGLE */}
      <aside
        className={`fixed bottom-0 left-0 top-0 z-30 flex w-[390px] max-w-[88vw] flex-col border-r border-slate-800/90 bg-slate-950/90 shadow-2xl backdrop-blur-md transition-transform duration-300 ease-out ${
          isLeftHudOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Tombol Panah Hide / Unhide Menempel di Sisi Kanan Panel */}
        <button
          type="button"
          onClick={() => setIsLeftHudOpen((v) => !v)}
          title={
            isLeftHudOpen
              ? 'Sembunyikan Panel (Mode Fullscreen)'
              : 'Tampilkan Panel Kontrol & Log'
          }
          className="group absolute -right-10 top-1/2 flex h-16 w-10 -translate-y-1/2 items-center justify-center rounded-r-xl border border-l-0 border-slate-700/90 bg-slate-950/90 text-slate-300 shadow-xl backdrop-blur-md transition hover:bg-slate-900 hover:text-white"
        >
          {isLeftHudOpen ? (
            <ChevronLeft className="h-5 w-5" />
          ) : (
            <div className="relative flex items-center justify-center">
              <ChevronRight className="h-5 w-5" />
              {needsBossAttention ? (
                <span className="absolute -right-1 -top-2 h-2.5 w-2.5 animate-ping rounded-full bg-amber-400" />
              ) : null}
              {needsBossAttention ? (
                <span className="absolute -right-1 -top-2 h-2.5 w-2.5 rounded-full bg-amber-400" />
              ) : null}
            </div>
          )}
        </button>

        {/* Brand Header Panel Kiri */}
        <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-3.5">
          <div>
            <h1 className="text-sm font-bold tracking-tight text-white">
              🕹️ AI Pixel Office
            </h1>
            <p className="text-[11px] text-slate-400">
              Command Center • Gemini-First Stack
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsLeftHudOpen(false)}
            className="rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] text-slate-400 hover:text-white"
          >
            Fullscreen ◀
          </button>
        </div>

        {/* Konten Panel Kiri (Scrollable) */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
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

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-3.5">
            <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
              👥 Tim Karyawan AI Aktif ({activeAiStaff.length} Staff)
            </h3>
            <div className="space-y-2">
              {activeAiStaff.map((agent) => {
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

          <LiveActivityFeed
            events={recentEvents}
            onClear={clearRecentEvents}
          />
        </div>
      </aside>

      {inspectedAgent ? (
        <AgentInspectorDrawer
          agent={inspectedAgent}
          runtimeState={agentStates[inspectedAgent.id]}
          activeTaskId={activeTask?.id ?? null}
          morale={agentMorales[inspectedAgent.id] ?? 85}
          onMoraleChange={(agentId, nextMorale) =>
            setAgentMorales((prev) => ({ ...prev, [agentId]: nextMorale }))
          }
          onClose={() => setInspectedAgentId(null)}
        />
      ) : null}

      {isSettingsOpen ? (
        <OfficeSettingsModal
          characters={officeCharacters}
          providers={aiProviders}
          onCharactersChange={setOfficeCharacters}
          onProvidersChange={setAiProviders}
          onClose={() => setIsSettingsOpen(false)}
        />
      ) : null}
    </main>
  );
}
