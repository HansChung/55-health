"use client";

import { Icon } from "./icons";
import { Tab } from "@/lib/types";

interface BottomNavProps {
  tab: Tab;
  setTab: (t: Tab) => void;
  onCamera: () => void;
  /** 問暖暖（後台關掉就沒有，這一格改成「全部功能」） */
  onAsk?: () => void;
  onAllFeatures: () => void;
}

// 首頁（生活羅盤）／飲食／拍餐點／問暖暖／我的
// 「問暖暖」不是分頁：按了直接打開問暖暖，找不到功能就用問的
export function BottomNav({ tab, setTab, onCamera, onAsk, onAllFeatures }: BottomNavProps) {
  const items: { id: string; label: string; icon: string; fab?: boolean; tab?: Tab; onClick?: () => void }[] = [
    { id: "home", label: "首頁", icon: "home", tab: "home" },
    { id: "diet", label: "飲食", icon: "bowl", tab: "diet" },
    { id: "camera", label: "拍餐點", icon: "camera", fab: true, onClick: onCamera },
    onAsk
      ? { id: "ask", label: "問暖暖", icon: "chat", onClick: onAsk }
      : { id: "all", label: "全部功能", icon: "keypad", onClick: onAllFeatures },
    { id: "profile", label: "我的", icon: "user", tab: "profile" },
  ];

  return (
    <nav aria-label="主選單" style={{
      position: "absolute", bottom: 0, left: 0, right: 0,
      background: "var(--surface)",
      borderTop: "1px solid var(--line)",
      padding: "8px 8px 24px",
      display: "flex", alignItems: "flex-end", justifyContent: "space-around",
      boxShadow: "0 -4px 20px rgba(75, 50, 30, 0.05)",
      zIndex: 30,
    }}>
      {items.map((t) => {
        const press = () => (t.tab ? setTab(t.tab) : t.onClick?.());
        if (t.fab) {
          return (
            <button key={t.id} onClick={press} aria-label="拍照記錄餐點" data-tour="camera" style={{
              display: "flex", flexDirection: "column", alignItems: "center", gap: 4, minWidth: 68, color: "var(--ink-2)",
            }}>
              <span style={{
                width: 68, height: 68, borderRadius: "50%",
                background: "linear-gradient(135deg, #F4B58E, #E8845A)",
                boxShadow: "0 6px 0 var(--primary-deep), 0 10px 20px rgba(201, 94, 54, 0.3)",
                display: "flex", alignItems: "center", justifyContent: "center",
                marginTop: -30,
                border: "4px solid var(--surface)",
              }}>
                <Icon name="camera" size={32} color="#fff" stroke={2.2} />
              </span>
              <span style={{ fontSize: "var(--fs-xs)", fontWeight: 500, whiteSpace: "nowrap", marginTop: 6 }}>{t.label}</span>
            </button>
          );
        }
        const active = Boolean(t.tab) && tab === t.tab;
        return (
          <button key={t.id} onClick={press} aria-current={active ? "page" : undefined} style={{
            display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
            padding: "8px 4px", minWidth: 60,
            color: active ? "var(--primary-deep)" : "var(--ink-2)",
          }}>
            <Icon name={t.icon} size={28} color={active ? "var(--primary)" : "var(--ink-2)"} stroke={active ? 2.5 : 2} />
            <span style={{
              fontSize: "var(--fs-xs)",
              fontWeight: active ? 700 : 500,
              whiteSpace: "nowrap",
            }}>{t.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
