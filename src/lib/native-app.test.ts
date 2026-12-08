import { describe, expect, it } from "vitest";
import { IOS_APP_UA_MARKER, IOS_PLAN_LIMIT_MESSAGE, isIosAppUserAgent, scrubUpgradeText } from "./native-app";
import config from "../../capacitor.config";

describe("isIosAppUserAgent", () => {
  it("認得 iPhone App 加在 User-Agent 後面的字", () => {
    expect(isIosAppUserAgent(`Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 ${IOS_APP_UA_MARKER}`)).toBe(true);
  });
  it("一般 iPhone Safari、Android App、沒有 UA 都不算", () => {
    expect(isIosAppUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile/15E148 Safari/604.1")).toBe(false);
    expect(isIosAppUserAgent("Mozilla/5.0 (Linux; Android 14; wv) Chrome/120.0 Mobile Safari/537.36")).toBe(false);
    expect(isIosAppUserAgent(null)).toBe(false);
    expect(isIosAppUserAgent(undefined)).toBe(false);
  });
  it("跟 capacitor.config.ts 加的字一樣", () => {
    expect(config.ios?.appendUserAgent).toBe(IOS_APP_UA_MARKER);
  });
});

describe("scrubUpgradeText", () => {
  it("整句都在講升級 → 換成中性的說法", () => {
    expect(scrubUpgradeText("這是專業版功能，升級後就可以使用。")).toBe(IOS_PLAN_LIMIT_MESSAGE);
  });
  it("只拿掉講升級的那一句", () => {
    expect(scrubUpgradeText("本月拍照次數已用完，升級方案就能繼續用")).toBe("本月拍照次數已用完");
    expect(scrubUpgradeText("今天問暖暖的次數用完了（20 次）。想問更多可以升級方案。")).toBe("今天問暖暖的次數用完了（20 次）。");
  });
  it("跟升級無關的訊息不動", () => {
    expect(scrubUpgradeText("伺服器忙線中，請稍後再試")).toBe("伺服器忙線中，請稍後再試");
  });
});
