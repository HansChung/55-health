import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import { APPLE_HEALTH_SOURCE } from "@/lib/apple-health";

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });

  const { id } = await ctx.params;
  // select("*")：還沒跑 add-apple-health.sql 時沒有 source 欄，指名選它會讓刪除失敗
  const { data, error } = await supabase
    .from("health_metrics")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*");

  if (error) { console.error("[api] DB error:", error); return NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 }); }

  // 從 Apple 健康匯入的那筆：記下 HealthKit UUID，之後同步不會再把它帶回來（記不起來也不影響這次刪除）
  const row = (data?.[0] ?? null) as { source?: string | null; source_id?: string | null } | null;
  if (row?.source === APPLE_HEALTH_SOURCE && row.source_id) {
    const { error: skipError } = await createSupabaseAdmin()
      .from("health_import_skips")
      .upsert({ user_id: user.id, source_id: row.source_id }, { onConflict: "user_id,source_id", ignoreDuplicates: true });
    if (skipError) console.warn("[apple-health] 記不起刪掉的匯入紀錄:", skipError.code ?? skipError.message);
  }
  return NextResponse.json({ ok: true });
}
