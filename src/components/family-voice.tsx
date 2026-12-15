"use client";

// ────────────────────────────────────────────────
// 家人每日語音留言的畫面零件
// - FamilyVoiceHomeCard：長輩首頁（羅盤下面），有家人錄的話還沒聽才出現
// - FamilyVoiceRecorder：家人在「家人狀況」每位長輩的卡片裡錄一句話
// - VoicePlayButton／VoiceRecordPanel：大按鈕播放、錄音（長輩、家人共用）
// 規則見 lib/family-voice.ts
// ────────────────────────────────────────────────

import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api-client";
import { useToast } from "@/hooks/use-toast";
import { useVoiceRecorder } from "@/hooks/use-voice-recorder";
import { audioPayload } from "@/lib/direct-upload";
import { trackEvent } from "@/lib/telemetry";
import {
  FAMILY_VOICE_MAX_SECONDS,
  FAMILY_VOICE_MIN_SECONDS,
  FAMILY_VOICE_REPLY_EMOJI,
  familyNoteStatus,
  homeVoiceNotes,
  mergeNote,
  noteTimeLabel,
  secondsLabel,
  type FamilyVoiceView,
  type VoiceNote,
} from "@/lib/family-voice";

const bigButton: React.CSSProperties = {
  width: "100%", minHeight: 56, padding: "12px 16px", borderRadius: 16,
  fontSize: "var(--fs-base)", fontWeight: 800, fontFamily: "inherit", cursor: "pointer",
};

/** 大大的播放鈕：按一下播、再按一下停；第一次播出聲音時叫 onFirstPlay */
export function VoicePlayButton({
  url,
  seconds,
  label = "▶️ 按這裡聽",
  onFirstPlay,
  onLoadError,
  tone = "primary",
}: {
  url: string;
  seconds: number;
  label?: string;
  onFirstPlay?: () => void;
  /** 讀不到錄音（多半是網址過期了）：給的話先換新網址，不顯示錯誤 */
  onLoadError?: () => boolean;
  tone?: "primary" | "soft";
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const firstRef = useRef(false);

  useEffect(() => () => audioRef.current?.pause(), []);

  const toggle = () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      return;
    }
    setFailed(false);
    el.currentTime = el.ended ? 0 : el.currentTime;
    el.play().catch(() => setFailed(true));
  };

  return (
    <div>
      <audio
        ref={audioRef}
        src={url}
        preload="none"
        onPlay={() => setPlaying(true)}
        // 真的開始出聲音才算聽過（play 在還沒載到聲音時就會發；網址過期、沒網路會誤記成聽過）
        onPlaying={() => {
          if (!firstRef.current) {
            firstRef.current = true;
            onFirstPlay?.();
          }
        }}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => {
          setPlaying(false);
          if (!onLoadError?.()) setFailed(true);
        }}
      />
      <button
        type="button"
        onClick={toggle}
        style={{
          ...bigButton,
          border: tone === "primary" ? "none" : "2px solid var(--primary)",
          background: tone === "primary" ? "var(--primary)" : "var(--primary-soft)",
          color: tone === "primary" ? "#fff" : "var(--primary-deep)",
        }}
      >
        {playing ? "⏸ 停一下" : `${label}（${secondsLabel(seconds)}）`}
      </button>
      {failed && (
        <div role="alert" style={{ marginTop: 6, fontSize: "var(--fs-sm)", color: "var(--berry)", fontWeight: 700 }}>
          放不出聲音，請把手機音量開大，或過一下再試
        </div>
      )}
    </div>
  );
}

/** 錄一句話：開始 → 停止 → 先聽一次 → 送出（或重錄） */
export function VoiceRecordPanel({
  startLabel,
  onSend,
  disabled,
}: {
  startLabel: string;
  /** 送出：成功就清掉錄音；丟錯就留著讓他再按一次 */
  onSend: (blob: Blob) => Promise<void>;
  disabled?: boolean;
}) {
  const toast = useToast();
  const recorder = useVoiceRecorder(FAMILY_VOICE_MAX_SECONDS);
  const [busy, setBusy] = useState(false);

  const start = async () => {
    const err = await recorder.start();
    if (err === "unsupported") toast.error("這支手機的瀏覽器不能錄音，請換 Chrome 或 Safari 試試");
    else if (err === "permission") toast.error("要先允許使用麥克風，才能錄音");
  };

  const send = async () => {
    const rec = recorder.result;
    if (!rec || busy) return;
    if (rec.seconds < FAMILY_VOICE_MIN_SECONDS) {
      toast.error("錄音太短了，說完一句話再送出");
      return;
    }
    setBusy(true);
    try {
      await onSend(rec.blob);
      recorder.clear();
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : "沒送出去，請再試一次");
    } finally {
      setBusy(false);
    }
  };

  if (recorder.recording) {
    return (
      <button
        type="button"
        onClick={recorder.stop}
        style={{ ...bigButton, border: "none", background: "var(--berry)", color: "#fff" }}
      >
        ⏹ 說完了，按這裡停（{recorder.seconds} 秒）
      </button>
    );
  }
  if (recorder.result) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", fontWeight: 700 }}>先聽聽看，沒問題就送出</div>
        <audio controls src={recorder.result.url} style={{ width: "100%" }} />
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" onClick={recorder.clear} disabled={busy} className="btn-ghost" style={{ flex: 1, minHeight: 52 }}>
            重錄
          </button>
          <button type="button" onClick={send} disabled={busy} className="btn-primary" style={{ flex: 2, minHeight: 52 }}>
            {busy ? "送出中…" : "送出"}
          </button>
        </div>
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={start}
      disabled={disabled || recorder.starting}
      style={{
        ...bigButton,
        border: "2px solid var(--primary)", background: "var(--primary-soft)", color: "var(--primary-deep)",
        opacity: disabled ? 0.5 : 1,
      }}
    >
      {startLabel}
    </button>
  );
}

