import { describe, expect, it } from "vitest";
import { TOUR_STEPS, placeCard, tourSpeech, tourStepsFor, tourStorageKey } from "./first-tour";

describe("tourStepsFor", () => {
  it("keeps welcome and done, drops targets that are not on screen", () => {
    const ids = tourStepsFor(["compass", "ask", "search"]).map((s) => s.id);
    expect(ids).toEqual(["welcome", "compass", "ask", "search", "done"]);
  });

  it("keeps every step when everything is on screen", () => {
    expect(tourStepsFor(["checkin", "compass", "ask", "camera", "search"])).toHaveLength(TOUR_STEPS.length);
  });

  it("still has a welcome and an end with nothing on screen", () => {
    expect(tourStepsFor([]).map((s) => s.id)).toEqual(["welcome", "done"]);
  });
});

describe("TOUR_STEPS texts", () => {
  it("are short enough for a 320×640 screen with large font", () => {
    for (const s of TOUR_STEPS) {
      // 圈東西的步驟：對話框要和羅盤一起放進 640 px 高
      expect(s.title.length).toBeLessThanOrEqual(8);
      expect(s.body.length).toBeLessThanOrEqual(s.target ? 12 : 32);
    }
  });

  it("never mention upgrades or prices (App Store 3.1.1)", () => {
    for (const s of TOUR_STEPS) expect(`${s.title}${s.body}`).not.toMatch(/升級|專業版|標準版|付費|訂閱|元/);
  });

  it("reads title and body as one sentence", () => {
    expect(tourSpeech(TOUR_STEPS[0])).toBe("我是暖暖。帶你看一下怎麼用，只要一分鐘。");
  });
});

describe("tourStorageKey", () => {
  it("is per user", () => {
    expect(tourStorageKey("a")).not.toBe(tourStorageKey("b"));
  });
});

describe("placeCard", () => {
  it("puts the card below the spot when it fits", () => {
    const r = placeCard({ top: 100, left: 0, width: 300, height: 80 }, 200, 800);
    expect(r.side).toBe("below");
    expect(r.top).toBe(100 + 80 + 8 + 14);
  });

  it("puts the card above a spot near the bottom (the camera button)", () => {
    const r = placeCard({ top: 700, left: 0, width: 80, height: 90 }, 200, 812);
    expect(r.side).toBe("above");
    expect(r.top + 200).toBeLessThanOrEqual(700 - 8);
  });

  it("pins the card to the bottom when the spot is taller than the screen allows", () => {
    const r = placeCard({ top: 40, left: 0, width: 300, height: 600 }, 260, 640);
    expect(r.side).toBe("bottom");
    expect(r.top).toBe(640 - 260 - 14);
  });
});
