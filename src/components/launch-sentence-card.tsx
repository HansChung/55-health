"use client";

// ────────────────────────────────────────────────
// KU0101 啟航句練習：想起一項曾經學會的科技 → 寫進句子 → 看完成句 → 可以回去改
// 句子只存在這支手機（localStorage），不上傳；回望一下用章節頁原本的欄位
// ────────────────────────────────────────────────

import { useEffect, useState } from "react";
import { trackEvent } from "@/lib/telemetry";
import {
  LAUNCH_EXAMPLES,
  LAUNCH_SKILL_MAX,
  LAUNCH_STORAGE_KEY,
  launchSentence,
  normalizeLaunchSkill,
  readLaunchDraft,
} from "@/lib/launch-sentence";

export function LaunchSentenceCard() {
  const [skill, setSkill] = useState("");
  const [done, setDone] = useState(false);
  const [hint, setHint] = useState("");

  useEffect(() => {
    try {
      const d = readLaunchDraft(localStorage.getItem(LAUNCH_STORAGE_KEY));
      setSkill(d.skill);
      setDone(d.done);
    } catch { /* 不能用 localStorage 也可以做，只是不會記住 */ }
  }, []);

  const save = (next: { skill: string; done: boolean }) => {
    try {
      localStorage.setItem(LAUNCH_STORAGE_KEY, JSON.stringify(next));
    } catch { /* ignore */ }
  };

  const finish = () => {
    const s = normalizeLaunchSkill(skill);
    if (!s) {
      setHint("先寫下一項您曾經學會的科技");
      return;
    }
    setSkill(s);
    setDone(true);
    setHint("");
    save({ skill: s, done: true });
    trackEvent("chapter_launch_sentence", { chapter: "0101" });
  };

  const edit = () => {
    setDone(false);
    save({ skill, done: false });
  };

  const sentence = launchSentence(skill);

  if (done) {
    return (
      <div className="card" style={{ marginBottom: 16, display: "flex", flexDirection: "column", gap: 12, background: "linear-gradient(135deg, #FFF3E2 0%, #FFFFFF 100%)", border: "2px solid var(--primary-soft)" }}>
        <div style={{ fontSize: "var(--fs-sm)", fontWeight: 800, color: "var(--primary-deep)" }}>⛵ 我的啟航句</div>
        <div role="status" style={{ fontSize: "var(--fs-xl)", fontWeight: 900, lineHeight: 1.5, color: "var(--ink-1)", wordBreak: "break-word" }}>{sentence}</div>
        <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", lineHeight: 1.6 }}>這句話只存在這支手機。想換一項科技，按下面改一改。</div>
        <button type="button" className="btn-ghost" onClick={edit} style={{ minHeight: 52 }}>✏️ 回去改一改</button>
      </div>
    );
  }

  return (
    <div className="card" style={{ marginBottom: 16, display: "flex", flexDirection: "column", gap: 12 }}>
      <label htmlFor="launch-skill" style={{ fontSize: "var(--fs-lg)", fontWeight: 800 }}>我曾經學會</label>
      <input
        id="launch-skill"
        value={skill}
        maxLength={LAUNCH_SKILL_MAX + 6}
        placeholder="例如：跟家人視訊"
        autoComplete="off"
        onChange={(e) => { setSkill(e.target.value); setHint(""); }}
        onKeyDown={(e) => { if (e.key === "Enter") finish(); }}
        style={{
          width: "100%", background: "var(--surface)", border: "2px solid var(--line-strong)", borderRadius: "var(--r-md)",
          padding: "14px 16px", fontSize: "var(--fs-lg)", fontWeight: 600, color: "var(--ink-1)", outline: "none", fontFamily: "inherit",
        }}
      />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }} aria-label="想不到的話，點一個例子">
        {LAUNCH_EXAMPLES.map((ex) => (
          <button key={ex} type="button" onClick={() => { setSkill(ex); setHint(""); }} style={{
            minHeight: 44, padding: "6px 14px", borderRadius: "var(--r-pill)", border: "2px solid var(--line-strong)", background: "var(--surface)",
            fontSize: "var(--fs-sm)", fontWeight: 700, color: "var(--ink-1)", cursor: "pointer", fontFamily: "inherit",
          }}>{ex}</button>
        ))}
      </div>
      <div style={{ padding: "14px 16px", borderRadius: "var(--r-md)", background: "var(--bg)", border: "1px dashed var(--line-strong)" }}>
        <div style={{ fontSize: "var(--fs-xs)", fontWeight: 800, color: "var(--ink-3)", marginBottom: 4 }}>預覽</div>
        <div style={{ fontSize: "var(--fs-lg)", fontWeight: 800, lineHeight: 1.5, wordBreak: "break-word" }}>{sentence}</div>
      </div>
      {hint && <div role="alert" style={{ fontSize: "var(--fs-base)", color: "var(--berry)", fontWeight: 700 }}>{hint}</div>}
      <button type="button" className="btn-primary" onClick={finish} style={{ minHeight: 60 }}>⛵ 完成我的啟航句</button>
    </div>
  );
}
