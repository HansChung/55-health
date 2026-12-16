import http2 from "node:http2";
import type { AddressInfo } from "node:net";
import { createPublicKey, generateKeyPairSync, verify } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import {
  apnsConfigFromEnv,
  apnsJwt,
  buildApnsPayload,
  classifyApnsResult,
  collapseId,
  isApnsToken,
  normalizePrivateKey,
  sendApns,
  type ApnsConfig,
} from "./apns";

const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const PEM = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const TOKEN_A = "a".repeat(64);
const TOKEN_B = "b".repeat(160);

describe("APNs：設定", () => {
  it("金鑰 ID、Team ID、私鑰缺一個就是沒設定", () => {
    expect(apnsConfigFromEnv({})).toBeNull();
    expect(apnsConfigFromEnv({ APNS_KEY_ID: "K", APNS_TEAM_ID: "T" })).toBeNull();
    const cfg = apnsConfigFromEnv({ APNS_KEY_ID: " K ", APNS_TEAM_ID: "T", APNS_PRIVATE_KEY: PEM });
    expect(cfg).toMatchObject({
      keyId: "K",
      teamId: "T",
      bundleId: "com.nuannuan.app",
      hosts: { production: "https://api.push.apple.com", sandbox: "https://api.sandbox.push.apple.com" },
    });
  });

  it("舊名 APNS_KEY_P8 也認", () => {
    expect(apnsConfigFromEnv({ APNS_KEY_ID: "K", APNS_TEAM_ID: "T", APNS_KEY_P8: PEM })).not.toBeNull();
  });

  it("Vercel 把換行存成 \\n、或只貼中間那段，都還原成 PEM", () => {
    const escaped = PEM.trim().replace(/\n/g, "\\n");
    expect(normalizePrivateKey(escaped)).toBe(PEM.trim());
    const body = PEM.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
    expect(normalizePrivateKey(body)).toBe(PEM.trim());
  });

  it("device token 只收十六進位（現在 64 碼，模擬器 160 碼）", () => {
    expect(isApnsToken(TOKEN_A)).toBe(true);
    expect(isApnsToken(TOKEN_B)).toBe(true);
    expect(isApnsToken("A".repeat(64))).toBe(false); // 呼叫端先轉小寫
    expect(isApnsToken("a".repeat(63))).toBe(false);
    expect(isApnsToken("../../etc")).toBe(false);
  });
});

describe("APNs：JWT 和內容", () => {
  it("ES256 簽章，Apple 用公鑰驗得過", () => {
    const jwt = apnsJwt({ keyId: "KEY123", teamId: "TEAM456", privateKey: PEM }, 1_800_000_000);
    const [h, c, s] = jwt.split(".");
    expect(JSON.parse(Buffer.from(h, "base64url").toString())).toEqual({ alg: "ES256", kid: "KEY123" });
    expect(JSON.parse(Buffer.from(c, "base64url").toString())).toEqual({ iss: "TEAM456", iat: 1_800_000_000 });
    const ok = verify("sha256", Buffer.from(`${h}.${c}`), { key: createPublicKey(PEM), dsaEncoding: "ieee-p1363" }, Buffer.from(s, "base64url"));
    expect(ok).toBe(true);
  });

  it("標題、內文放 aps.alert，網址放外層 url（App 從 notification.data.url 讀）", () => {
    const payload = JSON.parse(buildApnsPayload({ title: "報平安", body: "媽媽今天還沒按", url: "/?open=caregiver", tag: "checkin" }));
    expect(payload).toEqual({
      aps: { alert: { title: "報平安", body: "媽媽今天還沒按" }, sound: "default", "thread-id": "checkin" },
      url: "/?open=caregiver",
    });
  });

  it("有按鈕組時放進 aps.category（iPhone 通知上的「報平安」）", () => {
    const payload = JSON.parse(buildApnsPayload({ title: "報平安", body: "還沒按", url: "/", tag: "checkin", category: "NUAN_CHECKIN" }));
    expect(payload.aps.category).toBe("NUAN_CHECKIN");
    expect(JSON.parse(buildApnsPayload({ title: "a", body: "b", url: "/" })).aps.category).toBeUndefined();
  });

  it("collapse id 最多 64 bytes，不切壞中文字", () => {
    expect(collapseId(undefined)).toBeUndefined();
    expect(collapseId("birthday-1")).toBe("birthday-1");
    const long = collapseId("生日".repeat(20))!;
    expect(Buffer.byteLength(long)).toBeLessThanOrEqual(64);
    expect(long).not.toContain("�");
  });

  it("Apple 的回應：200 送到、410 刪、BadDeviceToken 換環境、其他留著", () => {
    expect(classifyApnsResult({ status: 200 })).toBe("ok");
    expect(classifyApnsResult({ status: 410, reason: "Unregistered" })).toBe("remove");
    expect(classifyApnsResult({ status: 400, reason: "BadDeviceToken" })).toBe("other");
    expect(classifyApnsResult({ status: 400, reason: "DeviceTokenNotForTopic" })).toBe("remove");
    expect(classifyApnsResult({ status: 403, reason: "InvalidProviderToken" })).toBe("keep");
    expect(classifyApnsResult({ status: 429, reason: "TooManyRequests" })).toBe("keep");
    expect(classifyApnsResult({ status: 0, reason: "timeout" })).toBe("keep");
  });
});

