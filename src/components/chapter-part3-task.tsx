"use client";

/**
 * 書本第三部〈躍升〉V1.1（KU0800–1010）：每一頁的主任務卡。
 * - 首屏「就在這一頁做」捲到這張卡；原本的工具（血壓血糖、看診小幫手、研學團、拍照問暖暖、出遊影片、
 *   暖暖一題一題帶）放在卡片後面的「延伸（可略過）」。
 * - 值都在這台手機（chapterExtraKey，`t_` 開頭），不傳送、不分享。
 * - 署名、最後一句（signoff）只能由讀者自己打：示範、帶入都不會填。
 */

import { useState, type CSSProperties, type ReactNode } from "react";
import { chapterExtraKey } from "@/lib/chapter-opening";
import { QUICK_BUTTON, quickHref, quickPrompt, type ChapterQuick } from "@/lib/chapter-quick";
import {
  BLOCK_STATUSES,
  BLOCK_MAX,
  PART3_CONFIRMED_AT,
  PART3_SNAPSHOT,
  SIGNAL_LABELS,
  SIX_HATS,
  SOURCE_ROWS,
  blockCount,
  demoPatch,
  fillStarter,
  guessSignal,
  hatIndex,
  importPatch,
  judgmentHits,
  medicalHits,
  moveInOrder,
  readOrder,
  readSnapshot,
  restConflicts,
  restorePatch,
  rowCount,
  sameSnapshot,
  segmentKey,
  segmentToolKey,
  setBlockStatus,
  signoffReady,
  sourceGap,
  splitSegments,
  taskKey,
  taskValuesSnapshot,
  type Part3Field,
  type Part3Task,
} from "@/lib/chapter-part3";

type Values = Record<string, string>;
type SetValue = (id: string, value: string) => void;

const TIMELINE_MIN = 3;
const TIMELINE_MAX = 7;

const labelStyle: CSSProperties = {
  fontSize: "var(--fs-xs)", fontWeight: 800, color: "var(--ink-3)", marginBottom: 6, lineHeight: 1.5,
};
const inputStyle: CSSProperties = {
  width: "100%", padding: "12px 14px", borderRadius: 12, border: "2px solid var(--line-strong)",
  background: "var(--surface)", fontSize: "var(--fs-sm)", fontFamily: "inherit", boxSizing: "border-box",
  minHeight: 48,
};
const areaStyle: CSSProperties = { ...inputStyle, resize: "vertical" };
const smallBtn: CSSProperties = {
  minHeight: 44, padding: "8px 14px", borderRadius: "var(--r-pill)",
  border: "2px solid var(--line-strong)", background: "var(--surface)", color: "var(--ink-2)",
  fontWeight: 800, fontSize: "var(--fs-sm)", cursor: "pointer", fontFamily: "inherit",
};
const wideBtn: CSSProperties = { ...smallBtn, width: "100%", padding: "12px 14px" };
const noteBox: CSSProperties = {
  padding: "10px 12px", borderRadius: 10, background: "var(--surface-warm)",
  border: "1px dashed var(--line-strong)", fontSize: "var(--fs-xs)", color: "var(--ink-2)",
  lineHeight: 1.6, fontWeight: 700,
};
const warnBox: CSSProperties = {
  ...noteBox, background: "#FFF4E5", border: "2px solid #E39B2D", color: "#6B4310",
};

function Pick({ on, label, hint, onClick }: { on: boolean; label: string; hint?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      style={{
        textAlign: "left", padding: "10px 12px", borderRadius: 12, minHeight: 48,
        border: `2px solid ${on ? "var(--primary)" : "var(--line-strong)"}`,
        background: on ? "var(--primary-soft)" : "var(--surface)", cursor: "pointer",
        fontFamily: "inherit", color: "var(--ink-1)",
      }}
    >
      <strong style={{ fontSize: "var(--fs-sm)" }}>{on ? "✓ " : ""}{label}</strong>
      {hint && (
        <span style={{ display: "block", fontSize: "var(--fs-xs)", color: "var(--ink-3)", marginTop: 2, lineHeight: 1.4 }}>
          {hint}
        </span>
      )}
    </button>
  );
}

function pickGrid(count: number): CSSProperties {
  return {
    display: "grid", gap: 8,
    gridTemplateColumns: count > 2 ? "repeat(auto-fit, minmax(128px, 1fr))" : "1fr",
  };
}

