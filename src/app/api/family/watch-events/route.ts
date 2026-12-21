// ────────────────────────────────────────────────
// 家人狀況：長輩手錶最近記到的跌倒、心跳比較快／慢、心律不規則（最近 WATCH_EVENT_SHOW_DAYS 天）
// 只給長輩打開了「手錶記到跌倒、心跳異常時通知」而且健康警示沒關的家人（跟推播同一個規則）
// GET → { elders: [{ elder_id, name, events: [{ id, kind, occurredAt, thresholdBpm? }] }] }
// 沒跑 add-watch-health-events.sql 時回空的
// ────────────────────────────────────────────────
import { NextResponse } from "next/server";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import { WATCH_EVENT_SHOW_DAYS, familySeesWatchEvents, type WatchEventKind } from "@/lib/watch-health-events";

export const dynamic = "force-dynamic";

export interface FamilyWatchEvent {
  id: string;
  kind: WatchEventKind;
  occurredAt: string;
  thresholdBpm?: number;
}

export async function GET() {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });
  const admin = createSupabaseAdmin();
  const { data: links } = await admin
    .from("family_links")
    .select("owner_id, permissions")
    .eq("family_user_id", user.id)
    .eq("status", "accepted");
  const owners = [
    ...new Set(
      ((links ?? []) as { owner_id: string; permissions: Record<string, boolean> | null }[])
        .filter((l) => familySeesWatchEvents(l.permissions))
        .map((l) => l.owner_id)
    ),
  ];
  if (owners.length === 0) return NextResponse.json({ elders: [] });

  const since = new Date(Date.now() - WATCH_EVENT_SHOW_DAYS * 24 * 3600 * 1000).toISOString();
  const [{ data: profiles }, { data: rows, error }] = await Promise.all([
    admin.from("profiles").select("id, display_name").in("id", owners),
    admin
      .from("watch_health_events")
      .select("id, user_id, kind, occurred_at, threshold_bpm")
      .in("user_id", owners)
      .gte("occurred_at", since)
      .order("occurred_at", { ascending: false })
      .limit(100),
  ]);
  if (error) {
    // 表還沒建：當作沒有紀錄
    console.warn("[api] family watch-events:", error.message);
    return NextResponse.json({ elders: [] });
  }
  const names = new Map(((profiles ?? []) as { id: string; display_name: string | null }[]).map((p) => [p.id, p.display_name?.trim() || "長輩"]));
  const all = (rows ?? []) as { id: string; user_id: string; kind: WatchEventKind; occurred_at: string; threshold_bpm: number | null }[];
  const elders = owners
    .map((id) => ({
      elder_id: id,
      name: names.get(id) ?? "長輩",
      events: all
        .filter((r) => r.user_id === id)
        .map((r): FamilyWatchEvent => ({ id: r.id, kind: r.kind, occurredAt: r.occurred_at, ...(r.threshold_bpm ? { thresholdBpm: r.threshold_bpm } : {}) })),
    }))
    .filter((e) => e.events.length > 0);
  return NextResponse.json({ elders });
}
