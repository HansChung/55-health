-- iPhone 主畫面小工具、Siri（之後還有 Apple Watch）用的「裝置權杖」
-- 小工具和 Siri 沒有 App 裡網頁的登入狀態，改用這個只能做三件事的權杖：
--   讀今天的摘要（報平安了沒、還沒吃的藥、今天／明天的回診）、報平安、把一顆藥標成「已吃」。
-- 伺服器只存 SHA-256 雜湊；90 天沒用就失效（程式判斷）；登出、換人登入、在「我的 → 已連結的裝置」取消都會撤銷。
-- 可以重複執行。

create table if not exists device_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade not null,
  token_hash text not null unique,
  kind text not null check (kind in ('iphone', 'watch')),
  label text not null default '' check (char_length(label) <= 60),
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now(),
  revoked_at timestamptz
);

create index if not exists device_tokens_user_active_idx
  on device_tokens (user_id, created_at desc) where revoked_at is null;

-- 只有伺服器（service role）能讀寫：沒有給使用者的 policy
alter table device_tokens enable row level security;
grant all on device_tokens to service_role;
