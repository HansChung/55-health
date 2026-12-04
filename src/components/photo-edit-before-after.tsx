/**
 * 0209 魔法橡皮擦：同一張（示意）照片的修圖前後對照。
 * 圖是自己畫的 SVG，不牽涉任何人的照片版權；左邊圈出要移除的路人，右邊是移除後。
 */

function Scene({ withPasserby, label, tone }: { withPasserby: boolean; label: string; tone: "before" | "after" }) {
  return (
    <figure style={{ margin: 0, flex: "1 1 140px", minWidth: 0 }}>
      <svg
        viewBox="0 0 160 120"
        role="img"
        aria-label={withPasserby ? "修圖前：海邊的孫子，右邊有一位路人" : "修圖後：路人移除了，只剩孫子和海浪"}
        style={{ width: "100%", height: "auto", display: "block", borderRadius: 10, border: "2px solid var(--line)" }}
      >
        {/* 天空、海、沙灘 */}
        <rect x="0" y="0" width="160" height="58" fill="#CFE8F7" />
        <circle cx="128" cy="20" r="9" fill="#FFD36B" />
        <rect x="0" y="58" width="160" height="22" fill="#5BA0C9" />
        <path d="M0 80 Q20 74 40 80 T80 80 T120 80 T160 80 V120 H0 Z" fill="#F3DFB4" />
        <path d="M0 80 Q20 74 40 80 T80 80 T120 80 T160 80" fill="none" stroke="#FFFFFF" strokeWidth="2" />
        {/* 孫子（主角） */}
        <circle cx="62" cy="76" r="7" fill="#F2C29B" />
        <rect x="55" y="83" width="14" height="18" rx="4" fill="#E8845A" />
        <rect x="56" y="100" width="4" height="9" fill="#5A4A3A" />
        <rect x="64" y="100" width="4" height="9" fill="#5A4A3A" />
        <path d="M58 75 Q62 79 66 75" fill="none" stroke="#5A4A3A" strokeWidth="1.2" />
        {withPasserby && (
          <g>
            {/* 路人剪影 */}
            <circle cx="124" cy="70" r="6" fill="#7A7A7A" />
            <rect x="118" y="76" width="12" height="20" rx="3" fill="#7A7A7A" />
            <rect x="119" y="95" width="4" height="12" fill="#6A6A6A" />
            <rect x="125" y="95" width="4" height="12" fill="#6A6A6A" />
            <ellipse cx="124" cy="88" rx="17" ry="25" fill="none" stroke="#D9433B" strokeWidth="2" strokeDasharray="4 3" />
          </g>
        )}
        {!withPasserby && (
          <rect x="106" y="64" width="36" height="46" fill="none" stroke="#2E8B57" strokeWidth="1.5" strokeDasharray="3 3" />
        )}
      </svg>
      <figcaption style={{
        marginTop: 6, fontSize: "var(--fs-xs)", fontWeight: 800, textAlign: "center",
        color: tone === "before" ? "#C45A2A" : "#2E7D4F",
      }}>
        {label}
      </figcaption>
    </figure>
  );
}

export function PhotoEditBeforeAfter() {
  return (
    <div style={{
      marginBottom: 14, padding: 12, borderRadius: 14,
      background: "var(--surface)", border: "2px solid var(--line)",
    }}>
      <div style={{ fontSize: "var(--fs-xs)", fontWeight: 800, color: "var(--ink-2)", marginBottom: 8 }}>
        示意：同一張照片的副本，修圖前後
      </div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <Scene withPasserby label="修圖前（紅圈是要移除的路人）" tone="before" />
        <Scene withPasserby={false} label="修圖後（綠框處放大看邊緣）" tone="after" />
      </div>
      <div style={{ marginTop: 8, fontSize: "var(--fs-xs)", color: "var(--ink-3)", lineHeight: 1.5 }}>
        原檔另外留著沒動；兩張都是副本。手機沒有消除工具也沒關係，看懂這四步就算完成。
      </div>
    </div>
  );
}
