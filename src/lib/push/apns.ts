/**
 * Apple 推播（APNs）：iPhone App 收通知用。
 *
 * iPhone App 是 WKWebView 外殼，裡面沒有網頁推播（Web Push），所以 App 跟 Apple 要一個 device token，
 * 存到 native_push_tokens；伺服器發通知時用 HTTP/2 + token 認證（.p8 金鑰簽的 ES256 JWT）直接打給 Apple。
 * 不用套件：node 內建的 http2、crypto 就夠。
 *
 * 環境變數（都要有才會發）：
 *   APNS_KEY_ID        金鑰 ID（10 碼，Apple Developer → Keys）
 *   APNS_TEAM_ID       Team ID（10 碼）
 *   APNS_PRIVATE_KEY   .p8 檔整份內容（可以把換行寫成 \n；舊名 APNS_KEY_P8 也可以）
 *   APNS_BUNDLE_ID     選填，預設 com.nuannuan.app
 *   APNS_HOST_PRODUCTION / APNS_HOST_SANDBOX  選填，只給本機測試指到假伺服器
 *
 * 環境：TestFlight、App Store 版的 token 只能送正式環境（production）；Xcode 直接裝到手機的版本只能送 sandbox。
 * App 不知道自己是哪一種，所以 token 第一次先送正式環境，Apple 回 BadDeviceToken 再試 sandbox，成功的那個記下來。
 */
import { createPrivateKey, sign, type KeyObject } from "node:crypto";
import http2 from "node:http2";

export type ApnsEnvironment = "production" | "sandbox";

export type ApnsMessage = {
  title: string;
  body: string;
  /** 點通知後打開的網址（站內路徑，例如 /?open=birthdays） */
  url: string;
  /** 同一個 tag 的新通知會取代舊的（對應 Web Push 的 tag） */
  tag?: string;
  /** iPhone 通知上的按鈕組（App 登記的 UNNotificationCategory，例如 NUAN_CHECKIN =「👋 報平安」）；網頁推播沒有 */
  category?: string;
};

export type ApnsConfig = {
  keyId: string;
  teamId: string;
  privateKey: string;
  bundleId: string;
  hosts: Record<ApnsEnvironment, string>;
};

export const DEFAULT_APNS_BUNDLE_ID = "com.nuannuan.app";
const DEFAULT_HOSTS: Record<ApnsEnvironment, string> = {
  production: "https://api.push.apple.com",
  sandbox: "https://api.sandbox.push.apple.com",
};

/** Apple 的 device token：十六進位字串（現在 64 碼，Apple 說以後可能變長） */
export function isApnsToken(token: string): boolean {
  return /^[0-9a-f]{64,200}$/.test(token);
}

/** .p8 內容：Vercel 環境變數常把換行存成字面上的 \n */
export function normalizePrivateKey(raw: string): string {
  const text = raw.trim().replace(/\\n/g, "\n");
  if (text.includes("-----BEGIN")) return text;
  // 只貼了中間那段 base64
  const body = text.replace(/\s+/g, "").match(/.{1,64}/g)?.join("\n") ?? "";
  return `-----BEGIN PRIVATE KEY-----\n${body}\n-----END PRIVATE KEY-----`;
}

export function apnsConfigFromEnv(env: Record<string, string | undefined> = process.env): ApnsConfig | null {
  const keyId = env.APNS_KEY_ID?.trim();
  const teamId = env.APNS_TEAM_ID?.trim();
  // APNS_KEY_P8 = 舊說明（PR 136）教的名字，兩個都認
  const privateKey = (env.APNS_PRIVATE_KEY || env.APNS_KEY_P8)?.trim();
  if (!keyId || !teamId || !privateKey) return null;
  return {
    keyId,
    teamId,
    privateKey: normalizePrivateKey(privateKey),
    bundleId: env.APNS_BUNDLE_ID?.trim() || DEFAULT_APNS_BUNDLE_ID,
    hosts: {
      production: env.APNS_HOST_PRODUCTION?.trim() || DEFAULT_HOSTS.production,
      sandbox: env.APNS_HOST_SANDBOX?.trim() || DEFAULT_HOSTS.sandbox,
    },
  };
}

