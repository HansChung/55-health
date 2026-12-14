-- ────────────────────────────────────────────────
-- 用 Apple 登入（iPhone App）：哪個 Apple ID 連到哪個暖暖帳號
-- 一個 Apple ID 只能連一個暖暖帳號、一個暖暖帳號只連一個 Apple ID
-- refresh_token：刪帳號／解除連結時拿來撤銷暖暖的 Apple 授權（App Store 5.1.1(v)）
-- 只有伺服器（service role）讀寫，沒有給前端的 policy
-- 在 Supabase Dashboard → SQL Editor 執行（可重複執行）
-- ────────────────────────────────────────────────

create table if not exists apple_accounts (
  -- Apple 的 user id（sub，同一個開發者團隊底下固定）
  apple_user_id text primary key,
  user_id uuid not null unique references auth.users on delete cascade,
  -- Apple 給的 Email（可能是 @privaterelay.appleid.com 的轉寄地址）
  email text,
  is_private_email boolean not null default false,
  -- identity token 的 aud（哪個 App），撤銷時要用同一個
  client_id text,
  refresh_token text,
  created_at timestamptz not null default now(),
  last_login_at timestamptz
);

alter table apple_accounts enable row level security;
grant all on apple_accounts to service_role;
