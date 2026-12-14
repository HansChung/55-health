// ────────────────────────────────────────────────
// iPhone App 的「用 Apple 登入」（系統內建的 Sign in with Apple）
// GET  → { nonce }：放進 Apple 的登入請求；也記在 httpOnly cookie
// POST { identityToken, authorizationCode?, givenName?, familyName?, mode: login|link }
//   → 用 Apple 的公開金鑰驗 token（含 nonce）→ 登入／連結，登入 cookie 寫進 App 的 WebView
//   有設金鑰就順便把授權碼換成 refresh token 存起來（刪帳號時撤銷）
// 回應：{ ok: true, isNew } 或 { error: APPLE_ERRORS 的代碼, message }
// ────────────────────────────────────────────────
import { NextRequest, NextResponse, after } from "next/server";
import { z } from "zod";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import { APPLE_ERRORS, APPLE_NONCE_COOKIE, appleConfig, appleDisplayName, appleMode, type AppleErrorCode } from "@/lib/apple-login";
import {
  AppleLoginError,
  createAppleUser,
  exchangeAppleCode,
  linkAppleAccount,
  linkedAppleUserId,
  touchAppleAccount,
  verifyAppleIdentityToken,
} from "@/lib/apple-login-server";
import { NATIVE_NONCE_MAX_AGE, randomNonce, signInUserId } from "@/lib/external-login-server";
import { recordLoginEvent } from "@/lib/login-events-server";

const COOKIE_PATH = "/api/auth/apple";

export async function GET(req: NextRequest) {
  if (!appleConfig()) return NextResponse.json({ error: "not_configured", message: APPLE_ERRORS.not_configured }, { status: 404 });
  const nonce = randomNonce();
  const res = NextResponse.json({ nonce });
  res.cookies.set(APPLE_NONCE_COOKIE, nonce, {
    httpOnly: true,
    secure: new URL(req.url).protocol === "https:",
    sameSite: "strict",
    path: COOKIE_PATH,
    maxAge: NATIVE_NONCE_MAX_AGE,
  });
  return res;
}

const bodySchema = z.object({
  identityToken: z.string().min(20).max(8000),
  authorizationCode: z.string().max(1000).optional(),
  givenName: z.string().max(100).optional(),
  familyName: z.string().max(100).optional(),
  mode: z.enum(["login", "link"]).optional(),
});

export async function POST(req: NextRequest) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  const mode = appleMode(parsed.success ? parsed.data.mode : null);
  const nonce = req.cookies.get(APPLE_NONCE_COOKIE)?.value ?? "";

  const finish = (code: AppleErrorCode | null, reason: string | null = null, userId: string | null = null, isNew = false) => {
    const res = code
      ? NextResponse.json({ error: code, message: APPLE_ERRORS[code] }, { status: code === "failed" ? 502 : 400 })
      : NextResponse.json({ ok: true, isNew });
    res.cookies.set(APPLE_NONCE_COOKIE, "", { path: COOKIE_PATH, maxAge: 0 });
    after(() =>
      code
        ? recordLoginEvent("apple_login_failed", { code, reason: reason?.slice(0, 200) ?? null, mode })
        : recordLoginEvent("apple_login_ok", { mode, new_account: isNew }, userId)
    );
    return res;
  };

  const cfg = appleConfig();
  if (!cfg) return finish("not_configured");
  if (!parsed.success) return finish("failed", "bad_body");
  if (!nonce) return finish("expired", "no_nonce_cookie");

  try {
    const verified = await verifyAppleIdentityToken(cfg, parsed.data.identityToken, nonce);
    const profile = { ...verified, name: appleDisplayName(parsed.data.givenName, parsed.data.familyName) };
    const admin = createSupabaseAdmin();
    const server = await createSupabaseServer();

    let userId: string;
    let isNew = false;
    if (mode === "link") {
      const { data: { user } } = await server.auth.getUser();
      if (!user) return finish("need_login");
      await linkAppleAccount(admin, user.id, profile);
      userId = user.id;
    } else {
      const existing = await linkedAppleUserId(admin, profile.sub);
      userId = existing ?? (await createAppleUser(admin, profile));
      isNew = !existing;
      await signInUserId(admin, server, userId);
    }
    // 授權碼只能用一次、5 分鐘內有效：現在換。換不到不影響登入（刪帳號時就撤銷不了，記 log）
    const refreshToken = parsed.data.authorizationCode
      ? await exchangeAppleCode(cfg, profile.clientId, parsed.data.authorizationCode)
      : null;
    await touchAppleAccount(admin, cfg, profile, refreshToken);
    return finish(null, null, userId, isNew);
  } catch (e) {
    if (e instanceof AppleLoginError) {
      if (e.code === "failed") console.warn("[apple-login]", e.message);
      return finish(e.code, e.message);
    }
    console.error("[apple-login] failed:", e);
    return finish("failed", e instanceof Error ? e.message : "unknown");
  }
}
