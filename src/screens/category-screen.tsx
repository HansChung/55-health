"use client";

// ────────────────────────────────────────────────
// 類別頁：首頁羅盤點了一類（家人朋友、健康平安…或中間的問暖暖）就換到這一整頁
// 上面大大的「回首頁」，功能一行一個；東西多的類別把少用的排在「比較少用的」下面
// category="all"＝全部功能：每一類照同樣的順序全部列出來
// 沒給動作的功能（後台關掉）不顯示
// ────────────────────────────────────────────────

import { FeatureRowList } from "@/components/feature-row";
import { Icon } from "@/components/icons";
import { categoryItems, findCategory, MENU_CATEGORIES, type CategoryKey, type MenuActions, type MenuId } from "@/lib/feature-menu";

export type CategoryView = CategoryKey | "all";

const sectionTitle: React.CSSProperties = { fontSize: "var(--fs-lg)", fontWeight: 800, margin: "0 0 12px" };

export function CategoryScreen({
  category,
  actions,
  onOpen,
  onHome,
}: {
  category: CategoryView;
  actions: MenuActions;
  /** 打開一個功能（page.tsx 會順便記錄點了什麼） */
  onOpen: (id: MenuId) => void;
  onHome: () => void;
}) {
  const has = (id: MenuId) => Boolean(actions[id]);
  const picked = category === "all" ? null : findCategory(category);
  const items = picked ? picked.items.filter(has) : [];
  const less = picked ? picked.less.filter(has) : [];

  return (
    <div className="scroll-area" style={{ flex: 1, overflowY: "auto", paddingBottom: 140 }}>
      <div style={{ padding: "8px 24px 0" }}>
        <button
          type="button"
          onClick={onHome}
          className="btn-ghost"
          style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 60, padding: "0 20px 0 12px", fontWeight: 800 }}
        >
          <Icon name="chevronL" size={26} color="var(--ink-1)" stroke={2.5} />
          回首頁
        </button>
      </div>

      {picked ? (
        <>
          <div style={{ padding: "20px 24px 0", display: "flex", alignItems: "center", gap: 14 }}>
            <span
              aria-hidden="true"
              style={{
                flexShrink: 0, width: 64, height: 64, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 34, lineHeight: 1, background: "var(--surface)", border: `3px solid ${picked.color}`,
              }}
            >
              {picked.emoji}
            </span>
            <div style={{ minWidth: 0 }}>
              <h1 style={{ fontSize: "var(--fs-2xl)", fontWeight: 800, margin: 0, lineHeight: 1.2 }}>{picked.label}</h1>
              <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", marginTop: 2, lineHeight: 1.4 }}>{picked.desc}</div>
            </div>
          </div>
          <div aria-hidden="true" style={{ height: 5, borderRadius: 3, background: picked.color, margin: "14px 24px 16px" }} />
          <div style={{ padding: "0 24px" }}>
            {items.length + less.length === 0 ? (
              <div className="card" style={{ border: "1px dashed var(--line-strong)", textAlign: "center", color: "var(--ink-2)" }}>
                這一類現在沒有可以用的功能
              </div>
            ) : (
              <FeatureRowList ids={items} onOpen={onOpen} />
            )}
          </div>
          {less.length > 0 && (
            <section aria-label="比較少用的" style={{ padding: "28px 24px 0" }}>
              <h2 style={{ ...sectionTitle, color: "var(--ink-2)" }}>比較少用的</h2>
              <FeatureRowList ids={less} onOpen={onOpen} />
            </section>
          )}
        </>
      ) : (
        <>
          <div style={{ padding: "20px 24px 0" }}>
            <h1 style={{ fontSize: "var(--fs-2xl)", fontWeight: 800, margin: 0 }}>全部功能</h1>
            <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", marginTop: 4 }}>跟首頁羅盤一樣的分類，點一下就打開</div>
          </div>
          {MENU_CATEGORIES.map((c) => {
            const ids = categoryItems(c).filter(has);
            if (ids.length === 0) return null;
            return (
              <section key={c.key} aria-label={c.label} style={{ padding: "24px 24px 0" }}>
                <h2 style={{ ...sectionTitle, display: "flex", alignItems: "center", gap: 8 }}>
                  <span aria-hidden="true">{c.emoji}</span>{c.label}
                </h2>
                <FeatureRowList ids={ids} onOpen={onOpen} />
              </section>
            );
          })}
        </>
      )}

      {/* 這一類沒有想要的：問暖暖（問暖暖那一類自己就是，不用再放） */}
      {category !== "center" && actions.ask && (
        <div style={{ padding: "32px 24px 0" }}>
          <div style={{ fontSize: "var(--fs-base)", fontWeight: 800, marginBottom: 10 }}>沒有想找的？</div>
          <button type="button" onClick={() => onOpen("ask")} className="btn-primary" style={{ width: "100%", minHeight: 64 }}>
            💬 問暖暖
          </button>
        </div>
      )}
    </div>
  );
}