/** 長輩聽完之後的回覆：愛心、錄一句回去 */
export function VoiceReplyControls({ note, onChanged }: { note: VoiceNote; onChanged: (note: VoiceNote) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);

  const heart = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const { note: next } = await api.voiceNoteAction(note.id, "heart");
      if (next) onChanged(next);
      trackEvent("family_voice_reply", { kind: "heart" });
      toast.success(`已經告訴${note.who}了`);
    } catch (e) {
      toast.error(e instanceof ApiError && e.message ? e.message : "沒送出去，請再試一次");
    } finally {
      setBusy(false);
    }
  };

  const sendVoice = async (blob: Blob) => {
    const { note: next } = await api.replyVoiceNote(note.id, await audioPayload(blob));
    if (next) onChanged(next);
    setRecording(false);
    trackEvent("family_voice_reply", { kind: "voice" });
    toast.success(`錄好了，${note.who}會收到`);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {note.replyEmoji ? (
        <div style={{ fontSize: "var(--fs-sm)", fontWeight: 800, color: "var(--berry)" }}>{note.replyEmoji} 回過愛心了</div>
      ) : (
        <button
          type="button"
          onClick={heart}
          disabled={busy}
          style={{ ...bigButton, border: "2px solid #F2B8C2", background: "#FFF1F3", color: "var(--berry)" }}
        >
          {FAMILY_VOICE_REPLY_EMOJI} 回一個愛心
        </button>
      )}
      {note.replyAudioUrl ? (
        <div style={{ fontSize: "var(--fs-sm)", fontWeight: 800, color: "var(--ink-2)" }}>🎙️ 已經錄一句回去了</div>
      ) : recording ? (
        <VoiceRecordPanel startLabel="🎙️ 開始錄" onSend={sendVoice} />
      ) : (
        <button
          type="button"
          onClick={() => setRecording(true)}
          style={{ ...bigButton, border: "2px solid var(--line-strong)", background: "var(--surface)", color: "var(--ink-1)" }}
        >
          🎙️ 錄一句話回去
        </button>
      )}
    </div>
  );
}

/**
 * 長輩首頁：家人錄的話還沒聽才出現；聽完留在畫面上讓他回覆
 * 首頁一直掛著（開類別、功能頁時只是藏起來），所以要自己重新讀：
 * refreshKey 變了（登入完成、從功能頁回到首頁）、App 回到前景、錄音網址過期（1 小時）
 */
