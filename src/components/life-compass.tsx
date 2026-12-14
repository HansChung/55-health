"use client";

// ────────────────────────────────────────────────
// 生活羅盤（首頁）：中間是暖暖，周圍是類別（照數量平均排在同一個圓環上，從正上方順時針）
// 點一個就換到那一類的頁面。位置、高度都在 compassLayout 算（單位＝羅盤寬度的 %）
// 每一顆都要「一看就是按鈕」（2026-11-30 業主：白底細框像圖表上的標籤，長輩不知道可以按）：
// 淡色底＋粗框＋下面一道深色的邊（跟 App 裡橘色大按鈕同一種凸起來的樣子），按下去會往下沉（globals.css 的 .compass-btn）。
// 不畫從中間連出去的線——有線就像圖表
// ────────────────────────────────────────────────

import { Mascot } from "@/components/mascot";
import {
  COMPASS_BUTTON,
  COMPASS_CENTER_SIZE,
  COMPASS_RADIUS,
  compassLayout,
  type CategoryKey,
  type MenuCategory,
} from "@/lib/feature-menu";

/** #RRGGBB 往白（或黑）靠 ratio；不是這種寫法（CSS 變數）就回 fallback。不用 color-mix：舊的 Android WebView 沒有 */
function mixHex(hex: string, toward: 0 | 255, ratio: number, fallback: string): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return fallback;
  const ch = m.slice(1).map((h) => Math.round(parseInt(h, 16) * (1 - ratio) + toward * ratio).toString(16).padStart(2, "0"));
  return `#${ch.join("")}`;
}
/** 按鈕的淡色底、下面那道深色的邊 */
const tint = (color: string) => mixHex(color, 255, 0.8, "var(--surface)");
const edge = (color: string) => mixHex(color, 0, 0.28, "var(--primary-deep)");

/** 羅盤最寬幾 px；左右各留 24 */
const COMPASS_MAX = 380;
const COMPASS_GUTTER = 24;
/**
 * 羅盤裡的字：最大就是 max，窄螢幕（320）跟著羅盤寬度縮，四個字才不會被按鈕切掉。
 * 用視窗寬度算羅盤寬度（min／calc 舊手機也支援；容器查詢單位 cqi 在舊的 Android WebView 沒有）
 */
const fit = (ratio: number, max: string) =>
  `min(${max}, calc((min(100vw, ${COMPASS_MAX + COMPASS_GUTTER * 2}px) - ${COMPASS_GUTTER * 2}px) * ${ratio}))`;

export function LifeCompass({
  directions,
  centerEnabled,
  onPick,
}: {
  directions: MenuCategory[];
  centerEnabled: boolean;
  onPick: (key: CategoryKey) => void;
}) {
  const layout = compassLayout(directions.length);
  /** 直的位置：compassLayout 的 y 是寬度的 %，CSS 的 top 要換成高度的 % */
  const top = (y: number) => `${Math.round((y / layout.height) * 10000) / 100}%`;
  const spots = directions.map((d, i) => ({ d, ...layout.spots[i] }));
  return (
    <div style={{ padding: `0 ${COMPASS_GUTTER}px` }}>
      <div style={{ position: "relative", width: "100%", maxWidth: COMPASS_MAX, margin: "0 auto", aspectRatio: `100 / ${layout.height}` }}>
        <svg viewBox={`0 0 100 ${layout.height}`} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
          <circle cx={layout.cx} cy={layout.cy} r={COMPASS_RADIUS} fill="var(--surface-warm)" stroke="var(--line)" strokeWidth="0.8" strokeDasharray="1.2 1.8" />
        </svg>

        <button
          type="button"
          onClick={() => centerEnabled && onPick("center")}
          disabled={!centerEnabled}
          aria-label={centerEnabled ? "問暖暖" : "暖暖"}
          data-tour={centerEnabled ? "ask" : undefined}
          className={centerEnabled ? "compass-btn" : undefined}
          style={{
            position: "absolute", left: `${layout.cx}%`, top: top(layout.cy),
            width: `${COMPASS_CENTER_SIZE}%`, aspectRatio: "1 / 1", borderRadius: "50%", padding: 4,
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2,
            background: "linear-gradient(180deg, #FFFFFF 0%, #FFE9DC 100%)", border: "3px solid var(--primary)",
            cursor: centerEnabled ? "pointer" : "default", fontFamily: "inherit",
            ["--compass-edge" as string]: "var(--primary-deep)",
            ...(centerEnabled ? {} : { transform: "translate(-50%, -50%)", boxShadow: "var(--shadow-sm)" }),
          }}
        >
          <Mascot size={44} mood="happy" />
          <span style={{ fontSize: fit(0.062, "22px"), fontWeight: 800, color: "var(--ink-1)", lineHeight: 1.2, whiteSpace: "nowrap" }}>
            {centerEnabled ? "問暖暖" : "暖暖"}
          </span>
        </button>

        {spots.map(({ d, x, y }) => (
          <button
            key={d.key}
            type="button"
            onClick={() => onPick(d.key)}
            aria-label={`${d.label}：${d.desc}`}
            className="compass-btn"
            style={{
              position: "absolute", left: `${x}%`, top: top(y),
              width: `${COMPASS_BUTTON.width}%`, aspectRatio: `${COMPASS_BUTTON.width} / ${COMPASS_BUTTON.height}`, minHeight: 64,
              padding: "4px 2px", borderRadius: 18,
              display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2,
              background: `linear-gradient(180deg, #FFFFFF 0%, ${tint(d.color)} 100%)`, border: `3px solid ${d.color}`,
              cursor: "pointer", fontFamily: "inherit", textAlign: "center",
              ["--compass-edge" as string]: edge(d.color),
            }}
          >
            <span style={{ fontSize: fit(0.08, "30px"), lineHeight: 1.1 }} aria-hidden="true">{d.emoji}</span>
            <span style={{ fontSize: fit(0.062, "22px"), fontWeight: 800, color: "var(--ink-1)", lineHeight: 1.25, whiteSpace: "nowrap" }}>{d.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
