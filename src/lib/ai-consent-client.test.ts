import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AI_CONSENT_VERSION } from "./ai-consent";

// 每個測試重新載入模組（裡面有模組層的狀態）
async function load() {
  vi.resetModules();
  return import("./ai-consent-client");
}

const agreedSetting = { agreed: true, at: "2026-12-30T00:00:00.000Z", version: AI_CONSENT_VERSION };
let store: Record<string, string>;
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  store = {};
  fetchMock = vi.fn();
  vi.stubGlobal("window", { confirm: vi.fn(() => false) });
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => { store[k] = v; },
    removeItem: (k: string) => { delete store[k]; },
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const json = (status: number, body: unknown = {}) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

describe("AI 同意（瀏覽器這一側）", () => {
  it("同意過就直接放行；沒同意、自動載入的不問也不放行", async () => {
    const m = await load();
    m.syncAiConsent("u1", agreedSetting);
    expect(await m.ensureAiConsent()).toBe(true);
    m.syncAiConsent("u2", null);
    expect(await m.ensureAiConsent({ silent: true })).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("沒掛同意畫面的頁面：先問伺服器是誰。登入但沒同意 → 用 confirm 問，不會當成沒登入放行", async () => {
    const m = await load();
    fetchMock.mockResolvedValueOnce(json(200, { profile: { id: "u1", notification_settings: {} } }));
    expect(await m.ensureAiConsent()).toBe(false);
    expect((window.confirm as ReturnType<typeof vi.fn>)).toHaveBeenCalledTimes(1);
  });

  it("沒掛同意畫面的頁面：伺服器說沒登入 → 放行（API 自己會回 401）；問不到 → 不送", async () => {
    let m = await load();
    fetchMock.mockResolvedValueOnce(json(401));
    expect(await m.ensureAiConsent()).toBe(true);
    m = await load();
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    expect(await m.ensureAiConsent()).toBe(false);
  });

  it("沒掛同意畫面的頁面：伺服器說同意過 → 放行", async () => {
    const m = await load();
    fetchMock.mockResolvedValueOnce(json(200, { profile: { id: "u1", notification_settings: { ai_consent: agreedSetting } } }));
    expect(await m.ensureAiConsent()).toBe(true);
    expect(window.confirm).not.toHaveBeenCalled();
  });

  it("取消同意存檔失敗：之後伺服器上舊的「已同意」不能把它蓋回去，而且會再存一次", async () => {
    vi.useFakeTimers();
    try {
      const m = await load();
      m.syncAiConsent("u1", agreedSetting);
      m.openAiConsentManager();
      fetchMock.mockResolvedValue(json(500));
      const done = m.answerAiConsent(false);
      await vi.runAllTimersAsync();
      await done;
      expect(fetchMock).toHaveBeenCalledTimes(3);
      expect(store["nuannuan_ai_consent_withdraw:u1"]).toBe("1");

      // 重新整理：個人資料還是舊的「已同意」
      fetchMock.mockReset();
      fetchMock.mockResolvedValue(json(200, { profile: {} }));
      m.syncAiConsent("u1", agreedSetting);
      expect(await m.ensureAiConsent({ silent: true })).toBe(false);
      await vi.runAllTimersAsync();
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(JSON.parse(fetchMock.mock.calls[0][1].body).notification_settings.ai_consent.agreed).toBe(false);
      expect(store["nuannuan_ai_consent_withdraw:u1"]).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it("換人登入：上一個人的同意不會帶過來", async () => {
    const m = await load();
    m.syncAiConsent("u1", agreedSetting);
    m.syncAiConsent("u2", undefined);
    expect(await m.ensureAiConsent({ silent: true })).toBe(false);
  });
});
