// ────────────────────────────────────────────────
// iPhone App 的「用 LINE 登入」（LINE 官方 SDK：跳到 LINE App 按同意，再回到暖暖）
// GET  → { channelId, nonce, email }：給 SDK 用的設定；nonce 記在 httpOnly cookie
// POST { idToken, mode: login|link } → 交給 LINE 驗（含 nonce）→ 登入／連結，登入 cookie 寫進 App 的 WebView
// 規則跟網頁版（/api/auth/line/callback）一樣：Email 已經有帳號不自動合併
// 回應：{ ok: true, isNew } 或 { error: LINE_ERRORS 的代碼, message }
// ────────────────────────────────────────────────
import { NextRequest, NextResponse, after } from "next/server";
import { z } from "zod";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import { LINE_ERRORS, browserKind, lineConfig, lineMode, type LineErrorCode } from "@/lib/line-login";
import {
  LineLoginError,
  createLineUser,
  linkLineAccount,
  linkedUserId,
  recordLineEvent,
  signInAsUser,
  verifyLineIdToken,
} from "@/lib/line-login-server";
import { NATIVE_NONCE_MAX_AGE, randomNonce } from "@/lib/external-login-server";

const NONCE_COOKIE = "nuan_line_native";
const COOKIE_PATH = "/api/auth/line";

export async function GET(req: NextRequest) {
  const cfg = lineConfig();
  if (!cfg) return NextResponse.json({ error: "not_configured", message: LINE_ERRORS.not_configured }, { status: 404 });
  const nonce = randomNonce();
  after(() => recordLineEvent("line_login_start", { mode: "native", browser: browserKind(req.headers.get("user-agent")), auto_login: true }));
  const res = NextResponse.json({ channelId: cfg.channelId, nonce, email: cfg.requestEmail });
  res.cookies.set(NONCE_COOKIE, nonce, {
    httpOnly: true,
    secure: new URL(req.url).protocol === "https:",
    sameSite: "strict",
    path: COOKIE_PATH,
    maxAge: NATIVE_NONCE_MAX_AGE,
  });
  return res;
}

const bodySchema = z.object({
  idToken: z.string().min(20).max(4000),
  mode: z.enum(["login", "link"]).optional(),
});

export async function POST(req: NextRequest) {
  const browser = browserKind(req.headers.get("user-agent"));
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  const mode = lineMode(parsed.success ? parsed.data.mode : null);
  const nonce = req.cookies.get(NONCE_COOKIE)?.value ?? "";

  const finish = (code: LineErrorCode | null, reason: string | null = null, userId: string | null = null, isNew = false) => {
    const res = code
      ? NextResponse.json({ error: code, message: LINE_ERRORS[code] }, { status: code === "failed" ? 502 : 400 })
      : NextResponse.json({ ok: true, isNew });
    // nonce 只用一次
    res.cookies.set(NONCE_COOKIE, "", { path: COOKIE_PATH, maxAge: 0 });
    after(() =>
      code
        ? recordLineEvent("line_login_failed", { code, reason: reason?.slice(0, 200) ?? null, mode, browser, native: true })
        : recordLineEvent("line_login_ok", { mode, browser, new_account: isNew, native: true }, userId)
    );
    return res;
  };

  const cfg = lineConfig();
  if (!cfg) return finish("not_configured");
  if (!parsed.success) return finish("failed", "bad_body");
  if (!nonce) return finish("expired", "no_nonce_cookie");

  try {
    const profile = await verifyLineIdToken(cfg, parsed.data.idToken, nonce);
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
      if (e.code === "failed") console.warn("[line-login native]", e.message);
      return finish(e.code, e.message);
    }
    console.error("[line-login native] failed:", e);
    return finish("failed", e instanceof Error ? e.message : "unknown");
  }
}
