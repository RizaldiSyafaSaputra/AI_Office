-- ============================================================
-- Phase 5C: Office AI Providers & Character/NPC Settings
-- ============================================================

-- 1. Longgarkan constraint assigned_agent di task_steps agar NPC yang diaktifkan bisa menerima sub-task
alter table public.task_steps
  drop constraint if exists task_steps_assigned_agent_check;

alter table public.task_steps
  add constraint task_steps_assigned_agent_check
  check (length(trim(assigned_agent)) >= 2);

-- 2. Tabel Provider & Model AI (API Key tetap aman di apps/worker/.env!)
create table if not exists public.office_ai_providers (
  id text primary key,
  display_name text not null,
  sdk_type text not null
    check (sdk_type in ('google', 'anthropic', 'openai-compatible')),
  base_url text,
  env_key_name text not null,
  models jsonb not null default '[]'::jsonb,
  is_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Tabel Profil Seluruh Karakter & NPC (20 Penghuni Gedung)
create table if not exists public.office_characters (
  id text primary key,
  display_name text not null,
  role_title text not null,
  division text not null default 'Engineering',
  accent_color text not null default '#38bdf8',
  avatar_emoji text not null default '🤖',
  home_floor smallint not null default 1 check (home_floor between 1 and 3),
  is_core_agent boolean not null default false,
  is_ai_worker boolean not null default false,
  provider_id text references public.office_ai_providers(id) on delete set null,
  model_id text not null default 'npc-ambient',
  system_prompt_hint text,
  updated_at timestamptz not null default now()
);

create index if not exists office_characters_floor_idx
  on public.office_characters (home_floor);

create index if not exists office_characters_worker_idx
  on public.office_characters (is_ai_worker)
  where is_ai_worker = true;

-- 4. RLS & Grants (Owner authenticated + Local Worker service_role)
alter table public.office_ai_providers enable row level security;
alter table public.office_characters enable row level security;

drop policy if exists "Authenticated manage office_ai_providers" on public.office_ai_providers;
create policy "Authenticated manage office_ai_providers"
  on public.office_ai_providers
  for all
  to authenticated
  using ((select auth.uid()) is not null)
  with check ((select auth.uid()) is not null);

drop policy if exists "Authenticated manage office_characters" on public.office_characters;
create policy "Authenticated manage office_characters"
  on public.office_characters
  for all
  to authenticated
  using ((select auth.uid()) is not null)
  with check ((select auth.uid()) is not null);

grant all on public.office_ai_providers to authenticated, service_role;
grant all on public.office_characters to authenticated, service_role;

-- 5. Seed Default Provider: Google Gemini
insert into public.office_ai_providers (id, display_name, sdk_type, base_url, env_key_name, models, is_enabled)
values (
  'google',
  'Google Gemini',
  'google',
  null,
  'GOOGLE_GENERATIVE_AI_API_KEY',
  '["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash"]'::jsonb,
  true
)
on conflict (id) do nothing;

-- 6. Seed 4 AI Utama + 16 NPC Default
insert into public.office_characters (
  id, display_name, role_title, division, accent_color, avatar_emoji,
  home_floor, is_core_agent, is_ai_worker, provider_id, model_id
)
values
  ('manager', 'Aria', 'Manager / Tech Lead', 'Engineering', '#f59e0b', '👔', 1, true, true, 'google', 'gemini-2.5-flash'),
  ('researcher', 'Rian', 'Researcher & Docs', 'Engineering', '#38bdf8', '📚', 1, true, true, 'google', 'gemini-2.5-flash'),
  ('frontend', 'Fira', 'UI & Frontend Dev', 'Engineering', '#ec4899', '🎨', 1, true, true, 'google', 'gemini-2.5-flash'),
  ('backend', 'Bima', 'Backend & System', 'Engineering', '#10b981', '⚙️', 1, true, true, 'google', 'gemini-2.5-flash'),
  ('npc_nadia', 'Nadia', 'QA & Automation', 'Engineering', '#06b6d4', '🧪', 1, false, false, null, 'npc-ambient'),
  ('npc_dika', 'Dika', 'DevOps & Cloud', 'Engineering', '#6366f1', '🐳', 1, false, false, null, 'npc-ambient'),
  ('npc_sari', 'Sari', 'Mobile Engineer', 'Engineering', '#f43f5e', '📱', 1, false, false, null, 'npc-ambient'),
  ('npc_reza', 'Reza', 'Security Auditor', 'Engineering', '#ef4444', '🛡️', 1, false, false, null, 'npc-ambient'),
  ('npc_lina', 'Lina', 'Database Eng', 'Engineering', '#14b8a6', '🗄️', 1, false, false, null, 'npc-ambient'),
  ('npc_tomi', 'Tomi', 'Fullstack Dev', 'Engineering', '#8b5cf6', '⚡', 1, false, false, null, 'npc-ambient'),
  ('npc_kiki', 'Kiki', 'UI/UX Designer', 'Creative', '#ec4899', '🎨', 2, false, false, null, 'npc-ambient'),
  ('npc_bagas', 'Bagas', '3D & Motion Artist', 'Creative', '#a855f7', '🧊', 2, false, false, null, 'npc-ambient'),
  ('npc_maya', 'Maya', 'Product Manager', 'Product', '#f59e0b', '🧭', 2, false, false, null, 'npc-ambient'),
  ('npc_fajar', 'Fajar', 'Data Analyst', 'Data & AI', '#0ea5e9', '📊', 2, false, false, null, 'npc-ambient'),
  ('npc_putri', 'Putri', 'Copywriter & Docs', 'Content', '#fb7185', '✍️', 2, false, false, null, 'npc-ambient'),
  ('npc_hendra', 'Hendra', 'Prompt Engineer', 'Data & AI', '#38bdf8', '🧠', 2, false, false, null, 'npc-ambient'),
  ('npc_citra', 'Citra', 'Brand Strategist', 'Marketing', '#d946ef', '✨', 2, false, false, null, 'npc-ambient'),
  ('npc_rama', 'Rama', 'Growth & SEO', 'Marketing', '#22c55e', '📈', 2, false, false, null, 'npc-ambient'),
  ('npc_nisa', 'Nisa', 'Customer Success', 'Operations', '#f97316', '💬', 2, false, false, null, 'npc-ambient'),
  ('npc_alif', 'Alif', 'Solutions Architect', 'Architecture', '#2dd4bf', '🏗️', 2, false, false, null, 'npc-ambient')
on conflict (id) do nothing;
