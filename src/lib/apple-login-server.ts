// ────────────────────────────────────────────────
// 用 Apple 登入（只在 API route 用；service role）
// identity token 用 Apple 公開的金鑰（JWKS，RS256）自己驗；授權碼換 refresh token、刪帳號時撤銷，要用 .p8 金鑰簽的 client secret
// ────────────────────────────────────────────────
import { createPublicKey, sign as cryptoSign, verify as cryptoVerify, type JsonWebKey } from "node:crypto";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import {
  APPLE_ISSUER,
  applePlaceholderEmail,
  isAppleRelayEmail,
  type AppleConfig,
  type AppleErrorCode,
} from "@/lib/apple-login";
import { normalizePrivateKey } from "@/lib/push/apns";

type Admin = ReturnType<typeof createSupabaseAdmin>;

export class AppleLoginError extends Error {
  constructor(readonly code: AppleErrorCode, detail?: string) {
    super(detail ? `${code}: ${detail}` : code);
  }
}

export interface AppleProfile {
  /** Apple 的 user id（同一個開發者團隊底下固定） */
  sub: string;
  /** 驗過的 aud（哪個 App） */
  clientId: string;
  email: string | null;
  isPrivateEmail: boolean;
  /** 只有第一次登入 App 才會給（原生那邊傳來，不在 token 裡） */
  name: string | null;
}

const TIMEOUT_MS = 10_000;
/** 時鐘誤差 */
const SKEW_S = 120;

type Jwk = JsonWebKey & { kid?: string };
let jwksCache: { at: number; base: string; keys: Jwk[] } | null = null;

