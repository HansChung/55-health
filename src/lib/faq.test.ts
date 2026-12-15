import { describe, expect, it } from "vitest";
import { FAQ_SECTIONS, faqFor, faqItemText } from "./faq";

const all = (iosApp: boolean) => faqFor(iosApp).flatMap((s) => [s.title, ...s.items.map(faqItemText)]).join("\n");

describe("常見問題", () => {
  it("每節、每題的錨點都不重複（登入畫面會連到 /faq#otp）", () => {
    // 節和題目的 id 都是同一頁上的 HTML id，彼此也不能撞
    const ids = [...FAQ_SECTIONS.map((s) => s.id), ...FAQ_SECTIONS.flatMap((s) => s.items.map((i) => i.id))];
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("otp");
  });

  it("網頁版就是完整內容", () => {
    expect(faqFor(false)).toBe(FAQ_SECTIONS);
    expect(all(false)).toMatch(/NT\$399/);
    expect(all(false)).not.toMatch(/標準版|NT\$199/);
  });

  it("iPhone App 版不提價格、方案、付款、兌換碼和 LINE／Google 登入（App Store 3.1.1／4.8）", () => {
    const text = all(true);
    for (const word of ["升級", "專業版", "標準版", "基本版", "免費版", "方案", "訂閱", "付費", "付款", "NT$", "兌換碼", "LINE 登入", "Google"]) {
      expect(text, word).not.toContain(word);
    }
  });

  it("iPhone App 版還是有主要的幾節", () => {
    const titles = faqFor(true).map((s) => s.title);
    expect(titles).toEqual(expect.arrayContaining(["開始使用", "找功能", "家人", "健康與用藥", "安全與隱私"]));
    expect(titles).not.toContain("方案與付款");
  });

  it("App 版和網頁版都有聯絡信箱", () => {
    for (const ios of [false, true]) expect(all(ios)).toContain("@");
  });
});
