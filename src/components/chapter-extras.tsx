"use client";

/**
 * 書本第二部優化（2026-12）共用的小元件：
 * - ExtraFieldsBlock：任何版型下面多幾格（文字或幾個按鈕選一個）
 * - PromptBuilderBlock：用自己的話組成一句可重複用的提問句（可帶入另一頁寫的指南）
 * - PlanBDebugBlock：0408 停／補／查／換
 * - SensitiveNote：寫到電話、網址、帳號、金額時提醒
 * - CardPreview：在畫面上看自己的卡片（就是列印卡），不用先列印
 * 值都存在同一個 extras 物件（localStorage chapterExtraKey）。
 */

import { useState, type ReactNode } from "react";
import {
  chapterDraftKey,
  fillPromptTemplate,
  sensitiveHits,
  type ChapterExtraField,
  type ChapterPromptBuilder,
  type PlanBDebugStep,
} from "@/lib/chapter-opening";

type Values = Record<string, string>;

const labelStyle: React.CSSProperties = {
  fontSize: "var(--fs-xs)", fontWeight: 800, color: "var(--ink-3)", marginBottom: 6,
};
const areaStyle: React.CSSProperties = {
  width: "100%", padding: "12px 14px", borderRadius: 12, border: "2px solid var(--line-strong)",
  background: "var(--surface)", fontSize: "var(--fs-sm)", fontFamily: "inherit", resize: "vertical",
  boxSizing: "border-box",
};

function Chip({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      style={{
        padding: "10px 14px", borderRadius: "var(--r-pill)", minHeight: 44,
        border: `2px solid ${on ? "var(--primary)" : "var(--line-strong)"}`,
        background: on ? "var(--primary)" : "var(--surface)",
        color: on ? "#fff" : "var(--ink-2)", fontWeight: 800, fontSize: "var(--fs-sm)",
        cursor: "pointer", fontFamily: "inherit",
      }}
    >
      {on ? "✓ " : ""}{label}
    </button>
  );
}

export function ChipRow({ options, value, onPick }: { options: string[]; value: string; onPick: (v: string) => void }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {options.map((o) => (
        <Chip key={o} on={value === o} label={o} onClick={() => onPick(value === o ? "" : o)} />
      ))}
    </div>
  );
}

export function ExtraFieldsBlock({
  fields, values, onChange,
}: { fields: ChapterExtraField[]; values: Values; onChange: (id: string, v: string) => void }) {
  return (
    <div style={{ marginBottom: 16, display: "flex", flexDirection: "column", gap: 12 }}>
      {fields.map((f) => (
        <div key={f.id}>
          <div style={labelStyle}>
            {f.label}
            {f.optional && <span style={{ fontWeight: 600 }}>（選填）</span>}
          </div>
          {f.kind === "choice" && f.options ? (
            <ChipRow options={f.options} value={values[f.id] ?? ""} onPick={(v) => onChange(f.id, v)} />
          ) : (
            <textarea
              value={values[f.id] ?? ""}
              onChange={(e) => onChange(f.id, e.target.value)}
              placeholder={f.placeholder}
              rows={2}
              style={areaStyle}
            />
          )}
        </div>
      ))}
    </div>
  );
}

/** 從另一頁的草稿取值（只讀這台手機的 localStorage） */
function readDraftFields(chapterId: string, map: Record<string, string[]>): Values {
  try {
    const raw = localStorage.getItem(chapterDraftKey(chapterId));
    if (!raw) return {};
    const d = JSON.parse(raw) as Record<string, unknown>;
    const out: Values = {};
    for (const [field, keys] of Object.entries(map)) {
      const parts = keys.map((k) => (typeof d[k] === "string" ? (d[k] as string).trim() : "")).filter(Boolean);
      if (parts.length) out[field] = parts.join("；");
    }
    return out;
  } catch {
    return {};
  }
}

