import { describe, expect, it } from "vitest";
import { HOME_HIGHLIGHT_POOL, dailyHighlight, sortDeals, taipeiDayNumber } from "./partner-deals";

describe("sortDeals", () => {
  const deals = [
    { id: "a", tags: [] },
    { id: "b", tags: ["diabetes"] },
    { id: "c", tags: null },
    { id: "d", tags: ["hypertension", "diabetes"] },
  ];

  it("puts deals matching the user's conditions first and keeps the server order otherwise", () => {
    expect(sortDeals(deals, ["diabetes"]).map((d) => d.id)).toEqual(["b", "d", "a", "c"]);
  });

  it("keeps the order when nothing matches", () => {
    expect(sortDeals(deals, []).map((d) => d.id)).toEqual(["a", "b", "c", "d"]);
  });

  it("does not change the input", () => {
    sortDeals(deals, ["diabetes"]);
    expect(deals.map((d) => d.id)).toEqual(["a", "b", "c", "d"]);
  });
});

describe("dailyHighlight", () => {
  it("is null with no deals", () => {
    expect(dailyHighlight([])).toBeNull();
  });

  it("always shows the only deal", () => {
    expect(dailyHighlight(["x"], new Date("2026-12-15T03:00:00Z"))).toBe("x");
  });

  it("rotates daily through the first few deals only", () => {
    const deals = ["a", "b", "c", "d", "e"];
    const seen = new Set<string>();
    for (let i = 0; i < 10; i++) {
      seen.add(dailyHighlight(deals, new Date(Date.UTC(2026, 11, 1 + i, 4)))!);
    }
    expect([...seen].sort()).toEqual(deals.slice(0, HOME_HIGHLIGHT_POOL));
  });

  it("changes at midnight Taipei time, not UTC", () => {
    // 台北 12/15 23:30 = UTC 15:30；台北 12/16 00:30 = UTC 16:30
    expect(taipeiDayNumber(new Date("2026-12-15T16:30:00Z"))).toBe(taipeiDayNumber(new Date("2026-12-15T15:30:00Z")) + 1);
    expect(taipeiDayNumber(new Date("2026-12-15T15:30:00Z"))).toBe(taipeiDayNumber(new Date("2026-12-15T01:00:00Z")));
  });
});
