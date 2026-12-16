-- iPhone App「連接 Apple 健康」：從「健康」App 匯入血壓、血糖、體重（寫進原本的 health_metrics）和每天步數、安靜心率、睡眠
-- 跑過 add-health-metrics.sql 之後再跑；可以重複執行。

-- 1. health_metrics 加上來源：source = 'apple_health'（手動記的是 null），source_id = HealthKit 那筆資料的 UUID
alter table health_metrics add column if not exists source text;
alter table health_metrics add column if not exists source_id text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'health_metrics_source_check') then
    alter table health_metrics add constraint health_metrics_source_check
      check (source is null or source in ('apple_health'));
  end if;
end $$;

-- 同一個人、同一筆 HealthKit 資料只會有一列（手動記的 source_id 是 null，不受影響：null 彼此不算重複）
create unique index if not exists health_metrics_user_source_id_uidx
  on health_metrics (user_id, source_id);

-- 2. 每天步數（一天一列，同步時整天覆蓋）。只有伺服器（service role）能讀寫
create table if not exists daily_steps (
  user_id uuid references auth.users on delete cascade not null,
  day date not null,
  steps int not null check (steps >= 0 and steps <= 200000),
  source text not null default 'apple_health' check (source in ('apple_health')),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table daily_steps enable row level security;
grant all on daily_steps to service_role;

-- 3. 安靜心率、睡眠（2026-12-15 加）：跟步數同一列，一天一列。三個都可能沒有（沒戴錶就沒有心率、睡眠）
alter table daily_steps alter column steps drop not null;
alter table daily_steps add column if not exists resting_hr smallint
  check (resting_hr is null or resting_hr between 25 and 200);
alter table daily_steps add column if not exists sleep_minutes smallint
  check (sleep_minutes is null or sleep_minutes between 0 and 1440);

-- 4. 在暖暖刪掉的匯入紀錄：記下 HealthKit UUID，之後重新連接、換手機都不會再匯入（手動記的刪了不記）
create table if not exists health_import_skips (
  user_id uuid references auth.users on delete cascade not null,
  source_id text not null check (char_length(source_id) <= 64),
  created_at timestamptz not null default now(),
  primary key (user_id, source_id)
);

alter table health_import_skips enable row level security;
grant all on health_import_skips to service_role;
