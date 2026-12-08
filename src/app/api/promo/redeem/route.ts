// ────────────────────────────────────────────────
// 輸入兌換碼
// POST { code } → { ok: true, tier, until, days, campaign } 或 { ok: false, reason, error }
// 一律走資料庫函式 promo_redeem（鎖住那組碼再改：一碼一用、同活動每人一次、一小時輸錯 5 次先鎖住）
// 沒跑 add-promo-codes.sql → 503
// ────────────────────────────────────────────────
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServer, createSupabaseAdmin } from "@/lib/supabase/server";
import { normalizePromoCode, redeemErrorMessage, type RedeemResult } from "@/lib/promo-codes";
import { isIosAppUserAgent } from "@/lib/ios-app-ua";

export async function POST(req: NextRequest) {
  // iPhone App 裡不能用兌換碼開通功能（App Store 3.1.1）：畫面已經藏起來，這裡再擋一次
  if (isIosAppUserAgent(req.headers.get("user-agent"))) {
    return NextResponse.json({ error: "App 裡不能使用兌換碼" }, { status: 403 });
  }
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "請先登入" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { code?: unknown } | null;
  const code = normalizePromoCode(body?.code);
  if (!code) return NextResponse.json({ ok: false, reason: "not_found", error: "兌換碼是 8 個數字，請再看一次" }, { status: 400 });

  const { data, error } = await createSupabaseAdmin().rpc("promo_redeem", { p_user: user.id, p_code: code });
  if (error) {
    if (error.code === "PGRST202" || error.code === "42883" || /promo_redeem/.test(error.message)) {
      console.warn("[api] promo/redeem (add-promo-codes.sql 跑了嗎？):", error.message);
      return NextResponse.json({ error: "兌換碼功能還在準備中" }, { status: 503 });
    }
    console.error("[api] promo/redeem:", error.message);
    return NextResponse.json({ error: "沒兌換成功，請再試一次" }, { status: 500 });
  }
  const r = (data ?? {}) as RedeemResult;
  if (!r.ok) {
    const status = r.reason === "locked" ? 429 : r.reason === "not_found" ? 404 : 409;
    return NextResponse.json({ ok: false, reason: r.reason, error: redeemErrorMessage(r) }, { status });
  }
  return NextResponse.json({ ok: true, tier: r.tier, until: r.until, days: r.days, campaign: r.campaign });
}
