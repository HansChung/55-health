"use client";

// ────────────────────────────────────────────────
// 祝福卡片：選場合 → 一句大字祝福（可以換一句、用說的）→ 給誰／你是誰 → 放一張照片（可以不放）→ 傳給家人／存成圖片
// 卡片在手機上畫（greeting-card），照片只留在這支手機，不上傳、不存檔、不花算力
// 圖在每次改完就先畫好：iPhone 的分享選單一定要在按下的當下打開，按了才畫會被擋
// ────────────────────────────────────────────────

import { useEffect, useMemo, useRef, useState } from "react";
import { SubPage } from "@/components/sub-page";
import { DictationButton } from "@/components/dictation-button";
import { useToast } from "@/hooks/use-toast";
import { trackEvent } from "@/lib/telemetry";
import { compressImage } from "@/lib/image-utils";
import { appendDictation } from "@/lib/dictation";
import { downloadFile, saveMode, shareFile, type SaveMode } from "@/lib/save-media";
import { GREETING_NAME_MAX, clearGreetingSeed, readGreetingSeed } from "@/lib/greeting-video";
import { CARD_OCCASIONS, CARD_WISH_MAX, cardOccasion, cardSpec, renderCard, type CardOccasion } from "@/lib/greeting-card";

const sectionTitle: React.CSSProperties = {
  display: "block", fontSize: "var(--fs-base)", fontWeight: 800, color: "var(--ink-1)", margin: "22px 0 10px",
};
const inputStyle: React.CSSProperties = {
  width: "100%", padding: "14px 16px", fontSize: "var(--fs-base)", fontFamily: "inherit",
  borderRadius: "var(--r-md)", border: "2px solid var(--line-strong)", background: "var(--surface)",
  color: "var(--ink-1)", boxSizing: "border-box",
};
const chip = (on: boolean): React.CSSProperties => ({
  padding: "8px 6px", minHeight: 52, borderRadius: "var(--r-md)", cursor: "pointer", fontFamily: "inherit",
  background: on ? "var(--primary-soft)" : "var(--surface)", border: `3px solid ${on ? "var(--primary)" : "var(--line)"}`,
  fontSize: "var(--fs-base)", fontWeight: 700, color: "var(--ink-1)", lineHeight: 1.25,
  display: "flex", alignItems: "center", justifyContent: "center", gap: 6, minWidth: 0,
});

