// ────────────────────────────────────────────────
// 量完馬上給一句回饋（健康紀錄存檔之後）
// 為什麼：長輩願意一直記，最有用的是「看得到自己的進度」；原本存完只是多一列數字
// 給什麼：這次在不在範圍內（跟健康紀錄的分級一樣）、跟上次比、最近 7 天量了幾天
// 不診斷：只說數字和「該休息／再量一次／告訴醫師」；偏低、很高的提醒用跟首頁暖暖提醒一樣的話
// ────────────────────────────────────────────────

import type { HealthMetric } from "./api-client";
import { GLUCOSE_CONTEXTS, bpLevel, glucoseLevel, taipeiDay, type GlucoseContext, type MetricKind } from "./health-trends";

export interface MetricFeedback {
  /** good＝在範圍內；note＝稍微高、或只有比較；care＝偏高／偏低，要留意 */
  tone: "good" | "note" | "care";
  /** 「記好了：128/82」 */
  title: string;
  /** 最多三行白話 */
  lines: string[];
}

/** 血壓到這裡要特別提醒（休息後再量、有症狀就醫） */
export const BP_VERY_HIGH = { systolic: 180, diastolic: 120 } as const;
/** 收縮壓差不到這個數就說「差不多」（血壓本來每次量都會差幾格） */
const BP_SAME = 5;
const GLUCOSE_SAME = 5;
const WEIGHT_SAME = 0.3;
/** 一個星期內體重差這麼多，回診時值得提一下 */
const WEIGHT_FAST = { kg: 2, days: 7 } as const;

const DAY_MS = 86_400_000;

function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(`${taipeiDay(toIso)}T00:00:00Z`) - Date.parse(`${taipeiDay(fromIso)}T00:00:00Z`)) / DAY_MS);
}

