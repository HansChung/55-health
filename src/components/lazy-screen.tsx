"use client";

// ────────────────────────────────────────────────
// 點到才載入的畫面
// 首頁原本一次把 30 幾個畫面的程式都抓下來，手機慢、網路慢的長輩要等很久。
// 現在只抓首頁要用的；其他的點到才抓，首頁出來以後也會趁空檔先抓好（preload）。
// ・還在抓：整頁「打開中…」
// ・抓不到：說明＋「再試一次」；再失敗就「重新整理」（改版後舊檔不見時只有重新整理有用）
// ────────────────────────────────────────────────

import { useEffect, useState, type ComponentType } from "react";
import { onceLoader } from "@/lib/lazy-loader";

export type LazyScreen<P> = ComponentType<P> & { preload: () => Promise<unknown> };

const cover: React.CSSProperties = {
  position: "absolute", inset: 0, zIndex: 45, background: "var(--bg)",
  display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
  gap: 16, padding: 24, textAlign: "center",
};

/** 畫面的關閉方式名字不一樣（子頁 onBack、視窗 onClose、引導 onDone），抓不到時要能回去 */
function closeHandler(props: object): (() => void) | null {
  const p = props as Record<string, unknown>;
  for (const key of ["onBack", "onClose", "onDone"]) {
    const fn = p[key];
    if (typeof fn === "function") return fn as () => void;
  }
  return null;
}

export function lazyScreen<P extends object>(fetcher: () => Promise<ComponentType<P>>): LazyScreen<P> {
  const loader = onceLoader(fetcher);

  function Screen(props: P) {
    const [Loaded, setLoaded] = useState<ComponentType<P> | null>(() => loader.peek());
    const [failures, setFailures] = useState(0);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
      if (Loaded) return;
      let alive = true;
      loader.load().then(
        (C) => { if (alive) setLoaded(() => C); },
        (e) => {
          console.warn("[lazy-screen] 畫面沒載入:", e);
          if (alive) setFailures((n) => n + 1);
        },
      );
      return () => { alive = false; };
    }, [Loaded, attempt]);

    if (Loaded) return <Loaded {...props} />;

    const close = closeHandler(props);
    if (failures > attempt) {
      const again = failures >= 2;
      return (
        <div style={cover} role="alert">
          <div style={{ fontSize: 48 }} aria-hidden="true">📶</div>
          <div style={{ fontSize: "var(--fs-lg)", fontWeight: 800 }}>這一頁沒有打開</div>
          <div style={{ fontSize: "var(--fs-base)", color: "var(--ink-2)", lineHeight: 1.6 }}>
            {again ? "還是打不開。按「重新整理」再試一次" : "可能是網路不太穩，請再試一次"}
          </div>
          <button
            className="btn-primary"
            style={{ width: "100%", maxWidth: 320 }}
            onClick={() => { if (again) window.location.reload(); else setAttempt(failures); }}
          >
            {again ? "重新整理" : "再試一次"}
          </button>
          {close && (
            <button
              onClick={close}
              style={{ background: "none", border: "none", color: "var(--ink-2)", fontSize: "var(--fs-base)", fontWeight: 700, minHeight: 48, cursor: "pointer" }}
            >
              回上一頁
            </button>
          )}
        </div>
      );
    }
    return (
      <div style={cover} role="status" aria-live="polite">
        <div style={{ fontSize: "var(--fs-lg)", fontWeight: 700, color: "var(--ink-2)" }}>打開中…</div>
      </div>
    );
  }

  return Object.assign(Screen, { preload: () => loader.load() });
}
