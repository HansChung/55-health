// ────────────────────────────────────────────────
// LINE 登入第二步：LINE 帶著 code、state 轉回來
// 1. 比對 state（cookie）→ 2. code 換 ID token → 3. 交給 LINE 驗（含 nonce）→
//   登入：找到連結的帳號就登入；沒有就開新帳號（LINE 的 Email 已經有帳號 → 請他先用 Email 登入再連結）
//   連結：一定要已經登入，把這個 LINE 記到目前的帳號
// 失敗一律轉回首頁帶 ?line_error=代碼（畫面顯示中文說明）
// ────────────────────────────────────────────────
import { NextRequest, NextResponse, after } from "next/server";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import { publicAppOrigin } from "@/lib/study-tours";
import { LINE_WEB_RETRY, LINE_STATE_MAX_AGE, LINE_STATE_COOKIE, browserKind, lineConfig, lineMode, safeNext, type LineErrorCode } from "@/lib/line-login";
import {
  LineLoginError,
  createLineUser,
  exchangeLineCode,
  linkLineAccount,
  linkedUserId,
  recordLineEvent,
  signInAsUser,
  verifyLineIdToken,
} from "@/lib/line-login-server";

function withParam(next: string, key: string, value: string): string {
  return `${next}${next.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(value)}`;
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const origin = publicAppOrigin(process.env.NEXT_PUBLIC_APP_URL, url.origin);
  const raw = req.cookies.get(LINE_STATE_COOKIE)?.value;
  let saved: { state?: string; nonce?: string; mode?: string; next?: string; web?: boolean; retry?: boolean } = {};
  try {
    saved = raw ? JSON.parse(raw) : {};
  } catch { /* 壞掉的 cookie 當作沒有 */ }
  const next = safeNext(saved.next);
  const mode = lineMode(saved.mode);

  const browser = browserKind(req.headers.get("user-agent"));
  // reason：給後台看的細節（哪一步、LINE 回了什麼），不含 LINE id／Email
  const finish = (code: LineErrorCode | null, reason: string | null = null, userId: string | null = null, isNew = false) => {
    const target = code ? withParam(next, "line_error", code) : mode === "link" ? withParam(next, "line", "linked") : next;
    const res = NextResponse.redirect(`${origin}${target}`);
    res.headers.set("Cache-Control", "no-store");
    // 較早分頁回來的舊 state 不應清掉另一個仍在授權中的請求。
    if (saved.state && saved.state === url.searchParams.get("state")) {
      res.cookies.set(LINE_STATE_COOKIE, "", { path: "/api/auth/line", maxAge: 0 });
    }
    if (code === "other_browser" || code === "expired" || !code) {
      res.cookies.set(LINE_WEB_RETRY, code ? "1" : "", {
        path: "/api/auth/line", maxAge: code ? LINE_STATE_MAX_AGE : 0, httpOnly: true,
        sameSite: "lax", secure: origin.startsWith("https://"),
      });
    }
    after(() =>
      code
        ? recordLineEvent("line_login_failed", { code, reason: reason?.slice(0, 200) ?? null, mode, browser })
        : recordLineEvent("line_login_ok", { mode, browser, new_account: isNew, web: !!saved.web, retry: !!saved.retry }, userId)
    );
    return res;
  };

  const cfg = lineConfig();
  if (!cfg) return finish("not_configured");
  // 長輩在 LINE 按了取消
  const lineErr = url.searchParams.get("error");
  if (lineErr) return finish("cancelled", `${lineErr} ${url.searchParams.get("error_description") ?? ""}`.trim());
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  // 完全沒有 cookie：多半是 LINE App 把網址交給了另一個瀏覽器（iPhone 主畫面的暖暖 → Safari），
  // 也可能真的過了 10 分鐘。跟 state 對不上（同一個瀏覽器、按了兩次）分開說，免得他一直重按
  if (!raw) return finish("other_browser", "no_cookie");
  if (!saved.state || !saved.nonce || !state || state !== saved.state) return finish("expired", "state_mismatch");
  if (!code) return finish("failed", "no_code");

  try {
    const idToken = await exchangeLineCode(cfg, code, `${origin}/api/auth/line/callback`);
    const profile = await verifyLineIdToken(cfg, idToken, saved.nonce);
    const admin = createSupabaseAdmin();
    const server = await createSupabaseServer();

    if (mode === "link") {
      const { data: { user } } = await server.auth.getUser();
      if (!user) return finish("need_login");
      await linkLineAccount(admin, user.id, profile);
      return finish(null, null, user.id);
    }

    const existing = await linkedUserId(admin, profile.sub);
    const userId = existing ?? (await createLineUser(admin, profile));
    await signInAsUser(admin, server, userId, profile);
    return finish(null, null, userId, !existing);
  } catch (e) {
    if (e instanceof LineLoginError) {
      if (e.code === "failed") console.warn("[line-login]", e.message);
      return finish(e.code, e.message);
    }
    console.error("[line-login] callback failed:", e);
    return finish("failed", e instanceof Error ? e.message : "unknown");
  }
}
