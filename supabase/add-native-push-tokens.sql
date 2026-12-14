-- ────────────────────────────────────────────────
-- iPhone App 的 Apple 推播 token（native_push_tokens）
-- 在 Supabase Dashboard → SQL Editor 執行（可以重複執行）
--
-- iPhone App 是網頁外殼，裡面收不到網頁推播（Web Push）；App 跟 Apple 拿一個 device token，
-- 存在這裡，伺服器發通知時直接送給 Apple（src/lib/push/apns.ts）。
-- 只有伺服器（service role）讀寫：同一支手機換人登入時，token 要改綁到現在登入的人，
-- 用使用者身分寫會卡在前一個人那筆的 RLS。
-- ────────────────────────────────────────────────

create table if not exists public.native_push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  platform text not null default 'ios' check (platform in ('ios')),
  token text not null unique check (token ~ '^[0-9a-f]{64,200}$'),
  -- 送成功過的環境：TestFlight／App Store 版是 production，Xcode 直接裝的是 sandbox；null＝還沒送過
  environment text check (environment in ('production', 'sandbox')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists native_push_tokens_user_idx on public.native_push_tokens (user_id);

alter table public.native_push_tokens enable row level security;
-- 不開任何 policy：只有伺服器能讀寫
