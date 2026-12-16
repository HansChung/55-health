-- 手錶健康事件通知家人：Apple Watch 記到的跌倒、心跳太快／太慢、心律不規則（iPhone 的暖暖從「健康」App 讀到後送上來）
-- 規則見 src/lib/watch-health-events.ts。跑過 add-device-tokens.sql 之後再跑；可以重複執行。
-- 家人要不要收到，存在既有的 family_links.permissions.watch（長輩自己打開，預設關），不用改欄位。

create table if not exists watch_health_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade not null,
  -- HealthKit 那筆資料的 UUID：同一筆只存一次（iPhone 重送、背景和前景同時讀都不會重複通知）
  source_uuid text not null check (char_length(source_uuid) <= 64),
  kind text not null check (kind in ('fall', 'high_heart_rate', 'low_heart_rate', 'irregular_rhythm')),
  occurred_at timestamptz not null,
  threshold_bpm int check (threshold_bpm is null or threshold_bpm between 20 and 250),
  -- 通知過家人的時間；太舊的事件（> 24 小時）和沒有家人要收的只記錄，這裡是 null
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, source_uuid)
);

create index if not exists watch_health_events_created_idx on watch_health_events (created_at);

-- 只有伺服器（service role）能讀寫：沒有給使用者的 policy
alter table watch_health_events enable row level security;
grant all on watch_health_events to service_role;
