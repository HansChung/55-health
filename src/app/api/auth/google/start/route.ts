// ────────────────────────────────────────────────
// Google 登入第一步：記下 state、nonce（httpOnly cookie），轉到 Google 選帳號
// 一律在正式網址上進行（NEXT_PUBLIC_APP_URL）：Google 只會轉回登記過的 callback，cookie 也要在同一個網址
// ────────────────────────────────────────────────
import { NextRequest, NextResponse, after } from "next/server";
import { publicAppOrigin } from "@/lib/study-tours";
import { browserKind, safeNext } from "@/lib/line-login";
import {
  GOOGLE_STATE_COOKIE,
  GOOGLE_STATE_MAX_AGE,
  buildGoogleAuthorizeUrl,
  googleConfig,
  sha256Hex,
} from "@/lib/google-login";
import { recordLoginEvent } from "@/lib/login-events-server";

function randomToken(): string {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString("base64url");
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const origin = publicAppOrigin(process.env.NEXT_PUBLIC_APP_URL, url.origin);
  const next = safeNext(url.searchParams.get("next"));
  const cfg = googleConfig();
  if (!cfg) return NextResponse.redirect(`${origin}/?auth_error=google_failed`);
  // 從別的網址（例如 Vercel 預覽網址）進來：先換到正式網址再開始
  if (url.origin !== origin) return NextResponse.redirect(`${origin}${url.pathname}${url.search}`);

  const browser = browserKind(req.headers.get("user-agent"));
  after(() => recordLoginEvent("google_direct_start", { browser }));

  const state = randomToken();
  const nonce = randomToken();
  const res = NextResponse.redirect(
    buildGoogleAuthorizeUrl(cfg, {
      redirectUri: `${origin}/api/auth/google/callback`,
      state,
      nonceHash: await sha256Hex(nonce),
    })
  );
  res.cookies.set(GOOGLE_STATE_COOKIE, JSON.stringify({ state, nonce, next }), {
    httpOnly: true,
    secure: origin.startsWith("https://"),
    // Google 轉回來是一般的網頁跳轉，lax 會帶 cookie
    sameSite: "lax",
    path: "/api/auth/google",
    maxAge: GOOGLE_STATE_MAX_AGE,
  });
  return res;
}
