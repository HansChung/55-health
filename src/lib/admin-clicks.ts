// ────────────────────────────────────────────────
// 後台「使用與錯誤」的首頁點擊統計（純計算）
// 資料來源是 app_events 裡的三種事件：home_category（點羅盤類別）、menu_open（打開功能）、nav_tab（換下面的分頁）
// 名稱都從功能目錄拿，功能改名或搬類別這裡會跟著變
// ────────────────────────────────────────────────

import { MENU_CATEGORIES, MENU_ITEMS, MENU_ORDER, type MenuId } from "@/lib/feature-menu";

/** 羅盤版首頁上線（2026-11-30 早上 10 點，台北）之後才有點擊記錄；更早的日子不能拿來算「有沒有點」 */
export const CLICK_TRACKING_START = "2026-11-30T02:00:00.000Z";

export interface ClickEventRow {
  kind: string;
  name: string;
  detail: unknown;
  user_id: string | null;
  created_at: string;
}

export interface ClickCount {
  key: string;
  label: string;
  emoji: string;
  count: number;
  users: number;
}

export interface ClickStats {
  /** 這一段從什麼時候算起（ISO） */
  since: string;
  /** true＝選的區間比有記錄的日子早，所以只從羅盤版上線算起 */
  clipped: boolean;
  people: {
    /** 這段時間有打開 App 的人（登入的、不含管理員） */
    opened: number;
    /** 點過羅盤類別（含「全部功能」）的人 */
    pickedCategory: number;
    /** 打開過任何一個功能的人 */
    openedFeature: number;
    /** 打開 App 之後什麼事件都沒有的人 */
    idle: number;
  };
  /** 每個類別被點幾次（沒人點的也列出來，照次數排） */
  categories: ClickCount[];
  /** 被打開過的功能，照次數排 */
  features: ClickCount[];
  /** 這段時間沒人打開過的功能（照目錄順序） */
  neverOpened: { key: string; label: string; emoji: string }[];
  /** 功能是從哪裡打開的 */
  sources: { key: string; label: string; count: number }[];
  /** 下面的分頁 */
  tabs: ClickCount[];
}

const SOURCE_LABEL: Record<string, string> = {
  category: "類別頁",
  all: "全部功能",
  search: "打字找功能",
  ask: "問暖暖的回答",
  nav: "下面的「問暖暖」",
  home: "首頁的卡片",
  tour: "第一次使用",
  daily: "今天的活動",
};

const TAB_LABEL: Record<string, { label: string; emoji: string }> = {
  home: { label: "首頁", emoji: "🏠" },
  diet: { label: "飲食", emoji: "🍚" },
  profile: { label: "我的", emoji: "👤" },
};

const ALL_FEATURES = { key: "all", label: "全部功能", emoji: "📋" };

class Tally {
  private map = new Map<string, { count: number; users: Set<string> }>();
  add(key: string, user: string | null) {
    const cur = this.map.get(key) ?? { count: 0, users: new Set<string>() };
    cur.count++;
    if (user) cur.users.add(user);
    this.map.set(key, cur);
  }
  count(key: string) { return this.map.get(key)?.count ?? 0; }
  users(key: string) { return this.map.get(key)?.users.size ?? 0; }
  keys() { return Array.from(this.map.keys()); }
}

/** detail 裡的一個字串欄位；不是物件、不是字串、太長都當沒有（事件是瀏覽器送的，什麼都可能） */
function field(detail: unknown, key: string): string | null {
  if (!detail || typeof detail !== "object") return null;
  const v = (detail as Record<string, unknown>)[key];
  return typeof v === "string" && v.length > 0 && v.length <= 40 ? v : null;
}

const byCount = <T extends { count: number }>(a: T, b: T) => b.count - a.count;

/**
 * rows：這個區間的 app_events（順序不拘）。
 * adminIds 的事件整個不算——管理員會自己點來點去測試。
 */
export function summarizeClicks(
  rows: ClickEventRow[],
  opts: { since: string; adminIds?: Iterable<string> },
): ClickStats {
  const admins = new Set(opts.adminIds ?? []);
  const clipped = opts.since < CLICK_TRACKING_START;
  const since = clipped ? CLICK_TRACKING_START : opts.since;
  const sinceMs = Date.parse(since);

  const opened = new Set<string>();
  const active = new Set<string>();
  const pickedCategory = new Set<string>();
  const openedFeature = new Set<string>();
  const categories = new Tally();
  const features = new Tally();
  const sources = new Tally();
  const tabs = new Tally();

  for (const r of rows) {
    if (r.user_id && admins.has(r.user_id)) continue;
    const at = Date.parse(r.created_at);
    if (!Number.isFinite(at) || at < sinceMs) continue;
    if (r.user_id) opened.add(r.user_id);
    if (r.kind !== "usage") continue;
    // 「打開 App」以外的任何使用事件都算有做事（拍餐點、報平安…不是這三種點擊，但也不是什麼都沒做）
    if (r.user_id && r.name !== "app_open") active.add(r.user_id);

    if (r.name === "home_category") {
      const key = field(r.detail, "key");
      if (!key) continue;
      categories.add(key, r.user_id);
      if (r.user_id) pickedCategory.add(r.user_id);
    } else if (r.name === "menu_open") {
      const id = field(r.detail, "id");
      if (!id) continue;
      features.add(id, r.user_id);
      if (r.user_id) openedFeature.add(r.user_id);
      sources.add(field(r.detail, "from") ?? "unknown", null);
    } else if (r.name === "nav_tab") {
      const tab = field(r.detail, "tab");
      if (tab) tabs.add(tab, r.user_id);
    }
  }

  const knownCategories = [...MENU_CATEGORIES.map((c) => ({ key: c.key as string, label: c.label, emoji: c.emoji })), ALL_FEATURES];
  const categoryRows: ClickCount[] = [
    ...knownCategories,
    ...categories.keys().filter((k) => !knownCategories.some((c) => c.key === k)).map((k) => ({ key: k, label: k, emoji: "❔" })),
  ].map((c) => ({ ...c, count: categories.count(c.key), users: categories.users(c.key) })).sort(byCount);

  const menuItem = (id: string) => (MENU_ITEMS as Record<string, { label: string; emoji: string } | undefined>)[id];
  const featureRows: ClickCount[] = features.keys()
    .map((id) => ({ key: id, label: menuItem(id)?.label ?? id, emoji: menuItem(id)?.emoji ?? "❔", count: features.count(id), users: features.users(id) }))
    .sort(byCount);

  const neverOpened = MENU_ORDER.filter((id: MenuId) => features.count(id) === 0)
    .map((id) => ({ key: id as string, label: MENU_ITEMS[id].label, emoji: MENU_ITEMS[id].emoji }));

  const tabRows: ClickCount[] = [
    ...Object.keys(TAB_LABEL),
    ...tabs.keys().filter((k) => !(k in TAB_LABEL)),
  ].map((k) => ({ key: k, label: TAB_LABEL[k]?.label ?? k, emoji: TAB_LABEL[k]?.emoji ?? "❔", count: tabs.count(k), users: tabs.users(k) })).sort(byCount);

  return {
    since,
    clipped,
    people: {
      opened: opened.size,
      pickedCategory: pickedCategory.size,
      openedFeature: openedFeature.size,
      idle: Array.from(opened).filter((u) => !active.has(u)).length,
    },
    categories: categoryRows,
    features: featureRows,
    neverOpened,
    sources: sources.keys().map((k) => ({ key: k, label: SOURCE_LABEL[k] ?? "其他", count: sources.count(k) })).sort(byCount),
    tabs: tabRows,
  };
}
