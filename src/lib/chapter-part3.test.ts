import { describe, expect, it } from "vitest";
import { getChapterOpening } from "./chapter-opening";
import { CHAPTER_QUICK } from "./chapter-quick";
import {
  demoPatch,
  fillStarter,
  guessSignal,
  hatIndex,
  importPatch,
  importedValue,
  judgmentHits,
  medicalHits,
  moveInOrder,
  parseTimeRange,
  readOrder,
  restConflicts,
  restorePatch,
  sameSnapshot,
  setBlockStatus,
  signoffReady,
  sourceGap,
  splitSegments,
  summarizeBlocks,
  taskKey,
  taskValuesSnapshot,
  part3SparkLine,
} from "./chapter-part3";

// 書本第三部〈躍升〉V1.1（2026-12-08）：KU0800–0810、0900–0910、1000–1010
const PART3_IDS = [
  ...Array.from({ length: 11 }, (_, i) => `08${String(i).padStart(2, "0")}`),
  ...Array.from({ length: 11 }, (_, i) => `09${String(i).padStart(2, "0")}`),
  ...Array.from({ length: 11 }, (_, i) => `10${String(i).padStart(2, "0")}`),
];
const task = (id: string) => getChapterOpening(id)!.mainTask!;
const field = (id: string, fid: string) => task(id).fields.find((f) => f.id === fid);

