import { describe, expect, it } from "vitest";
import { isNativePushAvailable, notificationPath } from "./native";

describe("iPhone App 通知：點了開哪一頁", () => {
  it("只開站內路徑", () => {
    expect(notificationPath({ url: "/?open=birthdays" })).toBe("/?open=birthdays");
    expect(notificationPath({ url: "/" })).toBe("/");
  });
  it("外部網址、//開頭、沒有網址 → 首頁", () => {
    expect(notificationPath({ url: "https://evil.example/phish" })).toBe("/");
    expect(notificationPath({ url: "//evil.example" })).toBe("/");
    expect(notificationPath({ url: "javascript:alert(1)" })).toBe("/");
    expect(notificationPath({})).toBe("/");
    expect(notificationPath(null)).toBe("/");
    expect(notificationPath({ url: 42 })).toBe("/");
  });
  it("伺服器上（沒有 window）不是 iPhone App", () => {
    expect(isNativePushAvailable()).toBe(false);
  });
});
