"use client";

// ────────────────────────────────────────────────
// 名片夾：收起來的別人的名片
// ・清單：照片、名字、在哪裡認識（沒寫就顯示對方的介紹）
// ・打開一張：對方現在的名片（＝對方分享頁的樣子）＋自己的備註＋拿掉
// ・對方停止分享或換了連結：只剩名字和備註，說明原因
// 開著哪一張由外面管（openId），子頁的返回鍵才能先回清單
// ────────────────────────────────────────────────

import { useEffect, useState } from "react";
import { BusinessCardView } from "@/components/business-card-view";
import { DictationButton } from "@/components/dictation-button";
import { api, ApiError } from "@/lib/api-client";
import { useToast } from "@/hooks/use-toast";
import { trackEvent } from "@/lib/telemetry";
import { appendDictation } from "@/lib/dictation";
import { MET_NOTE_MAX, savedCardSubtitle, type SavedCard, type SavedCardDetail } from "@/lib/card-holder";

const note: React.CSSProperties = { fontSize: "var(--fs-sm)", color: "var(--ink-3)", lineHeight: 1.6 };

function Avatar({ url, size }: { url: string | null; size: number }) {
  return (
    <div aria-hidden="true" style={{
      width: size, height: size, flexShrink: 0, borderRadius: "50%", overflow: "hidden", background: "#FBE6D4",
      display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.5,
    }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url ? <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : "🙂"}
    </div>
  );
}

export function CardHolder({
  saved, openId, onOpen, onChange,
}: {
  saved: SavedCard[];
  openId: string | null;
  onOpen: (id: string | null) => void;
  onChange: (next: SavedCard[]) => void;
}) {
  if (openId) {
    return (
      <SavedDetail
        key={openId}
        id={openId}
        onUpdated={(s) => onChange(saved.map((x) => (x.id === s.id ? s : x)))}
        onRemoved={() => { onChange(saved.filter((x) => x.id !== openId)); onOpen(null); }}
        onMissing={() => { onChange(saved.filter((x) => x.id !== openId)); onOpen(null); }}
      />
    );
  }

  if (saved.length === 0) {
    return (
      <div className="card" style={{ textAlign: "center", lineHeight: 1.7, display: "flex", flexDirection: "column", gap: 8, alignItems: "center" }}>
        <div style={{ fontSize: 44 }} aria-hidden="true">📇</div>
        <div style={{ fontSize: "var(--fs-lg)", fontWeight: 800 }}>名片夾還是空的</div>
        <div style={{ fontSize: "var(--fs-base)", color: "var(--ink-2)", textAlign: "left" }}>
          朋友給您看他的暖暖名片時（掃他的 QR，或點他用 LINE 傳來的連結），按名片下面的<b>「收進我的名片夾」</b>，就會出現在這裡。
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ fontSize: "var(--fs-base)", fontWeight: 700, color: "var(--ink-2)" }}>收了 {saved.length} 張名片，點一張打開</div>
      {saved.map((s) => (
        <button key={s.id} type="button" onClick={() => onOpen(s.id)} className="card" style={{
          display: "flex", alignItems: "center", gap: 14, width: "100%", minHeight: 76, padding: "12px 14px", textAlign: "left",
          cursor: "pointer", fontFamily: "inherit", color: "var(--ink-1)", opacity: s.available ? 1 : 0.75,
        }}>
          <Avatar url={s.photo_url} size={56} />
          <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
            <span style={{ fontSize: "var(--fs-lg)", fontWeight: 800, lineHeight: 1.3, wordBreak: "break-word" }}>{s.name}</span>
            <span style={{
              fontSize: "var(--fs-sm)", color: "var(--ink-2)", lineHeight: 1.4,
              display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden",
            }}>{savedCardSubtitle(s)}</span>
          </span>
          <span aria-hidden="true" style={{ fontSize: 26, color: "var(--ink-3)", flexShrink: 0 }}>›</span>
        </button>
      ))}
      <div style={note}>對方停止分享或換了新連結，名片就會看不到，只留下名字和您寫的備註。</div>
    </div>
  );
}

