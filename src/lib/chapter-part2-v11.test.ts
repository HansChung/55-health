import { describe, expect, it } from "vitest";
import { getChapterOpening } from "./chapter-opening";

/** 書本第二部 V1.1 手機實測後補的規格（2026-12-09） */
describe("第二部 V1.1 實測補強", () => {
  it("提問句就是成果的頁：一定有組合器，且不再顯示通用的「今天想問的問題」", () => {
    for (const id of ["0407", "0604", "0607", "0707"]) {
      const c = getChapterOpening(id)!;
      expect(c.promptBuilder, id).toBeTruthy();
      expect(c.builderAnswer?.label, id).toBeTruthy();
    }
  });

  it("0707 可以帶入 0706 的指南", () => {
    expect(getChapterOpening("0707")!.promptBuilder!.importFrom!.chapterId).toBe("0706");
  });

  it("練習區直接有模擬例：0502 簡訊、0504 假親友、0603 裁切示範、0704 票券", () => {
    for (const id of ["0502", "0504", "0603", "0704"]) {
      const s = getChapterOpening(id)!.simulatedSample;
      expect(s?.lines.length, id).toBeGreaterThan(0);
      // 模擬例本身不能帶可點的網址或完整號碼
      expect(s!.lines.join(""), id).not.toMatch(/https?:\/\/|\d{8,}/);
    }
  });

  it("0508 白名單：敏感字提醒用白名單自己的話，有已確認／待確認", () => {
    const c = getChapterOpening("0508")!;
    expect(c.sensitiveCheck).toBe(true);
    expect(c.sensitiveMessage).toContain("白名單");
    expect(c.extraFields?.find((f) => f.id === "confirmed")?.options).toEqual(["已親自確認", "待確認"]);
  });

  it("0608 資料來源可以帶入 0603 拍下的那一筆", () => {
    const f = getChapterOpening("0608")!.extraFields!.find((x) => x.id === "source")!;
    expect(f.importFrom).toEqual(expect.objectContaining({ chapterId: "0603", keys: ["snapSource"] }));
  });
});
