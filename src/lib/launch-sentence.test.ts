import { describe, expect, it } from "vitest";
import { LAUNCH_SKILL_MAX, launchSentence, normalizeLaunchSkill, readLaunchDraft } from "./launch-sentence";

describe("啟航句", () => {
  it("把讀者寫的科技放進句子", () => {
    expect(launchSentence("視訊")).toBe("我曾經學會視訊，AI 也可以從一步開始。");
    expect(launchSentence("跟家人視訊")).toBe("我曾經學會跟家人視訊，AI 也可以從一步開始。");
  });

  it("還沒寫就用空格示意", () => {
    expect(launchSentence("")).toBe("我曾經學會＿＿＿＿，AI 也可以從一步開始。");
    expect(launchSentence("   ")).toBe("我曾經學會＿＿＿＿，AI 也可以從一步開始。");
  });

  it("整理成一行：多打的「我曾經學會」、結尾標點、換行都拿掉，最多 20 字", () => {
    expect(normalizeLaunchSkill("我曾經學會 用手機拍照。")).toBe("用手機拍照");
    expect(normalizeLaunchSkill("跟家人\n視訊！")).toBe("跟家人 視訊");
    expect([...normalizeLaunchSkill("學".repeat(40))].length).toBe(LAUNCH_SKILL_MAX);
    expect(normalizeLaunchSkill(123)).toBe("");
  });

  it("讀回手機上存的草稿；壞掉的資料當成沒寫", () => {
    expect(readLaunchDraft('{"skill":"視訊","done":true}')).toEqual({ skill: "視訊", done: true });
    expect(readLaunchDraft('{"skill":"","done":true}')).toEqual({ skill: "", done: false });
    expect(readLaunchDraft("not json")).toEqual({ skill: "", done: false });
    expect(readLaunchDraft(null)).toEqual({ skill: "", done: false });
  });
});
