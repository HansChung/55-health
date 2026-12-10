"use client";

/**
 * 書本第四部〈圓夢〉（KU1100–1110、1200–1210）的本頁練習卡（資料在 src/lib/chapter-part4.ts）。
 * - 值由章節頁的 extras（localStorage chapterExtraKey）保管：這裡只是畫面
 * - 錄音（1105、1206）存在這台手機瀏覽器的 IndexedDB；「留下」的那一份跟新錄的分開，重錄不會蓋掉
 * - 分享／權限都只記在卡上當草案：這裡沒有任何傳送、建立連結或改權限的動作
 */

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import { useVoiceRecorder } from "@/hooks/use-voice-recorder";
import { chapterExtraKey } from "@/lib/chapter-opening";
import { trackEvent } from "@/lib/telemetry";
import {
  appendLog,
  approveReady,
  approveState,
  checksDone,
  composeText,
  fieldVisible,
  formatSeconds,
  isPart4Complete,
  looksLikeAddress,
  p4Value,
  part4CardRows,
  part4Extensions,
  part4Missing,
  readLog,
  type P4ApproveField,
  type P4ChecksField,
  type P4ChoiceField,
  type P4ComposeField,
  type P4Field,
  type P4ImportField,
  type P4MarkColor,
  type P4MarksField,
  type P4RecordField,
  type P4TextField,
  type Part4Practice,
} from "@/lib/chapter-part4";

type Values = Record<string, string>;
type SetMany = (patch: Values) => void;

const MARK_COLORS: Record<P4MarkColor, { line: string; bg: string; ink: string }> = {
  red: { line: "#C0392B", bg: "#FDECEA", ink: "#8A2A22" },
  yellow: { line: "#B7871B", bg: "#FFF6DC", ink: "#6B4E0B" },
  green: { line: "#2E8B57", bg: "#E7F5EC", ink: "#1D5E3A" },
};

const labelStyle: React.CSSProperties = {
  fontSize: "var(--fs-sm)", fontWeight: 800, color: "var(--ink-2)", marginBottom: 6, lineHeight: 1.5,
};
const hintStyle: React.CSSProperties = {
  fontSize: "var(--fs-xs)", color: "var(--ink-3)", margin: "0 0 8px", lineHeight: 1.5,
};
const areaStyle: React.CSSProperties = {
  width: "100%", padding: "12px 14px", borderRadius: 12, border: "2px solid var(--line-strong)",
  background: "var(--surface)", fontSize: "var(--fs-sm)", fontFamily: "inherit", resize: "vertical",
  boxSizing: "border-box", minHeight: 48,
};
const bigBtn = (primary: boolean, disabled = false): React.CSSProperties => ({
  width: "100%", minHeight: 48, padding: "12px 14px", borderRadius: "var(--r-pill)",
  border: `2px solid ${disabled ? "var(--line-strong)" : "var(--primary)"}`,
  background: disabled ? "var(--line)" : primary ? "var(--primary)" : "var(--surface)",
  color: disabled ? "var(--ink-3)" : primary ? "#fff" : "var(--primary-deep)",
  fontWeight: 800, fontSize: "var(--fs-sm)", cursor: disabled ? "not-allowed" : "pointer",
  fontFamily: "inherit", lineHeight: 1.4,
});

// ── 錄音存在這台手機（IndexedDB）────────────────────
const IDB_NAME = "nuannuan-chapter-audio";
const IDB_STORE = "takes";

function openAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("no indexedDB"));
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(IDB_STORE); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function audioTx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openAudioDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, mode);
    const req = run(tx.objectStore(IDB_STORE));
    tx.oncomplete = () => { db.close(); resolve(req.result); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

const audioKey = (chapterId: string, fieldId: string) => `chapter${chapterId}_${fieldId}`;

// ── 單一欄位 ──────────────────────────────────

function TextInput({ f, values, set }: { f: P4TextField; values: Values; set: SetMany }) {
  const v = p4Value(f, values);
  return (
    <div>
      <div style={labelStyle}>{f.label}{f.optional && !f.label.includes("選填") ? "（選填）" : ""}</div>
      {f.hint && <p style={hintStyle}>{f.hint}</p>}
      {f.inputType === "date" ? (
        <input
          type="date"
          value={v}
          onChange={(e) => set({ [f.id]: e.target.value })}
          style={{ ...areaStyle, resize: undefined }}
        />
      ) : (
        <textarea
          value={v}
          onChange={(e) => set({ [f.id]: e.target.value })}
          placeholder={f.placeholder}
          rows={f.rows ?? 2}
          style={areaStyle}
        />
      )}
      {f.noAddress && looksLikeAddress(v) && (
        <div role="alert" style={{ marginTop: 6, fontSize: "var(--fs-xs)", fontWeight: 700, color: "#8A2A22" }}>
          ⚠️ 好像寫到門牌了。位置寫簡稱就好（例如「廚房抽屜」），不用寫地址。
        </div>
      )}
    </div>
  );
}

function ChoiceInput({ f, values, set }: { f: P4ChoiceField; values: Values; set: SetMany }) {
  const current = values[f.id] ?? "";
  const log = f.log ? readLog(values, f.id) : [];
  const withHints = f.options.some((o) => o.hint);
  const pick = (id: string) => {
    if (id === current) return; // 再按一次同一個：不取消（避免不小心清掉）
    const opt = f.options.find((o) => o.id === id)!;
    const patch: Values = { [f.id]: id };
    if (f.log) patch[`${f.id}_log`] = appendLog(values, f.id, opt.label);
    set(patch);
  };
  return (
    <div>
      <div style={labelStyle}>{f.label}{f.optional ? "（選填）" : ""}</div>
      {f.hint && <p style={hintStyle}>{f.hint}</p>}
      <div
        role="radiogroup"
        aria-label={f.label}
        style={withHints
          ? { display: "flex", flexDirection: "column", gap: 8 }
          : { display: "flex", flexWrap: "wrap", gap: 8 }}
      >
        {f.options.map((o) => {
          const on = current === o.id;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => pick(o.id)}
              style={{
                minHeight: 48, padding: withHints ? "10px 14px" : "10px 16px",
                borderRadius: withHints ? 12 : "var(--r-pill)", textAlign: "left",
                border: `2px solid ${on ? "var(--primary)" : "var(--line-strong)"}`,
                background: on ? "var(--primary-soft)" : "var(--surface)",
                color: "var(--ink-1)", cursor: "pointer", fontFamily: "inherit",
                flex: withHints ? undefined : "0 1 auto",
              }}
            >
              <span style={{ fontWeight: 800, fontSize: "var(--fs-sm)" }}>{on ? "◉ " : "○ "}{o.label}</span>
              {o.hint && (
                <span style={{ display: "block", fontSize: "var(--fs-xs)", color: "var(--ink-3)", marginTop: 2, lineHeight: 1.4 }}>
                  {o.hint}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {log.length > 1 && (
        <div style={{ marginTop: 8, fontSize: "var(--fs-xs)", color: "var(--ink-3)", lineHeight: 1.6 }}>
          改動紀錄（只在這台手機）：{log.map((e) => `${e.at} ${e.label}`).join(" → ")}
        </div>
      )}
    </div>
  );
}

function MarksInput({ f, values, set }: { f: P4MarksField; values: Values; set: SetMany }) {
  return (
    <div>
      <div style={labelStyle}>{f.label}</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {f.marks.map((m) => {
          const c = MARK_COLORS[m.color];
          const key = `${f.id}_${m.id}`;
          const state = values[`${key}_state`] ?? m.states?.[0]?.id ?? "";
          return (
            <div key={m.id} style={{ padding: 12, borderRadius: 12, background: c.bg, borderLeft: `6px solid ${c.line}` }}>
              <div style={{ fontWeight: 800, fontSize: "var(--fs-sm)", color: c.ink, marginBottom: 6 }}>{m.tag}</div>
              <textarea
                value={values[key] ?? ""}
                onChange={(e) => set({ [key]: e.target.value })}
                placeholder={m.placeholder}
                rows={2}
                aria-label={m.tag}
                style={areaStyle}
              />
              {m.states && m.states.length > 1 && (
                <div role="radiogroup" aria-label={`${m.tag} 狀態`} style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                  {m.states.map((s) => {
                    const on = state === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => set({ [`${key}_state`]: s.id })}
                        style={{
                          minHeight: 44, padding: "8px 12px", borderRadius: "var(--r-pill)",
                          border: `2px solid ${on ? c.line : "var(--line-strong)"}`,
                          background: on ? "#fff" : "transparent", color: on ? c.ink : "var(--ink-2)",
                          fontWeight: 800, fontSize: "var(--fs-xs)", cursor: "pointer", fontFamily: "inherit",
                        }}
                      >
                        {on ? "✓ " : ""}{s.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ChecksInput({ f, values, set }: { f: P4ChecksField; values: Values; set: SetMany }) {
  return (
    <div>
      <div style={labelStyle}>
        {f.label}
        {f.items.length > 1 && <span style={{ fontWeight: 700, color: "var(--ink-3)" }}>　完成 {checksDone(f, values)}／{f.items.length}</span>}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {f.items.map((it) => {
          const key = `${f.id}_${it.id}`;
          const v = values[key] ?? "";
          const btn = (val: "done" | "todo", text: string) => {
            const on = v === val;
            return (
              <button
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => set({ [key]: val })}
                style={{
                  flex: "1 1 0", minHeight: 44, padding: "8px 10px", borderRadius: "var(--r-pill)",
                  border: `2px solid ${on ? (val === "done" ? "#2E8B57" : "#B7871B") : "var(--line-strong)"}`,
                  background: on ? (val === "done" ? "#E7F5EC" : "#FFF6DC") : "var(--surface)",
                  color: "var(--ink-1)", fontWeight: 800, fontSize: "var(--fs-sm)", cursor: "pointer", fontFamily: "inherit",
                }}
              >
                {on ? "◉ " : "○ "}{text}
              </button>
            );
          };
          return (
            <div key={it.id} style={{ padding: 12, borderRadius: 12, border: "1px solid var(--line-strong)", background: "var(--surface)" }}>
              <div style={{ fontWeight: 800, fontSize: "var(--fs-sm)" }}>{it.label}</div>
              {it.hint && <div style={{ ...hintStyle, marginTop: 2 }}>{it.hint}</div>}
              <div role="radiogroup" aria-label={it.label} style={{ display: "flex", gap: 8 }}>
                {btn("done", "完成")}
                {btn("todo", "待補")}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ApproveInput({ spec, f, values, set }: { spec: Part4Practice; f: P4ApproveField; values: Values; set: SetMany }) {
  const current = composeText(spec, f.compose, values);
  const st = approveState(spec, f, values);
  const ready = approveReady(f, values, spec);
  const approved = values[f.id] ?? "";
  return (
    <div style={{ padding: 14, borderRadius: 14, border: "2px solid var(--primary)", background: "var(--surface-warm)" }}>
      <div style={labelStyle}>{f.label}</div>
      <div style={{ fontSize: "var(--fs-xs)", fontWeight: 800, color: "var(--ink-3)", marginBottom: 4 }}>現在的版本（可以念出來）</div>
      <div style={{
        padding: "12px 14px", borderRadius: 12, background: "var(--surface)", border: "1px solid var(--line-strong)",
        fontSize: "var(--fs-base)", fontWeight: 700, lineHeight: 1.7, whiteSpace: "pre-wrap", marginBottom: 10,
      }}>
        {current}
      </div>
      {f.hint && <p style={hintStyle}>{f.hint}</p>}
      <div role="status" style={{
        marginBottom: 10, padding: "8px 12px", borderRadius: 10, fontSize: "var(--fs-xs)", fontWeight: 800, lineHeight: 1.6,
        background: st === "approved" ? "#E7F5EC" : "#FFF6DC", color: st === "approved" ? "#1D5E3A" : "#6B4E0B",
      }}>
        {st === "approved" && `✅ 已確認（${values[`${f.id}_at`] ?? ""}）：卡片上就是這一版。`}
        {st === "changed" && "✏️ 確認後又改過了：卡片仍是上次確認的版本，按下面的按鈕才會換。"}
        {st === "notyet" && "⏸ 先不核可：草案留著，隨時可以回來。"}
        {st === "none" && (ready ? "還沒確認。" : "先把上面的欄位寫好，才能確認。")}
      </div>
      {st === "changed" && (
        <div style={{ ...hintStyle, padding: "8px 12px", borderRadius: 10, background: "var(--surface)", border: "1px dashed var(--line-strong)" }}>
          上次確認的版本：{approved}
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <button
          type="button"
          disabled={!ready || st === "approved"}
          onClick={() => {
            const at = new Date().toLocaleString("zh-TW", { timeZone: "Asia/Taipei", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
            set({ [f.id]: current, [`${f.id}_state`]: "approved", [`${f.id}_at`]: at });
          }}
          style={bigBtn(true, !ready || st === "approved")}
        >
          {f.confirmLabel}
        </button>
        {f.notYetLabel && st !== "notyet" && (
          <button
            type="button"
            onClick={() => set({ [f.id]: "", [`${f.id}_state`]: "notyet", [`${f.id}_at`]: "" })}
            style={bigBtn(false)}
          >
            {f.notYetLabel}
          </button>
        )}
      </div>
    </div>
  );
}

function ComposeView({ spec, f, values }: { spec: Part4Practice; f: P4ComposeField; values: Values }) {
  return (
    <div>
      <div style={labelStyle}>{f.label}</div>
      <div style={{
        padding: "12px 14px", borderRadius: 12, background: "var(--surface-warm)", border: "2px solid var(--primary)",
        fontSize: "var(--fs-base)", fontWeight: 700, lineHeight: 1.7,
      }}>
        {composeText(spec, f.compose, values)}
      </div>
    </div>
  );
}

function ImportButton({ f, set }: { f: P4ImportField; set: SetMany }) {
  const toast = useToast();
  return (
    <button
      type="button"
      onClick={() => {
        let got: Values = {};
        try {
          const raw = localStorage.getItem(chapterExtraKey(f.fromChapter));
          const src = raw ? (JSON.parse(raw) as Values) : {};
          for (const [to, from] of Object.entries(f.map)) {
            if (typeof src[from] === "string" && src[from].trim()) got[to] = src[from];
          }
        } catch {
          got = {};
        }
        if (Object.keys(got).length) {
          set(got);
          toast.success("已帶入，可以再改。");
        } else {
          toast.info("這台手機還沒有上一頁的內容，自己寫也可以。");
        }
      }}
      style={bigBtn(false)}
    >
      {f.label}
    </button>
  );
}

function RecordInput({ chapterId, f, values, set }: { chapterId: string; f: P4RecordField; values: Values; set: SetMany }) {
  const toast = useToast();
  const rec = useVoiceRecorder(f.maxSeconds);
  const [kept, setKept] = useState<{ url: string } | null>(null);
  const [keptMissing, setKeptMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const keptUrlRef = useRef<string | null>(null);
  const keptSeconds = Number(values[`${f.id}_kept`] ?? 0);
  const key = audioKey(chapterId, f.id);

  const showKept = (blob: Blob) => {
    if (keptUrlRef.current) URL.revokeObjectURL(keptUrlRef.current);
    const url = URL.createObjectURL(blob);
    keptUrlRef.current = url;
    setKept({ url });
    setKeptMissing(false);
  };

  // 打開頁面時把上次留下的那一份拿回來
  useEffect(() => {
    let cancelled = false;
    audioTx<Blob | undefined>("readonly", (s) => s.get(key) as IDBRequest<Blob | undefined>)
      .then((blob) => {
        if (cancelled) return;
        if (blob) showKept(blob);
        else setKeptMissing(true);
      })
      .catch(() => { if (!cancelled) setKeptMissing(true); });
    return () => {
      cancelled = true;
      if (keptUrlRef.current) URL.revokeObjectURL(keptUrlRef.current);
      keptUrlRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 只在換頁時讀
  }, [key]);

  const startRec = async () => {
    setError(null);
    const err = await rec.start();
    if (err === "unsupported") setError("這個瀏覽器不能在這裡錄音。可以用下面的「延伸」到故事集錄，或改用手機內建的錄音程式。");
    if (err === "permission") setError("沒有麥克風權限。請在瀏覽器的設定裡允許使用麥克風，再按一次。");
  };

  const keepThis = async () => {
    if (!rec.result) return;
    if (keptSeconds > 0 && !confirm("要用這一份換掉之前留下的錄音嗎？")) return;
    const blob = rec.result.blob;
    const secs = Math.max(1, Math.round(rec.result.seconds));
    try {
      await audioTx("readwrite", (s) => s.put(blob, key));
    } catch {
      toast.info("這台手機的瀏覽器沒辦法存錄音（可能是無痕模式）。可以先聽，或到故事集錄。");
      return;
    }
    showKept(blob);
    set({ [`${f.id}_kept`]: String(secs) });
    rec.clear();
    toast.success("已留下這一份錄音（只在這台手機）。");
    trackEvent("chapter_part4_voice_keep", { chapter: chapterId, seconds: secs });
  };

  const removeKept = async () => {
    if (!confirm("確定要刪掉留下的錄音？刪掉就找不回來了。")) return;
    try { await audioTx("readwrite", (s) => s.delete(key)); } catch { /* 沒存成功就當沒有 */ }
    if (keptUrlRef.current) URL.revokeObjectURL(keptUrlRef.current);
    keptUrlRef.current = null;
    setKept(null);
    set({ [`${f.id}_kept`]: "" });
  };

  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  return (
    <div style={{ padding: 14, borderRadius: 14, border: "2px solid var(--primary)", background: "var(--surface-warm)" }}>
      <div style={labelStyle}>{f.label}</div>
      <div style={{ padding: "10px 12px", borderRadius: 10, background: "var(--surface)", border: "1px dashed var(--line-strong)", marginBottom: 12 }}>
        <div style={{ fontSize: "var(--fs-xs)", fontWeight: 800, color: "var(--ink-3)", marginBottom: 4 }}>
          錄之前先看（建議約 {formatSeconds(f.targetSeconds)}，最多 {formatSeconds(f.maxSeconds)}）
        </div>
        <ul style={{ margin: 0, paddingLeft: 20, fontSize: "var(--fs-sm)", lineHeight: 1.7 }}>
          {f.prompts.map((p) => <li key={p}>{p}</li>)}
        </ul>
      </div>

      {rec.recording ? (
        <div>
          <div role="status" aria-live="polite" style={{ fontSize: "var(--fs-lg)", fontWeight: 800, textAlign: "center", marginBottom: 8, color: "#C0392B" }}>
            ● 錄音中 {mmss(rec.seconds)}
            <span style={{ display: "block", fontSize: "var(--fs-xs)", color: "var(--ink-3)", fontWeight: 700 }}>
              {rec.seconds < f.targetSeconds ? `建議再說 ${formatSeconds(f.targetSeconds - rec.seconds)}` : "差不多了，可以停了"}
            </span>
          </div>
          <button type="button" onClick={rec.stop} style={bigBtn(true)}>⏹ 停止錄音</button>
        </div>
      ) : rec.result ? (
        <div>
          <div style={{ fontSize: "var(--fs-sm)", fontWeight: 800, marginBottom: 6 }}>
            剛錄好的這一份（{formatSeconds(rec.result.seconds)}）：先聽一遍
          </div>
          {/* eslint-disable-next-line jsx-a11y/media-has-caption -- 本人自己的錄音 */}
          <audio src={rec.result.url} controls preload="metadata" style={{ width: "100%", marginBottom: 10 }} />
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <button type="button" onClick={keepThis} style={bigBtn(true)}>
              {keptSeconds > 0 ? "✅ 改留這一份" : "✅ 留下這一份"}
            </button>
            <button type="button" onClick={() => { rec.clear(); void startRec(); }} style={bigBtn(false)}>
              🔁 不要這份，重錄{keptSeconds > 0 ? "（之前留下的不會動）" : ""}
            </button>
            <button type="button" onClick={rec.clear} style={{ ...bigBtn(false), border: "2px solid var(--line-strong)", color: "var(--ink-2)" }}>
              取消這一份
            </button>
          </div>
        </div>
      ) : (
        <button type="button" disabled={rec.starting} onClick={() => void startRec()} style={bigBtn(true, rec.starting)}>
          {rec.starting ? "正在打開麥克風…" : keptSeconds > 0 ? "🎙️ 再錄一份（不會蓋掉留下的）" : "🎙️ 開始錄音"}
        </button>
      )}

      {error && (
        <div role="alert" style={{ marginTop: 10, fontSize: "var(--fs-xs)", fontWeight: 700, color: "#8A2A22", lineHeight: 1.6 }}>{error}</div>
      )}

      {keptSeconds > 0 && (
        <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--line-strong)" }}>
          <div style={{ fontSize: "var(--fs-sm)", fontWeight: 800, marginBottom: 6, color: "#1D5E3A" }}>
            ✅ 已留下的錄音（{formatSeconds(keptSeconds)}）
          </div>
          {kept ? (
            // eslint-disable-next-line jsx-a11y/media-has-caption -- 本人自己的錄音
            <audio src={kept.url} controls preload="metadata" style={{ width: "100%", marginBottom: 8 }} />
          ) : keptMissing ? (
            <p style={hintStyle}>這台手機的瀏覽器裡找不到這份錄音了（可能清除過瀏覽資料或換了手機）。可以再錄一份。</p>
          ) : null}
          <button type="button" onClick={removeKept} style={{ ...bigBtn(false), border: "2px solid var(--line-strong)", color: "var(--ink-2)" }}>
            🗑 刪掉留下的錄音
          </button>
        </div>
      )}
    </div>
  );
}

function FieldInput({ spec, f, values, set }: { spec: Part4Practice; f: P4Field; values: Values; set: SetMany }) {
  switch (f.kind) {
    case "text": return <TextInput f={f} values={values} set={set} />;
    case "choice": return <ChoiceInput f={f} values={values} set={set} />;
    case "marks": return <MarksInput f={f} values={values} set={set} />;
    case "checks": return <ChecksInput f={f} values={values} set={set} />;
    case "approve": return <ApproveInput spec={spec} f={f} values={values} set={set} />;
    case "compose": return <ComposeView spec={spec} f={f} values={values} />;
    case "record": return <RecordInput chapterId={spec.chapterId} f={f} values={values} set={set} />;
    case "import": return <ImportButton f={f} set={set} />;
    case "info":
      return (
        <div style={{
          padding: "10px 12px", borderRadius: 10, background: "var(--surface-warm)", border: "1px dashed var(--line-strong)",
          fontSize: "var(--fs-xs)", color: "var(--ink-2)", lineHeight: 1.6, fontWeight: 700,
        }}>
          {f.text}
        </div>
      );
    default: return null;
  }
}

// ── 卡片（畫面預覽＝列印卡）────────────────────

export function Part4CardBody({ spec, values }: { spec: Part4Practice; values: Values }) {
  const rows = part4CardRows(spec, values);
  const toneColor = (t?: string) =>
    t === "red" || t === "yellow" || t === "green" ? MARK_COLORS[t].line : t === "ok" ? "#2E8B57" : t === "pending" ? "#B7871B" : "#333";
  return (
    <div>
      <p style={{ fontSize: 14, fontWeight: 700, margin: "0 0 10px", lineHeight: 1.6 }}>{spec.task}</p>
      {rows.map((r, i) => (
        <div key={`${r.label}-${i}`} style={{ border: "2px solid #333", borderLeft: `8px solid ${toneColor(r.tone)}`, borderRadius: 8, padding: 10, marginTop: 10 }}>
          <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>{r.label}</div>
          {r.scale ? (
            <div>
              <div style={{ display: "grid", gridTemplateColumns: `repeat(${r.scale.total}, 1fr)`, gap: 2, alignItems: "end" }}>
                {r.scale.labels.map((l, idx) => (
                  <div key={l} style={{ textAlign: "center", fontSize: 11, lineHeight: 1.3, fontWeight: idx === r.scale!.index ? 800 : 400 }}>
                    <div aria-hidden style={{
                      width: 16, height: 16, margin: "0 auto 4px", borderRadius: "50%",
                      background: idx === r.scale!.index ? "#C0392B" : "transparent",
                      border: idx === r.scale!.index ? "2px solid #C0392B" : "2px dashed #bbb",
                    }} />
                    {l}
                  </div>
                ))}
              </div>
              <div style={{ fontSize: 13, marginTop: 6 }}>現在的位置：{r.value}（只有一個點，不是分數）</div>
            </div>
          ) : (
            <div style={{ fontSize: 14, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{r.value}</div>
          )}
        </div>
      ))}
      {spec.cardNotes?.map((n) => (
        <p key={n} style={{ fontSize: 12, color: "#555", margin: "8px 0 0", lineHeight: 1.5 }}>※ {n}</p>
      ))}
    </div>
  );
}

/** 列印卡（也用在頁面底部「看看我的卡片」） */
export function Part4PrintCard({
  spec, values, qrCode, reflectPrompt, reflectNote,
}: {
  spec: Part4Practice;
  values: Values;
  qrCode: string;
  reflectPrompt?: string;
  reflectNote: string;
}) {
  const [origin, setOrigin] = useState("");
  useEffect(() => { setOrigin(window.location.origin); }, []);
  return (
    <div style={{ maxWidth: 480, margin: "0 auto" }}>
      <h1 style={{ fontSize: 22, margin: "0 0 8px" }}>{spec.cardTitle} · QR {qrCode}</h1>
      <Part4CardBody spec={spec} values={values} />
      <div style={{ border: "2px solid #333", borderRadius: 8, padding: 10, marginTop: 12 }}>
        <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>回望{reflectPrompt ? `｜${reflectPrompt}` : ""}</div>
        <div style={{ fontSize: 14, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{reflectNote || "＿＿＿＿＿＿＿＿＿＿"}</div>
      </div>
      <p style={{ fontSize: 12, color: "#666", marginTop: 16 }}>掃碼網址：{origin}/smart/chapter/{spec.chapterId}</p>
    </div>
  );
}

// ── 整張練習卡 ──────────────────────────────

export function Part4PracticeCard({
  spec, values, onChange,
}: {
  spec: Part4Practice;
  values: Values;
  onChange: SetMany;
}) {
  const router = useRouter();
  const toast = useToast();
  const done = isPart4Complete(spec, values);
  const missing = part4Missing(spec, values);
  const extensions = part4Extensions(spec, values);

  const fillDemo = () => {
    const hasAny = Object.entries(values).some(([k, v]) => !k.endsWith("_log") && typeof v === "string" && v.trim() !== "");
    if (hasAny && !confirm("要用示例換掉現在寫的內容嗎？（錄音不會動）")) return;
    const patch: Values = {};
    for (const f of spec.fields) {
      if (f.kind === "text" || f.kind === "choice") patch[f.id] = "";
      if (f.kind === "approve") { patch[f.id] = ""; patch[`${f.id}_state`] = ""; patch[`${f.id}_at`] = ""; }
      if (f.kind === "marks") for (const m of f.marks) { patch[`${f.id}_${m.id}`] = ""; patch[`${f.id}_${m.id}_state`] = ""; }
      if (f.kind === "checks") for (const it of f.items) patch[`${f.id}_${it.id}`] = "";
    }
    // 有預設值的文字欄位（例如 1208 的婉拒句）：示例沒寫就不動它
    for (const f of spec.fields) if (f.kind === "text" && f.defaultValue !== undefined) delete patch[f.id];
    Object.assign(patch, spec.demo.values);
    for (const f of spec.fields) {
      if (f.kind === "choice" && f.log && spec.demo.values[f.id]) {
        const opt = f.options.find((o) => o.id === spec.demo.values[f.id]);
        if (opt) patch[`${f.id}_log`] = appendLog({}, f.id, opt.label);
      }
    }
    onChange(patch);
    toast.success("已帶入示例，可以改成您自己的。");
    trackEvent("chapter_part4_demo", { chapter: spec.chapterId });
  };

  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{
        padding: 16, borderRadius: "var(--r-lg)", border: "2px solid var(--primary)",
        background: "linear-gradient(135deg, var(--primary-soft) 0%, #FFF8EE 100%)", marginBottom: 14,
      }}>
        <div style={{ fontSize: "var(--fs-xs)", fontWeight: 800, color: "var(--primary-deep)", marginBottom: 4 }}>
          本頁練習｜{spec.cardTitle}
        </div>
        <div style={{ fontSize: "var(--fs-base)", fontWeight: 800, lineHeight: 1.6 }}>{spec.task}</div>
        <div style={{ fontSize: "var(--fs-xs)", color: "var(--ink-2)", marginTop: 6, lineHeight: 1.5 }}>
          🔒 只存在這台手機，不會自動傳給任何人。
        </div>
        <button type="button" onClick={fillDemo} style={{ ...bigBtn(false), marginTop: 12 }}>
          👀 先用示例試試：{spec.demo.label}
        </button>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {spec.fields.filter((f) => fieldVisible(f, values)).map((f) => (
          <FieldInput key={f.id} spec={spec} f={f} values={values} set={onChange} />
        ))}
      </div>

      <div role="status" style={{
        marginTop: 16, padding: "12px 14px", borderRadius: 12, lineHeight: 1.6,
        background: done ? "#E7F5EC" : "var(--surface-warm)",
        border: `2px solid ${done ? "#2E8B57" : "var(--line-strong)"}`,
        fontSize: "var(--fs-sm)", fontWeight: 800, color: done ? "#1D5E3A" : "var(--ink-2)",
      }}>
        {done ? `✅ ${spec.doneText}` : `還差：${missing.join("、")}（已寫的會自動存在這台手機）`}
      </div>

      <div style={{ marginTop: 14, padding: 14, borderRadius: 14, background: "#fff", color: "#3D2E20", border: "2px solid var(--line-strong)" }}>
        <div style={{ fontSize: "var(--fs-sm)", fontWeight: 800, marginBottom: 4 }}>👀 我的{spec.cardTitle}（現在的樣子）</div>
        <Part4CardBody spec={spec} values={values} />
      </div>

      {extensions.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <div style={{ fontSize: "var(--fs-xs)", fontWeight: 800, color: "var(--ink-3)", marginBottom: 6 }}>延伸（做完卡片之後，想做再做）</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {extensions.map((l) => (
              <button
                key={l.href + l.label}
                type="button"
                onClick={() => {
                  trackEvent("chapter_part4_extend", { chapter: spec.chapterId, href: l.href });
                  router.push(l.href);
                }}
                style={{ ...bigBtn(false), border: "2px solid var(--line-strong)", color: "var(--ink-2)", textAlign: "left" }}
              >
                {l.label} →
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
