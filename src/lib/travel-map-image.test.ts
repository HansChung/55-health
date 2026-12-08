import { describe, expect, it } from "vitest";
import { mergeVisits } from "./travel-map";
import { MAP_IMAGE, drawMapImage, mapImageName, mapImageSpec } from "./travel-map-image";

const NOW = new Date("2026-12-01T02:00:00Z");
const visits = mergeVisits({ 臺北市: true, 連江縣: true, 屏東縣: true }, []);

describe("mapImageSpec", () => {
  it("22 格都在圖裡面、互相不重疊、留邊", () => {
    const spec = mapImageSpec(visits, "美玉", NOW);
    expect(spec.tiles).toHaveLength(22);
    for (const t of spec.tiles) {
      expect(t.x).toBeGreaterThanOrEqual(60);
      expect(t.x + t.w).toBeLessThanOrEqual(MAP_IMAGE.width - 60);
      expect(t.y).toBeGreaterThan(360); // 在標題和進度條下面
      expect(t.y + t.h).toBeLessThan(MAP_IMAGE.height - 90); // 在最下面那行字上面
    }
    for (const a of spec.tiles) {
      for (const b of spec.tiles) {
        if (a === b) continue;
        const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
        expect(apart).toBe(true);
      }
    }
  });

  it("亮的格子、數字、標題、月份", () => {
    const spec = mapImageSpec(visits, "美玉", NOW);
    expect(spec.count).toBe(3);
    expect(spec.total).toBe(22);
    expect(spec.tiles.filter((t) => t.on).map((t) => t.label).sort()).toEqual(["台北市", "屏東縣", "馬祖"].sort());
    expect(spec.title).toBe("美玉的台灣足跡");
    expect(spec.footer).toBe("暖暖 55+・旅遊地圖　2026 年 12 月");
    expect(mapImageName(spec)).toBe("暖暖-美玉的台灣足跡-3個縣市");
  });

  it("沒有名字用「我的」；名字太長截掉；月份照台北時間", () => {
    expect(mapImageSpec(visits, null, NOW).title).toBe("我的台灣足跡");
    expect(mapImageSpec(visits, "  ", NOW).title).toBe("我的台灣足跡");
    expect(mapImageSpec(visits, "王陳美玉阿姨最愛旅行", NOW).title).toBe("王陳美玉阿姨最愛的台灣足跡");
    // UTC 11/30 17:00 = 台北 12/1 01:00
    expect(mapImageSpec(visits, "", new Date("2026-11-30T17:00:00Z")).footer).toContain("12 月");
  });
});

describe("drawMapImage", () => {
  it("每一格的字都畫了，亮的有打勾", () => {
    const texts: string[] = [];
    const noop = () => {};
    const ctx = {
      fillStyle: "", strokeStyle: "", font: "", textAlign: "", textBaseline: "", lineWidth: 0,
      fillRect: noop, beginPath: noop, moveTo: noop, arcTo: noop, closePath: noop, fill: noop, stroke: noop, setLineDash: noop,
      measureText: (t: string) => ({ width: t.length * 20 }),
      fillText: (t: string) => { texts.push(t); },
    } as unknown as CanvasRenderingContext2D;
    drawMapImage(ctx, mapImageSpec(visits, "美玉", NOW));
    expect(texts).toContain("美玉的台灣足跡");
    expect(texts).toContain("3");
    expect(texts).toContain("／22 個縣市");
    expect(texts).toContain("✓ 台北市");
    expect(texts).toContain("✓ 馬祖");
    expect(texts).toContain("高雄市");
    expect(texts.filter((t) => t.startsWith("✓")).length).toBe(3);
    expect(texts[texts.length - 1]).toContain("暖暖 55+");
  });
});
