// ────────────────────────────────────────────────
// 體重／血壓／血糖：送出前先檢查（純函式，有測試）
// 以前空白欄位會變成 0 送出去，伺服器擋下來，畫面只說「沒存成功」，長輩不知道哪裡錯（2026-12 回報）
// 範圍跟 /api/health-metrics 的 zod 一樣
// ────────────────────────────────────────────────

export type MetricTab = "weight" | "blood_pressure" | "blood_glucose";

export interface MetricFields {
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

export type MetricCheck = { ok: true; values: MetricValues } | { ok: false; message: string };

/** 全形數字、全形小數點、逗號 → 半形；空白拿掉 */
function normalize(raw: string | undefined): string {
  return (raw ?? "")
    .replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0))
    .replace(/[．。，,]/g, ".")
    .replace(/\s+/g, "");
}

interface Rule { label: string; min: number; max: number; int: boolean }

const RULES = {
  weight: { label: "體重", min: 20, max: 300, int: false },
  systolic: { label: "高壓（上面那個數字）", min: 50, max: 300, int: true },
  diastolic: { label: "低壓（下面那個數字）", min: 30, max: 200, int: true },
  pulse: { label: "脈搏", min: 30, max: 250, int: true },
  glucose: { label: "血糖", min: 20, max: 800, int: true },
} satisfies Record<keyof MetricFields, Rule>;

type Parsed = { ok: true; value: number | undefined } | { ok: false; message: string };

function parse(raw: string | undefined, rule: Rule, required: boolean): Parsed {
  const s = normalize(raw);
  if (!s) return required ? { ok: false, message: `還沒填${rule.label}，請填好再按儲存。` } : { ok: true, value: undefined };
  if (!/^\d+(\.\d+)?$/.test(s)) return { ok: false, message: `${rule.label}只要填數字就好。` };
  const n = Number(s);
  const value = rule.int ? Math.round(n) : Math.round(n * 10) / 10;
  if (value < rule.min || value > rule.max) {
    return { ok: false, message: `${rule.label}填的是 ${s}，看起來不太對，請再看一下（${rule.min}～${rule.max}）。` };
  }
  return { ok: true, value };
}

export function checkMetricInput(tab: MetricTab, fields: MetricFields): MetricCheck {
  if (tab === "weight") {
    const w = parse(fields.weight, RULES.weight, true);
    return w.ok ? { ok: true, values: { weight_kg: w.value } } : w;
  }
  if (tab === "blood_glucose") {
    const g = parse(fields.glucose, RULES.glucose, true);
    return g.ok ? { ok: true, values: { glucose_mg_dl: g.value } } : g;
  }
  const sys = parse(fields.systolic, RULES.systolic, true);
  if (!sys.ok) return sys;
  const dia = parse(fields.diastolic, RULES.diastolic, true);
  if (!dia.ok) return dia;
  const pulse = parse(fields.pulse, RULES.pulse, false);
  if (!pulse.ok) return pulse;
  if (sys.value !== undefined && dia.value !== undefined && sys.value <= dia.value) {
    return { ok: false, message: "高壓要比低壓大，是不是兩個填反了？請再看一下。" };
  }
  const values: MetricValues = { systolic: sys.value, diastolic: dia.value };
  if (pulse.value !== undefined) values.pulse = pulse.value;
  return { ok: true, values };
}
