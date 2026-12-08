"use client";

// 功能一行一個（類別頁、全部功能、找功能的結果共用）：左邊大圖示，右邊名稱和一行說明，整行都能點
import { Icon } from "@/components/icons";
import { MENU_ITEMS, type MenuId } from "@/lib/feature-menu";

export function FeatureRow({ id, onClick }: { id: MenuId; onClick: () => void }) {
  const item = MENU_ITEMS[id];
  return (
    <button
      type="button"
      onClick={onClick}
      className="card"
      style={{
        display: "flex", alignItems: "center", gap: 14, width: "100%", minHeight: 84, padding: "12px 14px",
        textAlign: "left", cursor: "pointer", fontFamily: "inherit", border: "1px solid var(--line)",
      }}
    >
      <span style={{ fontSize: 38, lineHeight: 1.1, flexShrink: 0, width: 48, textAlign: "center" }} aria-hidden="true">{item.emoji}</span>
      <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
        <span style={{ fontSize: "var(--fs-lg)", fontWeight: 800, color: "var(--ink-1)", lineHeight: 1.3 }}>{item.label}</span>
        <span style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", lineHeight: 1.4 }}>{item.desc}</span>
      </span>
      <Icon name="chevronR" size={24} color="var(--ink-3)" />
    </button>
  );
}

export function FeatureRowList({ ids, onOpen }: { ids: MenuId[]; onOpen: (id: MenuId) => void }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {ids.map((id) => <FeatureRow key={id} id={id} onClick={() => onOpen(id)} />)}
    </div>
  );
}
