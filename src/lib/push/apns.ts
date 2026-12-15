/**
 * iPhone App 的原生推播（Apple Push Notification service, APNs）。
 *
 * App 裡的網頁（WKWebView）收不到 Web Push，所以 iPhone App 用 @capacitor/push-notifications 跟 Apple 拿裝置碼，
 * 存在 push_subscriptions：endpoint = "apns:<裝置碼>"（p256dh／auth 留空字串），不用改資料表。
 * 戴 Apple Watch 的人，手機鎖著時通知會自動出現在手錶上。
 *
 * 用金鑰（.p8）簽 JWT 連 Apple：環境變數 APNS_KEY_ID、APNS_TEAM_ID、APNS_KEY_P8（.p8 檔內容，換行可寫成 \n），
 * APNS_BUNDLE_ID（預設 com.nuannuan.app）。本機測試可用 APNS_BASE 指到假伺服器。
 *
 * 正式版／TestFlight 的裝置碼屬於 production，Xcode 直接裝到手機的屬於 sandbox：先送 production，
 * Apple 回 BadDeviceToken 再試 sandbox；兩邊都不認 → 這筆裝置碼刪掉。
 */
import crypto from "node:crypto";
import http2 from "node:http2";

export const APNS_ENDPOINT_PREFIX = "apns:";
export const APNS_PRODUCTION = "https://api.push.apple.com";
export const APNS_SANDBOX = "https://api.sandbox.push.apple.com";
const DEFAULT_BUNDLE_ID = "com.nuannuan.app";
/** 跟 Web Push 的 TTL 一樣：12 小時內送不到就算了 */
const EXPIRE_SECONDS = 60 * 60 * 12;
/** Apple 要求 20～60 分鐘換一次 JWT */
const JWT_MAX_AGE_MS = 40 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 10_000;

/** 讀得到環境變數的物件（測試可以傳自己的） */
type Env = Record<string, string | undefined>;

export type ApnsMessage = { title: string; body: string; url?: string; tag?: string };

export type ApnsConfig = { keyId: string; teamId: string; key: string; bundleId: string };

/** 裝置碼：Apple 給的是 32 bytes，十六進位 64 字；留點空間給以後變長 */
export function isApnsToken(token: unknown): token is string {
  return typeof token === "string" && /^[0-9a-f]{64,200}$/i.test(token);
}

export function apnsEndpoint(token: string): string {
  return APNS_ENDPOINT_PREFIX + token.toLowerCase();
}

/** push_subscriptions.endpoint 是不是 iPhone App 的裝置碼；是的話回傳裝置碼 */
export function apnsTokenFromEndpoint(endpoint: string): string | null {
  if (!endpoint.startsWith(APNS_ENDPOINT_PREFIX)) return null;
  const token = endpoint.slice(APNS_ENDPOINT_PREFIX.length);
  return isApnsToken(token) ? token : null;
}

export function apnsConfig(env: Env = process.env): ApnsConfig | null {
  const keyId = env.APNS_KEY_ID?.trim();
  const teamId = env.APNS_TEAM_ID?.trim();
  const key = env.APNS_KEY_P8?.replace(/\\n/g, "\n").trim();
  if (!keyId || !teamId || !key) return null;
  return { keyId, teamId, key, bundleId: env.APNS_BUNDLE_ID?.trim() || DEFAULT_BUNDLE_ID };
}

export function isApnsConfigured(env: Env = process.env): boolean {
  return apnsConfig(env) !== null;
}

/** 切到不超過 max bytes（UTF-8），不切斷中文字 */
function truncateBytes(s: string, max: number): string {
  if (Buffer.byteLength(s) <= max) return s;
  let out = "";
  for (const ch of s) {
    if (Buffer.byteLength(out + ch) > max) break;
    out += ch;
  }
  return out;
}

/** 通知內容：url 放在 aps 外面，App 點開通知時用它開到對的頁面 */
export function buildApnsPayload(msg: ApnsMessage): string {
  const tag = msg.tag || "nuannuan-alert";
  return JSON.stringify({
    aps: {
      alert: { title: msg.title, body: msg.body },
      sound: "default",
      // 同一類通知在通知中心疊在一起
      "thread-id": truncateBytes(tag, 64),
    },
    url: msg.url || "/",
  });
}

/** collapse-id = Web Push 的 tag：同一個 tag 的新通知取代舊的（Apple 限 64 bytes） */
export function buildApnsHeaders(
  cfg: ApnsConfig,
  jwt: string,
  token: string,
  msg: ApnsMessage,
  nowMs = Date.now(),
): Record<string, string> {
  return {
    ":method": "POST",
    ":path": `/3/device/${token}`,
    authorization: `bearer ${jwt}`,
    "apns-topic": cfg.bundleId,
    "apns-push-type": "alert",
    "apns-priority": "10",
    "apns-expiration": String(Math.floor(nowMs / 1000) + EXPIRE_SECONDS),
    "apns-collapse-id": truncateBytes(msg.tag || "nuannuan-alert", 64),
    "content-type": "application/json",
  };
}

function b64url(data: Buffer | string): string {
  return Buffer.from(data).toString("base64url");
}