async function appleKeys(cfg: AppleConfig, force = false): Promise<Jwk[]> {
  if (!force && jwksCache && jwksCache.base === cfg.base && Date.now() - jwksCache.at < 60 * 60 * 1000) return jwksCache.keys;
  const res = await fetch(`${cfg.base}/auth/keys`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  const body = (await res.json().catch(() => null)) as { keys?: Jwk[] } | null;
  if (!res.ok || !Array.isArray(body?.keys)) throw new AppleLoginError("failed", `jwks ${res.status}`);
  jwksCache = { at: Date.now(), base: cfg.base, keys: body.keys };
  return body.keys;
}

/** 測試用：清掉快取 */
export function resetAppleKeyCache(): void {
  jwksCache = null;
}

function decodePart<T>(part: string): T {
  return JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as T;
}

/**
 * 驗 identity token：RS256 簽章（Apple 的公開金鑰）、iss、aud（我們的 App）、有效期、nonce（這次登入）。
 * 回傳 Apple 的使用者資料
 */
export async function verifyAppleIdentityToken(
  cfg: AppleConfig,
  token: string,
  nonce: string,
  nowSeconds = Math.floor(Date.now() / 1000)
): Promise<Omit<AppleProfile, "name">> {
  const parts = token.split(".");
  if (parts.length !== 3) throw new AppleLoginError("failed", "malformed token");
  let header: { alg?: string; kid?: string };
  let claims: Record<string, unknown>;
  try {
    header = decodePart(parts[0]);
    claims = decodePart(parts[1]);
  } catch {
    throw new AppleLoginError("failed", "malformed token");
  }
  if (header.alg !== "RS256" || !header.kid) throw new AppleLoginError("failed", `alg ${header.alg}`);

  let jwk = (await appleKeys(cfg)).find((k) => k.kid === header.kid);
  // Apple 換了金鑰：重抓一次
  if (!jwk) jwk = (await appleKeys(cfg, true)).find((k) => k.kid === header.kid);
  if (!jwk) throw new AppleLoginError("failed", "unknown kid");
  const key = createPublicKey({ key: jwk, format: "jwk" });
  const ok = cryptoVerify("RSA-SHA256", Buffer.from(`${parts[0]}.${parts[1]}`), key, Buffer.from(parts[2], "base64url"));
  if (!ok) throw new AppleLoginError("failed", "bad signature");

  if (claims.iss !== APPLE_ISSUER) throw new AppleLoginError("failed", "iss");
  const aud = typeof claims.aud === "string" ? claims.aud : "";
  if (!cfg.clientIds.includes(aud)) throw new AppleLoginError("failed", "aud");
  if (typeof claims.exp !== "number" || claims.exp + SKEW_S < nowSeconds) throw new AppleLoginError("expired", "token expired");
  if (typeof claims.iat === "number" && claims.iat - SKEW_S > nowSeconds) throw new AppleLoginError("failed", "iat in future");
  if (!nonce || claims.nonce !== nonce) throw new AppleLoginError("failed", "nonce mismatch");
  const sub = typeof claims.sub === "string" ? claims.sub.trim() : "";
  if (!sub || sub.length > 200) throw new AppleLoginError("failed", "no sub");

  const rawEmail = typeof claims.email === "string" ? claims.email.trim().toLowerCase().slice(0, 200) : "";
  // Apple 的 Email 都驗證過；保險起見 email_verified 不是 true 就不用
  const verified = claims.email_verified === true || claims.email_verified === "true";
  const email = rawEmail && verified ? rawEmail : null;
  const isPrivate = claims.is_private_email === true || claims.is_private_email === "true" || isAppleRelayEmail(email);
  return { sub, clientId: aud, email, isPrivateEmail: isPrivate };
}

/** 跟 Apple 換 token／撤銷要用的 client secret（ES256 JWT，5 分鐘） */
export function appleClientSecret(cfg: AppleConfig, clientId: string, nowSeconds = Math.floor(Date.now() / 1000)): string | null {
  if (!cfg.teamId || !cfg.keyId || !cfg.privateKey) return null;
  const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const head = enc({ alg: "ES256", kid: cfg.keyId });
  const body = enc({ iss: cfg.teamId, iat: nowSeconds, exp: nowSeconds + 300, aud: APPLE_ISSUER, sub: clientId });
  const sig = cryptoSign("sha256", Buffer.from(`${head}.${body}`), {
    key: normalizePrivateKey(cfg.privateKey),
    dsaEncoding: "ieee-p1363",
  });
  return `${head}.${body}.${sig.toString("base64url")}`;
}

/** 授權碼 → refresh token（刪帳號時拿來撤銷）。沒設金鑰或失敗就回 null，不影響登入 */
export async function exchangeAppleCode(cfg: AppleConfig, clientId: string, code: string): Promise<string | null> {
  const secret = appleClientSecret(cfg, clientId);
  if (!secret || !code) return null;
  try {
    const res = await fetch(`${cfg.base}/auth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: clientId, client_secret: secret, code, grant_type: "authorization_code" }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = (await res.json().catch(() => null)) as { refresh_token?: string; error?: string } | null;
    if (!res.ok || !body?.refresh_token) {
      console.warn("[apple-login] token exchange", res.status, body?.error ?? "");
      return null;
    }
    return body.refresh_token;
  } catch (e) {
    console.warn("[apple-login] token exchange", e instanceof Error ? e.message : e);
    return null;
  }
}

/** 撤銷這個帳號給暖暖的 Apple 授權（刪帳號、解除連結時；App Store 5.1.1(v) 要求） */
export async function revokeAppleToken(cfg: AppleConfig, clientId: string, refreshToken: string): Promise<boolean> {
  const secret = appleClientSecret(cfg, clientId);
  if (!secret) return false;
  const res = await fetch(`${cfg.base}/auth/revoke`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: clientId, client_secret: secret, token: refreshToken, token_type_hint: "refresh_token" }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) console.warn("[apple-login] revoke", res.status);
  return res.ok;
}

// ── 帳號 ──

interface AppleAccountRow {
  apple_user_id: string;
  user_id: string;
  client_id: string | null;
  refresh_token: string | null;
  email: string | null;
  is_private_email: boolean | null;
}

export async function linkedAppleUserId(admin: Admin, appleUserId: string): Promise<string | null> {
  const { data, error } = await admin.from("apple_accounts").select("user_id").eq("apple_user_id", appleUserId).maybeSingle();
  if (error) throw new Error(`load apple account failed: ${error.message}`);
  return (data as { user_id: string } | null)?.user_id ?? null;
}

export async function appleAccountOf(admin: Admin, userId: string): Promise<AppleAccountRow | null> {
  const { data, error } = await admin
    .from("apple_accounts")
    .select("apple_user_id, user_id, client_id, refresh_token, email, is_private_email")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(`load apple account failed: ${error.message}`);
  return data as AppleAccountRow | null;
}

function insertAppleAccount(admin: Admin, userId: string, profile: AppleProfile) {
  return admin.from("apple_accounts").insert({
    apple_user_id: profile.sub,
    user_id: userId,
    email: profile.email,
    is_private_email: profile.isPrivateEmail,
    client_id: profile.clientId,
    last_login_at: new Date().toISOString(),
  });
}

/** 登入成功後：記下最後登入時間；有新的 refresh token 就換掉（舊的先撤銷，免得留著一堆有效的授權） */
export async function touchAppleAccount(admin: Admin, cfg: AppleConfig, profile: AppleProfile, refreshToken: string | null): Promise<void> {
  const patch: Record<string, unknown> = { last_login_at: new Date().toISOString(), client_id: profile.clientId };
  if (profile.email) {
    patch.email = profile.email;
    patch.is_private_email = profile.isPrivateEmail;
  }
  if (refreshToken) {
    const { data } = await admin.from("apple_accounts").select("refresh_token, client_id").eq("apple_user_id", profile.sub).maybeSingle();
    const old = data as { refresh_token: string | null; client_id: string | null } | null;
    if (old?.refresh_token && old.refresh_token !== refreshToken) {
      await revokeAppleToken(cfg, old.client_id || profile.clientId, old.refresh_token).catch(() => false);
    }
    patch.refresh_token = refreshToken;
  }
  await admin.from("apple_accounts").update(patch).eq("apple_user_id", profile.sub);
}

/** 已登入的人連結 Apple：同一個 Apple ID 不能連兩個帳號、一個帳號只連一個 Apple ID */
export async function linkAppleAccount(admin: Admin, userId: string, profile: AppleProfile): Promise<void> {
  const owner = await linkedAppleUserId(admin, profile.sub);
  if (owner && owner !== userId) throw new AppleLoginError("taken");
  if (owner === userId) return;
  if (await appleAccountOf(admin, userId)) throw new AppleLoginError("already_linked");
  const { error } = await insertAppleAccount(admin, userId, profile);
  if (error) throw error.code === "23505" ? new AppleLoginError("taken") : new Error(`link apple failed: ${error.message}`);
}

/**
 * 第一次用 Apple 登入：開新帳號。Email 用 Apple 給的（真的 Email 或 Apple 的轉寄地址；都沒有就用 placeholder）。
 * 真的 Email 已經有帳號 → 不自動合併（email_exists）。轉寄地址／placeholder 撞到 → 一定是這個 Apple ID 上次建到一半的帳號，接回去
 */
export async function createAppleUser(admin: Admin, profile: AppleProfile): Promise<string> {
  const email = profile.email ?? applePlaceholderEmail(profile.sub);
  const ownAddress = !profile.email || profile.isPrivateEmail;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: { display_name: profile.name ?? undefined, signup_provider: "apple" },
  });
  if (error || !data?.user) {
    const exists = /already (been )?registered|email_exists|already exists/i.test(
      `${error?.message ?? ""} ${(error as { code?: string } | null)?.code ?? ""}`
    );
    // 同一個 Apple ID 同時登入兩次：另一邊可能剛建好
    const winner = (await linkedAppleUserId(admin, profile.sub)) ?? (await waitForAppleLink(admin, profile.sub));
    if (winner) return winner;
    if (ownAddress) return adoptAppleUser(admin, profile, email);
    if (exists) throw new AppleLoginError("email_exists");
    throw new Error(`create apple user failed: ${error?.message ?? "no user"}`);
  }
  const userId = data.user.id as string;
  const { error: linkErr } = await insertAppleAccount(admin, userId, profile);
  if (linkErr) {
    if (linkErr.code === "23505") {
      const winner = await linkedAppleUserId(admin, profile.sub);
      if (winner === userId) return userId;
      if (winner) {
        await admin.auth.admin.deleteUser(userId).catch(() => undefined);
        return winner;
      }
    }
    await admin.auth.admin.deleteUser(userId).catch(() => undefined);
    throw new Error(`link new apple user failed: ${linkErr.message}`);
  }
  return userId;
}

async function waitForAppleLink(admin: Admin, appleUserId: string): Promise<string | null> {
  for (let i = 0; i < 3; i++) {
    await new Promise((r) => setTimeout(r, 500));
    const id = await linkedAppleUserId(admin, appleUserId);
    if (id) return id;
  }
  return null;
}

async function adoptAppleUser(admin: Admin, profile: AppleProfile, email: string): Promise<string> {
  // 用 Email 找帳號：產生登入連結會回傳那個帳號（不寄信）
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  const userId = data?.user?.id as string | undefined;
  if (error || !userId) throw new Error(`find apple user failed: ${error?.message ?? "no user"}`);
  const { error: linkErr } = await insertAppleAccount(admin, userId, profile);
  if (linkErr && linkErr.code !== "23505") throw new Error(`relink apple user failed: ${linkErr.message}`);
  const owner = await linkedAppleUserId(admin, profile.sub);
  if (!owner) throw new Error("relink apple user failed: no link");
  return owner;
}

/** 刪帳號／解除連結前：撤銷 Apple 授權（沒有 refresh token 或沒設金鑰就跳過，回傳有沒有撤銷） */
export async function revokeAppleForUser(admin: Admin, cfg: AppleConfig | null, userId: string): Promise<boolean> {
  if (!cfg) return false;
  let account: AppleAccountRow | null = null;
  try {
    account = await appleAccountOf(admin, userId);
  } catch {
    // 還沒跑 add-apple-login.sql：沒有 Apple 帳號
    return false;
  }
  if (!account?.refresh_token) return false;
  try {
    return await revokeAppleToken(cfg, account.client_id || cfg.clientIds[0], account.refresh_token);
  } catch (e) {
    console.warn("[apple-login] revoke failed", e instanceof Error ? e.message : e);
    return false;
  }
}
