-- ────────────────────────────────────────────────
-- 兌換碼（捐款活動等）：輸入一組碼 → 專業版 N 天
-- ・活動 promo_campaigns：名稱、給幾天、哪一級、最晚兌換日；後台建立並一次產生一批碼
-- ・碼 promo_codes：8 位數字，一組只能用一次；同一個活動每人只能兌換一次
-- ・期限 user_promo_tiers：每人一列，兌換到哪一天（再兌換別的活動就往後加）。
--   放在獨立的表、不放 profiles：profiles 使用者自己改得到（PostgREST），這張只有伺服器能寫
-- ・兌換一律走 promo_redeem()：鎖住那組碼再改，同時兌換也不會一碼兩用；輸錯太多次暫時鎖住
-- 全部只由伺服器（service role）讀寫：沒有任何給 client 的 policy，函式不給 anon／authenticated 執行
-- 在 Supabase Dashboard → SQL Editor 執行（可重複執行）
-- ────────────────────────────────────────────────

create table if not exists promo_campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  tier text not null default 'pro' check (tier in ('basic', 'pro')),
  days int not null check (days between 1 and 366),
  -- 這天（台北）結束前要兌換；null＝不限
  redeem_until timestamptz,
  note text not null default '' check (char_length(note) <= 200),
  -- 停用：碼都不能再兌換（已經兌換的照樣有效）
  disabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists promo_codes (
  code text primary key check (code ~ '^[0-9]{8}$'),
  campaign_id uuid not null references promo_campaigns on delete cascade,
  redeemed_by uuid references auth.users on delete set null,
  redeemed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists promo_codes_campaign_idx on promo_codes (campaign_id);
-- 同一個活動每人只能兌換一次
create unique index if not exists promo_codes_one_per_user on promo_codes (campaign_id, redeemed_by) where redeemed_by is not null;

create table if not exists user_promo_tiers (
  user_id uuid primary key references auth.users on delete cascade,
  tier text not null default 'pro' check (tier in ('basic', 'pro')),
  until timestamptz not null,
  updated_at timestamptz not null default now()
);

-- 兌換紀錄（含輸錯的）：擋亂猜
create table if not exists promo_redeem_attempts (
  id bigserial primary key,
  user_id uuid not null references auth.users on delete cascade,
  ok boolean not null,
  at timestamptz not null default now()
);
create index if not exists promo_redeem_attempts_user_idx on promo_redeem_attempts (user_id, at desc);

alter table promo_campaigns enable row level security;
alter table promo_codes enable row level security;
alter table user_promo_tiers enable row level security;
alter table promo_redeem_attempts enable row level security;
grant all on promo_campaigns, promo_codes, user_promo_tiers, promo_redeem_attempts to service_role;
grant usage, select on sequence promo_redeem_attempts_id_seq to service_role;

-- 兌換：回 { ok, reason?, tier?, until?, days?, campaign? }
-- reason：locked（一小時內輸錯 5 次）／not_found／used（別人用過）／already（這個活動你兌換過了）／expired／disabled
create or replace function promo_redeem(p_user uuid, p_code text)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_code promo_codes;
  v_campaign promo_campaigns;
  v_fails int;
  v_until timestamptz;
  v_tier text;
begin
  select count(*) into v_fails from promo_redeem_attempts
   where user_id = p_user and ok = false and at > now() - interval '1 hour';
  if v_fails >= 5 then
    return jsonb_build_object('ok', false, 'reason', 'locked');
  end if;

  select * into v_code from promo_codes where code = p_code for update;
  if not found then
    insert into promo_redeem_attempts (user_id, ok) values (p_user, false);
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  select * into v_campaign from promo_campaigns where id = v_code.campaign_id;

  -- 用過＝redeemed_at 有值（兌換的人刪帳號時 redeemed_by 會變 null，但碼還是用掉了）
  if v_code.redeemed_at is not null then
    -- 自己兌換過同一組碼：不算輸錯
    if v_code.redeemed_by = p_user then
      return jsonb_build_object('ok', false, 'reason', 'already', 'campaign', v_campaign.name);
    end if;
    insert into promo_redeem_attempts (user_id, ok) values (p_user, false);
    return jsonb_build_object('ok', false, 'reason', 'used');
  end if;
  if v_campaign.disabled then
    return jsonb_build_object('ok', false, 'reason', 'disabled', 'campaign', v_campaign.name);
  end if;
  if v_campaign.redeem_until is not null and now() > v_campaign.redeem_until then
    return jsonb_build_object('ok', false, 'reason', 'expired', 'campaign', v_campaign.name);
  end if;
  if exists (select 1 from promo_codes where campaign_id = v_campaign.id and redeemed_by = p_user) then
    return jsonb_build_object('ok', false, 'reason', 'already', 'campaign', v_campaign.name);
  end if;

  update promo_codes set redeemed_by = p_user, redeemed_at = now() where code = p_code;

  -- 期限：還沒到期就從原本的到期日往後加，到期了從現在開始；等級取比較高的（basic 的碼不會把 pro 降級）。
  -- 在 on conflict 裡算（用那一列當下的值）：第一次同時兌換兩個活動時，第二個會等第一個寫完再加，不會互相蓋掉
  insert into user_promo_tiers as t (user_id, tier, until, updated_at)
    values (p_user, v_campaign.tier, now() + make_interval(days => v_campaign.days), now())
    on conflict (user_id) do update set
      until = greatest(t.until, now()) + make_interval(days => v_campaign.days),
      tier = case when v_campaign.tier = 'pro' or (t.tier = 'pro' and t.until > now()) then 'pro' else v_campaign.tier end,
      updated_at = now()
    returning t.tier, t.until into v_tier, v_until;
  insert into promo_redeem_attempts (user_id, ok) values (p_user, true);

  return jsonb_build_object('ok', true, 'tier', v_tier, 'until', v_until, 'days', v_campaign.days, 'campaign', v_campaign.name);
end;
$$;

revoke all on function promo_redeem(uuid, text) from public, anon, authenticated;
grant execute on function promo_redeem(uuid, text) to service_role;
