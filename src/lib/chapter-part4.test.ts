import { describe, expect, it } from "vitest";
import {
  PART4_PRACTICES,
  appendLog,
  approveState,
  composeText,
  isPart4Complete,
  looksLikeAddress,
  part4CardRows,
  part4Extensions,
  part4Missing,
  part4SparkLine,
  readLog,
  type P4ApproveField,
} from "./chapter-part4";

const spec = (id: string) => PART4_PRACTICES[id];
const approveField = (id: string, field: string) => spec(id).fields.find((f) => f.id === field) as P4ApproveField;
/** 模擬按下「核可／確認」 */
const approve = (id: string, field: string, v: Record<string, string>) => ({
  ...v,
  [field]: composeText(spec(id), approveField(id, field).compose, v),
  [`${field}_state`]: "approved",
});
const cardText = (id: string, v: Record<string, string>) => part4CardRows(spec(id), v).map((r) => `${r.label}:${r.value}`).join("\n");

describe("第四部練習卡（依 V1.1 手機複驗情境）", () => {
  it("1100 只寫一段老物件回憶、不上傳，就完成私人意向卡", () => {
    const v = { exp: "外婆的老瓷碗" };
    expect(isPart4Complete(spec("1100"), v)).toBe(true);
    expect(cardText("1100", v)).toContain("外婆的老瓷碗");
  });

  it("1101 選暫時不碰也算完成；重開改成只供珍藏，卡片只顯示現在的選擇，並留下改動紀錄", () => {
    let v: Record<string, string> = { topic: "搬家那天", boundary: "pause" };
    v.boundary_log = appendLog(v, "boundary", "暫時不碰");
    expect(isPart4Complete(spec("1101"), v)).toBe(true);
    v = { ...v, boundary: "private", boundary_log: appendLog(v, "boundary", "只供珍藏") };
    const text = cardText("1101", v);
    expect(text).toContain("只供珍藏");
    expect(text).not.toContain("暫時不碰");
    expect(readLog(v, "boundary").map((e) => e.label)).toEqual(["暫時不碰", "只供珍藏"]);
  });

  it("1102 外婆食譜四欄（問誰可略）完成；位置寫到門牌會提醒", () => {
    expect(isPart4Complete(spec("1102"), spec("1102").demo.values)).toBe(true);
    expect(looksLikeAddress("廚房抽屜")).toBe(false);
    expect(looksLikeAddress("中山路 12 號 3 樓")).toBe(true);
  });

  it("1103 三色都有文字標籤，待查／待本人確認留在卡上", () => {
    const v = spec("1103").demo.values;
    const text = cardText("1103", v);
    expect(text).toContain("🔴 紅｜要查證:搬家年份 1975 年（待查）");
    expect(text).toContain("🟡 黃｜涉及他人:妹妹哭了一路（待本人確認）");
    expect(text).toContain("🟢 綠｜本人原話");
    expect(isPart4Complete(spec("1103"), v)).toBe(true);
    expect(isPart4Complete(spec("1103"), { ...v, mark_green: "" })).toBe(false);
  });

  it("1104 核可後再改最後一段：卡片仍只顯示本人核可過的版本", () => {
    const base = spec("1104").demo.values;
    const ok = approve("1104", "core", base);
    expect(approveState(spec("1104"), approveField("1104", "core"), ok)).toBe("approved");
    const edited = { ...ok, leave: "慢慢來也沒關係" };
    expect(approveState(spec("1104"), approveField("1104", "core"), edited)).toBe("changed");
    const text = cardText("1104", edited);
    expect(text).toContain("緩慢也是一種負責任的選擇");
    expect(text).not.toContain("慢慢來也沒關係");
    // 再核可一次才換
    expect(cardText("1104", approve("1104", "core", edited))).toContain("慢慢來也沒關係");
  });

  it("1105 錄音和文字稿分開：只有留下錄音才算完成；寫文字不影響錄音", () => {
    expect(isPart4Complete(spec("1105"), { draft: "我想說搬家那天…" })).toBe(false);
    const v = { voice_kept: "178", draft: "我想說搬家那天…" };
    expect(isPart4Complete(spec("1105"), v)).toBe(true);
    expect(cardText("1105", v)).toContain("2 分 58 秒");
  });

  it("1106 先選聲音再改故事卡：卡片只留現選並寫出完成門檻，延伸跟著形式換", () => {
    const v = { form: "card", firstStep: "先選三張照片" };
    const text = cardText("1106", v);
    expect(text).toContain("故事卡（一張照片＋一段一百字）");
    expect(text).not.toContain("聲音故事");
    expect(part4Extensions(spec("1106"), { form: "audio" })[0].href).toContain("audio=1");
    expect(part4Extensions(spec("1106"), v)[0].href).toBe("/?open=stories&from=chapter1106");
  });

  it("1107 可以先不核可（草案保留），也可以手動核可；原稿一直在卡上", () => {
    const v = { ...spec("1107").demo.values, approved: "", approved_state: "notyet" };
    expect(approveState(spec("1107"), approveField("1107", "approved"), v)).toBe("notyet");
    expect(isPart4Complete(spec("1107"), v)).toBe(true);
    expect(cardText("1107", v)).toContain("本人選擇先不核可");
    expect(cardText("1107", v)).toContain("那年夏天我們搬家");
    const ok = approve("1107", "approved", v);
    expect(cardText("1107", ok)).toContain("本人核可稿:大約那年夏天");
  });

  it("1108 一位人物從待確認改成撤回：卡片顯示新狀態，並說明沒有傳送", () => {
    let v: Record<string, string> = { person: "測試人物", state: "pending" };
    v = { ...v, state: "withdraw" };
    const text = cardText("1108", v);
    expect(text).toContain("不使用或撤回");
    expect(text).not.toContain("待確認");
    expect(spec("1108").cardNotes?.join("")).toContain("沒有傳送");
  });

  it("1109 兩地備份待補也能存草稿；卡片列出待補項目", () => {
    const v = spec("1109").demo.values;
    expect(isPart4Complete(spec("1109"), v)).toBe(true);
    expect(cardText("1109", v)).toContain("完成 4／5；待補：兩地備份");
    expect(cardText("1109", { ...v, kit_backup: "done" })).toContain("全部完成");
  });

  it("1110 先私人再改指定對象：只有護照草案更新，卡上寫明沒有傳送", () => {
    const v = { work: "故事卡", distance: "family", who: "妹妹" };
    const text = cardText("1110", v);
    expect(text).toContain("家人或指定對象");
    expect(text).toContain("妹妹");
    expect(cardText("1110", { ...v, distance: "self" })).not.toContain("妹妹");
    expect(spec("1110").cardNotes?.join("")).toContain("沒有建立連結");
  });

  it("1200／1201 一件作品、一段錄音示例就能完成", () => {
    expect(isPart4Complete(spec("1200"), { work: "手縫小被子", meaning: "學會慢下來" })).toBe(true);
    expect(isPart4Complete(spec("1201"), spec("1201").demo.values)).toBe(true);
    expect(spec("1201").cloud).toBe(true);
  });

  it("1202 只填館名和導覽、按確認就能存；三個展區可以空著", () => {
    const v = approve("1202", "home", { name: "慢慢來的故事館", guide: "一句導覽", zone1: "", zone2: "", zone3: "" });
    expect(isPart4Complete(spec("1202"), v)).toBe(true);
    expect(part4Missing(spec("1202"), { name: "館" })).toEqual(["本人一句導覽", "看一眼，確認保存"]);
    expect(spec("1202").cloud).toBe(true);
  });

  it("1203 四項都要檢查；主檔始終私人", () => {
    expect(isPart4Complete(spec("1203"), spec("1203").demo.values)).toBe(true);
    expect(isPart4Complete(spec("1203"), { ...spec("1203").demo.values, perm: "" })).toBe(false);
    expect(spec("1203").cardNotes?.[0]).toContain("始終私人");
  });

  it("1204 → 1205 沿用證據；位置從正在形成改成已能運用，卡上只有一個點", () => {
    const v = { ...spec("1205").demo.values, pos: "using", why: "我已經會教鄰居" };
    const rows = part4CardRows(spec("1205"), v).filter((r) => r.scale);
    expect(rows).toHaveLength(1);
    expect(rows[0].scale).toMatchObject({ index: 2, total: 4 });
    expect(rows[0].value).toBe("已能運用");
  });

  it("1206 要留下錄音才算完成；文字稿另存", () => {
    expect(isPart4Complete(spec("1206"), { work: "故事卡", text: "開始…" })).toBe(false);
    expect(isPart4Complete(spec("1206"), { work: "故事卡", voice_kept: "61" })).toBe(true);
  });

  it("1207 D2 改回 D1：卡片只顯示 D1，紀錄留著；卡上寫明草案不是授權", () => {
    let v: Record<string, string> = { work: "故事卡", dist: "D2" };
    v.dist_log = appendLog(v, "dist", "D2 親近家人");
    v = { ...v, dist: "D1", dist_log: appendLog(v, "dist", "D1 只給自己") };
    const text = cardText("1207", v);
    expect(text).toContain("D1 只給自己");
    expect(text).not.toContain("D2");
    expect(readLog(v, "dist")).toHaveLength(2);
    expect(spec("1207").cardNotes?.[0]).toContain("不是實際授權");
  });

  it("1208 邀請一定帶著可婉拒與不轉傳；完成只存草稿", () => {
    const v = approve("1208", "draft", { who: "測試對象", line: "想請你一起看看。" });
    const draft = v.draft;
    expect(draft).toContain("不方便也沒關係");
    expect(draft).toContain("請先不要轉傳");
    expect(isPart4Complete(spec("1208"), v)).toBe(true);
    // 讀者把婉拒句清掉 → 不能存
    expect(isPart4Complete(spec("1208"), { ...v, decline: "" })).toBe(false);
  });

  it("1209 對方略過回應也能記完", () => {
    const v = approve("1209", "done", { work: "故事卡", audience: "妹妹", mode: "inperson" });
    expect(v.done).toBe("故事卡｜給妹妹｜現場（面對面）");
    expect(isPart4Complete(spec("1209"), v)).toBe(true);
  });

  it("1210 合成一則本人承諾；改第一步後承諾跟著變", () => {
    const v = { who: "家人", result: "整理一張食譜", first: "選一張照片" };
    expect(part4SparkLine(spec("1210"), v)).toBe("九十天內，我要為家人整理一張食譜；第一步：選一張照片。");
    expect(part4SparkLine(spec("1210"), { ...v, first: "問媽媽做法" })).toContain("第一步：問媽媽做法");
  });
});
