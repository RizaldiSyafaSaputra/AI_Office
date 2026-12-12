-- Phase 5A: Simpan unified git diff patch untuk Visual Diff Viewer di Web Dashboard
alter table public.tasks
  add column if not exists diff_patch text;
