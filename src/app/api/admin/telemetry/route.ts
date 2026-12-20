// 管理員：使用分析 + 錯誤總覽
import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { productMetrics, lineLoginMetrics } from "@/lib/product-metrics";
import { modelHealth, montageHealth } from "@/lib/ai/model-health";
import { requireAdmin } from "@/lib/admin-guard";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { summarizeClicks } from "@/lib/admin-clicks";

type EventRow = { id: string; kind: string; name: string; detail: Record<string, unknown>; path: string | null; created_at: string; user_id: string | null };

/** Supabase 一次最多回 1000 筆，所以分頁讀；最多 20 頁（2 萬筆），再多就只看最近的 */
const PAGE = 1000;
const MAX_PAGES = 20;

export async function GET(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "權限不足" }, { status: 403 });

  const requested = Number(req.nextUrl.searchParams.get("days") ?? 7);
  const days = Number.isFinite(requested) ? Math.min(90, Math.max(1, Math.round(requested))) : 7;
  const since = new Date(Date.now() - days * 86400000);

  // 讀的時候大家還在用 App：新的事件會把後面幾頁往後擠，同一筆就會被讀到兩次。
  // 所以只讀「開始讀的那一刻」以前的，再用 id 擋掉重複的（兩台機器的時鐘可能差幾秒）
  const until = new Date().toISOString();

  const supabase = createSupabaseAdmin();
  const all: EventRow[] = [];
  const seen = new Set<string>();
  let truncated = false;
  for (let page = 0; page < MAX_PAGES; page++) {
    const { data, error } = await supabase
      .from("app_events")
      .select("id, kind, name, detail, path, created_at, user_id")
      .gte("created_at", since.toISOString())
      .lte("created_at", until)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(page * PAGE, page * PAGE + PAGE - 1);
    if (error) {
      console.error("[admin/telemetry] 讀取失敗:", error.message);
      return NextResponse.json({ error: "讀不到資料" }, { status: 500 });
    }
    const rows = (data ?? []) as EventRow[];
    for (const r of rows) {
      if (seen.has(r.id)) continue;
      seen.add(r.id);
      all.push(r);
    }
    if (rows.length < PAGE) break;
    if (page === MAX_PAGES - 1) truncated = true;
  }

  // 點擊統計不算管理員（自己點來點去測試的不算數）
  const [adminResult, members, usageRows, failures, reports, health] = await Promise.all([
    supabase.from("profiles").select("id").eq("is_admin", true),
    supabase.from("profiles").select("id,created_at").gte("created_at", since.toISOString()).lte("created_at", until).limit(1000),
    supabase.from("ai_usage").select("model,success,created_at,video:metadata->>video_id,points:metadata->>platform_cost")
      .eq("endpoint", "/api/ai/travel-video/montage").gte("created_at", since.toISOString()).lte("created_at", until)
      .order("created_at", { ascending: false }).limit(1000),
    supabase.from("travel_videos").select("stage:montage->>failure_stage").eq("kind", "montage")
      .is("deleted_at", null).not("montage->>failure_stage", "is", null).gte("updated_at", since.toISOString())
      .lte("updated_at", until).order("updated_at", { ascending: false }).limit(1000),
    supabase.from("content_reports").select("id,kind,work_id,target_id,created_at")
      .is("reviewed_at", null).order("created_at").limit(50),
    modelHealth(),
  ]);
  const { data: adminRows } = adminResult;
  if (adminResult.error) return NextResponse.json({ error: "讀不到會員身分" }, { status: 500 });
  const adminIds = ((adminRows ?? []) as { id: string }[]).map((r) => r.id);

  // 使用事件：依名稱計次 + 不重複使用者數
  const usageMap = new Map<string, { count: number; users: Set<string> }>();
  for (const r of all) {
    if (r.kind !== "usage") continue;
    const cur = usageMap.get(r.name) ?? { count: 0, users: new Set<string>() };
    cur.count++;
    if (r.user_id) cur.users.add(r.user_id);
    usageMap.set(r.name, cur);
  }
  const usage = Array.from(usageMap.entries())
    .map(([name, v]) => ({ name, count: v.count, users: v.users.size }))
    .sort((a, b) => b.count - a.count);

  // 活躍使用者（有任何事件的不重複 user）
  const activeUsers = new Set(all.filter((r) => r.user_id).map((r) => r.user_id)).size;

  // 錯誤：最近 50 筆 + 依訊息計次
  const errorRows = all.filter((r) => r.kind === "error");
  const errorMap = new Map<string, number>();
  for (const r of errorRows) {
    const msg = String((r.detail as { message?: string })?.message ?? r.name).slice(0, 120);
    errorMap.set(msg, (errorMap.get(msg) ?? 0) + 1);
  }
  const topErrors = Array.from(errorMap.entries())
    .map(([message, count]) => ({ message, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);
  const recentErrors = errorRows.slice(0, 30).map((r) => ({
    name: r.name,
    message: String((r.detail as { message?: string })?.message ?? "").slice(0, 200),
    path: r.path,
    at: r.created_at,
  }));

  return NextResponse.json({
    days,
    total_events: all.length,
    active_users: activeUsers,
    error_count: errorRows.length,
    usage,
    top_errors: topErrors,
    recent_errors: recentErrors,
    truncated,
    lineLogins: truncated ? null : lineLoginMetrics(all),
    product: !truncated && members.data && members.data.length < 1000
      ? productMetrics(all, adminIds, members.data, new Date(until)) : null,
    health,
    reports: reports.data,
    stages: failures.data ? ["tts", "clips", "final"].map(stage => failures.data.filter((f: { stage: string }) => f.stage === stage).length) : null,
    montage: usageRows.data ? montageHealth(usageRows.data) : null,
    clicks: summarizeClicks(all, { since: since.toISOString(), adminIds }),
  });
}

export async function PATCH(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "權限不足" }, { status: 403 });
  const body = z.object({ id: z.string().uuid() }).strict().safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "格式錯誤" }, { status: 400 });
  const { error } = await createSupabaseAdmin().from("content_reports")
    .update({ reviewed_at: new Date().toISOString() }).eq("id", body.data.id).is("reviewed_at", null).select("id").single();
  return NextResponse.json({ ok: !error }, { status: error ? 409 : 200 });
}