/** 一個欄位（一般格子） */
function FieldInput({ field, values, set, onLink }: { field: Part3Field; values: Values; set: SetValue; onLink: (href: string) => void }) {
  const k = taskKey(field.id);
  const v = values[k] ?? "";
  const removed = values[`${k}__out`] === "1";
  const pending = values[`${k}__pending`] === "1" || (field.defaultPending && values[`${k}__pending`] === undefined);
  const hits = field.warn === "judgment" ? judgmentHits(v) : field.warn === "medical" ? medicalHits(v) : [];

  if (field.kind === "choice") {
    const opts = field.options ?? [];
    const picked = opts.find((o) => o.id === v);
    return (
      <div>
        <div style={pickGrid(opts.length)}>
          {opts.map((o) => (
            <Pick
              key={o.id}
              on={v === o.id}
              label={o.label}
              hint={o.hint}
              onClick={() => {
                if (v === o.id) { set(k, ""); return; }
                if (field.trackChange && v) set(`${k}__prev`, v);
                set(k, o.id);
              }}
            />
          ))}
        </div>
        {picked && field.optionNotes?.[picked.id] && (
          <div style={{ ...noteBox, marginTop: 8 }}>{field.optionNotes[picked.id]}</div>
        )}
        {picked?.href && (
          <button type="button" style={{ ...smallBtn, marginTop: 8 }} onClick={() => onLink(picked.href!)}>
            到「{picked.label}」這一站 →
          </button>
        )}
      </div>
    );
  }

  const textarea = (
    <textarea
      value={v}
      onChange={(e) => set(k, e.target.value)}
      placeholder={field.placeholder}
      rows={2}
      disabled={removed}
      aria-label={field.label}
      style={{ ...areaStyle, opacity: removed ? 0.5 : 1 }}
    />
  );

  return (
    <div>
      {textarea}
      {field.starter && (
        <button
          type="button"
          style={{ ...smallBtn, marginTop: 8 }}
          onClick={() => {
            const s = fillStarter(field.starter!, values);
            if (v.trim() && !confirm("這一格已經有字，要換成句架嗎？（您可以再改）")) return;
            set(k, s);
          }}
        >
          ✍️ 用句架起個頭
        </button>
      )}
      {field.quickFills && field.quickFills.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
          {field.quickFills.map((q) => (
            <button key={q} type="button" style={smallBtn} onClick={() => set(k, q)}>{q}</button>
          ))}
        </div>
      )}
      {field.kind === "pending" && (
        <button
          type="button"
          aria-pressed={pending}
          onClick={() => set(`${k}__pending`, pending ? "0" : "1")}
          style={{
            ...smallBtn, marginTop: 8,
            borderColor: pending ? "#E39B2D" : "var(--line-strong)",
            background: pending ? "#FFF4E5" : "var(--surface)",
          }}
        >
          {pending ? `✓ 已標「${field.pendingLabel ?? "待補查"}」（再按取消）` : `還不確定？標「${field.pendingLabel ?? "待補查"}」`}
        </button>
      )}
      {field.linkable && /^https?:\/\/\S+$/i.test(v.trim()) && (
        <a
          href={v.trim()}
          target="_blank"
          rel="noopener noreferrer"
          style={{ ...smallBtn, display: "inline-flex", alignItems: "center", marginTop: 8, textDecoration: "none" }}
        >
          🔗 回到原頁查
        </a>
      )}
      {hits.length > 0 && (
        <div role="status" style={{ ...warnBox, marginTop: 8 }}>
          {field.warn === "judgment"
            ? `寫到「${hits.join("、")}」了。這張卡只寫看得到的變化，不打分數、不下診斷。`
            : `寫到「${hits.join("、")}」了。治療和用藥請先問合格的醫師或藥師，這裡只放生活上的小調整。`}
        </div>
      )}
      {field.removable && (
        <button
          type="button"
          aria-pressed={removed}
          onClick={() => set(`${k}__out`, removed ? "0" : "1")}
          style={{ ...smallBtn, marginTop: 8 }}
        >
          {removed ? "↩ 放回這一頁" : "✕ 先撤掉這一項（不放進這一頁）"}
        </button>
      )}
    </div>
  );
}

/** 0805 六帽：一次一頂、可暫停，下次從同一頂接著 */
function HatsInput({ field, values, set }: { field: Part3Field; values: Values; set: SetValue }) {
  const k = taskKey(field.id);
  const at = hatIndex(values, field.id);
  const paused = values[`${k}__paused`] === "1";
  if (at >= SIX_HATS.length) {
    return (
      <div style={noteBox}>
        ✓ 六頂帽子都走完了。下面寫最後一句提醒，再選哪一頂最有幫助。
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
          {SIX_HATS.map((h, i) => (
            <button key={h.id} type="button" style={smallBtn} onClick={() => set(`${k}__at`, String(i))}>
              回去看{h.label.split("｜")[0]}
            </button>
          ))}
        </div>
      </div>
    );
  }
  const hat = SIX_HATS[at];
  if (paused) {
    return (
      <div style={noteBox}>
        ⏸ 已暫停，停在「{hat.label}」。下次打開這一頁，也會停在這裡。
        <button type="button" className="btn-primary" style={{ width: "100%", minHeight: 52, marginTop: 10 }}
          onClick={() => set(`${k}__paused`, "0")}>
          ▶ 從「{hat.label.split("｜")[0]}」繼續
        </button>
      </div>
    );
  }
  return (
    <div style={{ padding: 12, borderRadius: 12, border: "2px solid var(--primary)", background: "var(--surface)" }}>
      <div aria-hidden style={{ display: "flex", gap: 4, marginBottom: 8 }}>
        {SIX_HATS.map((h, i) => (
          <span key={h.id} style={{
            flex: 1, height: 8, borderRadius: 4,
            background: i < at ? "var(--primary)" : i === at ? "var(--primary-soft)" : "var(--line)",
            border: i === at ? "1px solid var(--primary)" : "none",
          }} />
        ))}
      </div>
      <div style={{ fontSize: "var(--fs-xs)", fontWeight: 800, color: "var(--ink-3)" }}>第 {at + 1}／6 頂，一次只想這一頂</div>
      <div style={{ fontSize: "var(--fs-base)", fontWeight: 800, margin: "4px 0" }}>{hat.label}</div>
      <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", marginBottom: 8, lineHeight: 1.5 }}>{hat.hint}</div>
      <textarea
        value={values[`${k}_${hat.id}`] ?? ""}
        onChange={(e) => set(`${k}_${hat.id}`, e.target.value)}
        rows={3}
        aria-label={hat.label}
        placeholder="想到什麼寫什麼；這一頂想不到也可以留白"
        style={areaStyle}
      />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
        <button type="button" style={{ ...smallBtn, flex: "1 1 90px" }} disabled={at === 0}
          onClick={() => set(`${k}__at`, String(at - 1))}>← 上一頂</button>
        <button type="button" style={{ ...smallBtn, flex: "1 1 90px" }}
          onClick={() => set(`${k}__paused`, "1")}>⏸ 先暫停</button>
        <button type="button" className="btn-primary" style={{ flex: "1 1 120px", minHeight: 44 }}
          onClick={() => set(`${k}__at`, String(at + 1))}>
          {at === SIX_HATS.length - 1 ? "走完六頂 ✓" : "下一頂 →"}
        </button>
      </div>
    </div>
  );
}

