// POST { name, added_at?, time? }（Authorization: Bearer 裝置權杖）→ 這一顆藥這一次吃了（小工具的按鈕、Siri「我吃藥了」）
// 規則跟 App 裡的 POST /api/profile/medications take 同一份（medication-take-server.ts）
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { authenticateDevice } from "@/lib/device-token-server";
import { applyMedicationAction } from "@/lib/medication-take-server";

const Body = z.object({
  name: z.string().min(1).max(200),
  added_at: z.string().max(40).nullable().optional(),
  time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
});

export async function POST(req: NextRequest) {
  const admin = createSupabaseAdmin();
  const auth = await authenticateDevice(admin, req.headers.get("authorization"));
  if (!auth.ok) return auth.response;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "送出的資料格式有誤" }, { status: 400 });
  const { name, added_at, time } = parsed.data;
  const result = await applyMedicationAction(admin, auth.auth.userId, {
    action: "take",
    name,
    added_at: added_at ?? undefined,
    time,
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  // 小工具只要知道成功了；不回整份個人資料
  return NextResponse.json({ ok: true });
}
