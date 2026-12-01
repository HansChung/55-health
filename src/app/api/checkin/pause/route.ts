// ────────────────────────────────────────────────
// 暫停報平安（出門、住院）
// POST { until: "YYYY-MM-DD" | null } → { daily_checkin }
//   until＝暫停的最後一天（台北日期，今天～30 天內）；null＝提早恢復
//   暫停的這幾天排程不提醒長輩、不通知家人；暫停和恢復都會推播告訴家人
// 不需要 SQL：存在 profiles.notification_settings.daily_checkin.pause_until
// ────────────────────────────────────────────────
import { NextRequest, NextResponse, after } from "next/server";
import { createSupabaseServer, createSupabaseAdmin } from "@/lib/supabase/server";
import { CHECKIN_PAUSE_MAX_DAYS, isValidPauseUntil } from "@/lib/daily-checkin";
import { notifyFamilyPause, setCheckinPause } from "@/lib/daily-checkin-server";

export async function POST(req: NextRequest) {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as { until?: unknown } | null;
  if (!body || !("until" in body)) return NextResponse.json({ error: "格式不對" }, { status: 400 });
  const now = new Date();
  const until = body.until === null ? null : body.until;
  if (until !== null && !isValidPauseUntil(until, now)) {
    return NextResponse.json({ error: `日期不對：只能暫停到今天之後、${CHECKIN_PAUSE_MAX_DAYS} 天之內` }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  try {
    const r = await setCheckinPause(admin, user.id, until, now);
    if (!r.ok) return NextResponse.json({ error: "還沒打開每日報平安" }, { status: 409 });
    const { setting, notify } = r;
    if (notify) after(() => notifyFamilyPause(admin, user.id, setting, notify).catch((e) => console.warn("[checkin] pause notify:", e)));
    return NextResponse.json({ daily_checkin: setting });
  } catch (e) {
    console.error("[api] checkin/pause:", e);
    return NextResponse.json({ error: "沒存成功，請再試一次" }, { status: 500 });
  }
}
