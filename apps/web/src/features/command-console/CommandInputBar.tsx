'use client';

import type { ProjectRow } from '@office/database';
import { useState } from 'react';
import { AddProjectModal } from '@/features/project-manager/AddProjectModal';
import { ProjectMemoryModal } from '@/features/project-manager/ProjectMemoryModal';
import { useOfficeCommand } from '@/hooks/useOfficeCommand';

export function CommandInputBar({
  projects,
  selectedProjectId,
  onSelectProject,
  onProjectCreated,
}: {
  projects: ProjectRow[];
  selectedProjectId: string;
  onSelectProject: (id: string) => void;
  onProjectCreated?: (project: ProjectRow) => void;
}) {
  const [prompt, setPrompt] = useState('');
  const [sentNotice, setSentNotice] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showMemoryModal, setShowMemoryModal] = useState(false);
  const { sendCommand, isSending, lastError } = useOfficeCommand();
  const activeProject =
    projects.find((p) => p.id === selectedProjectId) ?? null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!prompt.trim() || !selectedProjectId) return;

    const ok = await sendCommand({
      projectId: selectedProjectId,
      commandType: 'CREATE_TASK',
      payload: { prompt: prompt.trim() },
    });

    if (ok) {
      setSentNotice('Perintah dikirim ke Manager AI (Aria)!');
      setPrompt('');
      setTimeout(() => setSentNotice(null), 4000);
    }
  }

  return (
    <>
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 shadow-lg"
      >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          💻 Web Command Console (Sinkron dengan Telegram)
        </span>
        <div className="flex w-full flex-wrap items-center gap-1.5">
          <select
            value={selectedProjectId}
            onChange={(e) => onSelectProject(e.target.value)}
            className="min-w-0 flex-1 truncate rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
          >
            {projects.length === 0 ? (
              <option value="">Belum ada project di Supabase</option>
            ) : (
              projects.map((p) => (
                <option key={p.id} value={p.id}>
                  📁 {p.name} ({p.local_path})
                </option>
              ))
            )}
          </select>
          <button
            type="button"
            disabled={!activeProject}
            onClick={() => setShowMemoryModal(true)}
            className="rounded-lg border border-purple-500/40 bg-purple-500/10 px-2.5 py-1 text-xs font-medium text-purple-300 hover:bg-purple-500/20 disabled:opacity-40"
          >
            🧠 Memory
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-300 hover:bg-sky-500/20"
          >
            + Project Baru
          </button>
        </div>
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Beri perintah ke Aria (Manager AI)... misal: 'Tambahkan filter tanggal pada halaman export'"
          className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-sky-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={isSending || !prompt.trim() || !selectedProjectId}
          className="rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSending ? 'Mengirim...' : 'Kirim Tugas'}
        </button>
      </div>

      {lastError ? (
        <p className="mt-2 text-xs text-rose-400">⚠️ {lastError}</p>
      ) : null}
        {sentNotice ? (
          <p className="mt-2 text-xs text-emerald-400">✅ {sentNotice}</p>
        ) : null}
      </form>

      {showAddModal ? (
        <AddProjectModal
          onClose={() => setShowAddModal(false)}
          onCreated={(created) => {
            onProjectCreated?.(created);
            onSelectProject(created.id);
          }}
        />
      ) : null}

      {showMemoryModal && activeProject ? (
        <ProjectMemoryModal
          project={activeProject}
          onClose={() => setShowMemoryModal(false)}
        />
      ) : null}
    </>
  );
}