describe("書本第三部 V1.1：首屏與主任務卡", () => {
  it("33 頁的首屏都是「就在這一頁做」，原本的工具留成 fallback（也是卡片後面的延伸）", () => {
    expect(PART3_IDS).toHaveLength(33);
    for (const id of PART3_IDS) {
      const q = CHAPTER_QUICK[id];
      expect(q?.action, id).toBe("here");
      expect(q?.fallback?.action, id).not.toBe("here");
      expect([...(q?.goal ?? "")].length, id).toBeLessThanOrEqual(20);
    }
    // 血壓血糖、看診小幫手、研學團、拍照問暖暖、出遊影片都還找得到（延伸）
    const tools = new Set(PART3_IDS.map((id) => CHAPTER_QUICK[id].fallback?.action));
    for (const a of ["metrics", "clinic", "tours", "photo", "video", "guided"]) expect(tools).toContain(a);
    // 0809 首屏不再要求三個問題
    expect(CHAPTER_QUICK["0809"].goal).not.toMatch(/三/);
    expect(CHAPTER_QUICK["0809"].fallback?.goal).not.toMatch(/三個/);
  });

  it("每一頁都有主任務卡；欄位 id 不重複，句架、並排、帶入、示例都指到存在的欄位", () => {
    for (const id of PART3_IDS) {
      const t = getChapterOpening(id)?.mainTask;
      expect(t, id).toBeTruthy();
      if (!t) continue;
      expect(t.cardTitle, id).toBeTruthy();
      const ids = t.fields.map((f) => f.id);
      expect(new Set(ids).size, id).toBe(ids.length);
      for (const f of t.fields) {
        if (f.kind === "choice") expect(f.options?.length, `${id} ${f.id}`).toBeGreaterThan(1);
        if (f.besideOf) expect(ids, `${id} ${f.id}`).toContain(f.besideOf);
        for (const m of (f.starter ?? "").matchAll(/\{([a-zA-Z0-9_]+)\}/g)) expect(ids, `${id} ${f.id}`).toContain(m[1]);
        for (const src of f.importFrom ?? []) {
          const other = getChapterOpening(src.chapterId)?.mainTask;
          expect(other, `${id} ← ${src.chapterId}`).toBeTruthy();
          for (const k of src.keys) {
            const fid = k.startsWith("@") ? k.split(":")[1] : k;
            expect(other?.fields.map((x) => x.id), `${id} ← ${src.chapterId} ${k}`).toContain(fid);
          }
        }
      }
      for (const k of Object.keys(t.demo?.values ?? {})) {
        expect(ids.some((fid) => k === fid || k.startsWith(`${fid}_`)), `${id} demo ${k}`).toBe(true);
      }
    }
  });

  it("章節規則：第八章不推薦商品、第九章不做診斷、第十章回官方來源", () => {
    for (const id of PART3_IDS) {
      const rule = task(id).rule;
      if (id.startsWith("08")) expect(rule, id).toContain("不推薦商品");
      if (id.startsWith("09")) expect(rule, id).toContain("不做診斷");
      if (id.startsWith("10")) expect(rule, id).toContain("官方來源");
    }
  });

  it("單選：0800 四站、0900 四種線索、0808 五個旋鈕、1002 三個位置（換選會記下原本）", () => {
    expect(field("0800", "station")?.options?.map((o) => o.label)).toEqual(["坐回主位", "看清材料", "打開選擇", "留下決定"]);
    expect(field("0900", "clue")?.options?.map((o) => o.id)).toEqual(["睡眠", "活動", "飲食", "身心感受"]);
    expect(field("0808", "knob")?.options?.map((o) => o.id)).toEqual(["時間", "範圍", "條件", "資料", "目標"]);
    expect(field("1002", "place")?.options?.map((o) => o.id)).toEqual(["固定", "可調", "未知"]);
    expect(field("1002", "place")?.trackChange).toBe(true);
    // 0800 的入口（舊的「開始 →」）也改成同樣四站
    expect(getChapterOpening("0800")?.entries?.map((e) => e.label)).toEqual(["坐回主位", "看清材料", "打開選擇", "留下決定"]);
  });

  it("待補查／待確認：0802、1003 日期不會被示例補上；0902 原因一開始就是待確認", () => {
    expect(field("0802", "date")?.kind).toBe("pending");
    expect(demoPatch(task("0802"))[taskKey("date")]).toBeUndefined();
    expect(demoPatch(task("0802"))[`${taskKey("date")}__pending`]).toBe("1");
    expect(field("1003", "date")?.kind).toBe("pending");
    expect(field("0902", "cause")?.defaultPending).toBe(true);
  });

  it("0810／0910／1010：最後一句和署名只由讀者寫，示例和帶入都不會填，寫好才可以確認保存", () => {
    for (const id of ["0810", "0910", "1010"]) {
      const t = task(id);
      expect(t.confirmSave, id).toBe(true);
      const sign = t.fields.filter((f) => f.kind === "signoff").map((f) => f.id);
      expect(sign, id).toEqual(["last", "sign"]);
      const demo = demoPatch(t);
      for (const s of sign) expect(demo[taskKey(s)], id).toBeUndefined();
      expect(signoffReady(t, demo), id).toBe(false);
      expect(signoffReady(t, { ...demo, [taskKey("last")]: "我先暫停", [taskKey("sign")]: "王美玉" }), id).toBe(true);
      const imported = importPatch(t, {}, () => ({ t_mine: "x", t_last: "不該帶入", t_sign: "不該帶入" }));
      for (const s of sign) expect(imported[taskKey(s)], id).toBeUndefined();
      // 個別確認、撤除素材
      expect(t.fields.some((f) => f.removable), id).toBe(true);
    }
    expect(demoPatch(task("0805"))[taskKey("reminder")]).toBeUndefined();
  });

  it("特殊欄位都在：0805 六帽、0903 時間軸、0905 四種訊息、0906 來源、1006 留白七段、1009 共編", () => {
    const kinds = (id: string) => task(id).fields.map((f) => f.kind);
    expect(kinds("0805")).toContain("hats");
    expect(kinds("0903")).toContain("timeline");
    expect(kinds("0905")).toContain("segments");
    expect(kinds("0906")).toContain("sources");
    expect(kinds("1009")).toContain("blocks");
    expect(task("1006").fields.find((f) => f.kind === "rest")?.items).toHaveLength(7);
  });
});

