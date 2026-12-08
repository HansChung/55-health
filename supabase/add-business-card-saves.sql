-- ────────────────────────────────────────────────
-- 名片夾：把別人的數位名片收起來（之前只能發、不能收）
-- 只記「收了誰的、當時的連結、當時的名字、自己寫的備註」，不複製名片內容：
--   每次打開都看對方現在的名片；對方停止分享或換了連結（slug 不一樣）就看不到，只剩名字和自己的備註
-- 一個人對同一張名片只有一筆（再收一次＝更新連結）
-- 只由伺服器（service role）讀寫：沒有任何給 client 的 policy
-- 需要先跑 add-business-cards.sql。在 Supabase Dashboard → SQL Editor 執行（可重複執行）
-- ────────────────────────────────────────────────

create table if not exists business_card_saves (
  id uuid primary key default gen_random_uuid(),
  -- 收名片的人
  user_id uuid not null references auth.users on delete cascade,
  -- 名片是誰的（對方刪帳號或名片就一起消失）
  card_user_id uuid not null references business_cards (user_id) on delete cascade,
  -- 收下當時的分享連結代碼：跟對方現在的不一樣＝對方換過連結，不再給看
  slug text not null check (slug ~ '^[a-z0-9]{10,20}$'),
  -- 收下當時名片上的名字（對方不公開以後，名片夾裡還認得出是誰）
  saved_name text not null default '' check (char_length(saved_name) <= 45),
  -- 自己寫的：在哪裡認識的
  met_note text not null default '' check (char_length(met_note) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, card_user_id)
);

create index if not exists business_card_saves_user_idx on business_card_saves (user_id, created_at desc);
create index if not exists business_card_saves_card_idx on business_card_saves (card_user_id);

alter table business_card_saves enable row level security;
grant all on business_card_saves to service_role;
