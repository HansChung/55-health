import { describe, expect, it } from "vitest";
import { CARD_IMAGE, CARD_OCCASIONS, CARD_WISH_MAX, cardImageName, cardOccasion, cardSpec, drawCard, sanitizeWish, wishLines } from "./greeting-card";

describe("wishLines", () => {
  it("照空白分行，太長每 6 個字切，最多 3 行", () => {
    expect(wishLines("生日快樂")).toEqual(["生日快樂"]);
    expect(wishLines("身體健康 天天開心")).toEqual(["身體健康", "天天開心"]);
    expect(wishLines("祝你新的一年身體健康")).toEqual(["祝你新的一年", "身體健康"]);
    expect(wishLines("一 二 三 四 五").length).toBe(3);
    expect(wishLines("   ")).toEqual([]);
  });
  it("最多 CARD_WISH_MAX 個字、換行變空白", () => {
    expect([...sanitizeWish("一".repeat(30))].length).toBe(CARD_WISH_MAX);
    expect(sanitizeWish("早安\n平安")).toBe("早安 平安");
  });
});

describe("cardSpec", () => {
  it("每個場合都有預設祝福和顏色；不認得的用「其他」", () => {
    for (const o of CARD_OCCASIONS) {
      expect(o.wishes.length).toBeGreaterThan(0);
      for (const w of o.wishes) expect([...w].length).toBeLessThanOrEqual(CARD_WISH_MAX);
      expect(o.theme.paper).toMatch(/^#[0-9A-F]{6}$/i);
    }
    expect(cardOccasion("nope").id).toBe("other");
  });

  it("大字、照片都在圖裡面，大字在照片下面、在署名上面", () => {
    for (const hasPhoto of [true, false]) {
      for (const wish of ["早安", "身體健康 天天開心", "祝你新的一年 身體健康 萬事如意"]) {
        const s = cardSpec({ occasion: "birthday", wish, to: "小美", from: "阿嬤", hasPhoto });
        const gap = Math.round(s.wishSize * 1.25);
        const firstTop = s.wishTop - s.wishSize;
        const lastBase = s.wishTop + gap * (s.wish.length - 1);
        expect(firstTop).toBeGreaterThan(s.photo ? s.photo.y + s.photo.h : 200);
        expect(lastBase).toBeLessThan(CARD_IMAGE.height - 260); // 在「愛你的 ○○」上面
        if (s.photo) {
          expect(s.photo.x).toBeGreaterThanOrEqual(90);
          expect(s.photo.x + s.photo.w).toBeLessThanOrEqual(CARD_IMAGE.width - 90);
        }
      }
    }
  });

  it("給誰、你是誰；沒寫就不畫；空的祝福用場合的第一句", () => {
    const s = cardSpec({ occasion: "mother", wish: "", to: "  ", from: null, hasPhoto: false });
    expect(s.toLine).toBe("");
    expect(s.fromLine).toBe("");
    expect(s.wish).toEqual(["母親節快樂"]);
    const t = cardSpec({ occasion: "birthday", wish: "生日快樂", to: "小美", from: "阿嬤", hasPhoto: false });
    expect(t.toLine).toBe("給 小美");
    expect(t.fromLine).toBe("愛你的 阿嬤");
    expect(cardImageName(t)).toBe("暖暖祝福卡片-生日快樂");
  });
});

describe("drawCard", () => {
  it("每一行字、給誰、署名都畫了", () => {
    const texts: string[] = [];
    const noop = () => {};
    const ctx = {
      fillStyle: "", strokeStyle: "", font: "", textAlign: "", textBaseline: "", lineWidth: 0, globalAlpha: 1,
      fillRect: noop, beginPath: noop, moveTo: noop, arcTo: noop, closePath: noop, fill: noop, stroke: noop,
      save: noop, restore: noop, clip: noop, drawImage: noop,
      measureText: (t: string) => ({ width: t.length * 40 }),
      fillText: (t: string) => { texts.push(t); },
    } as unknown as CanvasRenderingContext2D;
    drawCard(ctx, cardSpec({ occasion: "birthday", wish: "身體健康 天天開心", to: "小美", from: "阿嬤", hasPhoto: false }));
    expect(texts).toContain("給 小美");
    expect(texts).toContain("身體健康");
    expect(texts).toContain("天天開心");
    expect(texts).toContain("愛你的 阿嬤");
    expect(texts[texts.length - 1]).toContain("暖暖 55+");
  });
});
