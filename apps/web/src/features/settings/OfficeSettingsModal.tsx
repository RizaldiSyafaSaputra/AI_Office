'use client';

import {
  createOfficeBrowserClient,
  createOfficeSettingsRepository,
  type OfficeAiProviderRow,
  type OfficeCharacterRow,
} from '@office/database';
import { Check, Pencil, Plus, RefreshCw, Save, Settings, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { gameEventBus } from '@/features/office-game/bridge/GameEventBus';
import type { FloorNumber } from '@/features/office-game/config/npcRoster.config';

export interface OfficeSettingsModalProps {
  characters: OfficeCharacterRow[];
  providers: OfficeAiProviderRow[];
  onCharactersChange: (next: OfficeCharacterRow[]) => void;
  onProvidersChange: (next: OfficeAiProviderRow[]) => void;
  onClose: () => void;
}

const PROVIDER_PRESETS: Array<{
  label: string;
  id: string;
  display_name: string;
  sdk_type: 'google' | 'anthropic' | 'openai-compatible';
  base_url: string;
  env_key_name: string;
  modelsText: string;
}> = [
  {
    label: '⚡ 9Router Proxy (Lokal)',
    id: '9router',
    display_name: '9Router Local Gateway',
    sdk_type: 'openai-compatible',
    base_url: 'http://localhost:20128/v1',
    env_key_name: 'NINEROUTER_API_KEY',
    modelsText: '',
  },
  {
    label: '🟣 Claude (Anthropic)',
    id: 'anthropic',
    display_name: 'Anthropic Claude',
    sdk_type: 'anthropic',
    base_url: '',
    env_key_name: 'ANTHROPIC_API_KEY',
    modelsText: 'claude-3-7-sonnet-latest, claude-3-5-haiku-latest',
  },
  {
    label: '🔵 DeepSeek',
    id: 'deepseek',
    display_name: 'DeepSeek',
    sdk_type: 'openai-compatible',
    base_url: 'https://api.deepseek.com/v1',
    env_key_name: 'DEEPSEEK_API_KEY',
    modelsText: 'deepseek-chat, deepseek-reasoner',
  },
  {
    label: '🟢 OpenAI / ChatGPT',
    id: 'openai',
    display_name: 'OpenAI ChatGPT',
    sdk_type: 'openai-compatible',
    base_url: 'https://api.openai.com/v1',
    env_key_name: 'OPENAI_API_KEY',
    modelsText: 'gpt-4o-mini, gpt-4o, o3-mini',
  },
  {
    label: '🟠 OpenRouter',
    id: 'openrouter',
    display_name: 'OpenRouter',
    sdk_type: 'openai-compatible',
    base_url: 'https://openrouter.ai/api/v1',
    env_key_name: 'OPENROUTER_API_KEY',
    modelsText: 'anthropic/claude-3.5-sonnet, deepseek/deepseek-chat',
  },
];

export function OfficeSettingsModal({
  characters,
  providers,
  onCharactersChange,
  onProvidersChange,
  onClose,
}: OfficeSettingsModalProps) {
  const [activeTab, setActiveTab] = useState<'characters' | 'providers'>(
    'characters',
  );
  const [floorFilter, setFloorFilter] = useState<'all' | 1 | 2 | 3>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCharId, setSelectedCharId] = useState<string>(
    characters[0]?.id ?? 'manager',
  );

  // Form state untuk karakter terpilih
  const selectedChar =
    characters.find((c) => c.id === selectedCharId) ?? characters[0] ?? null;

  const [draftName, setDraftName] = useState(selectedChar?.display_name ?? '');
  const [draftRole, setDraftRole] = useState(selectedChar?.role_title ?? '');
  const [draftDivision, setDraftDivision] = useState(
    selectedChar?.division ?? 'Engineering',
  );
  const [draftFloor, setDraftFloor] = useState<FloorNumber>(
    (selectedChar?.home_floor as FloorNumber) ?? 1,
  );
  const [draftIsWorker, setDraftIsWorker] = useState(
    selectedChar?.is_ai_worker ?? false,
  );
  const [draftModelCombo, setDraftModelCombo] = useState(
    selectedChar?.provider_id && selectedChar?.model_id !== 'npc-ambient'
      ? `${selectedChar.provider_id}::${selectedChar.model_id}`
      : 'npc::ambient',
  );
  const [draftHint, setDraftHint] = useState(
    selectedChar?.system_prompt_hint ?? '',
  );

  // Form state untuk tambah/edit Provider AI baru
  const [provId, setProvId] = useState('');
  const [provName, setProvName] = useState('');
  const [provSdk, setProvSdk] = useState<
    'google' | 'anthropic' | 'openai-compatible'
  >('openai-compatible');
  const [provBaseUrl, setProvBaseUrl] = useState('');
  const [provEnvKey, setProvEnvKey] = useState('');
  const [provModelsText, setProvModelsText] = useState('');
  const [syncTempKey, setSyncTempKey] = useState('');
  const [syncingModels, setSyncingModels] = useState(false);
  const [discoveredModels, setDiscoveredModels] = useState<
    Array<{ id: string; ownedBy: string; isCombo: boolean }>
  >([]);
  const [modelSearch, setModelSearch] = useState('');
  const [selectedDiscovered, setSelectedDiscovered] = useState<Set<string>>(
    () => new Set(),
  );

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const selectCharacter = (c: OfficeCharacterRow) => {
    setSelectedCharId(c.id);
    setDraftName(c.display_name);
    setDraftRole(c.role_title);
    setDraftDivision(c.division);
    setDraftFloor((c.home_floor as FloorNumber) || 1);
    setDraftIsWorker(c.is_ai_worker);
    setDraftModelCombo(
      c.provider_id && c.model_id !== 'npc-ambient'
        ? `${c.provider_id}::${c.model_id}`
        : 'npc::ambient',
    );
    setDraftHint(c.system_prompt_hint ?? '');
    setFeedback(null);
  };

  const filteredCharacters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return characters.filter((c) => {
      if (floorFilter !== 'all' && c.home_floor !== floorFilter) return false;
      if (!q) return true;
      return (
        c.display_name.toLowerCase().includes(q) ||
        c.role_title.toLowerCase().includes(q) ||
        c.division.toLowerCase().includes(q)
      );
    });
  }, [characters, floorFilter, searchQuery]);

  const modelOptions = useMemo(() => {
    const opts: Array<{
      value: string;
      label: string;
      providerId: string;
      modelId: string;
    }> = [];
    for (const p of providers) {
      if (!p.is_enabled) continue;
      for (const m of p.models) {
        opts.push({
          value: `${p.id}::${m}`,
          label: `${p.display_name} — ${m}`,
          providerId: p.id,
          modelId: m,
        });
      }
    }
    return opts;
  }, [providers]);

  async function handleSaveCharacter() {
    if (!selectedChar) return;
    setSaving(true);
    setFeedback(null);

    try {
      const isAmbient = draftModelCombo === 'npc::ambient';
      const [providerId, modelId] = isAmbient
        ? [null, 'npc-ambient']
        : draftModelCombo.split('::');

      const finalIsWorker = selectedChar.is_core_agent
        ? true
        : draftIsWorker && !isAmbient;

      const repo = createOfficeSettingsRepository(createOfficeBrowserClient());
      const updated = await repo.updateCharacter(selectedChar.id, {
        display_name: draftName.trim() || selectedChar.display_name,
        role_title: draftRole.trim() || selectedChar.role_title,
        division: draftDivision.trim() || selectedChar.division,
        home_floor: draftFloor,
        is_ai_worker: finalIsWorker,
        provider_id: providerId ?? null,
        model_id: modelId ?? 'npc-ambient',
        system_prompt_hint: draftHint.trim() || null,
      });

      const nextList = characters.map((c) =>
        c.id === updated.id ? updated : c,
      );
      onCharactersChange(nextList);

      // Sinkronkan live ke kanvas 2D Phaser 3 tanpa reload!
      gameEventBus.emit('CHARACTER_PROFILE_UPDATED', {
        agentId: updated.id,
        displayName: updated.display_name,
        homeFloor: (updated.home_floor as FloorNumber) || 1,
      });

      setFeedback({
        type: 'ok',
        text: `Profil ${updated.display_name} berhasil disimpan & langsung tampil di kantor!`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal menyimpan perubahan karakter.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleSyncModelsFromEndpoint() {
    const targetBase = provBaseUrl.trim() || 'http://localhost:20128/v1';
    setSyncingModels(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/providers/sync-models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          baseUrl: targetBase,
          apiKey: syncTempKey.trim() || undefined,
        }),
      });

      const data = (await res.json()) as {
        models?: Array<{ id: string; ownedBy: string; isCombo: boolean }>;
        error?: string;
      };

      if (!res.ok || !data.models) {
        throw new Error(data.error ?? 'Gagal menarik daftar model.');
      }

      setDiscoveredModels(data.models);

      // Pertahankan model yang sudah ada di kotak teks agar langsung tercentang
      const existingSet = new Set(
        provModelsText
          .split(/[\n,]/)
          .map((s) => s.trim())
          .filter(Boolean),
      );
      setSelectedDiscovered(existingSet);

      setFeedback({
        type: 'ok',
        text: `Berhasil menarik ${data.models.length} model/combo dari ${targetBase}! Centang model atau combo yang ingin dipakai lalu klik Simpan Provider.`,
      });
    } catch (err) {
      setDiscoveredModels([]);
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal sinkronisasi model.',
      });
    } finally {
      setSyncingModels(false);
    }
  }

  function toggleDiscoveredModel(modelId: string) {
    setSelectedDiscovered((prev) => {
      const next = new Set(prev);
      if (next.has(modelId)) next.delete(modelId);
      else next.add(modelId);
      setProvModelsText(Array.from(next).join(', '));
      return next;
    });
  }

  function loadProviderIntoForm(p: OfficeAiProviderRow) {
    setProvId(p.id);
    setProvName(p.display_name);
    setProvSdk(p.sdk_type);
    setProvBaseUrl(p.base_url ?? '');
    setProvEnvKey(p.env_key_name);
    setProvModelsText(p.models.join(', '));
    setDiscoveredModels([]);
    setSelectedDiscovered(new Set(p.models));
    setFeedback(null);
  }

  async function handleSaveProvider(e: React.FormEvent) {
    e.preventDefault();
    if (!provId.trim() || !provName.trim() || !provEnvKey.trim()) {
      setFeedback({
        type: 'err',
        text: 'ID provider, nama tampilan, dan nama variabel .env wajib diisi.',
      });
      return;
    }

    const models = provModelsText
      .split(/[\n,]/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (models.length === 0) {
      setFeedback({
        type: 'err',
        text: 'Masukkan minimal 1 nama model AI (pisahkan dengan koma).',
      });
      return;
    }

    setSaving(true);
    setFeedback(null);

    try {
      const repo = createOfficeSettingsRepository(createOfficeBrowserClient());
      const saved = await repo.upsertProvider({
        id: provId,
        display_name: provName,
        sdk_type: provSdk,
        base_url: provBaseUrl || null,
        env_key_name: provEnvKey,
        models,
        is_enabled: true,
      });

      const exists = providers.some((p) => p.id === saved.id);
      const nextProviders = exists
        ? providers.map((p) => (p.id === saved.id ? saved : p))
        : [...providers, saved];
      onProvidersChange(nextProviders);

      setFeedback({
        type: 'ok',
        text: `Provider '${saved.display_name}' (${saved.models.length} model) tersimpan! Sekarang sudah muncul di pilihan AI karakter. Jangan lupa isi ${saved.env_key_name} di apps/worker/.env.`,
      });
      setProvId('');
      setProvName('');
      setProvBaseUrl('');
      setProvEnvKey('');
      setProvModelsText('');
      setDiscoveredModels([]);
      setSelectedDiscovered(new Set());
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error ? err.message : 'Gagal menyimpan provider AI.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProvider(id: string) {
    if (id === 'google') return;
    setSaving(true);
    setFeedback(null);
    try {
      const repo = createOfficeSettingsRepository(createOfficeBrowserClient());
      await repo.deleteProvider(id);
      onProvidersChange(providers.filter((p) => p.id !== id));
      setFeedback({
        type: 'ok',
        text: `Provider '${id}' dihapus dari daftar.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menghapus provider.',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700/90 bg-slate-950 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/15 text-sky-300">
              <Settings className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                Pengaturan Kantor, Karakter & Provider AI
              </h2>
              <p className="text-[11px] text-slate-400">
                Edit profil 20 penghuni gedung & tambah model AI baru (Claude,
                DeepSeek, OpenAI, dll.)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-800 bg-slate-900 p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-800 bg-slate-900/50 px-5 py-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('characters');
              setFeedback(null);
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === 'characters'
                ? 'bg-sky-600 text-white'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            👥 Karakter & NPC ({characters.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('providers');
              setFeedback(null);
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === 'providers'
                ? 'bg-sky-600 text-white'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            🧠 Provider & Model AI ({providers.length})
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {feedback ? (
            <div
              className={`mb-4 rounded-xl border px-3.5 py-2.5 text-xs ${
                feedback.type === 'ok'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
              }`}
            >
              {feedback.text}
            </div>
          ) : null}

          {activeTab === 'characters' ? (
            <div className="grid gap-4 md:grid-cols-[280px_1fr]">
              {/* Daftar Karakter */}
              <div className="flex flex-col gap-2.5">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama / bidang..."
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                />

                <div className="flex gap-1 text-[11px]">
                  {(['all', 1, 2, 3] as const).map((f) => (
                    <button
                      key={String(f)}
                      type="button"
                      onClick={() => setFloorFilter(f)}
                      className={`flex-1 rounded-lg border py-1 font-medium transition ${
                        floorFilter === f
                          ? 'border-sky-500/50 bg-sky-500/20 text-sky-200'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {f === 'all' ? 'Semua' : `L${f}`}
                    </button>
                  ))}
                </div>

                <div className="max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
                  {filteredCharacters.map((c) => {
                    const isSelected = c.id === selectedChar?.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => selectCharacter(c)}
                        className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                          isSelected
                            ? 'border-sky-500/70 bg-sky-500/15'
                            : 'border-slate-800/90 bg-slate-900/60 hover:border-slate-700'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                            <span>{c.avatar_emoji}</span>
                            <span className="truncate">{c.display_name}</span>
                            {c.is_ai_worker ? (
                              <span className="rounded bg-emerald-500/20 px-1 py-0.5 text-[9px] font-bold text-emerald-300">
                                AI
                              </span>
                            ) : (
                              <span className="rounded bg-slate-800 px-1 py-0.5 text-[9px] text-slate-400">
                                NPC
                              </span>
                            )}
                          </div>
                          <p className="truncate text-[10px] text-slate-400">
                            {c.role_title}
                          </p>
                        </div>
                        <span className="ml-2 shrink-0 rounded-md border border-slate-700 bg-slate-950 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                          L{c.home_floor}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Form Editor Karakter */}
              {selectedChar ? (
                <div className="space-y-3.5 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex h-10 w-10 items-center justify-center rounded-xl text-xl"
                        style={{
                          backgroundColor: `${selectedChar.accent_color}22`,
                          border: `1px solid ${selectedChar.accent_color}66`,
                        }}
                      >
                        {selectedChar.avatar_emoji}
                      </span>
                      <div>
                        <h3 className="text-sm font-bold text-white">
                          {selectedChar.display_name}{' '}
                          <span className="font-mono text-[11px] font-normal text-slate-400">
                            @{selectedChar.id}
                          </span>
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          {selectedChar.is_core_agent
                            ? 'Karyawan AI Utama (Selalu aktif menerima tugas)'
                            : 'Penghuni NPC (Bisa diaktifkan menjadi AI Worker)'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-slate-300">
                        Nama Karakter
                      </span>
                      <input
                        type="text"
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-slate-300">
                        Posisi / Jabatan
                      </span>
                      <input
                        type="text"
                        value={draftRole}
                        onChange={(e) => setDraftRole(e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-slate-300">
                        Bidang / Divisi
                      </span>
                      <input
                        type="text"
                        value={draftDivision}
                        onChange={(e) => setDraftDivision(e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-slate-300">
                        Lantai Kerja Utama
                      </span>
                      <select
                        value={draftFloor}
                        onChange={(e) =>
                          setDraftFloor(Number(e.target.value) as FloorNumber)
                        }
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                      >
                        <option value={1}>Lantai 1 — Software Engineering</option>
                        <option value={2}>
                          Lantai 2 — Creative & Future Specialists
                        </option>
                        <option value={3}>
                          Lantai 3 — Rooftop Chill & Recreation
                        </option>
                      </select>
                    </label>
                  </div>

                  {/* Toggle AI Worker */}
                  <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5">
                    <div>
                      <p className="text-xs font-semibold text-white">
                        🤖 Aktifkan sebagai AI Worker
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {selectedChar.is_core_agent
                          ? 'Karakter utama selalu aktif untuk mengeksekusi tugas.'
                          : 'Jika ON, Aria (Manager) dapat mendelegasikan tugas sesuai bidangnya.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={selectedChar.is_core_agent}
                      onClick={() => {
                        const next = !draftIsWorker;
                        setDraftIsWorker(next);
                        if (
                          next &&
                          draftModelCombo === 'npc::ambient' &&
                          modelOptions[0]
                        ) {
                          setDraftModelCombo(modelOptions[0].value);
                        }
                      }}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                        draftIsWorker || selectedChar.is_core_agent
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                      } disabled:opacity-60`}
                    >
                      {draftIsWorker || selectedChar.is_core_agent
                        ? 'ON (AI Aktif)'
                        : 'OFF (NPC 0 Token)'}
                    </button>
                  </div>

                  {/* Pilihan Model AI */}
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-slate-300">
                      Model AI yang Digunakan
                    </span>
                    <select
                      value={draftModelCombo}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraftModelCombo(val);
                        if (val === 'npc::ambient' && !selectedChar.is_core_agent) {
                          setDraftIsWorker(false);
                        }
                      }}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                    >
                      {!selectedChar.is_core_agent ? (
                        <option value="npc::ambient">
                          💤 Tanpa AI — Mode NPC Santai (0 Token)
                        </option>
                      ) : null}
                      {modelOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          🧠 {opt.label}
                        </option>
                      ))}
                    </select>
                    <p className="text-[10px] text-slate-500">
                      Ingin pakai Claude, DeepSeek, atau ChatGPT? Tambahkan di tab{' '}
                      <button
                        type="button"
                        onClick={() => setActiveTab('providers')}
                        className="text-sky-400 underline"
                      >
                        Provider & Model AI
                      </button>
                      .
                    </p>
                  </label>

                  {/* Instruksi Tambahan */}
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-slate-300">
                      Fokus / Instruksi Khusus (Opsional)
                    </span>
                    <textarea
                      rows={2}
                      value={draftHint}
                      onChange={(e) => setDraftHint(e.target.value)}
                      placeholder="Misal: Fokus pada unit test Vitest, atau audit keamanan RLS Supabase..."
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                    />
                  </label>

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSaveCharacter}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-sky-500 disabled:opacity-50"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="space-y-5">
              {/* Daftar Provider Aktif */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Provider AI Terdaftar ({providers.length})
                </h3>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {providers.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-white">
                            {p.display_name}{' '}
                            <span className="font-mono text-[10px] font-normal text-slate-400">
                              ({p.id})
                            </span>
                          </p>
                          <p className="mt-0.5 font-mono text-[10px] text-amber-300">
                            .env: {p.env_key_name}
                          </p>
                          {p.base_url ? (
                            <p className="truncate font-mono text-[10px] text-slate-500">
                              {p.base_url}
                            </p>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => loadProviderIntoForm(p)}
                            title="Edit Provider / Sync Ulang Model"
                            className="rounded-lg border border-slate-800 p-1 text-slate-400 hover:border-sky-500/40 hover:text-sky-300"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          {p.id !== 'google' ? (
                            <button
                              type="button"
                              onClick={() => handleDeleteProvider(p.id)}
                              title="Hapus Provider"
                              className="rounded-lg border border-slate-800 p-1 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ) : (
                            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-300">
                              Default
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {p.models.map((m) => (
                          <span
                            key={m}
                            className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono text-[10px] text-sky-300"
                          >
                            {m}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Form Tambah Provider AI Baru */}
              <form
                onSubmit={handleSaveProvider}
                className="space-y-3.5 rounded-2xl border border-slate-800 bg-slate-900/60 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-white">
                      ➕ Tambah / Update Provider AI Baru
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      API Key rahasia tetap disimpan aman di{' '}
                      <code className="text-amber-300">apps/worker/.env</code> —
                      tidak dikirim ke database cloud.
                    </p>
                  </div>
                </div>

                {/* Preset 1-klik */}
                <div className="flex flex-wrap gap-1.5">
                  {PROVIDER_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setProvId(preset.id);
                        setProvName(preset.display_name);
                        setProvSdk(preset.sdk_type);
                        setProvBaseUrl(preset.base_url);
                        setProvEnvKey(preset.env_key_name);
                        setProvModelsText(preset.modelsText);
                      }}
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-sky-500/60 hover:text-sky-300"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-300">
                      ID Provider (slug)
                    </span>
                    <input
                      type="text"
                      value={provId}
                      onChange={(e) => setProvId(e.target.value)}
                      placeholder="contoh: deepseek / anthropic / openai"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-300">
                      Nama Tampilan
                    </span>
                    <input
                      type="text"
                      value={provName}
                      onChange={(e) => setProvName(e.target.value)}
                      placeholder="contoh: DeepSeek / Anthropic Claude"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-300">
                      Tipe Adapter SDK
                    </span>
                    <select
                      value={provSdk}
                      onChange={(e) =>
                        setProvSdk(
                          e.target.value as
                            | 'google'
                            | 'anthropic'
                            | 'openai-compatible',
                        )
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                    >
                      <option value="openai-compatible">
                        OpenAI-Compatible (DeepSeek, OpenAI, OpenRouter, Groq)
                      </option>
                      <option value="anthropic">Anthropic (Claude)</option>
                      <option value="google">Google (Gemini)</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-300">
                      Nama Variabel API Key di .env
                    </span>
                    <input
                      type="text"
                      value={provEnvKey}
                      onChange={(e) => setProvEnvKey(e.target.value)}
                      placeholder="contoh: DEEPSEEK_API_KEY"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-amber-200 focus:border-sky-500 focus:outline-none"
                    />
                  </label>

                  <div className="space-y-1.5 sm:col-span-2">
                    <span className="text-[11px] text-slate-300">
                      Base URL (Wajib untuk 9Router / DeepSeek / OpenRouter)
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={provBaseUrl}
                        onChange={(e) => setProvBaseUrl(e.target.value)}
                        placeholder="contoh: http://localhost:20128/v1"
                        className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-white focus:border-sky-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={syncingModels || !provBaseUrl.trim()}
                        onClick={handleSyncModelsFromEndpoint}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25 disabled:opacity-45"
                        title="Tarik daftar Combo & Model aktif otomatis dari GET /v1/models"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${syncingModels ? 'animate-spin' : ''}`}
                        />
                        {syncingModels
                          ? 'Menarik...'
                          : '🔄 Sync Model / Combo'}
                      </button>
                    </div>
                    <input
                      type="password"
                      value={syncTempKey}
                      onChange={(e) => setSyncTempKey(e.target.value)}
                      placeholder="(Opsional) API Key sementara khusus untuk Sync /v1/models — tidak disimpan ke database"
                      className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-1 font-mono text-[11px] text-slate-300 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                    />
                  </div>

                  {/* Pemilih Interaktif Model & Combo hasil Sync dari 9Router */}
                  {discoveredModels.length > 0 ? (
                    <div className="space-y-2 rounded-xl border border-cyan-500/30 bg-slate-950/80 p-3 sm:col-span-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-cyan-300">
                          ⚡ Ditemukan {discoveredModels.length} Model & Combo (
                          {selectedDiscovered.size} dipilih)
                        </span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={modelSearch}
                            onChange={(e) => setModelSearch(e.target.value)}
                            placeholder="Filter model / combo..."
                            className="w-40 rounded-lg border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] text-white focus:border-cyan-400 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const all = new Set(
                                discoveredModels.map((m) => m.id),
                              );
                              setSelectedDiscovered(all);
                              setProvModelsText(Array.from(all).join(', '));
                            }}
                            className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] text-slate-300 hover:text-white"
                          >
                            Pilih Semua
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDiscovered(new Set());
                              setProvModelsText('');
                            }}
                            className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] text-slate-400 hover:text-white"
                          >
                            Reset
                          </button>
                        </div>
                      </div>

                      <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto pr-1">
                        {discoveredModels
                          .filter((m) =>
                            modelSearch.trim()
                              ? m.id
                                  .toLowerCase()
                                  .includes(modelSearch.trim().toLowerCase()) ||
                                m.ownedBy
                                  .toLowerCase()
                                  .includes(modelSearch.trim().toLowerCase())
                              : true,
                          )
                          .map((m) => {
                            const checked = selectedDiscovered.has(m.id);
                            return (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => toggleDiscoveredModel(m.id)}
                                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[10px] transition ${
                                  checked
                                    ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                                    : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
                                }`}
                              >
                                {checked ? (
                                  <Check className="h-3 w-3 text-emerald-300" />
                                ) : null}
                                {m.isCombo ? (
                                  <span className="rounded bg-amber-500/20 px-1 text-[9px] font-bold text-amber-300">
                                    COMBO
                                  </span>
                                ) : null}
                                <span>{m.id}</span>
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  ) : null}

                  <label className="block space-y-1 sm:col-span-2">
                    <span className="text-[11px] text-slate-300">
                      Daftar Model ID (pisahkan dengan koma)
                    </span>
                    <input
                      type="text"
                      value={provModelsText}
                      onChange={(e) => setProvModelsText(e.target.value)}
                      placeholder="contoh: deepseek-chat, deepseek-reasoner"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-sky-200 focus:border-sky-500 focus:outline-none"
                    />
                  </label>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-sky-500 disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {saving ? 'Menyimpan...' : 'Simpan Provider AI'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
