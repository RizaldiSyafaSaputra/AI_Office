'use client';

import {
  createOfficeBrowserClient,
  createProjectsRepository,
  type ProjectMemoryRow,
  type ProjectRow,
} from '@office/database';
import { useCallback, useEffect, useState } from 'react';

export function ProjectMemoryModal({
  project,
  onClose,
}: {
  project: ProjectRow;
  onClose: () => void;
}) {
  const [memories, setMemories] = useState<ProjectMemoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [memoryKey, setMemoryKey] = useState('conventions');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadMemories = useCallback(async () => {
    setLoading(true);
    try {
      const client = createOfficeBrowserClient();
      const repo = createProjectsRepository(client);
      const rows = await repo.getProjectMemories(project.id);
      setMemories(rows);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [project.id]);

  useEffect(() => {
    void loadMemories();
  }, [loadMemories]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!memoryKey.trim() || !content.trim()) return;

    setSaving(true);
    setNotice(null);
    try {
      const client = createOfficeBrowserClient();
      const repo = createProjectsRepository(client);
      await repo.upsertProjectMemory({
        projectId: project.id,
        memoryKey: memoryKey.trim().toLowerCase().replace(/\s+/g, '_'),
        content: content.trim(),
        updatedByAgent: 'boss',
      });
      setContent('');
      setNotice('Memori project berhasil disimpan! AI akan langsung membacanya di tugas berikutnya.');
      await loadMemories();
    } catch (err) {
      setNotice(`⚠️ ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-sm font-bold text-white">
              🧠 Project Memory — {project.name}
            </h3>
            <p className="text-xs text-slate-400">
              Catatan arsitektur &amp; aturan kode agar tim AI tidak memindai ulang dari nol (hemat token).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-xs text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="my-4 flex-1 space-y-3 overflow-y-auto pr-1">
          {loading ? (
            <p className="text-xs text-slate-500">Memuat memori project...</p>
          ) : memories.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 p-4 text-center text-xs text-slate-400">
              Belum ada catatan memori untuk project ini. Memori akan terisi
              otomatis setelah tugas di-Merge, atau kamu bisa menambah aturan
              manual di bawah.
            </div>
          ) : (
            memories.map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-slate-800 bg-slate-950/70 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMemoryKey(m.memory_key);
                      setContent(m.content);
                    }}
                    className="font-mono text-xs font-semibold text-sky-300 hover:underline"
                    title="Klik untuk mengedit memori ini"
                  >
                    #{m.memory_key}
                  </button>
                  <span className="font-mono text-[10px] text-slate-500">
                    by @{m.updated_by_agent}
                  </span>
                </div>
                <pre className="mt-1.5 whitespace-pre-wrap font-sans text-xs text-slate-300">
                  {m.content}
                </pre>
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={handleSave}
          className="space-y-2.5 border-t border-slate-800 pt-3"
        >
          <div className="flex gap-2">
            <input
              type="text"
              required
              value={memoryKey}
              onChange={(e) => setMemoryKey(e.target.value)}
              placeholder="Key (misal: conventions, stack_rules)"
              className="w-48 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            />
            <span className="self-center text-[11px] text-slate-500">
              Klik key di atas untuk edit cepat
            </span>
          </div>

          <textarea
            rows={3}
            required
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Tulis aturan singkat project... misal: 'Gunakan TypeScript strict, komponen UI pakai Tailwind v4, hindari library eksternal berat.'"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
          />

          {notice ? (
            <p className="text-xs text-emerald-400">{notice}</p>
          ) : null}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-3.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
            >
              Tutup
            </button>
            <button
              type="submit"
              disabled={saving || !content.trim()}
              className="rounded-xl bg-sky-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Memori'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
