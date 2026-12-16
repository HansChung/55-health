import { afterEach, describe, it, expect } from "vitest";
import { applyPlanSettings, featureEnabled, hasFeature, requiredTierLabel } from "./feature-gates";
import { defaultPlanSettings, FEATURE_DEFS } from "./plan-settings";

afterEach(() => applyPlanSettings(defaultPlanSettings()));

describe("hasFeature（預設值＝原本的規則）", () => {
  it("兩階（2026-12-15）：拍照記餐開放給免費版，出遊影片只給專業版", () => {
    expect(hasFeature("free", "ai_photo")).toBe(true);
    expect(hasFeature("free", "travel_video")).toBe(false);
    expect(hasFeature("pro", "travel_video")).toBe(true);
  });

  it("預設沒有任何功能只給標準版（標準版不再販售）", () => {
    for (const f of FEATURE_DEFS) expect(f.minTier).not.toBe("basic");
  });

  it("null/undefined 視為 free", () => {
    expect(hasFeature(null, "travel_mv")).toBe(false);
    expect(hasFeature(undefined, "travel_mv")).toBe(false);
  });

  it("pro 解鎖所有功能", () => {
    for (const f of FEATURE_DEFS) expect(hasFeature("pro", f.key)).toBe(true);
  });
});

describe("套用後台設定", () => {
  it("改最低方案、關掉功能、個別開通", () => {
    const s = defaultPlanSettings();
    s.features.travel_mv = { enabled: true, min_tier: "basic" };
    s.features.scam_check = { enabled: false, min_tier: "free" };
    applyPlanSettings(s, [{ feature: "weekly_report", tier: "pro", expires_at: null }]);
    expect(hasFeature("basic", "travel_mv")).toBe(true);
    expect(requiredTierLabel("travel_mv")).toBe("標準版");
    expect(hasFeature("pro", "scam_check")).toBe(false);
    expect(featureEnabled("scam_check")).toBe(false);
    expect(hasFeature("admin", "scam_check")).toBe(true);
    expect(hasFeature("free", "weekly_report")).toBe(true);
  });
});