/** 假的 Apple 推播伺服器（h2c）：production 只認 TOKEN_A，sandbox 只認 TOKEN_B，"c…" 一律 410 */
type Seen = { env: string; path: string; headers: http2.IncomingHttpHeaders; body: string };

function fakeApns(env: "production" | "sandbox", seen: Seen[], known: string) {
  const server = http2.createServer();
  server.on("stream", (stream, headers) => {
    let body = "";
    stream.setEncoding("utf8");
    stream.on("data", (c: string) => { body += c; });
    stream.on("end", () => {
      const path = String(headers[":path"]);
      seen.push({ env, path, headers, body });
      const token = path.split("/").pop() ?? "";
      let status = 200;
      let reason: string | undefined;
      if (token.startsWith("c")) { status = 410; reason = "Unregistered"; }
      else if (token !== known) { status = 400; reason = "BadDeviceToken"; }
      stream.respond({ ":status": status, "content-type": "application/json" });
      stream.end(reason ? JSON.stringify({ reason }) : "");
    });
  });
  return new Promise<{ url: string; close: () => Promise<void> }>((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as AddressInfo;
      resolve({ url: `http://127.0.0.1:${port}`, close: () => new Promise((r) => server.close(() => r())) });
    });
  });
}

describe("APNs：送出", () => {
  const closers: (() => Promise<void>)[] = [];
  afterEach(async () => {
    await Promise.all(closers.splice(0).map((c) => c()));
  });

  it("先試正式環境，不認得再試 sandbox；兩邊都不認得、或已失效就刪", async () => {
    const seen: Seen[] = [];
    const prod = await fakeApns("production", seen, TOKEN_A);
    const sand = await fakeApns("sandbox", seen, TOKEN_B);
    closers.push(prod.close, sand.close);
    const config: ApnsConfig = {
      keyId: "KEY123",
      teamId: "TEAM456",
      privateKey: PEM,
      bundleId: "com.nuannuan.app",
      hosts: { production: prod.url, sandbox: sand.url },
    };
    const TOKEN_GONE = "c".repeat(64);
    const TOKEN_UNKNOWN = "d".repeat(64);
    const outcomes = await sendApns(
      [
        { token: TOKEN_A, environment: null },
        { token: TOKEN_B, environment: null },
        { token: TOKEN_B, environment: "sandbox" },
        { token: TOKEN_GONE, environment: "production" },
        { token: TOKEN_UNKNOWN, environment: null },
      ],
      { title: "🎂 明天是小美的生日", body: "記得打電話", url: "/?open=birthdays", tag: "birthday" },
      { config }
    );
    expect(outcomes).toEqual([
      { token: TOKEN_A, deliveredVia: "production" },
      { token: TOKEN_B, deliveredVia: "sandbox" },
      { token: TOKEN_B, deliveredVia: "sandbox" },
      { token: TOKEN_GONE, remove: true },
      { token: TOKEN_UNKNOWN, remove: true },
    ]);
    // 記得是 sandbox 的那筆直接送 sandbox，不先試正式環境
    expect(seen.filter((s) => s.path.endsWith(TOKEN_B)).map((s) => s.env)).toEqual(["production", "sandbox", "sandbox"]);

    const first = seen[0];
    expect(first.path).toBe(`/3/device/${TOKEN_A}`);
    expect(first.headers["apns-topic"]).toBe("com.nuannuan.app");
    expect(first.headers["apns-push-type"]).toBe("alert");
    expect(first.headers["apns-collapse-id"]).toBe("birthday");
    expect(String(first.headers.authorization)).toMatch(/^bearer [\w-]+\.[\w-]+\.[\w-]+$/);
    expect(JSON.parse(first.body).url).toBe("/?open=birthdays");
  });

  it("沒設定就什麼都不送", async () => {
    expect(await sendApns([{ token: TOKEN_A, environment: null }], { title: "t", body: "b", url: "/" }, { config: null })).toEqual([]);
  });
});
