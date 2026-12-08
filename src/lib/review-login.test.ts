import { describe, expect, it } from "vitest";
import { isReviewAccount, isReviewEmail, isReviewLogin, reviewLoginConfig } from "./review-login";

describe("reviewLoginConfig", () => {
  it("沒設定或格式不對＝沒有這個功能", () => {
    expect(reviewLoginConfig({})).toBeNull();
    expect(reviewLoginConfig({ APP_REVIEW_EMAIL: "review@example.com" })).toBeNull();
    expect(reviewLoginConfig({ APP_REVIEW_EMAIL: "review@example.com", APP_REVIEW_CODE: "12345" })).toBeNull();
    expect(reviewLoginConfig({ APP_REVIEW_EMAIL: "review@example.com", APP_REVIEW_CODE: "abcdef" })).toBeNull();
    expect(reviewLoginConfig({ APP_REVIEW_EMAIL: "nope", APP_REVIEW_CODE: "123456" })).toBeNull();
  });
  it("Email 轉小寫", () => {
    expect(reviewLoginConfig({ APP_REVIEW_EMAIL: " Review@Example.com ", APP_REVIEW_CODE: "246810" }))
      .toEqual({ email: "review@example.com", code: "246810" });
  });
});

describe("isReviewLogin", () => {
  const cfg = { email: "review@example.com", code: "246810" };
  it("Email 和驗證碼都對才算", () => {
    expect(isReviewLogin(cfg, "Review@example.com ", "246810")).toBe(true);
    expect(isReviewLogin(cfg, "review@example.com", "246811")).toBe(false);
    expect(isReviewLogin(cfg, "other@example.com", "246810")).toBe(false);
    expect(isReviewLogin(cfg, "review@example.com", 246810)).toBe(false);
    expect(isReviewLogin(null, "review@example.com", "246810")).toBe(false);
  });
});

describe("isReviewEmail", () => {
  const cfg = { email: "review@example.com", code: "246810" };
  it("只比 Email（不是審查員的 Email 不算一次嘗試）", () => {
    expect(isReviewEmail(cfg, " Review@Example.com ")).toBe(true);
    expect(isReviewEmail(cfg, "someone@example.com")).toBe(false);
    expect(isReviewEmail(null, "review@example.com")).toBe(false);
    expect(isReviewEmail(cfg, 42)).toBe(false);
  });
});

describe("isReviewAccount", () => {
  it("只認審查員登入自己建立的帳號", () => {
    expect(isReviewAccount({ app_metadata: { app_review: true } })).toBe(true);
    expect(isReviewAccount({ app_metadata: { app_review: "true" } })).toBe(false);
    expect(isReviewAccount({ app_metadata: { provider: "email" } })).toBe(false);
    expect(isReviewAccount({ app_metadata: null })).toBe(false);
    expect(isReviewAccount(null)).toBe(false);
  });
});
