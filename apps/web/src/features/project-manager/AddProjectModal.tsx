'use client';

import {
  createOfficeBrowserClient,
  createProjectsRepository,
  type ProjectRow,
} from '@office/database';
import { useState } from 'react';

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function AddProjectModal({
  onCreated,
  onClose,
}: {
  onCreated: (project: ProjectRow) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [folderName, setFolderName] = useState('');
  const [defaultBranch, setDefaultBranch] = useState('main');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const resolvedPath = folderName.includes(':')
    ? folderName.replace(/\\/g, '/')
    : `D:/Project Experiment/${folderName.trim() || toSlug(name) || 'nama-folder'}`;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;

    setErrorMsg(null);
    setSaving(true);
    try {
      const client = createOfficeBrowserClient();
      const { data: userData } = await client.auth.getUser();
      if (!userData.user) {
        setErrorMsg('Silakan login Owner terlebih dahulu.');
        return;
      }

      const repo = createProjectsRepository(client);
      const slug = `${toSlug(name)}-${Date.now().toString().slice(-4)}`;
      const created = await repo.createProject({
        ownerId: userData.user.id,
        name: name.trim(),
        slug,
        localPath: resolvedPath,
        defaultBranch: defaultBranch.trim() || 'main',
      });

      onCreated(created);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-4 rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">
            📁 Tambah Project / Folder Uji Coba
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-slate-400 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-300">
            Nama Project
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: Uji Coba Todo App"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-300">
            Nama Folder di D:/Project Experiment (atau Path Lengkap)
          </label>
          <input
            type="text"
            value={folderName}
            onChange={(e) => setFolderName(e.target.value)}
            placeholder="Contoh: uji-coba-todo"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
          />
          <p className="mt-1 font-mono text-[11px] text-slate-400">
            Target Path: {resolvedPath}
          </p>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-300">
            Branch Utama Git
          </label>
          <input
            type="text"
            value={defaultBranch}
            onChange={(e) => setDefaultBranch(e.target.value)}
            placeholder="main"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
          />
        </div>

        {errorMsg ? (
          <p className="rounded-lg bg-rose-950/60 px-3 py-2 text-xs text-rose-300">
            ⚠️ {errorMsg}
          </p>
        ) : null}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-700 px-3.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving || !name.trim()}
            className="rounded-xl bg-sky-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : '+ Simpan Project'}
          </button>
        </div>
      </form>
    </div>
  );
}
