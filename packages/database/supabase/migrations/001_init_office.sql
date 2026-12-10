-- ============================================================================
-- AI PIXEL OFFICE — INITIAL SCHEMA, GRANTS, REALTIME, & RLS POLICIES
-- Jalankan script ini di Supabase Dashboard -> SQL Editor pada project baru Anda
-- ============================================================================

create schema if not exists extensions;
create extension if not exists vector with schema extensions;

-- 1. Daftar Project Lokal / Git yang Dikelola
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  slug text not null unique,
  local_path text not null,
  repo_url text,
  default_branch text not null default 'main',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_owner_id_idx on public.projects (owner_id);

-- 2. Buku Catatan / Memori Arsitektur Project (Penghemat Token Utama)
create table if not exists public.project_memories (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  memory_key text not null,
  content text not null,
  updated_by_agent text not null default 'manager',
  updated_at timestamptz not null default now(),
  unique (project_id, memory_key)
);

create index if not exists project_memories_project_id_idx on public.project_memories (project_id);

-- 3. Tugas / Tiket Kerja (Bisa dibuat dari Web UI maupun Telegram)
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  origin_channel text not null default 'web'
    check (origin_channel in ('web', 'telegram')),
  telegram_chat_id bigint,
  telegram_message_id bigint,
  prompt text not null,
  plan_markdown text,
  git_branch text,
  status text not null default 'PLANNING'
    check (status in (
      'PLANNING', 'WAITING_APPROVAL', 'IN_PROGRESS',
      'VERIFYING', 'REVIEW_READY', 'MERGED', 'ROLLED_BACK', 'FAILED', 'CANCELLED'
    )),
  result_summary text,
  total_input_tokens bigint not null default 0,
  total_output_tokens bigint not null default 0,
  total_cached_tokens bigint not null default 0,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists tasks_project_id_idx on public.tasks (project_id);
create index if not exists tasks_status_created_idx on public.tasks (status, created_at desc);

-- 4. Antrean Perintah Omni-Channel (Web UI & Telegram -> Local Worker)
create table if not exists public.task_commands (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  source_channel text not null
    check (source_channel in ('web', 'telegram')),
  command_type text not null
    check (command_type in (
      'CREATE_TASK', 'APPROVE_PLAN', 'REVISE_PLAN',
      'MERGE_BRANCH', 'ROLLBACK_BRANCH', 'CANCEL_TASK'
    )),
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'PENDING'
    check (status in ('PENDING', 'PROCESSING', 'EXECUTED', 'FAILED')),
  error_message text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);

create index if not exists task_commands_project_id_idx on public.task_commands (project_id);
create index if not exists task_commands_task_id_idx on public.task_commands (task_id);
create index if not exists task_commands_created_by_idx on public.task_commands (created_by);
create index if not exists task_commands_pending_idx on public.task_commands (created_at asc)
  where status = 'PENDING';

-- 5. Sub-Task / Pembagian Tugas ke Karyawan Spesialis
create table if not exists public.task_steps (
  id bigint generated always as identity primary key,
  task_id uuid not null references public.tasks(id) on delete cascade,
  step_order int not null,
  assigned_agent text not null,
  title text not null,
  target_files text[] not null default '{}',
  status text not null default 'PENDING'
    check (status in ('PENDING', 'RUNNING', 'DONE', 'FAILED', 'SKIPPED')),
  output_notes text,
  started_at timestamptz,
  finished_at timestamptz
);

create index if not exists task_steps_task_id_idx on public.task_steps (task_id);

-- 6. Log Aktivitas & Pemakaian Token Detail per Panggilan AI
create table if not exists public.agent_activity_logs (
  id bigint generated always as identity primary key,
  task_id uuid not null references public.tasks(id) on delete cascade,
  agent_id text not null,
  provider text not null default 'google',
  model text not null,
  action_type text not null,
  message text not null,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  cached_tokens int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists agent_activity_logs_task_id_idx on public.agent_activity_logs (task_id, created_at);

-- 7. Data API Role Grants (Pastikan tabel terekspos aman ke Data API bersama RLS)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.projects to authenticated;
grant select, insert, update, delete on public.project_memories to authenticated;
grant select on public.tasks to authenticated;
grant select, insert on public.task_commands to authenticated;
grant select on public.task_steps to authenticated;
grant select on public.agent_activity_logs to authenticated;

-- 8. Row-Level Security (RLS)
alter table public.projects enable row level security;
alter table public.project_memories enable row level security;
alter table public.tasks enable row level security;
alter table public.task_commands enable row level security;
alter table public.task_steps enable row level security;
alter table public.agent_activity_logs enable row level security;

create policy "Owner full access on projects"
  on public.projects for all
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "Owner manage project_memories"
  on public.project_memories for all
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_memories.project_id and p.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_memories.project_id and p.owner_id = (select auth.uid())
    )
  );

create policy "Owner read access on tasks"
  on public.tasks for select
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = tasks.project_id and p.owner_id = (select auth.uid())
    )
  );

create policy "Owner select commands"
  on public.task_commands for select
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = task_commands.project_id and p.owner_id = (select auth.uid())
    )
  );

create policy "Owner insert commands from Web UI"
  on public.task_commands for insert
  to authenticated
  with check (
    (select auth.uid()) = created_by
    and exists (
      select 1 from public.projects p
      where p.id = task_commands.project_id and p.owner_id = (select auth.uid())
    )
  );

create policy "Owner read access on task_steps"
  on public.task_steps for select
  to authenticated
  using (
    exists (
      select 1 from public.tasks t
      join public.projects p on p.id = t.project_id
      where t.id = task_steps.task_id and p.owner_id = (select auth.uid())
    )
  );

create policy "Owner read access on agent_activity_logs"
  on public.agent_activity_logs for select
  to authenticated
  using (
    exists (
      select 1 from public.tasks t
      join public.projects p on p.id = t.project_id
      where t.id = agent_activity_logs.task_id and p.owner_id = (select auth.uid())
    )
  );

-- 9. Daftarkan Tabel ke Supabase Realtime Publication (Idempotent)
do $$
declare
  tbl text;
begin
  foreach tbl in array array['tasks', 'task_commands', 'task_steps', 'agent_activity_logs']
  loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;

-- ============================================================================
-- OPSIONAL: SEED PROJECT AWAL SETELAH ANDA MEMBUAT 1 USER DI SUPABASE AUTH
-- Jalankan blok di bawah ini setelah Anda membuat akun Owner di Authentication -> Users:
--
-- insert into public.projects (owner_id, name, slug, local_path, default_branch)
-- select id, 'CMMS System', 'cmms', 'D:/Project Experiment/CMMS', 'main'
-- from auth.users limit 1
-- on conflict (slug) do nothing;
--
-- insert into public.projects (owner_id, name, slug, local_path, default_branch)
-- select id, 'Inspeksi System', 'inspeksi-system', 'D:/Project Experiment/Inspeksi System', 'main'
-- from auth.users limit 1
-- on conflict (slug) do nothing;
-- ============================================================================
