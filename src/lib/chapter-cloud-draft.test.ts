import { describe, expect, it } from "vitest";
import {
  isBlankDraftPayload,
  isChapterDraftId,
  isPart4CloudPayload,
  legacyDraftTexts,
  PART4_CLOUD_FORMAT,
  supportsCloudDraft,
} from "./chapter-cloud-draft";

describe("chapter-cloud-draft", () => {
  it("supportsCloudDraft 僅 recipe-card／life-assets", () => {
    expect(supportsCloudDraft("recipe-card")).toBe(true);
    expect(supportsCloudDraft("life-assets")).toBe(true);
    expect(supportsCloudDraft("routes")).toBe(false);
    expect(supportsCloudDraft(undefined)).toBe(false);
  });

  it("isChapterDraftId", () => {
    expect(isChapterDraftId("0207")).toBe(true);
    expect(isChapterDraftId("1201")).toBe(true);
    expect(isChapterDraftId("p4-open")).toBe(false);
    expect(isChapterDraftId("207")).toBe(false);
  });

  it("isBlankDraftPayload", () => {
    expect(isBlankDraftPayload(null)).toBe(true);
    expect(isBlankDraftPayload({})).toBe(true);
    expect(
      isBlankDraftPayload({
        dishName: "",
        colors: "  ",
        fiberSource: "",
        feeling: "",
        reflectNote: "",
      })
    ).toBe(true);
    expect(
      isBlankDraftPayload({
        dishName: "沙拉",
        colors: "",
        fiberSource: "",
        feeling: "",
        reflectNote: "",
      })
    ).toBe(false);
  });
});

describe("第四部雲端草稿格式", () => {
  it("標記不算內容", () => {
    expect(isBlankDraftPayload({ __format: PART4_CLOUD_FORMAT, reflectNote: "" })).toBe(true);
    expect(isBlankDraftPayload({ __format: PART4_CLOUD_FORMAT, home: "我的家" })).toBe(false);
  });
  it("分得出新舊格式", () => {
    expect(isPart4CloudPayload({ __format: PART4_CLOUD_FORMAT })).toBe(true);
    expect(isPart4CloudPayload({ candidates: "老照片" })).toBe(false);
    expect(isPart4CloudPayload(null)).toBe(false);
  });
  it("舊版草稿只留讀者寫的字", () => {
    expect(
      legacyDraftTexts({
        candidates: " 老照片、阿嬤的食譜 ",
        whyWho: "想留給孫子",
        enterPick: "",
        picked: "photos",
        reflectNote: "回望另外顯示",
        captions: ["第一張", "", "第一張"],
        updatedAt: "2026-11-01T10:00:00Z",
        __format: "x",
      }),
    ).toEqual(["老照片、阿嬤的食譜", "想留給孫子", "第一張"]);
    expect(legacyDraftTexts(null)).toEqual([]);
  });
});
