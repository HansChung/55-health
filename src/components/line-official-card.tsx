"use client";

// ────────────────────────────────────────────────
// 「加入 55+ 的 LINE 好友」卡片：一顆大的綠色按鈕，點了打開 LINE 的加好友畫面
// 用 <a> 不用 window.open：LINE／FB 的內建瀏覽器和 App 裡都比較穩
// dismissible（首頁用）：按過「加好友」或「不用了」就不再出現（這支手機記住）
// ────────────────────────────────────────────────

import { useEffect, useState } from "react";
import { LINE_GREEN, LINE_OFFICIAL_URL } from "@/lib/line-official";
import { trackEvent } from "@/lib/telemetry";

interface LineOfficialCardProps {
  /** 記錄從哪裡點的（profile／deals…） */
  from: string;
  /** 按鈕上面那句話 */
  text?: string;
  /** 首頁用：按過「加好友」或「不用了」就收起來，之後也不再出現 */
  dismissible?: boolean;
}

/** 這支手機按過加好友／不用了（首頁卡片就不再出現） */
const DONE_KEY = "nuannuan_line_official_done";

function markDone() {
  try { localStorage.setItem(DONE_KEY, "1"); } catch { /* 無痕模式：這次收起來就好 */ }
}

export function LineOfficialCard({ from, text = "新功能、活動和好康，55+ 會在 LINE 上告訴你。", dismissible = false }: LineOfficialCardProps) {
  // 可收起的版本先不畫：讀到 localStorage 才知道要不要出現（伺服器那邊沒有 localStorage）
  const [hidden, setHidden] = useState(dismissible);
  useEffect(() => {
    if (!dismissible) return;
    let done = false;
    try { done = localStorage.getItem(DONE_KEY) === "1"; } catch { /* ignore */ }
    setHidden(done);
  }, [dismissible]);

  if (hidden) return null;

  return (
    <div style={{
      background: "var(--surface)", borderRadius: "var(--r-lg)", padding: 16,
      border: `2px solid ${LINE_GREEN}`, boxShadow: "var(--shadow-sm)",
      display: "flex", flexDirection: "column", gap: 12,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div aria-hidden style={{
          width: 44, height: 44, borderRadius: 12, background: LINE_GREEN, color: "#fff",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 13, fontWeight: 900, letterSpacing: "-0.3px", flexShrink: 0,
        }}>
          LINE
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: "var(--fs-base)", fontWeight: 800, color: "var(--ink-1)" }}>加入 55+ 的 LINE 好友</div>
          <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", lineHeight: 1.5, marginTop: 2 }}>{text}</div>
        </div>
      </div>
      <a
        href={LINE_OFFICIAL_URL}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => {
          trackEvent("line_official_click", { from });
          if (dismissible) {
            markDone();
            // 等瀏覽器先打開 LINE 再收起來（馬上拿掉連結，有些瀏覽器會不開）
            setTimeout(() => setHidden(true), 800);
          }
        }}
        style={{
          display: "flex", alignItems: "center", justifyContent: "center",
          minHeight: 56, borderRadius: "var(--r-md)", background: LINE_GREEN, color: "#fff",
          fontSize: "var(--fs-base)", fontWeight: 800, textDecoration: "none",
        }}
      >
        ＋ 加好友
      </a>
      {dismissible && (
        <button
          onClick={() => {
            trackEvent("line_official_dismiss", { from });
            markDone();
            setHidden(true);
          }}
          style={{
            alignSelf: "center", minHeight: 44, padding: "0 16px", background: "transparent", border: "none",
            color: "var(--ink-2)", fontSize: "var(--fs-sm)", fontFamily: "inherit", cursor: "pointer",
          }}
        >
          不用了
        </button>
      )}
    </div>
  );
}
