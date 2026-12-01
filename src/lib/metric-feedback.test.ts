import { describe, expect, it } from "vitest";
import type { HealthMetric } from "./api-client";
import { agoLabel, metricFeedback } from "./metric-feedback";

let seq = 0;
function m(type: HealthMetric["metric_type"], at: string, v: Partial<HealthMetric>): HealthMetric {
  return {
    id: `m${++seq}`, user_id: "u", metric_type: type, measured_at: at,
    weight_kg: null, systolic: null, diastolic: null, pulse: null, glucose_mg_dl: null, glucose_context: null, notes: null, ...v,
  };
}
const bp = (at: string, sys: number, dia: number) => m("blood_pressure", at, { systolic: sys, diastolic: dia });
const glu = (at: string, value: number, context: HealthMetric["glucose_context"]) => m("blood_glucose", at, { glucose_mg_dl: value, glucose_context: context });
const kg = (at: string, w: number) => m("weight", at, { weight_kg: w });

// 台北 2026-12-01 早上 8 點
const NOW = "2026-12-01T00:00:00Z";

describe("agoLabel（照台北日期算）", () => {
  it("今天、昨天、幾天前", () => {
    expect(agoLabel("2026-11-30T17:00:00Z", NOW)).toBe("今天稍早"); // 台北 12/1 01:00
    expect(agoLabel("2026-11-30T15:00:00Z", NOW)).toBe("昨天"); // 台北 11/30 23:00
    expect(agoLabel("2026-11-28T03:00:00Z", NOW)).toBe("3 天前");
  });
});

describe("血壓", () => {
  it("正常＋跟上次比", () => {
    const f = metricFeedback("blood_pressure", bp(NOW, 128, 82), [bp("2026-11-30T00:00:00Z", 135, 85)])!;
    expect(f.tone).toBe("good");
    expect(f.title).toBe("記好了：128/82");
    expect(f.lines[0]).toBe("這次在正常範圍 👍");
    expect(f.lines[1]).toBe("跟上次（昨天 135/85）比：收縮壓低了 7。");
  });

  it("差不到 5 說差不多", () => {
    const f = metricFeedback("blood_pressure", bp(NOW, 128, 82), [bp("2026-11-30T00:00:00Z", 131, 80)])!;
    expect(f.lines[1]).toContain("差不多");
  });

  it("分級跟健康紀錄一樣：130/85 稍高、140/90 偏高、低於 90/60 偏低", () => {
    expect(metricFeedback("blood_pressure", bp(NOW, 132, 80), [])!.tone).toBe("note");
    const high = metricFeedback("blood_pressure", bp(NOW, 150, 88), [])!;
    expect(high.tone).toBe("care");
    expect(high.lines[0]).toContain("休息 5 分鐘再量一次");
    const low = metricFeedback("blood_pressure", bp(NOW, 88, 58), [])!;
    expect(low.tone).toBe("care");
    expect(low.lines[0]).toContain("頭暈就先坐下");
  });

  it("很高（180 或 120 以上）：休息再量、有症狀打 119", () => {
    for (const r of [bp(NOW, 185, 95), bp(NOW, 150, 122)]) {
      const f = metricFeedback("blood_pressure", r, [])!;
      expect(f.tone).toBe("care");
      expect(f.lines.join("")).toContain("119");
      expect(f.lines.join("")).toContain("再量一次");
    }
  });

  it("最近 7 天量了幾天（同一天量兩次算一天）", () => {
    const prev = [
      bp("2026-11-30T23:00:00Z", 126, 80), // 台北 12/1 稍早
      bp("2026-11-30T00:00:00Z", 127, 80),
      bp("2026-11-29T00:00:00Z", 125, 80),
      bp("2026-11-20T00:00:00Z", 125, 80), // 超過 7 天不算
    ];
    const f = metricFeedback("blood_pressure", bp("2026-12-01T01:00:00Z", 128, 82), prev)!;
    expect(f.lines).toContain("最近 7 天有 3 天量了，繼續保持");
    expect(f.lines[1]).toContain("今天稍早 126/80");
  });

  it("第一筆", () => {
    const f = metricFeedback("blood_pressure", bp(NOW, 120, 78), [])!;
    expect(f.lines).toEqual(["這次在正常範圍 👍"]);
  });

  it("previous 裡有這一筆自己、有別種指標、有比這筆晚的，都不拿來比", () => {
    const saved = bp(NOW, 128, 82);
    const f = metricFeedback("blood_pressure", saved, [saved, kg(NOW, 60), bp("2026-12-02T00:00:00Z", 160, 100)])!;
    expect(f.lines).toEqual(["這次在正常範圍 👍"]);
  });
});

