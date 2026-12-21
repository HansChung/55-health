import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { createSupabaseServer } from "@/lib/supabase/server";
import { isIosAppUserAgent } from "@/lib/ios-app-ua";
import { PAYMENTS_ENABLED } from "@/lib/payments";

// 只賣專業版（2026-12-15 起會員只分免費版、專業版兩階；標準版不再販售）
const PLAN_PRICE: Record<string, string | undefined> = {
  pro: process.env.STRIPE_PRICE_PRO,
};

export async function POST(req: NextRequest) {
  // iPhone App 裡不能用 App Store 以外的方式付款（3.1.1）：畫面已經藏起來，這裡再擋一次
  if (isIosAppUserAgent(req.headers.get("user-agent"))) {
    return NextResponse.json({ error: "App 裡不能變更方案" }, { status: 403 });
  }
  // 網站不收費時（payments.ts，預設）也不能結帳
  if (!PAYMENTS_ENABLED) {
    return NextResponse.json({ error: "目前不開放付費訂閱" }, { status: 403 });
  }
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });

  let rawPlan: unknown;
  try {
    ({ plan: rawPlan } = await req.json());
  } catch {
    return NextResponse.json({ error: "送出的資料格式有誤" }, { status: 400 });
  }
  const plan = typeof rawPlan === "string" ? rawPlan : "";
  const priceId = PLAN_PRICE[plan];
  if (!priceId) return NextResponse.json({ error: "方案不存在" }, { status: 400 });

  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) return NextResponse.json({ error: "Stripe 未設定" }, { status: 500 });

  const stripe = new Stripe(stripeKey);

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      payment_method_types: ["card"],
      line_items: [{ price: priceId, quantity: 1 }],
      customer_email: user.email,
      client_reference_id: user.id,
      success_url: `${process.env.NEXT_PUBLIC_APP_URL}/?subscribed=1`,
      cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/pricing`,
      metadata: { user_id: user.id, plan },
    });
    return NextResponse.json({ url: session.url });
  } catch (e) {
    console.error("[api] Stripe checkout 建立失敗:", e);
    return NextResponse.json({ error: "結帳建立失敗，請稍後再試" }, { status: 500 });
  }
}
