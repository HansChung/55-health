"use client";

// ────────────────────────────────────────────────
// 生活羅盤（首頁）：中間是暖暖，周圍是類別（照數量平均排在同一個圓環上，從正上方順時針）
// 點一個就換到那一類的頁面。位置、高度都在 compassLayout 算（單位＝羅盤寬度的 %）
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
          <circle cx={layout.cx} cy={layout.cy} r={COMPASS_RADIUS} fill="var(--surface-warm)" stroke="var(--line-strong)" strokeWidth="1" />
          {spots.map(({ d, x, y }) => (
            <line key={d.key} x1={layout.cx} y1={layout.cy} x2={x} y2={y} stroke={d.color} strokeWidth="1.2" strokeLinecap="round" />
          ))}
        </svg>

        <button
          type="button"
          onClick={() => centerEnabled && onPick("center")}
          disabled={!centerEnabled}
          aria-label={centerEnabled ? "問暖暖" : "暖暖"}
          style={{
            position: "absolute", left: `${layout.cx}%`, top: top(layout.cy), transform: "translate(-50%, -50%)",
            width: `${COMPASS_CENTER_SIZE}%`, aspectRatio: "1 / 1", borderRadius: "50%", padding: 4,
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2,
            background: "var(--surface)", border: "3px solid var(--primary)", boxShadow: "var(--shadow-md)",
            cursor: centerEnabled ? "pointer" : "default", fontFamily: "inherit",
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
            style={{
              position: "absolute", left: `${x}%`, top: top(y), transform: "translate(-50%, -50%)",
              width: `${COMPASS_BUTTON.width}%`, aspectRatio: `${COMPASS_BUTTON.width} / ${COMPASS_BUTTON.height}`, minHeight: 64,
              padding: "4px 2px", borderRadius: 18,
              display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2,
              background: "var(--surface)", border: `3px solid ${d.color}`, boxShadow: "var(--shadow-sm)",
              cursor: "pointer", fontFamily: "inherit", textAlign: "center",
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