describe("書本第三部：chapter-part3 的小工具", () => {
  it("帶入只填空白格、待補查會標出來；@blocks／@rest 是摘要", () => {
    expect(importedValue({ t_date: "", t_date__pending: "1" }, "date")).toBe("（待補查）");
    expect(importedValue({ t_rhythm_start: "14:00", t_rhythm_end: "14:30", t_rhythm_how: "喝水" }, "@rest:rhythm")).toBe("留白 14:00–14:30：喝水");
    const patch = importPatch(task("0810"), { t_question: "我自己寫的" }, (cid) =>
      cid === "0801" ? { t_mine: "改寫句" } : cid === "0804" ? { t_line: "每週一晚" } : {},
    );
    expect(patch.t_question).toBeUndefined();
    expect(patch.t_baseline).toBe("每週一晚");
  });

  it("0905：拆段、工具先標；「年紀大了就會這樣」工具標成事實，讀者可以改成猜測", () => {
    const segs = splitSegments(task("0905").demo!.values.sentence);
    expect(segs).toEqual(["我這週睡不好", "年紀大了就會這樣", "覺得很煩", "下次回診問醫生"]);
    expect(segs.map(guessSignal)).toEqual(["fact", "fact", "feel", "check"]);
    expect(guessSignal("可能是年紀大了")).toBe("guess");
  });

  it("0906：兩個有日期、查得回來的來源才沒有缺口；示例拿掉一個日期就出現缺口", () => {
    const v = demoPatch(task("0906"));
    expect(sourceGap(v, "src")).toBe(0);
    expect(sourceGap({ ...v, t_src_1_date: "" }, "src")).toBe(1);
    expect(sourceGap({ ...v, t_src_1_date: "待補查" }, "src")).toBe(1);
    expect(sourceGap({}, "src")).toBe(2);
  });

  it("1006：示例沒有段落占用留白；改一段時間碰到留白就提醒", () => {
    expect(parseTimeRange("14:00–14:30")).toEqual({ start: 840, end: 870 });
    expect(parseTimeRange("14：00~14：30")).toEqual({ start: 840, end: 870 });
    expect(parseTimeRange("下午")).toBeNull();
    const t = task("1006");
    const v = demoPatch(t);
    expect(restConflicts(v, t.fields[0])).toEqual([]);
    expect(restConflicts({ ...v, t_rhythm_3_time: "13:30–14:15" }, t.fields[0])).toEqual(["探索"]);
  });

  it("時間軸、七段：上下移只換順序；壞掉的順序會補齊", () => {
    expect(readOrder(undefined, 3)).toEqual([0, 1, 2]);
    expect(readOrder("2,x,2,0", 3)).toEqual([2, 0, 1]);
    expect(moveInOrder([0, 1, 2], 1, -1)).toEqual([1, 0, 2]);
    expect(moveInOrder([0, 1, 2], 0, -1)).toEqual([0, 1, 2]);
  });

  it("1009：分流再撤回，留下紀錄，其他區塊不受影響", () => {
    let v: Record<string, string> = { t_blocks__n: "2", t_blocks_0_name: "河岸散步", t_blocks_1_name: "晚餐" };
    v = { ...v, ...setBlockStatus(v, "blocks", 0, "分流") };
    v = { ...v, ...setBlockStatus(v, "blocks", 0, "撤回") };
    expect(v.t_blocks_0_status).toBe("撤回");
    expect(v.t_blocks_0_hist).toBe("未回覆 → 分流 → 撤回");
    expect(v.t_blocks_1_status).toBeUndefined();
    expect(summarizeBlocks(v, "blocks")).toBe("河岸散步（撤回）；晚餐（未回覆）");
  });

  it("確認過的版本可以取回；句架只換讀者寫的字；六帽位置；溫和提醒", () => {
    const saved = taskValuesSnapshot({ t_last: "我先暫停", t_sign: "美玉", t__confirmed_at: "x" });
    expect(saved).toEqual({ t_last: "我先暫停", t_sign: "美玉" });
    const now = { t_last: "改過了", t_sign: "美玉", t_extra: "多的" };
    expect(sameSnapshot(saved, taskValuesSnapshot(now))).toBe(false);
    expect(restorePatch(now, saved)).toEqual({ t_last: "我先暫停", t_extra: "" });
    expect(fillStarter("這個選擇能否幫我守住{keep}？", { t_keep: " 陪家人的時間 " })).toBe("這個選擇能否幫我守住陪家人的時間？");
    expect(fillStarter("在{period}期間", {})).toBe("在＿＿期間");
    expect(hatIndex({ t_hats__at: "3" }, "hats")).toBe(3);
    expect(hatIndex({ t_hats__at: "99" }, "hats")).toBe(0);
    expect(judgmentHits(task("0901").demo!.values.question)).toEqual([]);
    expect(judgmentHits("我是不是變差了")).toEqual(["變差"]);
    expect(medicalHits(task("0907").demo!.values.tweak)).toEqual([]);
    expect(medicalHits("晚上的藥減半")).toContain("藥");
  });
});

describe("第三部：點成光點用讀者寫的句子", () => {
  const task = getChapterOpening("0810")!.mainTask!;
  it("最後一句優先，不拿署名", () => {
    expect(part3SparkLine(task, { t_last: "我決定先暫停。", t_sign: "王美玉", t_reason: "還沒問清楚" })).toBe("我決定先暫停。");
  });
  it("沒寫最後一句就用前幾格的字", () => {
    expect(part3SparkLine(task, { t_sign: "王美玉", t_reason: "還沒問清楚" })).toBe("還沒問清楚");
    expect(part3SparkLine(task, {})).toBe("");
  });
});
