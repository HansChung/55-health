import { describe, expect, it } from "vitest";
import { CLICK_TRACKING_START, summarizeClicks, type ClickEventRow } from "./admin-clicks";
import { MENU_CATEGORIES, MENU_ORDER } from "./feature-menu";

const AFTER = "2026-12-02T03:00:00.000Z";
const SINCE = "2026-12-01T00:00:00.000Z";

const ev = (user_id: string | null, name: string, detail: unknown = {}, over: Partial<ClickEventRow> = {}): ClickEventRow =>
  ({ kind: "usage", name, detail, user_id, created_at: AFTER, ...over });

describe("summarizeClicks", () => {
  it("counts people: opened, picked a category, opened a feature, did nothing", () => {
    const s = summarizeClicks([
      ev("a", "app_open"),
      ev("a", "home_category", { key: "R" }),
      ev("a", "menu_open", { id: "health_metrics", from: "category", category: "R" }),
      ev("b", "app_open"),
      ev("b", "home_category", { key: "S" }),
      ev("c", "app_open"),
      ev("d", "app_open"),
      ev("d", "photo_analyze"),
      ev(null, "app_open"),
    ], { since: SINCE });
    expect(s.people).toEqual({ opened: 4, pickedCategory: 2, openedFeature: 1, idle: 1 });
  });

  it("an error alone is not doing something", () => {
    const s = summarizeClicks([ev("a", "app_open"), ev("a", "js_error", { message: "x" }, { kind: "error" })], { since: SINCE });
    expect(s.people).toMatchObject({ opened: 1, idle: 1 });
  });

  it("leaves admins out of everything", () => {
    const s = summarizeClicks([
      ev("admin", "app_open"),
      ev("admin", "home_category", { key: "R" }),
      ev("admin", "menu_open", { id: "clinic", from: "category" }),
      ev("admin", "nav_tab", { tab: "diet" }),
      ev("a", "home_category", { key: "R" }),
    ], { since: SINCE, adminIds: ["admin"] });
    expect(s.people).toMatchObject({ opened: 1, pickedCategory: 1, openedFeature: 0 });
    expect(s.categories.find((c) => c.key === "R")).toMatchObject({ count: 1, users: 1 });
    expect(s.features).toEqual([]);
    expect(s.tabs.every((t) => t.count === 0)).toBe(true);
  });

  it("lists every category, also the ones nobody pressed, most pressed first", () => {
    const s = summarizeClicks([
      ev("a", "home_category", { key: "R" }),
      ev("a", "home_category", { key: "R" }),
      ev("b", "home_category", { key: "R" }),
      ev("b", "home_category", { key: "all" }),
    ], { since: SINCE });
    expect(s.categories).toHaveLength(MENU_CATEGORIES.length + 1);
    expect(s.categories[0]).toEqual({ key: "R", label: "健康平安", emoji: "❤️", count: 3, users: 2 });
    expect(s.categories[1]).toMatchObject({ key: "all", label: "全部功能", count: 1, users: 1 });
    expect(s.categories.find((c) => c.key === "T")).toMatchObject({ label: "學新東西", count: 0, users: 0 });
  });

  it("names features from the menu and lists the ones never opened", () => {
    const s = summarizeClicks([
      ev("a", "menu_open", { id: "weather", from: "category", category: "A" }),
      ev("b", "menu_open", { id: "weather", from: "search" }),
      ev("b", "menu_open", { id: "ask", from: "nav" }),
      ev("b", "menu_open", { id: "removed_feature", from: "all" }),
    ], { since: SINCE });
    expect(s.features[0]).toEqual({ key: "weather", label: "今天天氣", emoji: "🌤️", count: 2, users: 2 });
    expect(s.features.find((f) => f.key === "removed_feature")).toMatchObject({ label: "removed_feature", count: 1 });
    expect(s.neverOpened).toHaveLength(MENU_ORDER.length - 2);
    expect(s.neverOpened.map((f) => f.key)).not.toContain("weather");
    expect(s.neverOpened.map((f) => f.label)).toContain("血壓血糖");
    expect(s.sources).toEqual(expect.arrayContaining([
      { key: "category", label: "類別頁", count: 1 },
      { key: "search", label: "打字找功能", count: 1 },
      { key: "nav", label: "下面的「問暖暖」", count: 1 },
      { key: "all", label: "全部功能", count: 1 },
    ]));
  });

  it("counts the bottom tabs", () => {
    const s = summarizeClicks([
      ev("a", "nav_tab", { tab: "diet" }),
      ev("a", "nav_tab", { tab: "diet" }),
      ev("b", "nav_tab", { tab: "profile" }),
    ], { since: SINCE });
    expect(s.tabs[0]).toEqual({ key: "diet", label: "飲食", emoji: "🍚", count: 2, users: 1 });
    expect(s.tabs.find((t) => t.key === "home")).toMatchObject({ count: 0 });
  });

  it("ignores events with a broken detail", () => {
    const s = summarizeClicks([
      ev("a", "home_category", null),
      ev("a", "home_category", { key: 5 }),
      ev("a", "menu_open", "weather"),
      ev("a", "menu_open", { id: "x".repeat(41) }),
      ev("a", "nav_tab", {}),
      ev("a", "menu_open", { id: "weather" }),
    ], { since: SINCE });
    expect(s.categories.every((c) => c.count === 0)).toBe(true);
    expect(s.features).toEqual([{ key: "weather", label: "今天天氣", emoji: "🌤️", count: 1, users: 1 }]);
    expect(s.sources).toEqual([{ key: "unknown", label: "其他", count: 1 }]);
  });

  it("only counts from the day the compass home went live", () => {
    const before = "2026-11-20T03:00:00.000Z";
    const s = summarizeClicks([
      ev("old", "app_open", {}, { created_at: before }),
      ev("a", "app_open"),
      ev("a", "home_category", { key: "S" }),
    ], { since: "2026-11-02T00:00:00.000Z" });
    expect(s.clipped).toBe(true);
    expect(s.since).toBe(CLICK_TRACKING_START);
    expect(s.people).toMatchObject({ opened: 1, idle: 0 });
  });

  it("keeps the chosen start when it is after the launch", () => {
    const s = summarizeClicks([ev("a", "app_open", {}, { created_at: "2026-11-30T05:00:00.000Z" })], { since: SINCE });
    expect(s.clipped).toBe(false);
    expect(s.since).toBe(SINCE);
    expect(s.people.opened).toBe(0);
  });
});
