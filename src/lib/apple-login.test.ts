import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createPublicKey, generateKeyPairSync, sign, verify, type KeyObject } from "node:crypto";
import { appleConfig, appleDisplayName, applePlaceholderEmail, isAppleRelayEmail } from "./apple-login";
import { appleClientSecret, resetAppleKeyCache, verifyAppleIdentityToken } from "./apple-login-server";
import { isPlaceholderEmail, placeholderLoginLabel } from "./line-login";

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");

let privateKey: KeyObject;
let jwk: Record<string, unknown>;

beforeAll(() => {
  const pair = generateKeyPairSync("rsa", { modulusLength: 2048 });
  privateKey = pair.privateKey;
  jwk = { ...pair.publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256", use: "sig" };
});

afterEach(() => {
  vi.unstubAllGlobals();
  resetAppleKeyCache();
});

function token(claims: Record<string, unknown>, header: Record<string, unknown> = { alg: "RS256", kid: "k1" }): string {
  const head = `${b64(header)}.${b64(claims)}`;
  return `${head}.${sign("RSA-SHA256", Buffer.from(head), privateKey).toString("base64url")}`;
}

const NOW = 1_800_000_000;
const base = {
  iss: "https://appleid.apple.com",
  aud: "com.nuannuan.app",
  exp: NOW + 600,
  iat: NOW,
  sub: "001234.abcdef.0123",
  nonce: "n-1",
  email: "Grandma@Example.com",
  email_verified: "true",
};

function stubKeys() {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify({ keys: [jwk] }), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const cfg = appleConfig({})!;

describe("appleConfig", () => {
  it("defaults to the app bundle id and borrows the APNs key", () => {
    expect(cfg.clientIds).toEqual(["com.nuannuan.app"]);
    expect(cfg.teamId).toBeNull();
    const c = appleConfig({ APNS_TEAM_ID: "T", APNS_KEY_ID: "K", APNS_PRIVATE_KEY: "P", APPLE_LOGIN_CLIENT_IDS: "a, b" })!;
    expect(c).toMatchObject({ clientIds: ["a", "b"], teamId: "T", keyId: "K", privateKey: "P" });
    expect(appleConfig({ APPLE_SIGNIN_KEY_ID: "S", APNS_KEY_ID: "K" })!.keyId).toBe("S");
    expect(appleConfig({ APPLE_LOGIN_DISABLED: "1" })).toBeNull();
  });
});

describe("verifyAppleIdentityToken", () => {
  it("accepts a good token and lower-cases the email", async () => {
    stubKeys();
    const p = await verifyAppleIdentityToken(cfg, token(base), "n-1", NOW);
    expect(p).toEqual({ sub: base.sub, clientId: "com.nuannuan.app", email: "grandma@example.com", isPrivateEmail: false });
  });

  it("marks private relay addresses", async () => {
    stubKeys();
    const p = await verifyAppleIdentityToken(cfg, token({ ...base, email: "x1@privaterelay.appleid.com", is_private_email: "true" }), "n-1", NOW);
    expect(p.isPrivateEmail).toBe(true);
  });

  it("drops an unverified email", async () => {
    stubKeys();
    const p = await verifyAppleIdentityToken(cfg, token({ ...base, email_verified: false }), "n-1", NOW);
    expect(p.email).toBeNull();
  });

  it.each([
    ["wrong nonce", base, "other", "failed"],
    ["wrong audience", { ...base, aud: "com.someone.else" }, "n-1", "failed"],
    ["wrong issuer", { ...base, iss: "https://evil.example" }, "n-1", "failed"],
    ["expired", { ...base, exp: NOW - 1000 }, "n-1", "expired"],
    ["no sub", { ...base, sub: "" }, "n-1", "failed"],
  ])("rejects %s", async (_name, claims, nonce, code) => {
    stubKeys();
    await expect(verifyAppleIdentityToken(cfg, token(claims), nonce as string, NOW)).rejects.toMatchObject({ code });
  });

  it("rejects a tampered token", async () => {
    stubKeys();
    const [h, , s] = token(base).split(".");
    await expect(verifyAppleIdentityToken(cfg, `${h}.${b64({ ...base, sub: "someone-else" })}.${s}`, "n-1", NOW)).rejects.toMatchObject({ code: "failed" });
  });

  it("rejects other algorithms and unknown keys (refetching the keys once)", async () => {
    const fetchMock = stubKeys();
    await expect(verifyAppleIdentityToken(cfg, token(base, { alg: "none", kid: "k1" }), "n-1", NOW)).rejects.toMatchObject({ code: "failed" });
    await expect(verifyAppleIdentityToken(cfg, token(base, { alg: "RS256", kid: "nope" }), "n-1", NOW)).rejects.toMatchObject({ code: "failed" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("appleClientSecret", () => {
  it("is null without a key and a valid ES256 JWT with one", () => {
    expect(appleClientSecret(cfg, "com.nuannuan.app")).toBeNull();
    const pair = generateKeyPairSync("ec", { namedCurve: "P-256" });
    const pem = pair.privateKey.export({ format: "pem", type: "pkcs8" }).toString();
    const secret = appleClientSecret({ ...cfg, teamId: "TEAM", keyId: "KEY", privateKey: pem }, "com.nuannuan.app", NOW)!;
    const [h, b, s] = secret.split(".");
    expect(JSON.parse(Buffer.from(h, "base64url").toString())).toEqual({ alg: "ES256", kid: "KEY" });
    expect(JSON.parse(Buffer.from(b, "base64url").toString())).toEqual({
      iss: "TEAM", iat: NOW, exp: NOW + 300, aud: "https://appleid.apple.com", sub: "com.nuannuan.app",
    });
    const pub = createPublicKey(pair.privateKey);
    expect(verify("sha256", Buffer.from(`${h}.${b}`), { key: pub, dsaEncoding: "ieee-p1363" }, Buffer.from(s, "base64url"))).toBe(true);
  });
});

describe("names and addresses", () => {
  it("builds display names", () => {
    expect(appleDisplayName("美玉", "王")).toBe("王美玉");
    expect(appleDisplayName("Mei", "Wang")).toBe("Mei Wang");
    expect(appleDisplayName("", "")).toBeNull();
    expect(appleDisplayName(undefined, "Wang")).toBe("Wang");
  });

  it("recognises placeholder and relay addresses", () => {
    const placeholder = applePlaceholderEmail("001234.ABC.0123");
    expect(placeholder).toBe("apple-001234abc0123@apple-login.invalid");
    expect(isPlaceholderEmail(placeholder)).toBe(true);
    expect(isPlaceholderEmail("line-u123@line-login.invalid")).toBe(true);
    expect(isPlaceholderEmail("a@b.com")).toBe(false);
    expect(isAppleRelayEmail("x@privaterelay.appleid.com")).toBe(true);
    expect(placeholderLoginLabel(placeholder)).toBe("用 Apple 登入");
    expect(placeholderLoginLabel("x@privaterelay.appleid.com")).toBeNull();
    expect(placeholderLoginLabel("line-u1@line-login.invalid")).toBe("用 LINE 登入");
    expect(placeholderLoginLabel("a@b.com")).toBeNull();
  });
});
