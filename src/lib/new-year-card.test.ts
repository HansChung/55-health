import { describe, it, expect } from "vitest";
import { newYearCardVisible } from "./new-year-card";

const at = (iso: string) => Date.parse(iso);

describe("newYearCardVisible", () => {
  it("到 1/7 台北時間最後一刻都顯示，1/8 零點起不顯示", () => {
    expect(newYearCardVisible({ now: at("2026-12-31T09:00:00Z"), iosApp: false, dismissed: false })).toBe(true);
    expect(newYearCardVisible({ now: at("2027-01-07T15:59:59Z"), iosApp: false, dismissed: false })).toBe(true);
    expect(newYearCardVisible({ now: at("2027-01-07T16:00:00Z"), iosApp: false, dismissed: false })).toBe(false);
  });
  it("iPhone App 裡不顯示", () => {
    expect(newYearCardVisible({ now: at("2027-01-01T00:00:00Z"), iosApp: true, dismissed: false })).toBe(false);
  });
  it("按過「知道了」就不顯示", () => {
    expect(newYearCardVisible({ now: at("2027-01-01T00:00:00Z"), iosApp: false, dismissed: true })).toBe(false);
  });
});
