-- Run this SQL once in your Supabase Dashboard -> SQL Editor
-- Table: school_exam_sync (Offline-First School Exam Sync + Block/Cluster Master Reporting)

create table if not exists public.school_exam_sync (
  id uuid primary key default gen_random_uuid(),
  udise_code text not null,
  academic_session text not null default '2026-27',
  district text not null,
  block text not null,
  cluster text not null,
  school_name text not null,
  total_students integer not null default 0,
  students_data jsonb not null default '[]'::jsonb,
  marks_data jsonb not null default '{}'::jsonb,
  settings_data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint school_exam_sync_udise_session_unique unique (udise_code, academic_session)
);

-- Indexes for fast Cluster / Block filtering in Admin Master View
create index if not exists idx_school_exam_sync_cluster on public.school_exam_sync (cluster);
create index if not exists idx_school_exam_sync_block on public.school_exam_sync (block);
create index if not exists idx_school_exam_sync_session on public.school_exam_sync (academic_session);

-- Enable Row Level Security (RLS)
alter table public.school_exam_sync enable row level security;

-- Allow anon client upsert & read for school sync and Block/Cluster Admin view
-- (You can tighten this later with Supabase Auth if needed)
drop policy if exists "Allow public read school_exam_sync" on public.school_exam_sync;
create policy "Allow public read school_exam_sync"
  on public.school_exam_sync
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow public insert school_exam_sync" on public.school_exam_sync;
create policy "Allow public insert school_exam_sync"
  on public.school_exam_sync
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Allow public update school_exam_sync" on public.school_exam_sync;
create policy "Allow public update school_exam_sync"
  on public.school_exam_sync
  for update
  to anon, authenticated
  using (true)
  with check (true);
