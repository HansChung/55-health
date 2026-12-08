import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { REVIEW_ACCOUNT_FLAG, isReviewAccount, isReviewEmail, isReviewLogin, reviewLoginConfig } from "@/lib/review-login";

// App Store 審查員專用登入（src/lib/review-login.ts）。沒設定、或 Email／驗證碼不對，一律 404，看不出有這個功能。
export async function POST(req: NextRequest) {
  const cfg = reviewLoginConfig();
  let body: { email?: unknown; code?: unknown } = {};
  try { body = await req.json(); } catch { /* 當作不對 */ }
  const notFound = () => NextResponse.json({ error: "not found" }, { status: 404 });
  // 一般人 Email 驗證碼打錯也會打到這裡：Email 不是審查員的就直接 404，不算次數
  if (!cfg || !isReviewEmail(cfg, body.email)) return notFound();
  // 全站共用計數（不分 IP），每小時 10 次：6 位數的碼猜不完
  const rl = await checkRateLimit("global", "review");
  if (!rl.success) {
    console.warn("[review-login] rate limited");
    return notFound();
  }
  if (!isReviewLogin(cfg, body.email, body.code)) return notFound();

  const admin = createSupabaseAdmin();
  // 第一次用：建立已驗證的帳號（已經有就沿用）
  const { error: createErr } = await admin.auth.admin.createUser({
    email: cfg.email,
    email_confirm: true,
    app_metadata: { [REVIEW_ACCOUNT_FLAG]: true },
  });
  if (createErr && !/already|exists|registered/i.test(createErr.message)) {
    console.error("[review-login] create", createErr.message);
  }

  // 跟 LINE 登入一樣：產生一次性登入碼，在伺服器上換成 session（寫進 cookie），不寄信
  const server = await createSupabaseServer();
  for (let attempt = 0; ; attempt++) {
    const { data: link, error: linkErr } = await admin.auth.admin.generateLink({ type: "magiclink", email: cfg.email });
    const tokenHash = link?.properties?.hashed_token as string | undefined;
    if (linkErr || !tokenHash) {
      console.error("[review-login] link", linkErr?.message ?? "no token");
      return NextResponse.json({ error: "登入沒有成功，請再試一次" }, { status: 500 });
    }
    // 這個信箱原本就是別人的帳號（不是審查員登入建立的）→ 不登入，免得變成盜用真正會員的後門
    if (!isReviewAccount(link.user)) {
      console.error("[review-login] APP_REVIEW_EMAIL belongs to an existing non-review account; refusing");
      return notFound();
    }
    const { error } = await server.auth.verifyOtp({ type: "magiclink", token_hash: tokenHash });
    if (!error) break;
    if (attempt >= 3 || !/invalid|expired/i.test(error.message)) {
      console.error("[review-login] session", error.message);
      return NextResponse.json({ error: "登入沒有成功，請再試一次" }, { status: 500 });
    }
    await new Promise((r) => setTimeout(r, 150 + Math.random() * 450));
  }
  return NextResponse.json({ ok: true });
}