/** 能不能用分享選單傳這個檔案 */
function canShareFile(file: File): boolean {
  try {
    return typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

export function GreetingCardScreen({ onBack }: { onBack: () => void }) {
  const toast = useToast();
  const [occasion, setOccasion] = useState<CardOccasion>("birthday");
  // 自己寫的祝福；null＝用場合的預設句（「換一句」輪流）
  const [custom, setCustom] = useState<string | null>(null);
  const [wishIndex, setWishIndex] = useState(0);
  // 從「家人生日」過來：先幫他填好要給誰
  const [to, setTo] = useState(() => readGreetingSeed());
  const [from, setFrom] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [mode, setMode] = useState<SaveMode>("download");
  // 畫好的圖；key＝畫的時候的內容，跟現在不一樣就是還在重畫
  const [image, setImage] = useState<{ key: string; file: File; url: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  // 現在顯示的那張圖的網址
  const lastUrl = useRef<string | null>(null);

  useEffect(() => {
    clearGreetingSeed();
    setMode(saveMode());
  }, []);

  const meta = cardOccasion(occasion);
  const wish = custom ?? meta.wishes[wishIndex % meta.wishes.length];
  const key = useMemo(() => JSON.stringify([occasion, wish, to, from, photo ? photo.length : 0, photo?.slice(-32)]), [occasion, wish, to, from, photo]);

  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => {
      renderCard(cardSpec({ occasion, wish, to, from, hasPhoto: Boolean(photo) }), photo)
        .then((file) => {
          if (!alive) return;
          const made = URL.createObjectURL(file);
          // 舊的那張等新的顯示出來再收掉（更新函式可能晚一點才跑、開發模式會跑兩次，所以不在裡面收）
          const old = lastUrl.current;
          lastUrl.current = made;
          setImage({ key, file, url: made });
          if (old) setTimeout(() => URL.revokeObjectURL(old), 1000);
        })
        .catch((e) => console.warn("[greeting-card] 卡片沒畫出來:", e));
    }, 250);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [key, occasion, wish, to, from, photo]);

  // 離開畫面：最後一張圖的網址也收掉
  useEffect(() => () => { if (lastUrl.current) URL.revokeObjectURL(lastUrl.current); }, []);

  const pickOccasion = (id: CardOccasion) => {
    setOccasion(id);
    setCustom(null);
    setWishIndex(0);
  };

  const nextWish = () => {
    setCustom(null);
    setWishIndex((i) => i + 1);
  };

  const addPhoto = async (file: File) => {
    setPhotoBusy(true);
    try {
      setPhoto(await compressImage(file, { maxSide: 1600, quality: 0.88 }));
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : "照片打不開，換一張試試");
    }
    setPhotoBusy(false);
  };

  const ready = image && image.key === key ? image : null;

  const send = async () => {
    if (!ready) return;
    trackEvent("greeting_card_share", { occasion, photo: Boolean(photo), mode });
    try {
      if (mode !== "download" && canShareFile(ready.file)) {
        const r = await shareFile(ready.file, "祝福卡片");
        if (r === "retry") toast.error("沒打開分享，請再按一次");
        return;
      }
      downloadFile(ready.file);
      toast.success("卡片存好了，可以在相簿或「下載」裡找到，再傳給家人");
    } catch (e) {
      console.warn("[greeting-card] share failed:", e);
      toast.error("沒傳出去，請再試一次");
    }
  };

  // iPhone／手機瀏覽器：下載會進「檔案」不是相簿，所以一樣打開分享選單，選「儲存影像」
  const save = async () => {
    if (!ready) return;
    trackEvent("greeting_card_save", { occasion, photo: Boolean(photo), mode });
    try {
      if (mode === "share" && canShareFile(ready.file)) {
        const r = await shareFile(ready.file, "祝福卡片");
        if (r === "retry") toast.error("沒打開分享，請再按一次");
        return;
      }
      downloadFile(ready.file);
      toast.success("卡片存好了，可以在相簿或「下載」裡找到");
    } catch {
      toast.error("沒存成功，請再試一次");
    }
  };

  return (
    <SubPage title="祝福卡片" onBack={onBack} accent="linear-gradient(180deg, #FDE7DC 0%, transparent 100%)">
      <div style={{ fontSize: "var(--fs-base)", color: "var(--ink-2)", lineHeight: 1.6 }}>
        做一張卡片，用 LINE 傳給家人朋友。不用錢。
      </div>

      <div style={sectionTitle}>① 什麼場合？</div>
      <div role="radiogroup" aria-label="場合" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
        {CARD_OCCASIONS.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={occasion === o.id} onClick={() => pickOccasion(o.id)} style={chip(occasion === o.id)}>
            <span aria-hidden="true">{o.emoji}</span>
            {/* 四個字（早日康復）在 320px＋大字也要一行放得下 */}
            <span style={{ fontSize: "min(var(--fs-base), 6vw)", whiteSpace: "nowrap" }}>{o.label}</span>
          </button>
        ))}
      </div>

      <label htmlFor="card-wish" style={sectionTitle}>② 大字寫什麼？<span style={{ fontWeight: 500, color: "var(--ink-3)", fontSize: "var(--fs-sm)" }}>（最多 {CARD_WISH_MAX} 個字，空一格就換行）</span></label>
      <input
        id="card-wish"
        value={wish}
        maxLength={CARD_WISH_MAX + 4}
        onChange={(e) => setCustom(e.target.value)}
        style={{ ...inputStyle, fontSize: "var(--fs-lg)", fontWeight: 800 }}
      />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 10 }}>
        <button type="button" className="btn-ghost" style={{ flex: "1 1 140px", minHeight: 52 }} onClick={nextWish}>🔄 換一句</button>
        <DictationButton where="greeting_card" onText={(t) => setCustom(appendDictation(custom ?? "", t, CARD_WISH_MAX))} />
      </div>

      <label htmlFor="card-to" style={sectionTitle}>③ 要給誰？<span style={{ fontWeight: 500, color: "var(--ink-3)", fontSize: "var(--fs-sm)" }}>（可以不寫）</span></label>
      <input id="card-to" value={to} maxLength={GREETING_NAME_MAX} onChange={(e) => setTo(e.target.value)} placeholder="例如：小美、乖孫" style={inputStyle} />
      <label htmlFor="card-from" style={{ ...sectionTitle, marginTop: 14 }}>你是誰？<span style={{ fontWeight: 500, color: "var(--ink-3)", fontSize: "var(--fs-sm)" }}>（卡片寫「愛你的 ○○」）</span></label>
      <input id="card-from" value={from} maxLength={GREETING_NAME_MAX} onChange={(e) => setFrom(e.target.value)} placeholder="例如：阿嬤、外公" style={inputStyle} />

      <div style={sectionTitle}>④ 放一張照片<span style={{ fontWeight: 500, color: "var(--ink-3)", fontSize: "var(--fs-sm)" }}>（可以不放）</span></div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void addPhoto(file);
        }}
      />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        <button type="button" className="btn-ghost" style={{ flex: "1 1 160px", minHeight: 56 }} disabled={photoBusy} onClick={() => fileRef.current?.click()}>
          {photoBusy ? "照片處理中…" : photo ? "🖼️ 換一張照片" : "➕ 選照片"}
        </button>
        {photo && (
          <button type="button" className="btn-ghost" style={{ flex: "1 1 120px", minHeight: 56 }} onClick={() => setPhoto(null)}>🗑️ 不放照片</button>
        )}
      </div>

      <div style={sectionTitle}>⑤ 卡片長這樣</div>
      <div style={{ display: "flex", justifyContent: "center" }}>
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image.url} alt={`祝福卡片：${wish}`} style={{
            width: "100%", maxWidth: 340, borderRadius: 16, border: "1px solid var(--line)", boxShadow: "var(--shadow-sm)", display: "block",
            opacity: ready ? 1 : 0.6, transition: "opacity .2s",
          }} />
        ) : (
          <div role="status" className="card" style={{ width: "100%", textAlign: "center", fontSize: "var(--fs-base)", fontWeight: 700 }}>正在畫卡片…</div>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 16, marginBottom: 24 }}>
        <button type="button" className="btn-primary" style={{ minHeight: 60, fontSize: "var(--fs-lg)" }} disabled={!ready} onClick={send}>
          {!ready ? "卡片準備中…" : mode === "download" ? "💾 存成圖片" : "📤 傳給家人"}
        </button>
        {mode !== "download" && (
          <button type="button" className="btn-ghost" style={{ minHeight: 52 }} disabled={!ready} onClick={save}>💾 存成圖片</button>
        )}
        <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-3)", lineHeight: 1.6 }}>
          {mode === "share" ? "會跳出選單：選 LINE 再選家人；要存進相簿就選「儲存影像」。" : "存好後到 LINE 選這張圖傳給家人。照片只用來做卡片，不會上傳。"}
        </div>
      </div>
    </SubPage>
  );
}
