"use client";

// ────────────────────────────────────────────────
// 家人的話（長輩）：家人錄給我的語音留言，30 天內的都在這裡
// 每則可以聽、回愛心、錄一句回去、刪掉。首頁只提醒還沒聽的，這裡全部都看得到
// ────────────────────────────────────────────────

import { useEffect, useState } from "react";
import { SubPage } from "@/components/sub-page";
import { VoicePlayButton, VoiceReplyControls } from "@/components/family-voice";
import { api, ApiError } from "@/lib/api-client";
import { useToast } from "@/hooks/use-toast";
import { trackEvent } from "@/lib/telemetry";
import { FAMILY_VOICE_KEEP_DAYS, mergeNote, noteTimeLabel, type VoiceNote } from "@/lib/family-voice";

export function VoiceNotesScreen({ onBack, onFamilyShare }: { onBack: () => void; onFamilyShare?: () => void }) {
  const toast = useToast();
  const [notes, setNotes] = useState<VoiceNote[] | null>(null);
  const [error, setError] = useState("");
  /** 這次打開聽過的：回覆的按鈕留著 */
  const [opened, setOpened] = useState<Set<string>>(new Set());

  useEffect(() => {
    let alive = true;
    api.listVoiceNotes()
      .then((r) => { if (alive) setNotes(r.notes); })
      .catch((e) => {
        if (!alive) return;
        setError(e instanceof ApiError && e.status === 503 ? "語音留言還在準備中，過幾天再來看看" : "沒讀到，請再試一次");
      });
    return () => { alive = false; };
  }, []);

  const replace = (next: VoiceNote) => setNotes((list) => list?.map((n) => (n.id === next.id ? mergeNote(n, next) : n)) ?? list);

  const heard = (note: VoiceNote) => {
    setOpened((s) => new Set(s).add(note.id));
    if (note.heardAt) return;
    trackEvent("family_voice_heard", { from: "list" });
    api.voiceNoteAction(note.id, "heard").then(({ note: next }) => { if (next) replace(next); }).catch(() => {});
  };

  const remove = async (note: VoiceNote) => {
    if (!window.confirm(`刪掉${note.who}的這則語音留言？刪了就聽不到了。`)) return;
    try {
      await api.deleteVoiceNote(note.id);
      setNotes((list) => list?.filter((n) => n.id !== note.id) ?? list);
      toast.success("刪掉了");
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : "沒刪成功，請再試一次");
    }
  };

  return (
    <SubPage title="家人的話" onBack={onBack}>
      <div style={{ padding: "4px 24px 32px", display: "flex", flexDirection: "column", gap: 14 }}>
        {error ? (
          <div className="card" style={{ padding: 18, fontSize: "var(--fs-base)", fontWeight: 700 }}>{error}</div>
        ) : notes === null ? (
          <div style={{ padding: 18, color: "var(--ink-2)" }}>讀取中…</div>
        ) : notes.length === 0 ? (
          <div className="card" style={{ padding: 22, textAlign: "center" }}>
            <div style={{ fontSize: 44 }} aria-hidden="true">💌</div>
            <div style={{ fontSize: "var(--fs-lg)", fontWeight: 800, margin: "6px 0" }}>家人還沒錄話給你</div>
            <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", lineHeight: 1.6 }}>
              請家人打開暖暖，在「家人狀況」按「錄一句話給你」。錄好了，你的首頁就會出現。
            </div>
            {onFamilyShare && (
              <button type="button" onClick={onFamilyShare} className="btn-ghost" style={{ marginTop: 14, minHeight: 52, width: "100%" }}>
                還沒連結家人？到「家人共享」邀請
              </button>
            )}
          </div>
        ) : (
          <>
            <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)" }}>留言會放 {FAMILY_VOICE_KEEP_DAYS} 天，新的在最上面。</div>
            {notes.map((note) => (
              <article key={note.id} className="card" style={{ padding: 16, border: note.heardAt ? "1px solid var(--line)" : "2px solid #F2B8C2" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
                  <div style={{ fontSize: "var(--fs-base)", fontWeight: 800, overflowWrap: "anywhere" }}>
                    {note.heardAt ? "" : "🆕 "}{note.who}
                  </div>
                  <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", whiteSpace: "nowrap" }}>{noteTimeLabel(note.createdAt)}</div>
                </div>
                {note.audioUrl ? (
                  <VoicePlayButton url={note.audioUrl} seconds={note.seconds} onFirstPlay={() => heard(note)} />
                ) : (
                  <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-3)" }}>這則錄音讀不到了</div>
                )}
                {(opened.has(note.id) || note.heardAt) && (
                  <div style={{ marginTop: 10 }}>
                    <VoiceReplyControls note={note} onChanged={replace} />
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => remove(note)}
                  style={{ marginTop: 8, minHeight: 44, fontSize: "var(--fs-sm)", color: "var(--ink-3)", fontWeight: 700 }}
                >
                  刪掉這則
                </button>
              </article>
            ))}
          </>
        )}
      </div>
    </SubPage>
  );
}
