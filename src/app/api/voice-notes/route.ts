// ────────────────────────────────────────────────
// 家人每日語音留言（長輩這邊）
// GET → { notes: VoiceNote[] }：家人錄給我的（30 天內，新的在前；網址 1 小時有效）
// 還沒跑 add-family-voice-notes.sql → 503（首頁卡片就不出現）
// ────────────────────────────────────────────────
import { NextResponse } from "next/server";
import { createSupabaseServer, createSupabaseAdmin } from "@/lib/supabase/server";
import { listForElder } from "@/lib/family-voice-server";

export async function GET() {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });
  try {
    const notes = await listForElder(createSupabaseAdmin(), user.id);
    if ("missing" in notes) return NextResponse.json({ error: "語音留言還在準備中" }, { status: 503 });
    return NextResponse.json({ notes });
  } catch (e) {
    console.error("[api] voice notes GET:", e);
    return NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 });
  }
}