/** 上次是什麼時候量的 */
export function agoLabel(prevIso: string, nowIso: string): string {
  const d = daysBetween(prevIso, nowIso);
  if (d <= 0) return "今天稍早";
  if (d === 1) return "昨天";
  return `${d} 天前`;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** 「低了 7」「高了 12」；差不多回 null */
function diffText(diff: number, same: number, unit = ""): string | null {
  if (Math.abs(diff) < same) return null;
  return `${diff < 0 ? "低了" : "高了"} ${Math.abs(round1(diff))}${unit}`;
}

/** 最近 7 天（含今天）有幾天量了這一項 */
function daysMeasured(saved: HealthMetric, previous: HealthMetric[]): number {
  const days = new Set<string>([taipeiDay(saved.measured_at)]);
  for (const m of previous) {
    const gap = daysBetween(m.measured_at, saved.measured_at);
    if (gap >= 0 && gap < 7) days.add(taipeiDay(m.measured_at));
  }
  return days.size;
}

function streakLine(saved: HealthMetric, previous: HealthMetric[]): string | null {
  const n = daysMeasured(saved, previous);
  if (n >= 7) return "最近 7 天每天都有量，很棒 👏";
  if (n >= 3) return `最近 7 天有 ${n} 天量了，繼續保持`;
  return null;
}

/**
 * 存完這一筆要給的回饋。previous＝同一種指標之前的記錄（新的在前、不含這一筆也沒關係，會自己排除）
 * 這一筆的數字不完整就回 null（不顯示）
 */
export function metricFeedback(kind: MetricKind, saved: HealthMetric, previous: HealthMetric[]): MetricFeedback | null {
  const before = previous
    .filter((m) => m.id !== saved.id && m.metric_type === kind && Date.parse(m.measured_at) <= Date.parse(saved.measured_at))
    .sort((a, b) => Date.parse(b.measured_at) - Date.parse(a.measured_at));
  const lines: string[] = [];
  let tone: MetricFeedback["tone"] = "good";
  let title: string;

  if (kind === "blood_pressure") {
    const { systolic: sys, diastolic: dia } = saved;
    if (!sys || !dia) return null;
    title = `記好了：${sys}/${dia}`;
    const level = bpLevel(sys, dia);
    if (sys >= BP_VERY_HIGH.systolic || dia >= BP_VERY_HIGH.diastolic) {
      tone = "care";
      lines.push("這次很高。先坐著休息 5 分鐘，再量一次。", "還是這麼高，或有胸悶、頭很痛、手腳沒力、講話不清楚，請馬上打 119 或去急診。");
    } else if (level === "high") {
      tone = "care";
      lines.push("這次偏高（140/90 以上）。休息 5 分鐘再量一次，還是高就記下來，回診給醫生看。");
    } else if (level === "warn") {
      tone = "note";
      lines.push("這次稍微高一點（130/85 以上），這幾天多量幾次看看。");
    } else if (level === "low") {
      tone = "care";
      lines.push("這次偏低（低於 90/60）。起身慢一點，頭暈就先坐下休息；常常偏低請告訴醫師。");
    } else {
      lines.push("這次在正常範圍 👍");
    }
    const prev = before.find((m) => m.systolic && m.diastolic);
    if (prev?.systolic && prev.diastolic) {
      const d = diffText(sys - prev.systolic, BP_SAME);
      lines.push(`跟上次（${agoLabel(prev.measured_at, saved.measured_at)} ${prev.systolic}/${prev.diastolic}）比：${d ? `收縮壓${d}` : "差不多"}。`);
    }
  } else if (kind === "blood_glucose") {
    const value = saved.glucose_mg_dl;
    if (!value) return null;
    const context = (saved.glucose_context ?? null) as GlucoseContext | null;
    const label = GLUCOSE_CONTEXTS.find((c) => c.id === context)?.label ?? "";
    title = `記好了：${label}血糖 ${value}`;
    const level = glucoseLevel(value, context);
    if (level === "low") {
      tone = "care";
      lines.push("這次偏低（低於 70）。先吃一顆糖或喝半杯果汁，15 分鐘後再量一次；常常偏低請告訴醫師。");
    } else if (level === "high") {
      tone = "care";
      lines.push(`這次偏高（${label}${context === "after_meal" ? " 200" : " 126"} 以上）。記下來，回診給醫生看。`);
    } else if (level === "warn") {
      tone = "note";
      lines.push(`這次稍微高一點（${label}${context === "after_meal" ? " 140" : " 100"} 以上）。`);
    } else if (level === "normal") {
      lines.push("這次在正常範圍 👍");
    } else {
      // 睡前、沒寫什麼時候量的：沒有分級，只做比較
      tone = "note";
    }
    // 只跟同一個時候量的比（空腹跟空腹比；空腹跟飯後比沒有意義）
    const prev = before.find((m) => m.glucose_mg_dl && (m.glucose_context ?? null) === context);
    if (prev?.glucose_mg_dl) {
      const d = diffText(value - prev.glucose_mg_dl, GLUCOSE_SAME);
      lines.push(`跟上次${label}（${agoLabel(prev.measured_at, saved.measured_at)} ${prev.glucose_mg_dl}）比：${d ?? "差不多"}。`);
    }
  } else {
    const kg = saved.weight_kg;
    if (!kg) return null;
    title = `記好了：${round1(kg)} 公斤`;
    tone = "note";
    const prev = before.find((m) => m.weight_kg);
    // 一個星期內差最多的那一筆（不能只看上一筆：每天量的人 60 → 62 → 62.1，第三天跟上一筆比是「差不多」，其實三天多了 2 公斤）
    let far: { diff: number; m: HealthMetric } | null = null;
    for (const m of before) {
      if (!m.weight_kg || daysBetween(m.measured_at, saved.measured_at) > WEIGHT_FAST.days) continue;
      const d = round1(kg - m.weight_kg);
      if (!far || Math.abs(d) > Math.abs(far.diff)) far = { diff: d, m };
    }
    const fast = far !== null && Math.abs(far.diff) >= WEIGHT_FAST.kg ? far : null;
    if (prev?.weight_kg) {
      const diff = round1(kg - prev.weight_kg);
      const since = `跟上次（${agoLabel(prev.measured_at, saved.measured_at)} ${round1(prev.weight_kg)} 公斤）比：`;
      if (Math.abs(diff) < WEIGHT_SAME) {
        if (!fast) tone = "good";
        lines.push(fast ? `${since}差不多。` : `${since}差不多，很穩定 👍`);
      } else {
        lines.push(`${since}${diff < 0 ? "少了" : "多了"} ${Math.abs(diff)} 公斤。`);
      }
    }
    if (fast?.m.weight_kg) {
      tone = "care";
      lines.push(
        fast.m === prev
          ? "一個星期內差了 2 公斤以上，回診時可以跟醫生提一下。"
          : `跟${agoLabel(fast.m.measured_at, saved.measured_at)}（${round1(fast.m.weight_kg)} 公斤）比${fast.diff < 0 ? "少了" : "多了"} ${Math.abs(fast.diff)} 公斤：一個星期內差了 2 公斤以上，回診時可以跟醫生提一下。`,
      );
    }
  }

  const streak = streakLine(saved, before);
  if (streak && lines.length < 3) lines.push(streak);
  if (lines.length === 0) lines.push("這是第一筆，之後每次量完都會跟上次比給你看。");
  return { tone, title, lines: lines.slice(0, 3) };
}