function SavedDetail({
  id, onUpdated, onRemoved, onMissing,
}: {
  id: string;
  onUpdated: (s: SavedCard) => void;
  onRemoved: () => void;
  onMissing: () => void;
}) {
  const toast = useToast();
  const [detail, setDetail] = useState<SavedCardDetail | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [metNote, setMetNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    setFailed(false);
    api.savedCard(id)
      .then((r) => {
        if (!alive) return;
        setDetail(r.saved);
        setMetNote(r.saved.met_note);
      })
      .catch((e) => {
        if (!alive) return;
        // 已經不在名片夾裡（別台手機拿掉了）：回清單
        if (e instanceof ApiError && e.status === 404) onMissing();
        else setFailed(true);
      });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, attempt]);

  if (failed) {
    return (
      <div className="card" style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ fontSize: "var(--fs-lg)", fontWeight: 800 }}>這張名片沒有讀到</div>
        <button className="btn-primary" onClick={() => setAttempt((n) => n + 1)}>再試一次</button>
      </div>
    );
  }
  if (!detail) {
    return <div className="card" role="status" style={{ fontSize: "var(--fs-lg)", fontWeight: 700 }}>正在拿這張名片…</div>;
  }

  const changed = metNote.trim() !== detail.met_note;

  const saveNote = async () => {
    setBusy(true);
    try {
      const r = await api.updateSavedCardNote(id, metNote);
      setDetail((d) => (d ? { ...d, met_note: r.saved.met_note } : d));
      setMetNote(r.saved.met_note);
      onUpdated(r.saved);
      trackEvent("business_card_saved_note");
      toast.success("備註存好了");
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "沒存到，請再試一次");
    }
    setBusy(false);
  };

  const remove = async () => {
    if (!window.confirm(`要把「${detail.name}」從名片夾拿掉嗎？備註也會一起不見。`)) return;
    setBusy(true);
    try {
      await api.deleteSavedCard(id);
      trackEvent("business_card_saved_removed");
      toast.success("拿掉了");
      onRemoved();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "沒拿掉，請再試一次");
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {detail.card ? (
        <BusinessCardView card={detail.card} preview />
      ) : (
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "center", textAlign: "center", lineHeight: 1.7 }}>
          <Avatar url={null} size={72} />
          <div style={{ fontSize: "var(--fs-xl)", fontWeight: 900, wordBreak: "break-word" }}>{detail.name}</div>
          <div style={{ fontSize: "var(--fs-base)", color: "var(--ink-2)", textAlign: "left" }}>
            對方現在沒有公開名片（停止分享了，或換了新的連結）。請他再分享一次給您，再按一次「收進我的名片夾」就會更新。
          </div>
        </div>
      )}

      <div className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <label htmlFor="met-note" style={{ fontSize: "var(--fs-lg)", fontWeight: 800 }}>📍 在哪裡認識的？</label>
        <input
          id="met-note"
          value={metNote}
          maxLength={MET_NOTE_MAX}
          placeholder="例如：社區大學太極拳班"
          autoComplete="off"
          disabled={busy}
          onChange={(e) => setMetNote(e.target.value)}
          style={{
            width: "100%", background: "var(--surface)", border: "2px solid var(--line-strong)", borderRadius: "var(--r-md)",
            padding: "14px 16px", fontSize: "var(--fs-lg)", fontWeight: 600, color: "var(--ink-1)", outline: "none", fontFamily: "inherit",
          }}
        />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <DictationButton where="business_card_note" disabled={busy} onText={(t) => setMetNote((v) => appendDictation(v, t, MET_NOTE_MAX))} />
          <span style={note}>只有您自己看得到</span>
        </div>
        <button className="btn-primary" disabled={busy || !changed} style={{ opacity: busy || !changed ? 0.5 : 1 }} onClick={saveNote}>
          {busy ? "儲存中…" : changed ? "💾 存備註" : "備註存好了"}
        </button>
      </div>

      <button className="btn-ghost" disabled={busy} style={{ fontSize: "var(--fs-sm)" }} onClick={remove}>🗑️ 從名片夾拿掉</button>
    </div>
  );
}
