// iPhone App「連接 Apple 健康」：
//   GET    → 最近幾天的步數、安靜心率、睡眠（「記錄運動」和健康紀錄頁顯示）
//   POST   → 匯入「健康」讀出來的血壓、血糖、體重（寫進 health_metrics，source = apple_health，用 HealthKit UUID 去重；
//            長輩在暖暖刪過的 UUID 記在 health_import_skips，不再匯入）和每天的步數、安靜心率、睡眠（daily_steps）
//   DELETE → 「取消連接」時一併刪掉從 Apple 健康匯入的資料（手動記的不動）
// 需要 supabase/add-apple-health.sql；沒跑時 POST 回 503，GET 回空的步數。
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import {
  APPLE_HEALTH_SOURCE,
  MANUAL_DUPLICATE_WINDOW_MS,
  isManualDuplicate,
  normalizeAppleImport,
  type ExistingMetric,
} from "@/lib/apple-health";

export const dynamic = "force-dynamic";

const CHUNK = 500;
const NOT_READY = new Set(["42P01", "PGRST205", "42703", "PGRST204"]);

function notReady(error: { code?: string } | null | undefined): boolean {
  return !!error?.code && NOT_READY.has(error.code);
}

async function currentUser() {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });

  const days = Math.min(Math.max(Number(req.nextUrl.searchParams.get("days")) || 7, 1), 31);
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const admin = createSupabaseAdmin();
  const { data, error } = await admin
    .from("daily_steps")
    .select("day, steps, resting_hr, sleep_minutes, updated_at")
    .eq("user_id", user.id)
    .gte("day", since)
    .order("day", { ascending: false });
  if (error) {
    if (notReady(error)) return NextResponse.json({ steps: [], ready: false });
    console.error("[apple-health] 讀步數失敗:", error);
    return NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 });
  }
  return NextResponse.json({ steps: data ?? [], ready: true });
}

export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "送出的資料格式有誤" }, { status: 400 });
  }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "送出的資料格式有誤" }, { status: 400 });

  const { metrics, days, dropped } = normalizeAppleImport(body as Record<string, unknown>);
  const admin = createSupabaseAdmin();

  // 長輩在暖暖刪掉過的（同一筆 HealthKit 資料）不再匯入：重新連接、換手機、anchor 重來都一樣
  let skipped = 0;
  let fresh = metrics;
  if (fresh.length > 0) {
    const { data: skips, error } = await admin
      .from("health_import_skips")
      .select("source_id")
      .eq("user_id", user.id)
      .limit(10000);
    if (error && !notReady(error)) {
      console.error("[apple-health] 讀刪除紀錄失敗:", error);
      return NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 });
    }
    const skip = new Set((skips ?? []).map((r: { source_id: string }) => r.source_id));
    fresh = fresh.filter((r) => !skip.has(r.source_id));
    skipped = metrics.length - fresh.length;
  }

  // 長輩手動記過同一次量測（同類型、同數值、15 分鐘內）就不再匯入
  let rows = fresh;
  let manualDuplicates = 0;
  if (rows.length > 0) {
    const times = rows.map((r) => Date.parse(r.measured_at));
    const from = new Date(Math.min(...times) - MANUAL_DUPLICATE_WINDOW_MS).toISOString();
    const to = new Date(Math.max(...times) + MANUAL_DUPLICATE_WINDOW_MS).toISOString();
    const { data: manual, error } = await admin
      .from("health_metrics")
      .select("metric_type, measured_at, weight_kg, systolic, diastolic, glucose_mg_dl")
      .eq("user_id", user.id)
      .is("source", null)
      .gte("measured_at", from)
      .lte("measured_at", to)
      .limit(5000);
    if (error) {
      if (notReady(error)) return NextResponse.json({ error: "Apple 健康還在準備中" }, { status: 503 });
      console.error("[apple-health] 讀手動記錄失敗:", error);
      return NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 });
    }
    const existing = (manual ?? []) as ExistingMetric[];
    rows = rows.filter((r) => !isManualDuplicate(r, existing));
    manualDuplicates = fresh.length - rows.length;
  }

  // 同一筆 HealthKit 資料（source_id）已經匯入過就跳過：on conflict do nothing
  let inserted = 0;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const chunk = rows.slice(i, i + CHUNK).map((r) => ({ ...r, user_id: user.id }));
    const { data, error } = await admin
      .from("health_metrics")
      .upsert(chunk, { onConflict: "user_id,source_id", ignoreDuplicates: true })
      .select("id");
    if (error) {
      if (notReady(error)) return NextResponse.json({ error: "Apple 健康還在準備中" }, { status: 503 });
      console.error("[apple-health] 匯入失敗:", error);
      return NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 });
    }
    inserted += data?.length ?? 0;
  }

  // 步數、安靜心率、睡眠：一天一列，三個一起整天覆蓋（今天的步數會一直變多；外掛每次都把視窗裡的天數全部重讀）
  if (days.length > 0) {
    const now = new Date().toISOString();
    const { error } = await admin
      .from("daily_steps")
      .upsert(days.map((d) => ({
        user_id: user.id, day: d.day, steps: d.steps, resting_hr: d.restingHr, sleep_minutes: d.sleepMinutes,
        source: APPLE_HEALTH_SOURCE, updated_at: now,
      })), { onConflict: "user_id,day" });
    if (error) {
      if (notReady(error)) return NextResponse.json({ error: "Apple 健康還在準備中" }, { status: 503 });
      console.error("[apple-health] 存每天的資料失敗:", error);
      return NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 });
    }
  }

  return NextResponse.json({
    ok: true,
    inserted,
    alreadyImported: rows.length - inserted,
    manualDuplicates,
    skipped,
    dropped,
    stepsDays: days.length,
  });
}

export async function DELETE() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });

  const admin = createSupabaseAdmin();
  const metrics = await admin
    .from("health_metrics")
    .delete({ count: "exact" })
    .eq("user_id", user.id)
    .eq("source", APPLE_HEALTH_SOURCE);
  const steps = await admin
    .from("daily_steps")
    .delete({ count: "exact" })
    .eq("user_id", user.id);
  const failed = [metrics.error, steps.error].find((e) => e && !notReady(e));
  if (failed) {
    console.error("[apple-health] 刪除匯入資料失敗:", failed);
    return NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, metrics: metrics.count ?? 0, steps: steps.count ?? 0 });
}
