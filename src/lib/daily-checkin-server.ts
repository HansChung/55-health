// ────────────────────────────────────────────────
// 每日平安打卡（只在 API route 用；service role）
// ────────────────────────────────────────────────

import { createSupabaseAdmin } from "@/lib/supabase/server";
import { sendPushToUser } from "@/lib/push/send";
import {
  checkinFamilyPausedPush,
  checkinFamilyRelievedPush,
  checkinFamilyResumedPush,
  checkinPausedUntil,
  checkinSetting,
  taipeiDay,
  type DailyCheckinSetting,
} from "@/lib/daily-checkin";

type Admin = ReturnType<typeof createSupabaseAdmin>;

const FAMILY_LINK = "/?open=caregiver";

/** 今天報過平安了嗎（台北日期）；畫面用，讀不到就當作沒有（排程用 strict，讀不到就丟錯） */
export async function todayCheckin(admin: Admin, userId: string, now = new Date(), strict = false): Promise<string | null> {
  const { data, error } = await admin
    .from("daily_checkins")
    .select("checked_at")
    .eq("user_id", userId)
    .eq("day", taipeiDay(now))
    .maybeSingle();
  if (error) {
    if (strict) throw new Error(`load checkin failed: ${error.message}`);
    console.warn("[checkin] load failed (add-daily-checkin.sql 跑了嗎？):", error.message);
    return null;
  }
  return (data as { checked_at: string } | null)?.checked_at ?? null;
}

/** 好幾位長輩今天報平安的時間；讀不到就丟錯（排程不能把「不知道」當成「沒報」，亂發通知） */
export async function todayCheckins(admin: Admin, userIds: string[], now = new Date()): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (userIds.length === 0) return map;
  const { data, error } = await admin.from("daily_checkins").select("user_id, checked_at").eq("day", taipeiDay(now)).in("user_id", userIds);
  if (error) throw new Error(`load checkins failed: ${error.message}`);
  for (const r of (data ?? []) as { user_id: string; checked_at: string }[]) map.set(r.user_id, r.checked_at);
  return map;
}

/** 已接受的家人 */
export async function acceptedFamilyIds(admin: Admin, elderId: string): Promise<string[]> {
  const { data } = await admin.from("family_links").select("family_user_id").eq("owner_id", elderId).eq("status", "accepted");
  return ((data ?? []) as { family_user_id: string | null }[]).map((l) => l.family_user_id).filter((v): v is string => Boolean(v));
}

export async function elderName(admin: Admin, userId: string): Promise<string> {
  const { data } = await admin.from("profiles").select("display_name").eq("id", userId).maybeSingle();
  return (data as { display_name: string | null } | null)?.display_name?.trim() || "長輩";
}

/** 報平安：今天第一次按才寫（重複按不會改時間） */
export async function recordCheckin(admin: Admin, userId: string, now = new Date()): Promise<{ checkedAt: string; first: boolean }> {
  const { data: inserted, error } = await admin
    .from("daily_checkins")
    .upsert({ user_id: userId, day: taipeiDay(now), checked_at: now.toISOString() }, { onConflict: "user_id,day", ignoreDuplicates: true })
    .select("checked_at");
  if (error) throw new Error(`record checkin failed: ${error.message}`);
  const first = ((inserted ?? []) as unknown[]).length > 0;
  const checkedAt = first ? now.toISOString() : (await todayCheckin(admin, userId, now)) ?? now.toISOString();
  return { checkedAt, first };
}

/** 今天已經通知過家人「還沒報平安」→ 再告訴家人「報平安了」（失敗只記 log） */
export async function notifyFamilyRelieved(admin: Admin, userId: string, checkedAt: string, now = new Date()): Promise<number> {
  const day = taipeiDay(now);
  const { data: prof } = await admin.from("profiles").select("checkin_alerted_on").eq("id", userId).maybeSingle();
  if ((prof as { checkin_alerted_on: string | null } | null)?.checkin_alerted_on !== day) return 0;
  const [family, name] = await Promise.all([acceptedFamilyIds(admin, userId), elderName(admin, userId)]);
  const msg = checkinFamilyRelievedPush({ elderName: name, checkedAt });
  let sent = 0;
  await Promise.all(
    family.map((fid) =>
      sendPushToUser(fid, { ...msg, url: FAMILY_LINK, tag: `checkin-${userId}-${day}` })
        .then((r) => { sent += r.sent; })
        .catch((e) => console.warn("[checkin] relieved push:", e))
    )
  );
  return sent;
}

export type PauseResult =
  | { ok: true; setting: DailyCheckinSetting; notify: "paused" | "resumed" | null }
  | { ok: false; reason: "off" };

/**
 * 暫停報平安到 until（最後一天；null＝恢復）。只改 daily_checkin 這一項，其他通知設定照舊。
 * notify：暫停的日期有變 → 告訴家人暫停；原本暫停中、現在恢復 → 告訴家人恢復；沒變就不吵
 */
export async function setCheckinPause(admin: Admin, userId: string, until: string | null, now = new Date()): Promise<PauseResult> {
  const { data, error } = await admin.from("profiles").select("notification_settings").eq("id", userId).maybeSingle();
  if (error) throw new Error(`load checkin setting failed: ${error.message}`);
  const ns = ((data as { notification_settings: Record<string, unknown> | null } | null)?.notification_settings ?? {}) as Record<string, unknown>;
  const current = checkinSetting(ns.daily_checkin);
  if (!current.on) return { ok: false, reason: "off" };
  const was = checkinPausedUntil(current, now);
  const setting: DailyCheckinSetting = { on: true, deadline: current.deadline, ...(until ? { pause_until: until } : {}) };
  const { error: saveErr } = await admin.from("profiles").update({ notification_settings: { ...ns, daily_checkin: setting } }).eq("id", userId);
  if (saveErr) throw new Error(`save checkin pause failed: ${saveErr.message}`);
  const notify = until ? (until !== was ? "paused" : null) : was ? "resumed" : null;
  return { ok: true, setting, notify };
}

/** 暫停／恢復 → 告訴家人（失敗只記 log）。家人靠「沒報平安會通知」在放心，停掉的時候一定要讓他們知道 */
export async function notifyFamilyPause(admin: Admin, userId: string, setting: DailyCheckinSetting, kind: "paused" | "resumed"): Promise<number> {
  const [family, name] = await Promise.all([acceptedFamilyIds(admin, userId), elderName(admin, userId)]);
  const msg = kind === "paused" && setting.pause_until
    ? checkinFamilyPausedPush({ elderName: name, until: setting.pause_until })
    : checkinFamilyResumedPush({ elderName: name, deadline: setting.deadline });
  let sent = 0;
  await Promise.all(
    family.map((fid) =>
      sendPushToUser(fid, { ...msg, url: FAMILY_LINK, tag: `checkin-pause-${userId}` })
        .then((r) => { sent += r.sent; })
        .catch((e) => console.warn("[checkin] pause push:", e))
    )
  );
  return sent;
}
