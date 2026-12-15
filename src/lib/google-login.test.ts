import { describe, expect, it } from "vitest";
import { authErrorMessage, buildGoogleAuthorizeUrl, googleConfig, sha256Hex } from "./google-login";

describe("googleConfig", () => {
  it("is off until both the id and the secret are set", () => {
    expect(googleConfig({})).toBeNull();
    expect(googleConfig({ GOOGLE_LOGIN_CLIENT_ID: "id" })).toBeNull();
    expect(googleConfig({ GOOGLE_LOGIN_CLIENT_ID: " id ", GOOGLE_LOGIN_CLIENT_SECRET: "s" })).toMatchObject({
      clientId: "id", clientSecret: "s", authUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    });
  });
});

describe("buildGoogleAuthorizeUrl", () => {
  it("asks Google to come back to our own callback with the hashed nonce", () => {
    const cfg = googleConfig({ GOOGLE_LOGIN_CLIENT_ID: "cid", GOOGLE_LOGIN_CLIENT_SECRET: "s" })!;
    const url = new URL(buildGoogleAuthorizeUrl(cfg, {
      redirectUri: "https://nuan55.com/api/auth/google/callback", state: "st", nonceHash: "nh",
    }));
    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      response_type: "code", client_id: "cid", redirect_uri: "https://nuan55.com/api/auth/google/callback",
      scope: "openid email profile", state: "st", nonce: "nh", prompt: "select_account",
    });
  });
});

describe("sha256Hex", () => {
  it("matches the known SHA-256 of 'abc'", async () => {
    expect(await sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});

describe("authErrorMessage", () => {
  it("explains our codes and falls back for anything else", () => {
    expect(authErrorMessage(null)).toBeNull();
    expect(authErrorMessage("google_cancelled")).toContain("沒有完成");
    expect(authErrorMessage("google_expired")).toContain("太久");
    expect(authErrorMessage("Invalid code verifier")).toContain("登入沒有成功");
  });
});
