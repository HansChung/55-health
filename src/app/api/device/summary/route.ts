// GET（Authorization: Bearer 裝置權杖）→ 今天的摘要：報平安了沒、還沒吃的藥、今天／明天的回診（DeviceSummary）
// iPhone 主畫面小工具、Siri 讀這個；規則都是 App 裡原本的（getPendingMedicationReminders、upcomingAppointments…）
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { authenticateDevice } from "@/lib/device-token-server";
import { buildDeviceSummary } from "@/lib/device-token";
import { todayCheckin } from "@/lib/daily-checkin-server";
import { upcomingAppointments } from "@/lib/clinic-appointments-server";
import type { ProfileMedication } from "@/lib/api-client";

export async function GET(req: NextRequest) {
  const admin = createSupabaseAdmin();
  const auth = await authenticateDevice(admin, req.headers.get("authorization"));
  if (!auth.ok) return auth.response;
  const userId = auth.auth.userId;
  const now = new Date();

  const [checkedAt, profile, appointments] = await Promise.all([
    todayCheckin(admin, userId, now),
    admin.from("profiles").select("medications").eq("id", userId).maybeSingle(),
    // 還沒跑回診提醒的 SQL、讀不到 → 就當作沒有回診
    upcomingAppointments(admin, userId, now).catch(() => []),
  ]);
  if (profile.error) {
    console.error("[api] device summary profile:", profile.error);
    return NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 });
  }
  const medications = (Array.isArray(profile.data?.medications) ? profile.data.medications : []) as ProfileMedication[];
  return NextResponse.json(buildDeviceSummary({ checkedAt, medications, appointments, now }), {
    headers: { "Cache-Control": "no-store" },
  });
}