export function PromptBuilderBlock({
  builder, values, onChange, onAsk, onCopy, onImported,
}: {
  builder: ChapterPromptBuilder;
  values: Values;
  onChange: (id: string, v: string) => void;
  onAsk: (text: string) => void;
  onCopy: (text: string) => void;
  onImported: (found: boolean) => void;
}) {
  const v = (id: string) => values[`b_${id}`] ?? "";
  const sentence = fillPromptTemplate(
    builder.template,
    Object.fromEntries(builder.fields.map((f) => [f.id, v(f.id)])),
  );
  const missing = builder.fields.filter((f) => f.required && !v(f.id).trim());
  return (
    <div style={{
      marginBottom: 16, padding: 14, borderRadius: 14,
      background: "var(--surface)", border: "2px solid var(--line-strong)",
    }}>
      <div style={{ fontSize: "var(--fs-sm)", fontWeight: 800, marginBottom: 10 }}>{builder.title}</div>
      {builder.importFrom && (
        <button
          type="button"
          onClick={() => {
            const got = readDraftFields(builder.importFrom!.chapterId, builder.importFrom!.map);
            Object.entries(got).forEach(([id, val]) => onChange(`b_${id}`, val));
            onImported(Object.keys(got).length > 0);
          }}
          style={{
            width: "100%", padding: "12px", marginBottom: 12, borderRadius: "var(--r-pill)",
            border: "2px solid var(--primary)", background: "var(--primary-soft)",
            color: "var(--primary-deep)", fontWeight: 800, fontSize: "var(--fs-sm)", cursor: "pointer",
            fontFamily: "inherit",
          }}
        >
          {builder.importFrom.label}
        </button>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {builder.fields.map((f) => (
          <div key={f.id}>
            <div style={labelStyle}>{f.label}{f.required ? "" : "（可略過）"}</div>
            <textarea
              value={v(f.id)}
              onChange={(e) => onChange(`b_${f.id}`, e.target.value)}
              placeholder={f.placeholder}
              rows={2}
              style={areaStyle}
            />
          </div>
        ))}
      </div>
      {missing.length > 0 && builder.missingHint && (
        <div role="status" style={{
          marginTop: 10, padding: "10px 12px", borderRadius: 10,
          background: "var(--surface-warm)", border: "1px dashed var(--line-strong)",
          fontSize: "var(--fs-xs)", color: "var(--ink-2)", lineHeight: 1.6,
        }}>
          {builder.missingHint}（還沒寫：{missing.map((m) => m.label).join("、")}）
        </div>
      )}
      <div style={{ ...labelStyle, marginTop: 12 }}>我的提問句（可以直接改上面的字）</div>
      <div style={{
        padding: "12px 14px", borderRadius: 12, background: "var(--surface-warm)",
        border: "2px solid var(--primary)", fontSize: "var(--fs-sm)", lineHeight: 1.7, fontWeight: 700,
      }}>
        {sentence}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
        <button
          type="button"
          onClick={() => onCopy(sentence)}
          style={{
            flex: "1 1 120px", padding: "12px", borderRadius: "var(--r-pill)",
            border: "2px solid var(--line-strong)", background: "var(--surface)",
            fontWeight: 800, fontSize: "var(--fs-sm)", cursor: "pointer", fontFamily: "inherit",
          }}
        >
          📋 複製這一句
        </button>
        <button
          type="button"
          disabled={missing.length > 0}
          onClick={() => onAsk(sentence)}
          style={{
            flex: "1 1 120px", padding: "12px", borderRadius: "var(--r-pill)",
            border: "2px solid var(--primary)",
            background: missing.length > 0 ? "var(--line)" : "var(--primary)",
            color: missing.length > 0 ? "var(--ink-3)" : "#fff",
            fontWeight: 800, fontSize: "var(--fs-sm)",
            cursor: missing.length > 0 ? "not-allowed" : "pointer", fontFamily: "inherit",
          }}
        >
          💬 請暖暖回答 →
        </button>
      </div>
    </div>
  );
}

export function PlanBDebugBlock({
  steps, values, onChange,
}: { steps: PlanBDebugStep[]; values: Values; onChange: (id: string, v: string) => void }) {
  const picked = values.pb_step ?? "";
  const row = (id: string, label: string, ph: string) => (
    <div key={id}>
      <div style={labelStyle}>{label}</div>
      <textarea value={values[id] ?? ""} onChange={(e) => onChange(id, e.target.value)} placeholder={ph} rows={2} style={areaStyle} />
    </div>
  );
  return (
    <div style={{ marginBottom: 16, display: "flex", flexDirection: "column", gap: 12 }}>
      {row("pb_question", "① 我原本問的", "例如：這是什麼菜？可以生吃嗎？")}
      {row("pb_answer", "② AI 原本的回答（抄重點就好）", "例如：這是地瓜葉，可以直接生吃…")}
      {row("pb_problem", "③ 哪裡不合用、還不確定", "例如：它沒說不確定，生吃這件事要再查…")}
      <div>
        <div style={labelStyle}>④ 這次我選</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {steps.map((s) => {
            const on = picked === s.id;
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={on}
                onClick={() => onChange("pb_step", on ? "" : s.id)}
                style={{
                  textAlign: "left", padding: "12px", borderRadius: 12, minHeight: 64,
                  border: `2px solid ${on ? "var(--primary)" : "var(--line-strong)"}`,
                  background: on ? "var(--primary-soft)" : "var(--surface)", cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                <strong style={{ fontSize: "var(--fs-base)" }}>{on ? "✓ " : ""}{s.label}</strong>
                <span style={{ display: "block", fontSize: "var(--fs-xs)", color: "var(--ink-3)", marginTop: 2, lineHeight: 1.4 }}>{s.hint}</span>
              </button>
            );
          })}
        </div>
      </div>
      {row("pb_next", "⑤ 新一輪我會怎麼做", "例如：查：問攤商菜名和煮法，不靠 AI 決定能不能生吃")}
    </div>
  );
}

export function SensitiveNote({ texts }: { texts: string[] }) {
  const hits = Array.from(new Set(texts.flatMap((t) => sensitiveHits(t))));
  if (hits.length === 0) return null;
  return (
    <div role="alert" style={{
      marginBottom: 14, padding: "10px 12px", borderRadius: 10,
      background: "#FDECEA", border: "2px solid #D9433B", color: "#8A2A22",
      fontSize: "var(--fs-xs)", fontWeight: 700, lineHeight: 1.6,
    }}>
      ⚠️ 好像寫到了{hits.join("、")}。給家人看的提醒只寫「騙術的樣子」和「怎麼查證」就好，請把這些刪掉。
    </div>
  );
}

/** 「看看我的卡片」：畫面上直接看列印卡的內容 */
export function CardPreview({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ marginBottom: 12 }}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        style={{
          width: "100%", padding: "14px", borderRadius: "var(--r-pill)",
          border: "2px solid var(--primary)", background: open ? "var(--primary-soft)" : "var(--surface)",
          color: "var(--primary-deep)", fontWeight: 800, fontSize: "var(--fs-sm)", cursor: "pointer",
          fontFamily: "inherit",
        }}
      >
        {open ? "收起我的卡片" : `👀 看看我的${title}`}
      </button>
      {open && (
        <div style={{
          marginTop: 10, padding: 14, borderRadius: 14, background: "#fff", color: "#3D2E20",
          border: "2px solid var(--line-strong)", overflowX: "auto",
        }}>
          {children}
          <div style={{ marginTop: 10, fontSize: "var(--fs-xs)", color: "var(--ink-3)", lineHeight: 1.5 }}>
            這張卡只存在這台手機，不會自動傳給別人。想改就回到上面的欄位改，卡片會跟著變。
          </div>
        </div>
      )}
    </div>
  );
}

/** 列印卡（也是畫面預覽）底下的 extraFields／提問句／Plan B */
export function ExtraPrintCells({
  fields, builder, builderValues, steps, values,
}: {
  fields?: ChapterExtraField[];
  builder?: ChapterPromptBuilder;
  builderValues?: Values;
  steps?: PlanBDebugStep[];
  values: Values;
}) {
  const cell = (title: string, body: string, key: string) => (
    <div key={key} style={{ border: "2px solid #333", borderRadius: 8, padding: 10, marginTop: 12 }}>
      <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>{title}</div>
      <div style={{ fontSize: 13, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{body || "＿＿＿＿＿＿"}</div>
    </div>
  );
  const out: ReactNode[] = [];
  if (steps) {
    const step = steps.find((s) => s.id === values.pb_step);
    out.push(cell("原問題", values.pb_question ?? "", "pbq"));
    out.push(cell("原回答（重點）", values.pb_answer ?? "", "pba"));
    out.push(cell("不合用、還不確定的地方", values.pb_problem ?? "", "pbp"));
    out.push(cell("這次選的一步", step ? `${step.label}：${step.hint}` : "", "pbs"));
    out.push(cell("新一輪做法", values.pb_next ?? "", "pbn"));
  }
  for (const f of fields ?? []) out.push(cell(f.label, values[f.id] ?? "", `x_${f.id}`));
  if (builder) {
    const sentence = fillPromptTemplate(
      builder.template,
      Object.fromEntries(builder.fields.map((f) => [f.id, builderValues?.[`b_${f.id}`] ?? ""])),
    );
    out.push(cell("我的提問句", sentence, "builder"));
  }
  return out.length ? <div>{out}</div> : null;
}