/** ES256 JWT（header.kid = 金鑰 ID，iss = Team ID） */
export function signApnsJwt(cfg: Pick<ApnsConfig, "keyId" | "teamId" | "key">, nowMs = Date.now()): string {
  const header = b64url(JSON.stringify({ alg: "ES256", kid: cfg.keyId }));
  const claims = b64url(JSON.stringify({ iss: cfg.teamId, iat: Math.floor(nowMs / 1000) }));
  const input = `${header}.${claims}`;
  const sig = crypto.sign("sha256", Buffer.from(input), {
    key: crypto.createPrivateKey(cfg.key),
    dsaEncoding: "ieee-p1363",
  });
  return `${input}.${b64url(sig)}`;
}

let jwtCache: { jwt: string; at: number; keyId: string } | null = null;

function currentJwt(cfg: ApnsConfig): string {
  const now = Date.now();
  if (jwtCache && jwtCache.keyId === cfg.keyId && now - jwtCache.at < JWT_MAX_AGE_MS) return jwtCache.jwt;
  const jwt = signApnsJwt(cfg, now);
  jwtCache = { jwt, at: now, keyId: cfg.keyId };
  return jwt;
}

export type ApnsOutcome =
  /** Apple 收下了 */
  | "sent"
  /** 這個環境不認得這個裝置碼（production／sandbox 送錯邊，或裝置碼壞了） */
  | "bad_token"
  /** App 被刪了、或使用者關掉通知很久 → 這筆裝置碼不用再送 */
  | "gone"
  /** 其他錯誤（金鑰錯、Apple 忙線…）：裝置碼留著，下次再送 */
  | "error";

/** 照 Apple 的回應分類：https://developer.apple.com/documentation/usernotifications/handling-notification-responses-from-apns */
export function classifyApnsResponse(status: number, body: string): ApnsOutcome {
  if (status === 200) return "sent";
  if (status === 410) return "gone";
  let reason = "";
  try {
    reason = String((JSON.parse(body) as { reason?: unknown }).reason ?? "");
  } catch { /* 沒有 JSON */ }
  if (reason === "Unregistered") return "gone";
  if (status === 400 && (reason === "BadDeviceToken" || reason === "DeviceTokenNotForTopic")) return "bad_token";
  return "error";
}

// 同一個執行個體重複用同一條 HTTP/2 連線（Apple 希望連線不要一直開關）
const sessions = new Map<string, http2.ClientHttp2Session>();

function sessionFor(origin: string): http2.ClientHttp2Session {
  const existing = sessions.get(origin);
  if (existing && !existing.closed && !existing.destroyed) return existing;
  const session = http2.connect(origin);
  const drop = () => { if (sessions.get(origin) === session) sessions.delete(origin); };
  session.on("error", drop);
  session.on("goaway", drop);
  session.on("close", drop);
  // 不讓這條連線把程式撐著不結束
  session.unref();
  sessions.set(origin, session);
  return session;
}

/** 關掉所有連線（測試用） */
export function closeApnsSessions(): void {
  for (const s of sessions.values()) s.close();
  sessions.clear();
}

function requestOnce(
  origin: string,
  headers: Record<string, string>,
  payload: string,
): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    let session: http2.ClientHttp2Session;
    try {
      session = sessionFor(origin);
    } catch (e) {
      reject(e);
      return;
    }
    const req = session.request(headers);
    let status = 0;
    let body = "";
    const timer = setTimeout(() => req.close(http2.constants.NGHTTP2_CANCEL), REQUEST_TIMEOUT_MS);
    req.setEncoding("utf8");
    req.on("response", (h) => { status = Number(h[":status"] ?? 0); });
    req.on("data", (chunk: string) => { body += chunk; });
    req.on("end", () => { clearTimeout(timer); resolve({ status, body }); });
    req.on("error", (e) => { clearTimeout(timer); reject(e); });
    req.on("close", () => {
      clearTimeout(timer);
      if (!status) reject(new Error("APNs 沒有回應"));
    });
    req.end(payload);
  });
}

/** 送一個 request；連線斷掉（例如 Vercel 凍結後醒來）就換一條新連線再試一次 */
async function request(origin: string, headers: Record<string, string>, payload: string) {
  try {
    return await requestOnce(origin, headers, payload);
  } catch {
    sessions.get(origin)?.destroy();
    sessions.delete(origin);
    return requestOnce(origin, headers, payload);
  }
}

/**
 * 送到一支 iPhone。先 production，BadDeviceToken 再試 sandbox（Xcode 直接裝的開發版）。
 * APNS_BASE 有設就只送那裡（本機假伺服器）。
 */
export async function sendApns(token: string, msg: ApnsMessage, env: Env = process.env): Promise<ApnsOutcome> {
  const cfg = apnsConfig(env);
  if (!cfg) return "error";
  const origins = env.APNS_BASE ? [env.APNS_BASE] : [APNS_PRODUCTION, APNS_SANDBOX];
  const payload = buildApnsPayload(msg);
  let outcome: ApnsOutcome = "error";
  for (const origin of origins) {
    try {
      const res = await request(origin, buildApnsHeaders(cfg, currentJwt(cfg), token, msg), payload);
      outcome = classifyApnsResponse(res.status, res.body);
      if (outcome === "error") console.warn("[apns] 發送失敗:", res.status, res.body.slice(0, 200));
    } catch (e) {
      console.warn("[apns] 連線失敗:", e instanceof Error ? e.message : e);
      outcome = "error";
    }
    if (outcome !== "bad_token") return outcome;
  }
  return outcome;
}
