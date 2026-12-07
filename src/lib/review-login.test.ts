import { describe, expect, it } from "vitest";
import { isReviewLogin, reviewLoginConfig } from "./review-login";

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
