import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MET_NOTE_MAX,
  cardSaveLink,
  hasPendingCardSave,
  normalizeMetNote,
  savePendingCardSave,
  savedCardAvailable,
  savedCardSubtitle,
  takePendingCardSave,
} from "./card-holder";

describe("normalizeMetNote", () => {
  it("變成一行、截到上限", () => {
    expect(normalizeMetNote("  社區大學\n太極拳班  ")).toBe("社區大學 太極拳班");
    expect(normalizeMetNote(123)).toBe("");
    expect([...normalizeMetNote("班".repeat(100))].length).toBe(MET_NOTE_MAX);
  });
});

describe("savedCardAvailable", () => {
  it("對方公開而且連結沒換才看得到", () => {
    const saved = { slug: "abcdefghijkm" };
    expect(savedCardAvailable(saved, { slug: "abcdefghijkm", is_public: true })).toBe(true);
    // 停止分享
    expect(savedCardAvailable(saved, { slug: "abcdefghijkm", is_public: false })).toBe(false);
    // 換了新連結（傳錯人了）：之前收下的人也看不到
    expect(savedCardAvailable(saved, { slug: "zzzzzzzzzzzz", is_public: true })).toBe(false);
    // 名片不見了
    expect(savedCardAvailable(saved, null)).toBe(false);
  });
});

describe("savedCardSubtitle", () => {
  it("備註優先，看不到的說明原因", () => {
    expect(savedCardSubtitle({ available: true, intro: "退休老師", met_note: "太極拳班" })).toBe("📍 太極拳班");
    expect(savedCardSubtitle({ available: true, intro: "退休老師", met_note: "" })).toBe("退休老師");
    expect(savedCardSubtitle({ available: false, intro: "", met_note: "" })).toBe("對方現在沒有公開名片");
    expect(savedCardSubtitle({ available: false, intro: "", met_note: "同學會" })).toBe("📍 同學會");
  });
});

describe("待收的名片", () => {
  afterEach(() => vi.unstubAllGlobals());

  function fakeStorage() {
    const data = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    });
  }

  it("連結帶著名片代碼", () => {
    expect(cardSaveLink("abcdefghijkm")).toBe("/?open=business-card&save=abcdefghijkm");
  });

  it("只記格式對的代碼，拿一次就清掉", () => {
    fakeStorage();
    expect(savePendingCardSave("<script>")).toBe(false);
    expect(savePendingCardSave(null)).toBe(false);
    expect(hasPendingCardSave()).toBe(false);
    expect(savePendingCardSave("abcdefghijkm")).toBe(true);
    expect(hasPendingCardSave()).toBe(true);
    expect(takePendingCardSave()).toBe("abcdefghijkm");
    expect(takePendingCardSave()).toBeNull();
    expect(hasPendingCardSave()).toBe(false);
  });

  it("不能用 sessionStorage 也不會壞", () => {
    vi.stubGlobal("sessionStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); }, removeItem: () => {} });
    expect(savePendingCardSave("abcdefghijkm")).toBe(false);
    expect(hasPendingCardSave()).toBe(false);
    expect(takePendingCardSave()).toBeNull();
  });
});