export function FamilyVoiceHomeCard({ onOpenAll, refreshKey }: { onOpenAll: () => void; refreshKey: string }) {
  const [notes, setNotes] = useState<VoiceNote[]>([]);
  /** 這次打開首頁聽過的（聽完不要馬上消失，讓長輩回覆） */
  const [shownId, setShownId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  /** 換過網址的那一則：再讀不到就真的顯示錯誤，不會一直重讀 */
  const renewedRef = useRef<string | null>(null);

  // 回到首頁、App 回前景：剛聽過的那則不要一直卡在卡片上，換成最新還沒聽的
  useEffect(() => { setShownId(null); }, [refreshKey]);
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      setShownId(null);
      setTick((t) => t + 1);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  useEffect(() => {
    let alive = true;
    api.listVoiceNotes({ retries: 0 })
      .then((r) => { if (alive) setNotes(r.notes); })
      .catch(() => { /* 還沒登入好、沒跑 SQL、沒網路：先不顯示，下次再讀 */ });
    return () => { alive = false; };
  }, [refreshKey, tick]);

  const unheard = homeVoiceNotes(notes);
  const note = notes.find((n) => n.id === shownId) ?? unheard[0];
  if (!note || !note.audioUrl) return null;
  const others = unheard.filter((n) => n.id !== note.id).length;

  const heard = () => {
    setShownId(note.id);
    trackEvent("family_voice_heard", { from: "home" });
    api.voiceNoteAction(note.id, "heard")
      .then(({ note: next }) => { if (next) replace(next); })
      .catch(() => { /* 下次打開再記 */ });
  };
  const replace = (next: VoiceNote) => setNotes((list) => list.map((n) => (n.id === next.id ? mergeNote(n, next) : n)));

  return (
    <div style={{ padding: "20px 24px 0" }}>
      <section
        aria-label="家人的話"
        className="card"
        style={{ padding: 18, background: "linear-gradient(135deg, #FFF1F3 0%, #FFFFFF 100%)", border: "1px solid #F2B8C2" }}
      >
        <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 12 }}>
          <span style={{ fontSize: 40, flexShrink: 0 }} aria-hidden="true">💌</span>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 800, fontSize: "var(--fs-lg)", lineHeight: 1.35, overflowWrap: "anywhere" }}>
              {note.who}錄了一句話給你
            </div>
            <div style={{ color: "var(--ink-2)", fontSize: "var(--fs-sm)" }}>{noteTimeLabel(note.createdAt)}</div>
          </div>
        </div>
        <VoicePlayButton
          url={note.audioUrl}
          seconds={note.seconds}
          onFirstPlay={note.heardAt ? undefined : heard}
          onLoadError={() => {
            if (renewedRef.current === note.id) return false;
            renewedRef.current = note.id;
            setTick((t) => t + 1);
            return true;
          }}
        />
        {shownId === note.id && (
          <div style={{ marginTop: 10 }}>
            <VoiceReplyControls note={note} onChanged={replace} />
          </div>
        )}
        {others > 0 && (
          <button
            type="button"
            onClick={onOpenAll}
            style={{ width: "100%", minHeight: 48, marginTop: 8, fontSize: "var(--fs-sm)", fontWeight: 800, color: "var(--primary-deep)" }}
          >
            還有 {others} 則，點這裡聽
          </button>
        )}
      </section>
    </div>
  );
}

/** 家人那邊：在長輩的卡片裡錄一句話、看長輩聽了沒、聽長輩的回覆 */
export function FamilyVoiceRecorder({ elderId, elderName }: { elderId: string; elderName: string }) {
  const [view, setView] = useState<FamilyVoiceView | null>(null);

  useEffect(() => {
    let alive = true;
    api.familyVoiceNotes(elderId)
      .then((r) => { if (alive) setView(r.voice); })
      .catch(() => { /* 沒跑 SQL、功能關掉：不顯示 */ });
    return () => { alive = false; };
  }, [elderId]);

  if (!view) return null;
  const left = Math.max(0, view.limit - view.today);

  const send = async (blob: Blob) => {
    const { voice } = await api.sendFamilyVoiceNote(elderId, await audioPayload(blob));
    setView(voice);
    trackEvent("family_voice_sent");
  };

  return (
    <div style={{ marginTop: 12, padding: 14, borderRadius: 14, background: "#FFF7F8", border: "1px solid #F2D3D9" }}>
      <div style={{ fontSize: "var(--fs-base)", fontWeight: 800, marginBottom: 4 }}>💌 每天錄一句話給{elderName}</div>
      <div style={{ fontSize: "var(--fs-xs)", color: "var(--ink-2)", lineHeight: 1.5, marginBottom: 10 }}>
        {elderName}打開暖暖，首頁就會出現，按一下就聽得到。
        {left > 0 ? `今天還能錄 ${left} 則。` : "今天錄滿了，明天再錄。"}
      </div>
      <VoiceRecordPanel startLabel={`🎙️ 錄一句話給${elderName}`} onSend={send} disabled={left === 0} />
      {view.notes.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }}>
          {view.notes.slice(0, 3).map((n) => (
            <FamilySentNote key={n.id} note={n} />
          ))}
        </div>
      )}
    </div>
  );
}

function FamilySentNote({ note }: { note: VoiceNote }) {
  return (
    <div style={{ padding: 10, borderRadius: 12, background: "var(--surface)", border: "1px solid var(--line)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", fontSize: "var(--fs-sm)" }}>
        <span style={{ color: "var(--ink-2)" }}>{noteTimeLabel(note.createdAt)}・{secondsLabel(note.seconds)}</span>
        <span style={{ fontWeight: 800, color: note.heardAt ? "#4F7A4E" : "var(--ink-3)" }}>
          {note.heardAt ? "✓ " : ""}{familyNoteStatus(note)}
        </span>
      </div>
      {note.replyEmoji && (
        <div style={{ marginTop: 6, fontSize: "var(--fs-sm)", fontWeight: 800, color: "var(--berry)" }}>
          {note.replyEmoji} {note.who}回了你一個愛心
        </div>
      )}
      {note.replyAudioUrl && note.replySeconds && (
        <div style={{ marginTop: 8 }}>
          <VoicePlayButton url={note.replyAudioUrl} seconds={note.replySeconds} label={`▶️ 聽${note.who}回你的話`} tone="soft" />
        </div>
      )}
    </div>
  );
}