describe("血糖", () => {
  it("空腹只跟空腹比", () => {
    const prev = [glu("2026-11-30T05:00:00Z", 160, "after_meal"), glu("2026-11-29T00:00:00Z", 112, "fasting")];
    const f = metricFeedback("blood_glucose", glu(NOW, 105, "fasting"), prev)!;
    expect(f.title).toBe("記好了：空腹血糖 105");
    expect(f.tone).toBe("note"); // 100 以上稍高
    expect(f.lines[1]).toBe("跟上次空腹（2 天前 112）比：低了 7。");
  });

  it("偏低用跟暖暖提醒一樣的話", () => {
    const f = metricFeedback("blood_glucose", glu(NOW, 62, "bedtime"), [])!;
    expect(f.tone).toBe("care");
    expect(f.lines[0]).toContain("15 分鐘後再量一次");
  });

  it("飯後 200 以上偏高、正常範圍", () => {
    expect(metricFeedback("blood_glucose", glu(NOW, 210, "after_meal"), [])!.lines[0]).toContain("飯後 200 以上");
    expect(metricFeedback("blood_glucose", glu(NOW, 130, "after_meal"), [])!.tone).toBe("good");
  });

  it("睡前沒有分級：只比較，不說正常或偏高", () => {
    const f = metricFeedback("blood_glucose", glu(NOW, 150, "bedtime"), [glu("2026-11-30T12:00:00Z", 148, "bedtime")])!;
    expect(f.tone).toBe("note");
    expect(f.lines.join("")).not.toContain("正常");
    expect(f.lines[0]).toContain("差不多");
  });
});

describe("體重", () => {
  it("跟上次比；差不到 0.3 說穩定", () => {
    expect(metricFeedback("weight", kg(NOW, 62.5), [kg("2026-11-24T00:00:00Z", 63.1)])!.lines[0]).toBe("跟上次（7 天前 63.1 公斤）比：少了 0.6 公斤。");
    const same = metricFeedback("weight", kg(NOW, 62.5), [kg("2026-11-24T00:00:00Z", 62.6)])!;
    expect(same.tone).toBe("good");
    expect(same.lines[0]).toContain("很穩定");
  });

  it("一個星期內差 2 公斤以上才提醒跟醫生說", () => {
    const fast = metricFeedback("weight", kg(NOW, 65), [kg("2026-11-27T00:00:00Z", 62.8)])!;
    expect(fast.tone).toBe("care");
    expect(fast.lines[1]).toContain("跟醫生提一下");
    const slow = metricFeedback("weight", kg(NOW, 65), [kg("2026-11-01T00:00:00Z", 62.8)])!;
    expect(slow.lines.join("")).not.toContain("跟醫生");
  });

  it("每天量：跟上一筆差不多，但一個星期內累積差 2 公斤以上還是要提醒", () => {
    const prev = [kg("2026-11-30T00:00:00Z", 62), kg("2026-11-29T00:00:00Z", 60)];
    const f = metricFeedback("weight", kg(NOW, 62.1), prev)!;
    expect(f.tone).toBe("care");
    expect(f.lines[0]).toBe("跟上次（昨天 62 公斤）比：差不多。");
    expect(f.lines[0]).not.toContain("穩定");
    expect(f.lines[1]).toContain("跟2 天前（60 公斤）比多了 2.1 公斤");
    expect(f.lines[1]).toContain("跟醫生提一下");
    // 超過一個星期的不算
    const old = metricFeedback("weight", kg(NOW, 62.1), [kg("2026-11-30T00:00:00Z", 62), kg("2026-11-20T00:00:00Z", 60)])!;
    expect(old.tone).toBe("good");
    expect(old.lines.join("")).not.toContain("跟醫生");
  });

  it("第一筆有說明；數字不完整不顯示", () => {
    expect(metricFeedback("weight", kg(NOW, 60), [])!.lines[0]).toContain("第一筆");
    expect(metricFeedback("blood_pressure", m("blood_pressure", NOW, { systolic: 120 }), [])).toBeNull();
  });
});

describe("共通", () => {
  it("最多三行", () => {
    const prev = [bp("2026-11-30T00:00:00Z", 150, 90), bp("2026-11-29T00:00:00Z", 150, 90), bp("2026-11-28T00:00:00Z", 150, 90)];
    const f = metricFeedback("blood_pressure", bp(NOW, 190, 100), prev)!;
    expect(f.lines.length).toBeLessThanOrEqual(3);
    // 很高的提醒不能被擠掉
    expect(f.lines.slice(0, 2).join("")).toContain("119");
  });
});