export function isApnsConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return apnsConfigFromEnv(env) !== null;
}

function base64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

/** Apple 要的 provider token：ES256 簽的 JWT（header kid、claims iss + iat） */
export function apnsJwt(config: Pick<ApnsConfig, "keyId" | "teamId" | "privateKey">, nowSeconds: number): string {
  const header = base64url(JSON.stringify({ alg: "ES256", kid: config.keyId }));
  const claims = base64url(JSON.stringify({ iss: config.teamId, iat: nowSeconds }));
  const data = `${header}.${claims}`;
  const key: KeyObject = createPrivateKey(config.privateKey);
  const signature = sign("sha256", Buffer.from(data), { key, dsaEncoding: "ieee-p1363" });
  return `${data}.${base64url(signature)}`;
}

// Apple：同一把金鑰 20 分鐘內不要換新 token、60 分鐘後一定要換 → 每個執行個體快取 40 分鐘
const JWT_TTL_SECONDS = 40 * 60;
let cachedJwt: { key: string; token: string; iat: number } | null = null;

function providerToken(config: ApnsConfig): string {
  const now = Math.floor(Date.now() / 1000);
  const cacheKey = `${config.teamId}:${config.keyId}`;
  if (cachedJwt && cachedJwt.key === cacheKey && now - cachedJwt.iat < JWT_TTL_SECONDS) return cachedJwt.token;
  const token = apnsJwt(config, now);
  cachedJwt = { key: cacheKey, token, iat: now };
  return token;
}

/** 通知內容：標題、內文放 aps.alert，點了要開的網址放最外層 url（App 的 JS 從 notification.data.url 讀） */
export function buildApnsPayload(message: ApnsMessage): string {
  return JSON.stringify({
    aps: {
      alert: { title: message.title, body: message.body },
      sound: "default",
      ...(message.tag ? { "thread-id": message.tag } : {}),
      ...(message.category ? { category: message.category } : {}),
    },
    url: message.url || "/",
  });
}

/** apns-collapse-id 最多 64 bytes */
export function collapseId(tag: string | undefined): string | undefined {
  if (!tag) return undefined;
  const bytes = Buffer.from(tag);
  return bytes.length <= 64 ? tag : bytes.subarray(0, 64).toString("utf8").replace(/�+$/, "");
}

export type ApnsResult = { status: number; reason?: string };

/**
 * 收到 Apple 的回應後怎麼辦：
 *   ok      送到了
 *   other   這個 token 不是這個環境的（BadDeviceToken）→ 換另一個環境試一次
 *   remove  token 已經失效（App 被刪、關了通知又重裝…）→ 刪掉
 *   keep    其他錯誤（金鑰設錯、Apple 忙線）→ 留著，只記 log
 */
export function classifyApnsResult(result: ApnsResult): "ok" | "other" | "remove" | "keep" {
  if (result.status === 200) return "ok";
  if (result.status === 410) return "remove";
  if (result.status === 400 && result.reason === "BadDeviceToken") return "other";
  if (result.status === 400 && result.reason === "DeviceTokenNotForTopic") return "remove";
  return "keep";
}

export type ApnsTarget = { token: string; environment: ApnsEnvironment | null };

export type ApnsOutcome = {
  token: string;
  /** 送到了：用的是哪個環境（呼叫端記下來，下次直接用） */
  deliveredVia?: ApnsEnvironment;
  /** 這個 token 該刪掉 */
  remove?: boolean;
};

type Sessions = Partial<Record<ApnsEnvironment, http2.ClientHttp2Session>>;

