"use client";

// 首頁的 2027 新年賀卡：圖＋賀詞＋「知道了」。規則在 src/lib/new-year-card.ts（到 1/7、iPhone App 不顯示）

import { useEffect, useState } from "react";
import { isIosApp } from "@/lib/native-app";
import { trackEvent } from "@/lib/telemetry";
import {
  NEW_YEAR_CARD_ALT, NEW_YEAR_CARD_DONE_KEY, NEW_YEAR_CARD_IMAGE, NEW_YEAR_CARD_TEXT, newYearCardVisible,
} from "@/lib/new-year-card";

export function NewYearCard() {
  // 先不畫：要讀到這支手機的紀錄和是不是 App 才知道要不要出現（伺服器那邊都不知道）
  const [show, setShow] = useState(false);
  useEffect(() => {
    let dismissed = false;
    try { dismissed = localStorage.getItem(NEW_YEAR_CARD_DONE_KEY) === "1"; } catch { /* ignore */ }
    const visible = newYearCardVisible({ now: Date.now(), iosApp: isIosApp(), dismissed });
    setShow(visible);
    if (visible) trackEvent("new_year_card_shown");
  }, []);

  if (!show) return null;

  return (
    <div style={{ padding: "18px 24px 0" }}>
    <section
      aria-label="新年賀卡"
      style={{
        background: "var(--surface)", borderRadius: "var(--r-lg)", overflow: "hidden",
        border: "1px solid var(--line, rgba(0,0,0,0.08))", boxShadow: "var(--shadow-sm)",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={NEW_YEAR_CARD_IMAGE}
        alt={NEW_YEAR_CARD_ALT}
        width={800}
        height={1000}
        loading="lazy"
        style={{ display: "block", width: "100%", height: "auto", background: "#FBF7EF" }}
      />
      <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
        {NEW_YEAR_CARD_TEXT.map((line) => (
          <p key={line} style={{ margin: 0, fontSize: "var(--fs-base)", lineHeight: 1.7, color: "var(--ink-1)" }}>{line}</p>
        ))}
        <button
          onClick={() => {
            trackEvent("new_year_card_dismiss");
            try { localStorage.setItem(NEW_YEAR_CARD_DONE_KEY, "1"); } catch { /* 無痕模式：這次收起來就好 */ }
            setShow(false);
          }}
          style={{
            alignSelf: "center", minHeight: 48, padding: "0 28px", marginTop: 4, borderRadius: 999,
            border: "2px solid var(--primary)", background: "var(--surface)", color: "var(--primary-deep, var(--ink-1))",
            fontSize: "var(--fs-base)", fontWeight: 800, fontFamily: "inherit", cursor: "pointer",
          }}
        >
          知道了
        </button>
      </div>
    </section>
    </div>
  );
}
