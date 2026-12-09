// ────────────────────────────────────────────────
// 健康紀錄（體重／血壓／血糖）送出前的檢查（純函式，可測）
// 2026-12-09：長輩把灰色的提示數字（80、72）當成已經填好，空欄送出 → 伺服器 400 →
// 畫面只說「沒存成功，請再試一次」，再按幾次都一樣。送出前先在這裡說清楚是哪一格。
// 範圍跟 /api/health-metrics 的 PostSchema 一樣。
// ────────────────────────────────────────────────

export type MetricTab = "weight" | "blood_pressure" | "blood_glucose";
export type MetricField = "weight" | "systolic" | "diastolic" | "pulse" | "glucose";

export interface MetricInputs {
  weight?: string;
  systolic?: string;
  diastolic?: string;
  pulse?: string;
  glucose?: string;
}

export interface MetricValues {
  weight_kg?: number;
  systolic?: number;
  diastolic?: number;
  pulse?: number;
  glucose_mg_dl?: number;
}

export type MetricCheck =
  | { ok: true; values: MetricValues }
  | { ok: false; field: MetricField; message: string };

const RANGES: Record<MetricField, { min: number; max: number; label: string; int: boolean }> = {
  weight: { min: 20, max: 300, label: "體重", int: false },
  systolic: { min: 50, max: 300, label: "收縮壓", int: true },
  diastolic: { min: 30, max: 200, label: "舒張壓", int: true },
  pulse: { min: 30, max: 250, label: "脈搏", int: true },
  glucose: { min: 20, max: 800, label: "血糖", int: true },
};

const EMPTY_MESSAGE: Record<MetricField, string> = {
  weight: "請填體重。",
  systolic: "請填收縮壓（上面那個數字）。",
  diastolic: "請填舒張壓（下面那個數字）。",
  pulse: "請填脈搏。",
  glucose: "請填血糖數字。",
};

/** 全形數字、前後空白、小數逗點都接受；看不懂就是 NaN，空的是 null */
export function parseMetricNumber(raw: string | undefined): number | null {
  const s = (raw ?? "").normalize("NFKC").trim().replace(/,/g, ".");
  if (!s) return null;
  if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
  return Number(s);
}

function readField(field: MetricField, raw: string | undefined, required: boolean):
  | { ok: true; value: number | undefined }
  | { ok: false; field: MetricField; message: string } {
  const n = parseMetricNumber(raw);
  if (n === null) return required ? { ok: false, field, message: EMPTY_MESSAGE[field] } : { ok: true, value: undefined };
  const r = RANGES[field];
  if (Number.isNaN(n)) return { ok: false, field, message: `${r.label}請只填數字。` };
  const value = r.int ? Math.round(n) : Math.round(n * 10) / 10;
  if (value < r.min || value > r.max) {
    return { ok: false, field, message: `${r.label} ${value} 看起來不太對，請再看一次（${r.min}～${r.max}）。` };
  }
  return { ok: true, value };
}

export function checkMetricInput(tab: MetricTab, input: MetricInputs): MetricCheck {
  if (tab === "weight") {
    const w = readField("weight", input.weight, true);
    return w.ok ? { ok: true, values: { weight_kg: w.value } } : w;
  }
  if (tab === "blood_glucose") {
    const g = readField("glucose", input.glucose, true);
    return g.ok ? { ok: true, values: { glucose_mg_dl: g.value } } : g;
  }
  const sys = readField("systolic", input.systolic, true);
  if (!sys.ok) return sys;
  const dia = readField("diastolic", input.diastolic, true);
  if (!dia.ok) return dia;
  if ((sys.value ?? 0) <= (dia.value ?? 0)) {
    return {
      ok: false,
      field: "systolic",
      message: "上面的數字（收縮壓）應該比下面的（舒張壓）大，是不是填反了？",
    };
  }
  const pulse = readField("pulse", input.pulse, false);
  if (!pulse.ok) return pulse;
  const values: MetricValues = { systolic: sys.value, diastolic: dia.value };
  if (pulse.value !== undefined) values.pulse = pulse.value;
  return { ok: true, values };
}