const REQUEST_TIMEOUT_MS = 10_000;

function postOnce(
  sessions: Sessions,
  config: ApnsConfig,
  environment: ApnsEnvironment,
  token: string,
  payload: string,
  headers: Record<string, string>
): Promise<ApnsResult> {
  return new Promise((resolve) => {
    let session = sessions[environment];
    if (!session || session.closed || session.destroyed) {
      session = http2.connect(config.hosts[environment]);
      session.on("error", (e) => console.warn(`[apns] ${environment} 連線錯誤:`, e.message));
      sessions[environment] = session;
    }
    let req: http2.ClientHttp2Stream;
    try {
      req = session.request({
        ":method": "POST",
        ":path": `/3/device/${token}`,
        authorization: `bearer ${providerToken(config)}`,
        "apns-topic": config.bundleId,
        "apns-push-type": "alert",
        "apns-priority": "10",
        ...headers,
        "content-type": "application/json",
      });
    } catch (e) {
      resolve({ status: 0, reason: e instanceof Error ? e.message : "request failed" });
      return;
    }
    let status = 0;
    let body = "";
    const timer = setTimeout(() => {
      req.close(http2.constants.NGHTTP2_CANCEL);
      resolve({ status: 0, reason: "timeout" });
    }, REQUEST_TIMEOUT_MS);
    req.setEncoding("utf8");
    req.on("response", (h) => { status = Number(h[":status"]) || 0; });
    req.on("data", (chunk: string) => { body += chunk; });
    req.on("end", () => {
      clearTimeout(timer);
      let reason: string | undefined;
      try { reason = body ? (JSON.parse(body) as { reason?: string }).reason : undefined; } catch { reason = body.slice(0, 100); }
      resolve({ status, reason });
    });
    req.on("error", (e) => {
      clearTimeout(timer);
      resolve({ status: 0, reason: e.message });
    });
    req.end(payload);
  });
}

/**
 * 把一則通知送到這些 token；每個 token 回一個結果（送到哪個環境、要不要刪）。
 * 沒設定 APNs 就什麼都不做。
 */
export async function sendApns(
  targets: ApnsTarget[],
  message: ApnsMessage,
  options: { ttlSeconds?: number; config?: ApnsConfig | null } = {}
): Promise<ApnsOutcome[]> {
  const config = options.config === undefined ? apnsConfigFromEnv() : options.config;
  if (!config || targets.length === 0) return [];

  const payload = buildApnsPayload(message);
  const expiration = Math.floor(Date.now() / 1000) + (options.ttlSeconds ?? 60 * 60 * 12);
  const collapse = collapseId(message.tag);
  const headers: Record<string, string> = {
    "apns-expiration": String(expiration),
    ...(collapse ? { "apns-collapse-id": collapse } : {}),
  };

  const sessions: Sessions = {};
  const outcomes: ApnsOutcome[] = [];
  try {
    for (const target of targets) {
      const first: ApnsEnvironment = target.environment ?? "production";
      const order: ApnsEnvironment[] = [first, first === "production" ? "sandbox" : "production"];
      let outcome: ApnsOutcome = { token: target.token };
      for (const env of order) {
        const result = await postOnce(sessions, config, env, target.token, payload, headers);
        const verdict = classifyApnsResult(result);
        if (verdict === "ok") {
          outcome = { token: target.token, deliveredVia: env };
          break;
        }
        if (verdict === "remove") {
          outcome = { token: target.token, remove: true };
          break;
        }
        if (verdict === "keep") {
          console.warn("[apns] 發送失敗:", env, result.status, result.reason);
          break;
        }
        // BadDeviceToken：換另一個環境；兩個都不認得就刪掉
        outcome = env === order[1] ? { token: target.token, remove: true } : outcome;
      }
      outcomes.push(outcome);
    }
  } finally {
    for (const s of Object.values(sessions)) s?.close();
  }
  return outcomes;
}
