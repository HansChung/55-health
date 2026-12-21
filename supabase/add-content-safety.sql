-- No client access. Reports contain identifiers only, never copied media or comment text.
create table public.comment_blocks (
  blocker uuid not null references auth.users(id) on delete cascade,
  blocked uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker,blocked), check (blocker <> blocked)
);
create index comment_blocks_reverse on public.comment_blocks(blocked,blocker);
create table public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid not null references auth.users(id) on delete cascade,
  subject uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('video','story')),
  work_id uuid not null,
  target_id uuid not null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  unique (reporter,kind,work_id,target_id), check (reporter <> subject)
);
alter table public.comment_blocks enable row level security;
alter table public.content_reports enable row level security;
revoke all on public.comment_blocks, public.content_reports from public, anon, authenticated;
grant select,insert,delete on public.comment_blocks to service_role;
grant select,insert,update(reviewed_at) on public.content_reports to service_role;
