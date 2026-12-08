import { describe, expect, it } from "vitest";
import {
  categoryItems, COMPASS_BUTTON, COMPASS_CENTER, COMPASS_CENTER_SIZE, COMPASS_DIRECTIONS, COMPASS_RADIUS, compassLayout, findCategory,
  MENU_CATEGORIES, MENU_ITEMS, MENU_ORDER, menuMentions, searchMenu, type MenuId,
} from "./feature-menu";

const all = Object.keys(MENU_ITEMS) as MenuId[];

describe("categories（只有一套分類）", () => {
  it("every item is in exactly one category (center or a direction)", () => {
    const placed = MENU_CATEGORIES.flatMap(categoryItems);
    expect(new Set(placed).size).toBe(placed.length);
    expect([...placed].sort()).toEqual([...all].sort());
    expect(MENU_ORDER).toEqual(placed);
  });
  it("center first, then the book's five SMART directions with plain labels", () => {
    expect(MENU_CATEGORIES[0]).toBe(COMPASS_CENTER);
    expect(COMPASS_DIRECTIONS.map((d) => d.key)).toEqual(["S", "M", "A", "R", "T"]);
    for (const d of COMPASS_DIRECTIONS) {
      // 羅盤按鈕只放得下四個字
      expect(d.label.length).toBeGreaterThan(0);
      expect(d.label.length).toBeLessThanOrEqual(4);
      expect(d.color).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });
  it("a category page shows at most five rows before 「比較少用的」", () => {
    for (const c of MENU_CATEGORIES) {
      expect(c.items.length).toBeGreaterThan(0);
      expect(c.items.length).toBeLessThanOrEqual(5);
    }
  });
  it("findCategory", () => {
    expect(findCategory("center")).toBe(COMPASS_CENTER);
    expect(findCategory("R")?.label).toBe("健康平安");
    expect(findCategory("all")).toBeNull();
    expect(findCategory(null)).toBeNull();
  });
});

describe("searchMenu", () => {
  it("finds by name, description and keyword", () => {
    expect(searchMenu("血壓", all)).toContain("health_metrics");
    expect(searchMenu("詐騙", all)).toEqual(["scam_check"]);
    expect(searchMenu("太極", all)).toEqual(["exercise"]);
    expect(searchMenu("卡片", all)).toEqual(["greeting_card"]);
    expect(searchMenu("早安圖", all)).toEqual(["greeting_card"]);
  });
  it("finds from a spoken sentence", () => {
    expect(searchMenu("我想量血壓。", all)).toContain("health_metrics");
    expect(searchMenu("我要看醫生", all)).toContain("clinic");
  });
  it("ignores spaces, case and punctuation; empty finds nothing", () => {
    expect(searchMenu(" line ", all)).toContain("scam_check");
    expect(searchMenu("  ", all)).toEqual([]);
    expect(searchMenu("？", all)).toEqual([]);
  });
  it("only returns available features, in menu order", () => {
    expect(searchMenu("詐騙", ["ask"])).toEqual([]);
    const r = searchMenu("影片", all);
    expect(r).toEqual(["greeting_video", "travel_video"]);
  });
});

describe("menuMentions（一句話裡提到的功能）", () => {
  it("finds the feature named in a sentence", () => {
    expect(menuMentions("我想量血壓", all)[0]).toBe("health_metrics");
    expect(menuMentions("這個簡訊是不是詐騙？", all)).toEqual(["scam_check"]);
    expect(menuMentions("明天要回診，要準備什麼", all)).toEqual(["clinic"]);
  });
  it("needs the feature's own words: a short word that only appears in a description doesn't count", () => {
    // 「太極」只在運動記錄的說明裡：找功能找得到，聊天提到不算
    expect(searchMenu("太極", all)).toEqual(["exercise"]);
    expect(menuMentions("太極", all)).toEqual([]);
    expect(menuMentions("今天心情不錯", all)).toEqual([]);
    expect(menuMentions("", all)).toEqual([]);
  });
  it("the longer match comes first; only available features", () => {
    // 「高血壓」（慢性病用藥）比「報告」（看診、每週報告）明確
    expect(menuMentions("高血壓的報告怎麼看", all)[0]).toBe("chronic");
    expect(menuMentions("我想量血壓", ["ask", "clinic"])).toEqual([]);
  });
});

describe("compassLayout（羅盤版面）", () => {
  const half = { w: COMPASS_BUTTON.width / 2, h: COMPASS_BUTTON.height / 2 };

  it("every direction button sits on the ring, the same distance from the middle", () => {
    for (let n = 1; n <= 5; n++) {
      const l = compassLayout(n);
      expect(l.spots).toHaveLength(n);
      for (const p of l.spots) expect(Math.hypot(p.x - l.cx, p.y - l.cy)).toBeCloseTo(COMPASS_RADIUS, 1);
    }
  });

  it("no button sticks out of the compass, for any number of directions", () => {
    for (let n = 0; n <= 5; n++) {
      const l = compassLayout(n);
      for (const p of l.spots) {
        expect(p.x - half.w).toBeGreaterThanOrEqual(0);
        expect(p.x + half.w).toBeLessThanOrEqual(100);
        expect(p.y - half.h).toBeGreaterThanOrEqual(0);
        expect(p.y + half.h).toBeLessThanOrEqual(l.height);
      }
      // 圓環和中間的暖暖也在裡面
      expect(l.cy - COMPASS_RADIUS).toBeGreaterThanOrEqual(0);
      expect(l.cy + COMPASS_RADIUS).toBeLessThanOrEqual(l.height);
    }
  });

  it("five directions: left and right mirror each other, same gap above and below", () => {
    const l = compassLayout(5);
    const [top, upperRight, lowerRight, lowerLeft, upperLeft] = l.spots;
    expect(top.x).toBe(50);
    expect(upperRight.x + upperLeft.x).toBeCloseTo(100, 1);
    expect(upperRight.y).toBeCloseTo(upperLeft.y, 1);
    expect(lowerRight.x + lowerLeft.x).toBeCloseTo(100, 1);
    expect(lowerRight.y).toBeCloseTo(lowerLeft.y, 1);
    expect(top.y - half.h).toBeCloseTo(l.height - (lowerLeft.y + half.h), 1);
  });

  it("buttons don't overlap each other or the middle", () => {
    const l = compassLayout(5);
    const overlaps = (a: { x: number; y: number }, b: { x: number; y: number }) =>
      Math.abs(a.x - b.x) < COMPASS_BUTTON.width && Math.abs(a.y - b.y) < COMPASS_BUTTON.height;
    l.spots.forEach((a, i) => l.spots.slice(i + 1).forEach((b) => expect(overlaps(a, b)).toBe(false)));
    // 中間是圓的：按鈕最近的點離圓心要比半徑遠
    for (const p of l.spots) {
      const dx = Math.max(Math.abs(p.x - l.cx) - half.w, 0);
      const dy = Math.max(Math.abs(p.y - l.cy) - half.h, 0);
      expect(Math.hypot(dx, dy)).toBeGreaterThan(COMPASS_CENTER_SIZE / 2);
    }
  });

  it("every direction has its own icon, different from the feature icons", () => {
    const icons = COMPASS_DIRECTIONS.map((d) => d.emoji);
    expect(new Set(icons).size).toBe(icons.length);
    const featureIcons = Object.values(MENU_ITEMS).map((m) => m.emoji);
    for (const icon of icons) expect(featureIcons).not.toContain(icon);
  });
});
