// ────────────────────────────────────────────────
// 手錶健康事件（只在 API route 用；service role）。規則見 watch-health-events.ts
// ────────────────────────────────────────────────

import { createSupabaseAdmin } from "@/lib/supabase/server";
import { sendPushToUser } from "@/lib/push/send";
import { isFreshWatchEvent, watchEventPush, watchEventTargets, type WatchEvent } from "@/lib/watch-health-events";

type Admin = ReturnType<typeof createSupabaseAdmin>;

export function missingWatchEventsTable(error: { code?: string; message?: string } | null | undefined): boolean {
  return !!error && (error.code === "42P01" || error.code === "PGRST205" || /watch_health_events/i.test(error.message ?? ""));
}

interface InsertedRow {
  id: string;
  source_uuid: string;
  kind: WatchEvent["kind"];
  occurred_at: string;
  threshold_bpm: number | null;
}

/** 存起來（同一筆 HealthKit 資料只存一次）；回傳這次新存的 */
export async function recordWatchEvents(admin: Admin, userId: string, events: WatchEvent[]): Promise<InsertedRow[]> {
  if (events.length === 0) return [];
  const { data, error } = await admin
    .from("watch_health_events")
    .upsert(
      events.map((e) => ({
        user_id: userId,
        source_uuid: e.uuid,
        kind: e.kind,
        occurred_at: e.occurredAt,
        threshold_bpm: e.thresholdBpm ?? null,
      })),
      { onConflict: "user_id,source_uuid", ignoreDuplicates: true }
    )
    .select("id, source_uuid, kind, occurred_at, threshold_bpm");
  if (error) throw Object.assign(new Error(`record watch events failed: ${error.message}`), { cause: error });
  return (data ?? []) as InsertedRow[];
}

/**
 * 新存的事件裡 24 小時內的 → 推給長輩同意的家人（permissions.watch，且健康警示沒關）。
 * 先把 notified_at 從 null 改成現在（搶到的才推），重試、同時兩個請求都不會推兩次。回傳推給幾個人
 */
export async function notifyFamilyWatchEvents(admin: Admin, userId: string, inserted: InsertedRow[], now = new Date()): Promise<number> {
  const fresh = inserted.filter((r) => isFreshWatchEvent(r.occurred_at, now));
  if (fresh.length === 0) return 0;

  const { data: links, error: linkErr } = await admin
    .from("family_links")
    .select("family_user_id, status, permissions")
    .eq("owner_id", userId)
    .eq("status", "accepted");
  if (linkErr) throw Object.assign(new Error(`read family links failed: ${linkErr.message}`), { cause: linkErr });
  const targets = watchEventTargets((links ?? []) as Parameters<typeof watchEventTargets>[0]);
  if (targets.length === 0) return 0;

  const { data: claimed, error: claimErr } = await admin
    .from("watch_health_events")
    .update({ notified_at: now.toISOString() })
    .in("id", fresh.map((r) => r.id))
    .is("notified_at", null)
    .select("id, source_uuid, kind, occurred_at, threshold_bpm");
  if (claimErr) throw Object.assign(new Error(`claim watch events failed: ${claimErr.message}`), { cause: claimErr });
  const events: WatchEvent[] = ((claimed ?? []) as InsertedRow[]).map((r) => ({
    uuid: r.source_uuid,
    kind: r.kind,
    occurredAt: r.occurred_at,
    ...(r.threshold_bpm ? { thresholdBpm: r.threshold_bpm } : {}),
  }));
  if (events.length === 0) return 0;

  const { data: profile } = await admin.from("profiles").select("display_name").eq("id", userId).maybeSingle();
  const elderName = (profile as { display_name: string | null } | null)?.display_name?.trim() || "家人";
  const message = watchEventPush(elderName, events, now);
  if (!message) return 0;
  await Promise.all(
    targets.map((uid) =>
      sendPushToUser(uid, { title: message.title, body: message.body, url: "/?open=caregiver", tag: `${message.tag}-${userId}` }).catch((e) => {
        console.warn("[watch-events] push failed:", e);
        return { sent: 0, removed: 0 };
      })
    )
  );
  console.info(`[watch-events] ${events.length} event(s) → ${targets.length} family member(s)`);
  return targets.length;
}
