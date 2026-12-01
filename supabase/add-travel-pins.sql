-- ────────────────────────────────────────────────
-- 旅遊地圖・世界地圖的圖釘：去過的地方（全世界，一個地方一筆：名字＋經緯度）
-- 地點用打字搜尋（伺服器幫忙問開放地圖的地名服務），選了才存；國家是搜尋結果帶回來的
-- 只由伺服器（service role）讀寫：沒有任何給 client 的 policy
-- 在 Supabase Dashboard → SQL Editor 執行（可重複執行）。沒跑：世界地圖顯示「還在準備中」，台灣縣市那一頁照常
-- ────────────────────────────────────────────────

create table if not exists travel_map_pins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  country text not null default '' check (char_length(country) <= 40),
  -- 自己寫的一句話（哪一年、跟誰）
  note text not null default '' check (char_length(note) <= 60),
  created_at timestamptz not null default now()
);

create index if not exists travel_map_pins_user_idx on travel_map_pins (user_id, created_at desc);

alter table travel_map_pins enable row level security;
grant all on travel_map_pins to service_role;
