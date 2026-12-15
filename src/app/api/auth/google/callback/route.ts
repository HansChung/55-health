// ────────────────────────────────────────────────
// Google 登入第二步：Google 帶著 code、state 轉回 nuan55.com
// 1. 比對 state（cookie）→ 2. code 換 ID token（用 client secret，在伺服器上）→
// 3. supabase.auth.signInWithIdToken：Supabase 驗 Google 的簽章、client id、nonce，找到（或建立）帳號，session 寫進 cookie
// 同一個 Google 帳號還是原本的暖暖帳號（Supabase 用 Google 的 sub 對應）
// 失敗一律轉回首頁帶 ?auth_error=google_<代碼>（登入畫面顯示中文說明）
// ────────────────────────────────────────────────
import { NextRequest, NextResponse, after } from "next/server";
import { createSupabaseServer } from "@/lib/supabase/server";
import { publicAppOrigin } from "@/lib/study-tours";
import { browserKind, safeNext } from "@/lib/line-login";
import { GOOGLE_STATE_COOKIE, googleConfig, type GoogleErrorCode } from "@/lib/google-login";
import { recordLoginEvent } from "@/lib/login-events-server";

const TIMEOUT_MS = 10_000;

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const origin = publicAppOrigin(process.env.NEXT_PUBLIC_APP_URL, url.origin);
  const raw = req.cookies.get(GOOGLE_STATE_COOKIE)?.value;
  let saved: { state?: string; nonce?: string; next?: string } = {};
  try {
    saved = raw ? JSON.parse(raw) : {};
  } catch { /* 壞掉的 cookie 當作沒有 */ }
  const next = safeNext(saved.next);
  const browser = browserKind(req.headers.get("user-agent"));

  // reason：給後台看的細節（哪一步、Google／Supabase 回了什麼），不含 Google id／Email
  const finish = (code: GoogleErrorCode | null, reason: string | null = null, userId: string | null = null) => {
    const target = code ? `/?auth_error=google_${code}` : next;
    const res = NextResponse.redirect(`${origin}${target}`);
    res.cookies.set(GOOGLE_STATE_COOKIE, "", { path: "/api/auth/google", maxAge: 0 });
    after(() =>
      code
        ? recordLoginEvent("google_direct_failed", { code, reason: reason?.slice(0, 200) ?? null, browser })
        : recordLoginEvent("google_direct_ok", { browser }, userId)
    );
    return res;
  };

  const cfg = googleConfig();
  if (!cfg) return finish("failed", "not_configured");
  // 在 Google 按了取消（access_denied）
  const googleErr = url.searchParams.get("error");
  if (googleErr) return finish("cancelled", googleErr);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!raw) return finish("expired", "no_cookie");
  if (!saved.state || !saved.nonce || !state || state !== saved.state) return finish("expired", "state_mismatch");
  if (!code) return finish("failed", "no_code");

  try {
    const tokenRes = await fetch(cfg.tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: `${origin}/api/auth/google/callback`,
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = (await tokenRes.json().catch(() => null)) as { id_token?: string; access_token?: string; error?: string } | null;
    if (!tokenRes.ok || !body?.id_token) return finish("failed", `token ${tokenRes.status} ${body?.error ?? ""}`);

    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.auth.signInWithIdToken({
      provider: "google",
      token: body.id_token,
      // Google 的 ID token 帶 at_hash 時，Supabase 要一起驗 access token
      access_token: body.access_token,
      nonce: saved.nonce,
    });
    if (error || !data.user) return finish("failed", `supabase ${error?.message ?? "no user"}`);
    return finish(null, null, data.user.id);
  } catch (e) {
    console.error("[google-login] callback failed:", e);
    return finish("failed", e instanceof Error ? e.message : "unknown");
  }
}
