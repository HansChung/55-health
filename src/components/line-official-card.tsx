"use client";

// ────────────────────────────────────────────────
// 「加入暖暖 LINE 好友」卡片：一顆大的綠色按鈕，點了打開 LINE 的加好友畫面
// 用 <a> 不用 window.open：LINE／FB 的內建瀏覽器和 App 裡都比較穩
// ────────────────────────────────────────────────

import { LINE_GREEN, LINE_OFFICIAL_URL } from "@/lib/line-official";
import { trackEvent } from "@/lib/telemetry";

interface LineOfficialCardProps {
  /** 記錄從哪裡點的（profile／deals…） */
  from: string;
  /** 按鈕上面那句話 */
  text?: string;
}

export function LineOfficialCard({ from, text = "新功能、活動和好康，暖暖會在 LINE 上告訴你。" }: LineOfficialCardProps) {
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
          <div style={{ fontSize: "var(--fs-base)", fontWeight: 800, color: "var(--ink-1)" }}>加入暖暖的 LINE 好友</div>
          <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", lineHeight: 1.5, marginTop: 2 }}>{text}</div>
        </div>
      </div>
      <a
        href={LINE_OFFICIAL_URL}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackEvent("line_official_click", { from })}
        style={{
          display: "flex", alignItems: "center", justifyContent: "center",
          minHeight: 56, borderRadius: "var(--r-md)", background: LINE_GREEN, color: "#fff",
          fontSize: "var(--fs-base)", fontWeight: 800, textDecoration: "none",
        }}
      >
        ＋ 加好友
      </a>
    </div>
  );
}
