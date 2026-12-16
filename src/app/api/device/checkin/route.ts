// POST（Authorization: Bearer 裝置權杖）→ 報平安（小工具的按鈕、Siri「跟暖暖報平安」）
// 跟 App 裡的 /api/checkin 一樣：今天第一次按才記；已經通知過家人的話，之後再告訴家人報平安了
import { NextRequest, NextResponse, after } from "next/server";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { authenticateDevice } from "@/lib/device-token-server";
import { notifyFamilyRelieved, recordCheckin } from "@/lib/daily-checkin-server";

export async function POST(req: NextRequest) {
  const admin = createSupabaseAdmin();
  const auth = await authenticateDevice(admin, req.headers.get("authorization"));
  if (!auth.ok) return auth.response;
  const userId = auth.auth.userId;
  const now = new Date();
  try {
    const result = await recordCheckin(admin, userId, now);
    if (result.first) {
      after(() => notifyFamilyRelieved(admin, userId, result.checkedAt, now).catch((e) => console.warn("[device] checkin relieved:", e)));
    }
    return NextResponse.json(result);
  } catch (e) {
    console.error("[api] device checkin:", e);
    return NextResponse.json({ error: "沒記到，請再按一次" }, { status: 500 });
  }
}
