// 家人請長輩打開「幫我設定」：推播給長輩，點了打開家人共享、直接問要不要讓這位家人幫忙
// POST → { ok, sent }（sent＝長輩有幾台裝置收到；0 就請家人當面或打電話說）
// 同一位家人對同一位長輩：這台伺服器 6 小時內只推一次（只是不要一直吵長輩，不是安全限制）
import { NextRequest, NextResponse } from "next/server";
import { sendPushToUser } from "@/lib/push/send";
import { familySetupRequestPush } from "@/lib/family-setup";
import { loadSetupAccess } from "@/lib/family-setup-server";

const RECENT = new Map<string, number>();
const GAP_MS = 6 * 3600 * 1000;

export async function POST(_req: NextRequest, ctx: { params: Promise<{ elderId: string }> }) {
  const gate = await loadSetupAccess((await ctx.params).elderId, { needSetup: false });
  if (!gate.ok) return gate.res;
  const { userId, elderId, familyName, canSetup } = gate.access;
  if (canSetup) return NextResponse.json({ ok: true, sent: 0, already: true });

  const key = `${userId}:${elderId}`;
  const last = RECENT.get(key) ?? 0;
  if (Date.now() - last < GAP_MS) return NextResponse.json({ ok: true, sent: 0, recent: true });
  if (RECENT.size > 5000) RECENT.clear();
  RECENT.set(key, Date.now());

  const msg = familySetupRequestPush({ familyName });
  const { sent } = await sendPushToUser(elderId, {
    ...msg,
    url: `/?open=family-share&setup=${encodeURIComponent(userId)}`,
    tag: `family-setup-request-${userId}`,
  });
  return NextResponse.json({ ok: true, sent });
}
