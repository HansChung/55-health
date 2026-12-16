-- ────────────────────────────────────────────────
-- 家人每日語音留言：家人錄一句話給長輩，長輩在首頁按一下就聽到，可以回愛心或錄一句回去
-- 只有伺服器（service role）讀寫，沒有給前端的 policy；錄音放私人 bucket family-voice（簽名網址 1 小時）
-- 留 30 天（每天的 cleanup-uploads 排程清掉更舊的，連檔案一起）
-- 在 Supabase Dashboard → SQL Editor 執行（可重複執行）
-- ────────────────────────────────────────────────

create table if not exists family_voice_notes (
  id uuid primary key default gen_random_uuid(),
  -- 聽的人（長輩）、錄的人（家人）
  elder_id uuid not null references auth.users on delete cascade,
  author_id uuid not null references auth.users on delete cascade,
  -- family-voice/{elder}/{id}.m4a
  audio_path text not null,
  audio_seconds numeric(6, 2) not null check (audio_seconds > 0 and audio_seconds <= 120),
  created_at timestamptz not null default now(),
  -- 長輩第一次按播放的時間
  heard_at timestamptz,
  -- 長輩的回覆：愛心、錄一句回去（各一次）
  reply_emoji text check (reply_emoji is null or char_length(reply_emoji) <= 8),
  reply_audio_path text,
  reply_seconds numeric(6, 2) check (reply_seconds is null or (reply_seconds > 0 and reply_seconds <= 120)),
  replied_at timestamptz
);

create index if not exists family_voice_notes_elder on family_voice_notes (elder_id, created_at desc);
create index if not exists family_voice_notes_author on family_voice_notes (author_id, elder_id, created_at desc);
create index if not exists family_voice_notes_created on family_voice_notes (created_at);

alter table family_voice_notes enable row level security;
grant all on family_voice_notes to service_role;

-- 錄音：私人 bucket，只收伺服器轉好的 m4a
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('family-voice', 'family-voice', false, 10485760, array['audio/mp4'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
