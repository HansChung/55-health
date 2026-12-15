import crypto from "node:crypto";
import http2 from "node:http2";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  apnsConfig,
  apnsEndpoint,
  apnsTokenFromEndpoint,
  buildApnsHeaders,
  buildApnsPayload,
  classifyApnsResponse,
  closeApnsSessions,
  isApnsToken,
  sendApns,
  signApnsJwt,
} from "./apns";

const { privateKey, publicKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
const P8 = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const TOKEN = "a".repeat(64);
const CFG = { keyId: "KEY123", teamId: "TEAM456", key: P8, bundleId: "com.nuannuan.app" };

describe("裝置碼", () => {
  it("只收十六進位", () => {
    expect(isApnsToken(TOKEN)).toBe(true);
    expect(isApnsToken("ABCDEF".repeat(11))).toBe(true);
    expect(isApnsToken("g".repeat(64))).toBe(false);
    expect(isApnsToken("a".repeat(63))).toBe(false);
    expect(isApnsToken("https://example.com")).toBe(false);
    expect(isApnsToken(undefined)).toBe(false);
  });

  it("endpoint 存小寫，讀回來一樣", () => {
    const upper = "AB".repeat(32);
    expect(apnsEndpoint(upper)).toBe("apns:" + "ab".repeat(32));
    expect(apnsTokenFromEndpoint(apnsEndpoint(upper))).toBe("ab".repeat(32));
    expect(apnsTokenFromEndpoint("https://fcm.googleapis.com/x")).toBeNull();
    expect(apnsTokenFromEndpoint("apns:not-a-token")).toBeNull();
  });
});

describe("設定", () => {
  it("缺一樣就當作沒設定；\\n 會換回換行", () => {
    expect(apnsConfig({})).toBeNull();
    expect(apnsConfig({ APNS_KEY_ID: "k", APNS_TEAM_ID: "t" })).toBeNull();
    const cfg = apnsConfig({ APNS_KEY_ID: " k ", APNS_TEAM_ID: "t", APNS_KEY_P8: "a\\nb" });
    expect(cfg).toEqual({ keyId: "k", teamId: "t", key: "a\nb", bundleId: "com.nuannuan.app" });
  });
});

describe("JWT", () => {
  it("ES256，Apple 的公鑰驗得過", () => {
    const jwt = signApnsJwt(CFG, 1_800_000_000_000);
    const [h, c, sig] = jwt.split(".");
    expect(JSON.parse(Buffer.from(h, "base64url").toString())).toEqual({ alg: "ES256", kid: "KEY123" });
    expect(JSON.parse(Buffer.from(c, "base64url").toString())).toEqual({ iss: "TEAM456", iat: 1_800_000_000 });
    const ok = crypto.verify("sha256", Buffer.from(`${h}.${c}`), { key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(sig, "base64url"));
    expect(ok).toBe(true);
  });
});

describe("內容", () => {
  it("標題、內文、點開的頁面", () => {
    const p = JSON.parse(buildApnsPayload({ title: "💌 小美錄了一句話", body: "點開聽聽", url: "/?open=voice-notes", tag: "voice-1" }));
    expect(p).toEqual({
      aps: { alert: { title: "💌 小美錄了一句話", body: "點開聽聽" }, sound: "default", "thread-id": "voice-1" },
      url: "/?open=voice-notes",
    });
    expect(JSON.parse(buildApnsPayload({ title: "a", body: "b" })).url).toBe("/");
  });

  it("collapse-id 不超過 64 bytes，中文不會被切一半", () => {
    const h = buildApnsHeaders(CFG, "jwt", TOKEN, { title: "a", body: "b", tag: "家".repeat(40) }, 1_000_000);
    expect(Buffer.byteLength(h["apns-collapse-id"])).toBeLessThanOrEqual(64);
    expect(h["apns-collapse-id"]).toBe("家".repeat(21));
    expect(h[":path"]).toBe(`/3/device/${TOKEN}`);
    expect(h["apns-topic"]).toBe("com.nuannuan.app");
    expect(h["apns-push-type"]).toBe("alert");
    expect(h["apns-expiration"]).toBe(String(1000 + 12 * 3600));
    expect(h.authorization).toBe("bearer jwt");
  });
});

describe("Apple 的回應", () => {
  it.each([
    [200, "", "sent"],
    [410, '{"reason":"Unregistered"}', "gone"],
    [400, '{"reason":"Unregistered"}', "gone"],
    [400, '{"reason":"BadDeviceToken"}', "bad_token"],
    [400, '{"reason":"DeviceTokenNotForTopic"}', "bad_token"],
    [403, '{"reason":"InvalidProviderToken"}', "error"],
    [429, '{"reason":"TooManyRequests"}', "error"],
    [500, "oops", "error"],
  ] as const)("%i %s → %s", (status, body, want) => {
    expect(classifyApnsResponse(status, body)).toBe(want);
  });
});

describe("送到假的 Apple 伺服器", () => {
  let server: http2.Http2Server;
  let base = "";
  const seen: { headers: http2.IncomingHttpHeaders; body: string }[] = [];

  beforeAll(async () => {
    server = http2.createServer();
    server.on("stream", (stream, headers) => {
      let body = "";
      stream.setEncoding("utf8");
      stream.on("data", (c: string) => { body += c; });
      stream.on("end", () => {
        seen.push({ headers, body });
        const path = String(headers[":path"]);
        if (path.endsWith("b".repeat(64))) {
          stream.respond({ ":status": 400 });
          stream.end('{"reason":"BadDeviceToken"}');
        } else if (path.endsWith("c".repeat(64))) {
          stream.respond({ ":status": 410 });
          stream.end('{"reason":"Unregistered","timestamp":1}');
        } else {
          stream.respond({ ":status": 200, "apns-id": "x" });
          stream.end();
        }
      });
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    closeApnsSessions();
    await new Promise<void>((r) => server.close(() => r()));
  });

  const env = () => ({ APNS_KEY_ID: "KEY123", APNS_TEAM_ID: "TEAM456", APNS_KEY_P8: P8, APNS_BASE: base });

  it("送得出去，帶著 JWT 和內容", async () => {
    const out = await sendApns(TOKEN, { title: "報平安", body: "今天還沒按", url: "/", tag: "checkin" }, env());
    expect(out).toBe("sent");
    const last = seen.at(-1)!;
    expect(last.headers[":path"]).toBe(`/3/device/${TOKEN}`);
    expect(String(last.headers.authorization)).toMatch(/^bearer [\w-]+\.[\w-]+\.[\w-]+$/);
    expect(last.headers["apns-collapse-id"]).toBe("checkin");
    expect(JSON.parse(last.body).aps.alert.title).toBe("報平安");
  });

  it("同一條連線可以連續送好幾則", async () => {
    const outs = await Promise.all([1, 2, 3].map((i) => sendApns(TOKEN, { title: `t${i}`, body: "b" }, env())));
    expect(outs).toEqual(["sent", "sent", "sent"]);
  });

  it("BadDeviceToken、Unregistered 照實回報", async () => {
    expect(await sendApns("b".repeat(64), { title: "t", body: "b" }, env())).toBe("bad_token");
    expect(await sendApns("c".repeat(64), { title: "t", body: "b" }, env())).toBe("gone");
  });

  it("連不上就回 error，不會丟例外", async () => {
    const out = await sendApns(TOKEN, { title: "t", body: "b" }, { ...env(), APNS_BASE: "http://127.0.0.1:1" });
    expect(out).toBe("error");
  });

  it("沒設定金鑰就不送", async () => {
    expect(await sendApns(TOKEN, { title: "t", body: "b" }, { APNS_BASE: base })).toBe("error");
  });
});