function MoveButtons({ index, count, onMove }: { index: number; count: number; onMove: (d: -1 | 1) => void }) {
  return (
    <div style={{ display: "flex", gap: 6 }}>
      <button type="button" style={smallBtn} disabled={index === 0} aria-label="往前移" onClick={() => onMove(-1)}>⬆ 往前</button>
      <button type="button" style={smallBtn} disabled={index === count - 1} aria-label="往後移" onClick={() => onMove(1)}>⬇ 往後</button>
    </div>
  );
}

/** 0903 時間軸：節點可以加、可以上下移，時間可以空白（不會自動補） */
function TimelineInput({ field, values, set }: { field: Part3Field; values: Values; set: SetValue }) {
  const k = taskKey(field.id);
  const n = rowCount(values, field.id, TIMELINE_MIN, TIMELINE_MAX);
  const order = readOrder(values[`${k}__order`], n);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {order.map((idx, pos) => (
        <div key={idx} style={{ padding: 10, borderRadius: 12, border: "2px solid var(--line-strong)", background: "var(--surface)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6, marginBottom: 6 }}>
            <strong style={{ fontSize: "var(--fs-sm)" }}>第 {pos + 1} 個節點</strong>
            <MoveButtons index={pos} count={order.length} onMove={(d) => set(`${k}__order`, moveInOrder(order, pos, d).join(","))} />
          </div>
          <input
            value={values[`${k}_${idx}_when`] ?? ""}
            onChange={(e) => set(`${k}_${idx}_when`, e.target.value)}
            placeholder="大約什麼時候（不知道就空白）"
            aria-label={`第 ${pos + 1} 個節點的時間`}
            style={{ ...inputStyle, marginBottom: 6 }}
          />
          <input
            value={values[`${k}_${idx}_what`] ?? ""}
            onChange={(e) => set(`${k}_${idx}_what`, e.target.value)}
            placeholder="發生了什麼"
            aria-label={`第 ${pos + 1} 個節點發生的事`}
            style={inputStyle}
          />
        </div>
      ))}
      {n < TIMELINE_MAX && (
        <button type="button" style={wideBtn} onClick={() => set(`${k}__n`, String(n + 1))}>＋ 再加一個節點（最多 {TIMELINE_MAX} 個）</button>
      )}
    </div>
  );
}

/** 0906 兩個可回查的日期；不足就顯示「來源缺口」 */
function SourcesInput({ field, values, set }: { field: Part3Field; values: Values; set: SetValue }) {
  const k = taskKey(field.id);
  const n = rowCount(values, field.id, 2, SOURCE_ROWS);
  const gap = sourceGap(values, field.id);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} style={{ padding: 10, borderRadius: 12, border: "2px solid var(--line-strong)", background: "var(--surface)" }}>
          <strong style={{ fontSize: "var(--fs-sm)" }}>來源 {i + 1}</strong>
          <input value={values[`${k}_${i}_date`] ?? ""} onChange={(e) => set(`${k}_${i}_date`, e.target.value)}
            placeholder="日期，例如 11/3（不知道就空白）" aria-label={`來源 ${i + 1} 的日期`} style={{ ...inputStyle, margin: "6px 0" }} />
          <input value={values[`${k}_${i}_where`] ?? ""} onChange={(e) => set(`${k}_${i}_where`, e.target.value)}
            placeholder="在哪裡查得回來：哪本筆記、哪個 App、哪一頁" aria-label={`來源 ${i + 1} 查得回來的地方`} style={{ ...inputStyle, marginBottom: 6 }} />
          <input value={values[`${k}_${i}_clue`] ?? ""} onChange={(e) => set(`${k}_${i}_clue`, e.target.value)}
            placeholder="這份紀錄裡看到的線索" aria-label={`來源 ${i + 1} 的線索`} style={inputStyle} />
        </div>
      ))}
      {n < SOURCE_ROWS && (
        <button type="button" style={wideBtn} onClick={() => set(`${k}__n`, String(n + 1))}>＋ 再加一份紀錄</button>
      )}
      {gap > 0 ? (
        <div role="status" style={warnBox}>
          🕳 來源缺口：還差 {gap} 份「有日期、查得回來」的紀錄。先不要下結論；暖暖不會替您補日期。
        </div>
      ) : (
        <div style={noteBox}>✓ 兩個日期都查得回來。</div>
      )}
    </div>
  );
}

