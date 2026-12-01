import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CampaignInputError,
  PROMO_BATCH_MAX,
  activePromoTier,
  formatPromoCode,
  generatePromoCodes,
  higherTier,
  normalizeCampaignInput,
  normalizePromoCode,
  promoCodesCsv,
  promoUntilLabel,
  redeemErrorMessage,
  savePendingRedeem,
  taipeiDayEndIso,
  clearPendingRedeem,
  peekPendingRedeem,
} from "./promo-codes";

describe("碼", () => {
  it("只留數字，要剛好 8 位", () => {
    expect(normalizePromoCode("1234-5678")).toBe("12345678");
    expect(normalizePromoCode(" 1234 5678 ")).toBe("12345678");
    expect(normalizePromoCode("１２３４５６７８")).toBe("12345678"); // 全形
    expect(normalizePromoCode("1234567")).toBeNull();
    expect(normalizePromoCode("123456789")).toBeNull();
    expect(normalizePromoCode(12345678)).toBeNull();
    expect(formatPromoCode("12345678")).toBe("1234-5678");
  });

  it("一批不重複、8 位、第一位不是 0、有上限", () => {
    let i = 0;
    const seq = [10000000, 10000000, 99999999, 55555555];
    const codes = generatePromoCodes(3, () => seq[i++ % seq.length]);
    expect(codes).toEqual(["10000000", "99999999", "55555555"]);
    const many = generatePromoCodes(5000, (min, max) => min + Math.floor(Math.random() * (max - min)));
    expect(many).toHaveLength(PROMO_BATCH_MAX);
    expect(many.every((c) => /^[1-9][0-9]{7}$/.test(c))).toBe(true);
    expect(new Set(many).size).toBe(many.length);
  });

  it("CSV：有 BOM、碼不會被 Excel 當數字、附兌換連結", () => {
    const csv = promoCodesCsv([{ code: "12345678", redeemed_at: null }, { code: "87654321", redeemed_at: "2026-12-01T00:00:00Z" }], "https://nuan55.com/");
    expect(csv.startsWith("﻿兌換碼,兌換連結,已兌換\r\n")).toBe(true);
    expect(csv).toContain('="1234-5678",https://nuan55.com/?redeem=12345678,\r\n');
    expect(csv).toContain('="8765-4321",https://nuan55.com/?redeem=87654321,是\r\n');
  });
});

describe("方案", () => {
  const now = new Date("2026-12-01T00:00:00Z");

  it("兌換期限還沒過才算", () => {
    expect(activePromoTier({ tier: "pro", until: "2026-12-31T00:00:00Z" }, now)).toEqual({ tier: "pro", until: "2026-12-31T00:00:00Z" });
    expect(activePromoTier({ tier: "pro", until: "2026-11-30T00:00:00Z" }, now)).toBeNull();
    expect(activePromoTier({ tier: "admin", until: "2027-01-01T00:00:00Z" }, now)).toBeNull();
    expect(activePromoTier({ tier: "pro", until: "not a date" }, now)).toBeNull();
    expect(activePromoTier(null, now)).toBeNull();
  });

  it("付費方案和兌換來的取比較高的", () => {
    expect(higherTier("free", "pro")).toBe("pro");
    expect(higherTier("basic", "pro")).toBe("pro");
    expect(higherTier("pro", "basic")).toBe("pro");
    expect(higherTier("basic", null)).toBe("basic");
  });

  it("到期日用台北日期", () => {
    expect(promoUntilLabel("2026-12-31T17:00:00Z")).toBe("2027/1/1");
    expect(taipeiDayEndIso("2026-12-31")).toBe("2026-12-31T15:59:59.000Z");
  });
});

describe("失敗的話", () => {
  it("每種原因都有白話", () => {
    for (const reason of ["locked", "not_found", "used", "already", "expired", "disabled"] as const) {
      expect(redeemErrorMessage({ reason, campaign: "愛心捐款" }).length).toBeGreaterThan(5);
    }
    expect(redeemErrorMessage({ reason: "already", campaign: "愛心捐款" })).toContain("愛心捐款");
    expect(redeemErrorMessage({})).toContain("再試");
  });
});

describe("後台建活動", () => {
  it("整理輸入", () => {
    expect(normalizeCampaignInput({ name: " 捐款送一個月 ", days: 30, count: 100, redeemUntil: "2027-03-31", note: "某某基金會" }))
      .toEqual({ name: "捐款送一個月", tier: "pro", days: 30, count: 100, redeemUntil: "2027-03-31", note: "某某基金會" });
    expect(normalizeCampaignInput({ name: "x", days: 7, count: 1, tier: "basic", redeemUntil: "" })).toMatchObject({ tier: "basic", redeemUntil: null });
  });

  it("不對的擋下來", () => {
    expect(() => normalizeCampaignInput({ name: "", days: 30, count: 1 })).toThrow(CampaignInputError);
    expect(() => normalizeCampaignInput({ name: "x", days: 0, count: 1 })).toThrow(CampaignInputError);
    expect(() => normalizeCampaignInput({ name: "x", days: 30.5, count: 1 })).toThrow(CampaignInputError);
    expect(() => normalizeCampaignInput({ name: "x", days: 30, count: PROMO_BATCH_MAX + 1 })).toThrow(CampaignInputError);
    expect(() => normalizeCampaignInput({ name: "x", days: 30, count: 1, redeemUntil: "明年" })).toThrow(CampaignInputError);
  });
});

describe("兌換連結", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("只記格式對的碼；看了不清掉（畫面重新載入還在），關掉兌換畫面才清", () => {
    const data = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    });
    expect(savePendingRedeem("abc")).toBe(false);
    expect(savePendingRedeem("1234-5678")).toBe(true);
    expect(peekPendingRedeem()).toBe("12345678");
    expect(peekPendingRedeem()).toBe("12345678");
    clearPendingRedeem();
    expect(peekPendingRedeem()).toBeNull();
  });
});
