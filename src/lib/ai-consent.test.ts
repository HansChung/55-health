import { describe, expect, it } from "vitest";
import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { AI_CONSENT_COPY, AI_CONSENT_VERSION, aiConsentSetting, hasAiConsent, needsAiConsent } from "./ai-consent";

describe("AI 功能同意", () => {
  it("沒有設定、格式不對、沒同意、舊版本都不算同意", () => {
    expect(hasAiConsent(undefined)).toBe(false);
    expect(hasAiConsent(null)).toBe(false);
    expect(hasAiConsent("yes")).toBe(false);
    expect(hasAiConsent({ agreed: false, at: "x", version: AI_CONSENT_VERSION })).toBe(false);
    expect(hasAiConsent({ agreed: true, at: "x", version: AI_CONSENT_VERSION - 1 })).toBe(false);
    expect(hasAiConsent({ agreed: true })).toBe(false);
  });

  it("同意過現在這一版才算", () => {
    const s = aiConsentSetting(true, new Date("2026-12-30T01:00:00Z"));
    expect(s).toEqual({ agreed: true, at: "2026-12-30T01:00:00.000Z", version: AI_CONSENT_VERSION });
    expect(hasAiConsent(s)).toBe(true);
    expect(hasAiConsent(aiConsentSetting(false))).toBe(false);
  });

  it("會送資料給 AI 的請求要先問", () => {
    expect(needsAiConsent("/api/ai/chat", "POST")).toBe(true);
    expect(needsAiConsent("/api/ai/suggest?fresh=1")).toBe(true);
    expect(needsAiConsent("/api/ai/analyze-food", "post")).toBe(true);
    expect(needsAiConsent("/api/ai/travel-video/abc-123/mv/lyrics", "POST")).toBe(true);
    expect(needsAiConsent("/api/stories/abc/voice", "POST")).toBe(true);
    expect(needsAiConsent("/api/clinic/new/report", "POST")).toBe(true);
    expect(needsAiConsent("/api/scam-check", "POST")).toBe(true);
  });

  it("只是看清單、看次數、按讚留言、不用 AI 的影片不用問", () => {
    expect(needsAiConsent("/api/ai/chat", "GET")).toBe(false); // 看今天還能問幾次
    expect(needsAiConsent("/api/ai/travel-video", "GET")).toBe(false);
    expect(needsAiConsent("/api/ai/travel-video/abc/comments", "POST")).toBe(false);
    expect(needsAiConsent("/api/ai/travel-video/abc/view", "POST")).toBe(false);
    expect(needsAiConsent("/api/ai/travel-video/abc", "DELETE")).toBe(false);
    expect(needsAiConsent("/api/ai/travel-video/yearly", "POST")).toBe(false); // 只用 ffmpeg
    expect(needsAiConsent("/api/ai/travel-video/greeting", "POST")).toBe(false);
    expect(needsAiConsent("/api/ai/travel-video/abc/mv/alt", "POST")).toBe(false);
    expect(needsAiConsent("/api/ai/voice-clone", "GET")).toBe(false);
    expect(needsAiConsent("/api/stories/abc/voice", "GET")).toBe(false);
    expect(needsAiConsent("/api/scam-check", "GET")).toBe(false);
    expect(needsAiConsent("/api/health-metrics", "POST")).toBe(false);
    expect(needsAiConsent("/api/profile", "PATCH")).toBe(false);
  });

  it("/api/ai 底下每一支路由都有被歸類（新增 AI 路由時要決定要不要先問）", () => {
    // 不會把使用者資料送到 AI 的路由（清單、留言、觀看紀錄、只用 ffmpeg 的影片）
    const noAi = new Set([
      "/api/ai/travel-video/[id]",
      "/api/ai/travel-video/[id]/comments",
      "/api/ai/travel-video/[id]/comments/[commentId]",
      "/api/ai/travel-video/[id]/view",
      "/api/ai/travel-video/[id]/mv/alt",
      "/api/ai/travel-video/yearly",
      "/api/ai/travel-video/greeting",
    ]);
    const root = path.join(process.cwd(), "src/app/api/ai");
    const routes: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        if (/ \d+\.tsx?$/.test(name)) continue; // iCloud 的「route 2.ts」
        const full = path.join(dir, name);
        if (statSync(full).isDirectory()) walk(full);
        else if (name === "route.ts") routes.push("/api/ai" + path.relative(root, dir).split(path.sep).filter(Boolean).map((p) => "/" + p).join(""));
      }
    };
    walk(root);
    expect(routes.length).toBeGreaterThan(10);
    for (const route of routes) {
      const sample = route.replace(/\[[^\]]+\]/g, "x");
      const asks = ["GET", "POST", "PATCH"].some((m) => needsAiConsent(sample, m));
      expect(asks || noAi.has(route), `${route} 還沒決定要不要先問同意`).toBe(true);
    }
  });

  it("說明裡有寫交給誰、不會傳什麼、怎麼取消", () => {
    expect(AI_CONSENT_COPY.who).toContain("Google Gemini");
    expect(AI_CONSENT_COPY.never).toContain("Apple 健康");
    expect(AI_CONSENT_COPY.later).toContain("取消同意");
  });
});