/** 0905 一句話拆段，每段標四種訊息；工具標的和自己改的都留著 */
function SegmentsInput({ field, values, set }: { field: Part3Field; values: Values; set: SetValue }) {
  const k = taskKey(field.id);
  const segs = splitSegments(values[k] ?? "");
  return (
    <div>
      <textarea value={values[k] ?? ""} onChange={(e) => set(k, e.target.value)} rows={2}
        placeholder={field.placeholder} aria-label={field.label} style={areaStyle} />
      {segs.length > 0 && (
        <>
          <button
            type="button"
            style={{ ...wideBtn, marginTop: 8 }}
            onClick={() => {
              for (const s of segs) {
                const g = guessSignal(s);
                set(segmentToolKey(field.id, s), g);
                if (!values[segmentKey(field.id, s)]) set(segmentKey(field.id, s), g);
              }
            }}
          >
            🔧 先讓工具試標（只是猜，請您改）
          </button>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 10 }}>
            {segs.map((s) => {
              const cur = values[segmentKey(field.id, s)] ?? "";
              const tool = values[segmentToolKey(field.id, s)] ?? "";
              const toolLabel = SIGNAL_LABELS.find((l) => l.id === tool)?.label;
              const curLabel = SIGNAL_LABELS.find((l) => l.id === cur)?.label;
              return (
                <div key={s} style={{ padding: 10, borderRadius: 12, border: "2px solid var(--line-strong)", background: "var(--surface)" }}>
                  <div style={{ fontWeight: 800, fontSize: "var(--fs-sm)", marginBottom: 6 }}>「{s}」</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {SIGNAL_LABELS.map((l) => (
                      <button key={l.id} type="button" aria-pressed={cur === l.id}
                        onClick={() => set(segmentKey(field.id, s), cur === l.id ? "" : l.id)}
                        style={{
                          ...smallBtn, padding: "8px 12px",
                          borderColor: cur === l.id ? "var(--primary)" : "var(--line-strong)",
                          background: cur === l.id ? "var(--primary)" : "var(--surface)",
                          color: cur === l.id ? "#fff" : "var(--ink-2)",
                        }}>
                        {l.label}
                      </button>
                    ))}
                  </div>
                  {toolLabel && curLabel && tool !== cur && (
                    <div style={{ fontSize: "var(--fs-xs)", color: "var(--ink-3)", marginTop: 6 }}>
                      工具原本標「{toolLabel}」→ 您改成「{curLabel}」
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/** 1009 共編區塊：狀態一次只動一個區塊，換狀態會留紀錄 */
function BlocksInput({ field, values, set }: { field: Part3Field; values: Values; set: SetValue }) {
  const k = taskKey(field.id);
  const n = blockCount(values, field.id);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={noteBox}>對方看過不等於同意；還沒回覆就是「未回覆」。這張卡不會傳給任何人，要不要拿給對方看由您決定。</div>
      {Array.from({ length: n }, (_, i) => {
        const status = values[`${k}_${i}_status`] || "未回覆";
        const hist = values[`${k}_${i}_hist`];
        return (
          <div key={i} style={{ padding: 10, borderRadius: 12, border: "2px solid var(--line-strong)", background: "var(--surface)" }}>
            <strong style={{ fontSize: "var(--fs-sm)" }}>區塊 {i + 1}</strong>
            <input value={values[`${k}_${i}_name`] ?? ""} onChange={(e) => set(`${k}_${i}_name`, e.target.value)}
              placeholder="哪一段行程，例如 14:00–16:00 河岸散步" aria-label={`區塊 ${i + 1} 是哪一段`} style={{ ...inputStyle, margin: "6px 0" }} />
            <input value={values[`${k}_${i}_who`] ?? ""} onChange={(e) => set(`${k}_${i}_who`, e.target.value)}
              placeholder="交給誰（可略過）" aria-label={`區塊 ${i + 1} 交給誰`} style={{ ...inputStyle, marginBottom: 6 }} />
            <textarea value={values[`${k}_${i}_words`] ?? ""} onChange={(e) => set(`${k}_${i}_words`, e.target.value)}
              rows={2} placeholder="交給對方的原話，例如：這段你想怎麼改都可以，也可以分開走。" aria-label={`區塊 ${i + 1} 交給對方的話`} style={areaStyle} />
            <div style={{ ...labelStyle, marginTop: 8 }}>對方的回覆（現在：{status}）</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {BLOCK_STATUSES.map((s) => (
                <button key={s} type="button" aria-pressed={status === s}
                  onClick={() => Object.entries(setBlockStatus(values, field.id, i, s)).forEach(([kk, vv]) => set(kk, vv))}
                  style={{
                    ...smallBtn, padding: "8px 12px",
                    borderColor: status === s ? "var(--primary)" : "var(--line-strong)",
                    background: status === s ? "var(--primary)" : "var(--surface)",
                    color: status === s ? "#fff" : "var(--ink-2)",
                  }}>
                  {s}
                </button>
              ))}
            </div>
            {hist && <div style={{ fontSize: "var(--fs-xs)", color: "var(--ink-3)", marginTop: 6 }}>狀態紀錄：{hist}</div>}
          </div>
        );
      })}
      {n < BLOCK_MAX && (
        <button type="button" style={wideBtn} onClick={() => set(`${k}__n`, String(n + 1))}>＋ 再加一個區塊</button>
      )}
    </div>
  );
}

/** 1006 休息留白放最上面；七段可以上下調換，和留白重疊會提醒 */
function RestInput({ field, values, set }: { field: Part3Field; values: Values; set: SetValue }) {
  const k = taskKey(field.id);
  const items = field.items ?? [];
  const order = readOrder(values[`${k}__order`], items.length);
  const conflicts = restConflicts(values, field);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ padding: 12, borderRadius: 12, border: "2px solid var(--primary)", background: "var(--primary-soft)" }}>
        <strong style={{ fontSize: "var(--fs-sm)" }}>🛋 我的休息留白（固定在最上面，不排別的活動）</strong>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", margin: "8px 0" }}>
          <input type="time" value={values[`${k}_start`] ?? ""} onChange={(e) => set(`${k}_start`, e.target.value)}
            aria-label="留白開始" style={{ ...inputStyle, width: "auto", flex: "1 1 110px" }} />
          <span>到</span>
          <input type="time" value={values[`${k}_end`] ?? ""} onChange={(e) => set(`${k}_end`, e.target.value)}
            aria-label="留白結束" style={{ ...inputStyle, width: "auto", flex: "1 1 110px" }} />
        </div>
        <input value={values[`${k}_how`] ?? ""} onChange={(e) => set(`${k}_how`, e.target.value)}
          placeholder="怎麼休息，例如：坐在河邊喝水，不趕下一站" aria-label="怎麼休息" style={inputStyle} />
      </div>
      {conflicts.length > 0 && (
        <div role="alert" style={warnBox}>
          ⚠️ 「{conflicts.join("、")}」的時間和留白重疊了。留白要保住，請改那一段的時間。
        </div>
      )}
      <div style={labelStyle}>七段節奏（可以上下調換；時間寫成 13:00–14:00）</div>
      {order.map((idx, pos) => {
        const it = items[idx];
        return (
          <div key={it.id} style={{ padding: 10, borderRadius: 12, border: "2px solid var(--line-strong)", background: "var(--surface)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6, marginBottom: 6 }}>
              <strong style={{ fontSize: "var(--fs-sm)" }}>{pos + 1}. {it.label}{it.hint ? `｜${it.hint}` : ""}</strong>
              <MoveButtons index={pos} count={order.length} onMove={(d) => set(`${k}__order`, moveInOrder(order, pos, d).join(","))} />
            </div>
            <input value={values[`${k}_${idx}_time`] ?? ""} onChange={(e) => set(`${k}_${idx}_time`, e.target.value)}
              placeholder="時間（可略過）" aria-label={`${it.label}的時間`} style={{ ...inputStyle, marginBottom: 6 }} />
            <input value={values[`${k}_${idx}_what`] ?? ""} onChange={(e) => set(`${k}_${idx}_what`, e.target.value)}
              placeholder="做什麼（可略過）" aria-label={`${it.label}做什麼`} style={inputStyle} />
          </div>
        );
      })}
    </div>
  );
}

function FieldBlock({ field, values, set, onLink }: { field: Part3Field; values: Values; set: SetValue; onLink: (href: string) => void }) {
  let body: ReactNode;
  switch (field.kind) {
    case "hats": body = <HatsInput field={field} values={values} set={set} />; break;
    case "timeline": body = <TimelineInput field={field} values={values} set={set} />; break;
    case "sources": body = <SourcesInput field={field} values={values} set={set} />; break;
    case "segments": body = <SegmentsInput field={field} values={values} set={set} />; break;
    case "blocks": body = <BlocksInput field={field} values={values} set={set} />; break;
    case "rest": body = <RestInput field={field} values={values} set={set} />; break;
    default: body = <FieldInput field={field} values={values} set={set} onLink={onLink} />;
  }
  return (
    <div>
      <div style={labelStyle}>
        {field.label}
        {field.optional && <span style={{ fontWeight: 600 }}>（可略過）</span>}
        {field.kind === "signoff" && <span style={{ fontWeight: 600 }}>（只能由您自己寫，暖暖不會代寫）</span>}
      </div>
      {field.help && <div style={{ fontSize: "var(--fs-xs)", color: "var(--ink-3)", marginBottom: 6, lineHeight: 1.5 }}>{field.help}</div>}
      {body}
    </div>
  );
}

// ── 預覽／列印 ───────────────────────────────────

function cellText(field: Part3Field, values: Values): string {
  const k = taskKey(field.id);
  const v = (values[k] ?? "").trim();
  if (field.kind === "choice") {
    const id = v || field.defaultOption || "";
    const label = field.options?.find((o) => o.id === id)?.label ?? id;
    const prevId = values[`${k}__prev`];
    const prev = field.trackChange && prevId && prevId !== v ? field.options?.find((o) => o.id === prevId)?.label : undefined;
    const note = field.optionNotes?.[id];
    return [label, note ? `（${note}）` : "", prev ? `（原本放在：${prev}）` : ""].join("");
  }
  if (field.kind === "pending") {
    const pending = values[`${k}__pending`] === "1" || (field.defaultPending && values[`${k}__pending`] === undefined);
    const tag = field.pendingLabel ?? "待補查";
    if (pending) return v ? `${v}（${tag}）` : tag;
    return v;
  }
  if (field.kind === "hats") {
    const at = hatIndex(values, field.id);
    const lines = SIX_HATS.map((h, i) => {
      const a = (values[`${k}_${h.id}`] ?? "").trim();
      return `${h.label.split("｜")[0]}：${a || (i < at ? "（留白）" : "（還沒走到）")}`;
    });
    const state = at >= SIX_HATS.length ? "六頂走完" : values[`${k}__paused`] === "1" ? `暫停在${SIX_HATS[at].label.split("｜")[0]}` : `進行到${SIX_HATS[at].label.split("｜")[0]}`;
    return [`（${state}）`, ...lines].join("\n");
  }
  if (field.kind === "timeline") {
    const n = rowCount(values, field.id, TIMELINE_MIN, TIMELINE_MAX);
    return readOrder(values[`${k}__order`], n)
      .filter((i) => (values[`${k}_${i}_when`] ?? "").trim() || (values[`${k}_${i}_what`] ?? "").trim())
      .map((i, pos) => `${pos + 1}. ${(values[`${k}_${i}_when`] ?? "").trim() || "（時間待確認）"}｜${(values[`${k}_${i}_what`] ?? "").trim() || "（空白）"}`)
      .join("\n");
  }
  if (field.kind === "sources") {
    const n = rowCount(values, field.id, 2, SOURCE_ROWS);
    const rows = Array.from({ length: n }, (_, i) => {
      const d = (values[`${k}_${i}_date`] ?? "").trim();
      const w = (values[`${k}_${i}_where`] ?? "").trim();
      const c = (values[`${k}_${i}_clue`] ?? "").trim();
      return d || w || c ? `${d || "（沒有日期）"}｜${w || "（查不回來）"}｜${c}` : "";
    }).filter(Boolean);
    const gap = sourceGap(values, field.id);
    if (gap > 0) rows.push(`🕳 來源缺口：還差 ${gap} 份有日期、查得回來的紀錄`);
    return rows.join("\n");
  }
  if (field.kind === "segments") {
    const segs = splitSegments(v);
    if (!segs.length) return "";
    const groups = SIGNAL_LABELS.map((l) => {
      const list = segs.filter((s) => values[segmentKey(field.id, s)] === l.id);
      return `${l.label}：${list.length ? list.map((s) => `「${s}」`).join("") : "（這次沒有）"}`;
    });
    const unlabeled = segs.filter((s) => !values[segmentKey(field.id, s)]);
    if (unlabeled.length) groups.push(`還沒標：${unlabeled.map((s) => `「${s}」`).join("")}`);
    const changed = segs
      .filter((s) => values[segmentToolKey(field.id, s)] && values[segmentKey(field.id, s)] && values[segmentToolKey(field.id, s)] !== values[segmentKey(field.id, s)])
      .map((s) => {
        const a = SIGNAL_LABELS.find((l) => l.id === values[segmentToolKey(field.id, s)])?.label;
        const b = SIGNAL_LABELS.find((l) => l.id === values[segmentKey(field.id, s)])?.label;
        return `「${s}」工具標${a}，我改成${b}`;
      });
    return [`原句：${v}`, ...groups, ...(changed.length ? [`我的修訂：${changed.join("；")}`] : [])].join("\n");
  }
  if (field.kind === "blocks") {
    const n = blockCount(values, field.id);
    return Array.from({ length: n }, (_, i) => {
      const name = (values[`${k}_${i}_name`] ?? "").trim();
      const words = (values[`${k}_${i}_words`] ?? "").trim();
      const who = (values[`${k}_${i}_who`] ?? "").trim();
      if (!name && !words) return "";
      const status = values[`${k}_${i}_status`] || "未回覆";
      const hist = values[`${k}_${i}_hist`];
      return `【${status}】${name || "（區塊）"}${who ? `｜交給${who}` : ""}${words ? `\n  原話：「${words}」` : ""}${hist ? `\n  紀錄：${hist}` : ""}`;
    }).filter(Boolean).join("\n");
  }
  if (field.kind === "rest") {
    const s = values[`${k}_start`] ?? "";
    const e = values[`${k}_end`] ?? "";
    const how = (values[`${k}_how`] ?? "").trim();
    const items = field.items ?? [];
    const lines = [`🛋 留白 ${s && e ? `${s}–${e}` : "（時間還沒定）"}（不排其他活動）${how ? `：${how}` : ""}`];
    readOrder(values[`${k}__order`], items.length).forEach((idx, pos) => {
      const t = (values[`${k}_${idx}_time`] ?? "").trim();
      const w = (values[`${k}_${idx}_what`] ?? "").trim();
      lines.push(`${pos + 1}. ${items[idx].label}${t ? ` ${t}` : ""}${w ? `｜${w}` : ""}`);
    });
    const c = restConflicts(values, field);
    if (c.length) lines.push(`⚠️ ${c.join("、")}和留白重疊`);
    return lines.join("\n");
  }
  return v;
}

export function Part3TaskPrint({ task, values }: { task: Part3Task; values: Values }) {
  const cell = (title: string, body: string, key: string) => (
    <div key={key} style={{ border: "2px solid #333", borderRadius: 8, padding: 10, marginTop: 10, minWidth: 0 }}>
      <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>{title}</div>
      <div style={{ fontSize: 13, lineHeight: 1.55, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{body || "＿＿＿＿＿＿"}</div>
    </div>
  );
  const besideIds = new Set(task.fields.map((f) => f.besideOf).filter(Boolean) as string[]);
  const out: ReactNode[] = [];
  for (const f of task.fields) {
    if (besideIds.has(f.id)) continue; // 和改寫一起畫
    if (values[`${taskKey(f.id)}__out`] === "1") {
      out.push(cell(f.label, "（已撤掉，不放進這一頁）", f.id));
      continue;
    }
    if (f.optional && !cellText(f, values)) continue;
    if (f.besideOf) {
      const other = task.fields.find((x) => x.id === f.besideOf);
      out.push(
        <div key={f.id} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 8 }}>
          {other && cell(other.label, cellText(other, values), `${f.id}_a`)}
          {cell(f.label, cellText(f, values), `${f.id}_b`)}
        </div>,
      );
      continue;
    }
    out.push(cell(f.label, cellText(f, values), f.id));
  }
  return (
    <div style={{ maxWidth: 480, margin: "0 auto 12px" }}>
      <div style={{ fontSize: 16, fontWeight: 800 }}>{task.cardTitle}</div>
      {out}
      {task.checklist && (
        <div style={{ marginTop: 10, fontSize: 13, lineHeight: 1.6 }}>
          {task.checklist.map((c) => {
            const ok = c.fields.every((id) => (values[taskKey(id)] ?? "").trim());
            return <div key={c.label}>{ok ? "✓" : "○"} {c.label}</div>;
          })}
        </div>
      )}
    </div>
  );
}

// ── 主任務卡 ─────────────────────────────────────

export function Part3TaskBlock({
  chapterId,
  task,
  values,
  onChange,
  extension,
  guideParagraphs,
  onAsk,
  onPhotoAsk,
  onOpen,
  notify,
}: {
  chapterId: string;
  task: Part3Task;
  values: Values;
  onChange: SetValue;
  /** 原本的工具（chapter-quick 的 fallback），放在卡片後面當延伸 */
  extension?: ChapterQuick;
  guideParagraphs?: string[];
  onAsk: (prompt: string, guided: boolean) => void;
  onPhotoAsk: (question: string) => void;
  onOpen: (href: string) => void;
  notify: (msg: string) => void;
}) {
  const [guideOpen, setGuideOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const hasImport = task.fields.some((f) => f.importFrom);
  const snapshot = task.confirmSave ? readSnapshot(values) : null;
  const confirmedAt = values[PART3_CONFIRMED_AT];
  const current = taskValuesSnapshot(values);
  const changedSinceConfirm = snapshot ? !sameSnapshot(snapshot, current) : false;
  const ready = task.confirmSave ? signoffReady(task, values) : false;

  const runExtension = () => {
    if (!extension) return;
    if (extension.action === "ask" || extension.action === "guided") return onAsk(quickPrompt(extension), extension.action === "guided");
    if (extension.action === "photo") return onPhotoAsk(quickPrompt(extension));
    const href = quickHref(extension.action, chapterId);
    if (href) onOpen(href);
  };

  return (
    <section aria-label={task.cardTitle} style={{
      marginBottom: 16, padding: 14, borderRadius: 16,
      border: "2px solid var(--primary)", background: "var(--surface-warm)",
    }}>
      <div style={{ fontSize: "var(--fs-xs)", fontWeight: 800, color: "var(--primary-deep)" }}>⭐ 這一頁的主任務</div>
      <div style={{ fontSize: "var(--fs-base)", fontWeight: 800, margin: "4px 0 6px", lineHeight: 1.5 }}>{task.cardTitle}</div>
      <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", lineHeight: 1.6, marginBottom: 10 }}>{task.lead}</div>
      <div style={{ ...noteBox, marginBottom: 12 }}>{task.rule}</div>

      {task.showGuide && guideParagraphs && guideParagraphs.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <button type="button" style={wideBtn} aria-expanded={guideOpen} onClick={() => setGuideOpen((o) => !o)}>
            {guideOpen ? "收起章首導讀 ▲" : "📖 就地讀章首導讀（約 2 分鐘）"}
          </button>
          {guideOpen && (
            <div style={{ marginTop: 8, padding: 12, borderRadius: 12, background: "var(--surface)", border: "1px solid var(--line)" }}>
              {guideParagraphs.map((p) => (
                <p key={p} style={{ margin: "0 0 8px", fontSize: "var(--fs-sm)", lineHeight: 1.7 }}>{p}</p>
              ))}
            </div>
          )}
        </div>
      )}

      {(task.demo || hasImport) && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
          {task.demo && (
            <button
              type="button"
              style={wideBtn}
              onClick={() => {
                Object.entries(demoPatch(task)).forEach(([k, v]) => onChange(k, v));
                notify(task.confirmSave ? "已帶入示例；最後一句和署名請您自己寫。" : "已帶入示例，可以改成您自己的話。");
              }}
            >
              👀 用示例試做：{task.demo.label}
            </button>
          )}
          {hasImport && (
            <button
              type="button"
              style={wideBtn}
              onClick={() => {
                const patch = importPatch(task, values, (id) => {
                  try {
                    const raw = localStorage.getItem(chapterExtraKey(id));
                    return raw ? (JSON.parse(raw) as Values) : {};
                  } catch {
                    return {};
                  }
                });
                Object.entries(patch).forEach(([k, v]) => onChange(k, v));
                notify(Object.keys(patch).length
                  ? `帶入了 ${Object.keys(patch).length} 格（只填空白的格子），請逐項確認、可以改或撤掉。`
                  : "這台手機還沒有前面幾節的內容，或格子都已經寫了。");
              }}
            >
              📥 帶入我在前面幾節寫的（只填空白格）
            </button>
          )}
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {task.fields.map((f) => (
          <FieldBlock key={f.id} field={f} values={values} set={onChange} onLink={onOpen} />
        ))}
      </div>

      {task.confirmSave && (
        <div style={{ marginTop: 14, padding: 12, borderRadius: 12, background: "var(--surface)", border: "2px solid var(--line-strong)" }}>
          <div style={{ fontSize: "var(--fs-sm)", fontWeight: 800, marginBottom: 6 }}>
            {snapshot && confirmedAt
              ? changedSinceConfirm
                ? "📝 有改過，還沒重新確認"
                : `✅ 已確認：${new Date(confirmedAt).toLocaleString("zh-TW", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })} 的版本`
              : "📝 這還是草稿（還沒確認）"}
          </div>
          <div style={{ fontSize: "var(--fs-xs)", color: "var(--ink-2)", lineHeight: 1.6, marginBottom: 8 }}>
            按下確認，才會把這一版私人保存在這台手機；不會傳送或分享給任何人。下次打開這一頁可以取回。
          </div>
          <button
            type="button"
            className="btn-primary"
            disabled={!ready || (!!snapshot && !changedSinceConfirm)}
            onClick={() => {
              onChange(PART3_SNAPSHOT, JSON.stringify(current));
              onChange(PART3_CONFIRMED_AT, new Date().toISOString());
              notify("已私人保存這一版，只在這台手機。");
            }}
            style={{ width: "100%", minHeight: 52, opacity: !ready ? 0.6 : 1 }}
          >
            ✅ 我確認這是我的版本，私人保存
          </button>
          {!ready && (
            <div style={{ fontSize: "var(--fs-xs)", color: "var(--ink-3)", marginTop: 6 }}>寫好最後一句和署名，才可以確認。</div>
          )}
          {snapshot && changedSinceConfirm && (
            <button
              type="button"
              style={{ ...wideBtn, marginTop: 8 }}
              onClick={() => {
                if (!confirm("要回到上次確認的版本嗎？現在改的字會被換掉。")) return;
                Object.entries(restorePatch(values, snapshot)).forEach(([k, v]) => onChange(k, v));
              }}
            >
              ↩ 回到我確認過的版本
            </button>
          )}
        </div>
      )}

      <button
        type="button"
        aria-expanded={previewOpen}
        onClick={() => setPreviewOpen((o) => !o)}
        style={{
          ...wideBtn, marginTop: 14, borderColor: "var(--primary)",
          background: previewOpen ? "var(--primary-soft)" : "var(--surface)", color: "var(--primary-deep)",
        }}
      >
        {previewOpen ? "收起我的卡片" : `👀 看看${task.cardTitle.startsWith("我的") ? task.cardTitle : `我的${task.cardTitle}`}`}
      </button>
      {previewOpen && (
        <div style={{ marginTop: 10, padding: 12, borderRadius: 14, background: "#fff", color: "#3D2E20", border: "2px solid var(--line-strong)" }}>
          {task.confirmSave && (
            <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 4 }}>
              {snapshot && !changedSinceConfirm ? "✅ 本人確認過的版本" : "📝 草稿（還沒確認）"}
            </div>
          )}
          <Part3TaskPrint task={task} values={values} />
          <div style={{ fontSize: "var(--fs-xs)", color: "var(--ink-3)", lineHeight: 1.5 }}>
            這張卡只存在這台手機，不會自動傳給別人。想改就回到上面的格子，卡片會跟著變。
          </div>
        </div>
      )}

      {extension && (
        <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px dashed var(--line-strong)" }}>
          <div style={{ fontSize: "var(--fs-xs)", fontWeight: 800, color: "var(--ink-3)", marginBottom: 6 }}>
            延伸（可略過）{task.extensionNote ? `：${task.extensionNote}` : ""}
          </div>
          <button type="button" style={wideBtn} onClick={runExtension}>
            {extension.button ?? QUICK_BUTTON[extension.action]}
          </button>
        </div>
      )}

      <div style={{ marginTop: 14, fontSize: "var(--fs-xs)", color: "var(--ink-3)", lineHeight: 1.6 }}>
        👇 下面是這一節原本的完整練習，想多寫再寫，都可以略過。
      </div>
    </section>
  );
}
