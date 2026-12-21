"use client";

// ────────────────────────────────────────────────
// 第一次打開的帶路：把首頁真的按鈕一個一個圈起來，旁邊一個對話框講怎麼用。
// 背景整片變暗（圈圈用超大的 box-shadow 挖洞），帶路時按不到後面的東西，只能「下一步」或「跳過」。
// 念出來用瀏覽器的 speechSynthesis（免費）；第一句要等長輩按「好，開始」才念（瀏覽器規定要先按過）。
// 步驟和文字在 lib/first-tour.ts
// ────────────────────────────────────────────────

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Mascot } from "@/components/mascot";
import { trackEvent } from "@/lib/telemetry";
import { canSpeakGuide, speakGuideParagraphs, stopGuideSpeech } from "@/lib/speak-guide";
import {
  SPOT_PAD,
  TOUR_VOICE_KEY,
  placeCard,
  tourSpeech,
  tourStepsFor,
  type Rect,
  type TourStep,
  type TourTarget,
} from "@/lib/first-tour";

const TARGETS: TourTarget[] = ["checkin", "compass", "ask", "camera", "search"];

function targetEl(t: TourTarget): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-tour="${t}"]`);
}

/** 元素和它直接的子元素合起來的範圍（拍餐點的圓鈕用負的 margin 凸出按鈕外面） */
function measure(el: HTMLElement): Rect | null {
  const rects = [el, ...Array.from(el.children)].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
  if (rects.length === 0) return null;
  const top = Math.min(...rects.map((r) => r.top));
  const left = Math.min(...rects.map((r) => r.left));
  const bottom = Math.max(...rects.map((r) => r.bottom));
  const right = Math.max(...rects.map((r) => r.right));
  return { top, left, width: right - left, height: bottom - top };
}

function voiceOn(): boolean {
  try {
    return localStorage.getItem(TOUR_VOICE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function FirstTour({
  hide = [],
  tasks = [],
  onClose,
}: {
  /** 這次不要講的目標（例如這個方案不能用的拍餐點） */
  hide?: TourTarget[];
  tasks?: { label: string; start: () => void }[];
  onClose: (finished: boolean) => void;
}) {
  const [steps, setSteps] = useState<TourStep[] | null>(null);
  const [index, setIndex] = useState(0);
  const [spot, setSpot] = useState<Rect | null>(null);
  const [cardHeight, setCardHeight] = useState(240);
  const [viewport, setViewport] = useState(() => (typeof window === "undefined" ? 800 : window.innerHeight));
  const [speak, setSpeak] = useState(voiceOn);
  const cardRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const step = steps?.[index];

  // 首頁剛畫好（或剛從「我的」切回首頁）要等一下再量
  useEffect(() => {
    const t = window.setTimeout(() => {
      const shown = TARGETS.filter((target) => !hide.includes(target)).filter((target) => {
        const el = targetEl(target);
        return el ? measure(el) !== null : false;
      });
      setSteps(tourStepsFor(shown));
    }, 350);
    return () => window.clearTimeout(t);
    // 只在打開時量一次要走哪幾步
  }, []);

  // 圈圈跟著元素：捲到畫面中間，量位置；捲動、轉向時重量
  useEffect(() => {
    if (!step?.target) {
      setSpot(null);
      return;
    }
    const target = step.target;
    const el = targetEl(target);
    if (!el) {
      setSpot(null);
      return;
    }
    // 每次都重新找：卡片讀到資料後可能整個換掉（例如報平安變成矮版），舊的元素就量不到了
    const current = () => targetEl(target) ?? el;
    // 直接捲到畫面上面（不用 smooth，畫面少晃；globals.css 給 [data-tour] 留了 scroll-margin），對話框放它下面；
    // 拍餐點在固定的底部選單，捲不動，對話框放它上面
    el.scrollIntoView({ block: "start" });
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        setSpot(measure(current()));
      });
    };
    update();
    // 版面可能還在動（卡片剛讀到資料），等一下再直接量一次（不靠 requestAnimationFrame：畫面在背景時它不跑）
    const settle = window.setTimeout(() => setSpot(measure(current())), 300);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [step]);

  useEffect(() => {
    const onResize = () => setViewport(window.innerHeight);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useLayoutEffect(() => {
    if (cardRef.current) setCardHeight(cardRef.current.offsetHeight);
  }, [step, spot]);

  useEffect(() => {
    primaryRef.current?.focus({ preventScroll: true });
    if (step) trackEvent("tour_step", { step: step.id });
  }, [step]);

  useEffect(() => () => stopGuideSpeech(), []);

  // 帶路開著時，後面的畫面按不到、Tab 也跑不過去；關掉後焦點回到原本的地方
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".app-root");
    const before = document.activeElement as HTMLElement | null;
    root?.setAttribute("inert", "");
    return () => {
      root?.removeAttribute("inert");
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  const say = useCallback((s: TourStep | undefined, on = speak) => {
    if (!s || !on) return;
    speakGuideParagraphs([tourSpeech(s)]);
  }, [speak]);

  const close = useCallback((finished: boolean) => {
    stopGuideSpeech();
    trackEvent(finished ? "tour_done" : "tour_skip", { step: step?.id });
    onClose(finished);
  }, [onClose, step]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  if (!steps || !step || typeof document === "undefined") return null;

  const last = index === steps.length - 1;
  const next = () => {
    if (last) return close(true);
    const n = steps[index + 1];
    setIndex(index + 1);
    // 在按鈕的 click 裡念，瀏覽器才肯出聲
    say(n);
  };
  const toggleVoice = () => {
    const on = !speak;
    setSpeak(on);
    try {
      localStorage.setItem(TOUR_VOICE_KEY, on ? "on" : "off");
    } catch { /* 無痕模式 */ }
    if (on && index === 0 && tasks.length) speakGuideParagraphs(["先試一件事", ...tasks.map(t => t.label), "或先自己逛逛"]);
    else if (on) say(step, true);
    else stopGuideSpeech();
  };

  const centered = !spot;
  const place = spot ? placeCard(spot, cardHeight, viewport) : null;
  const choosing = index === 0 && tasks.length > 0;
  const primaryLabel = index === 0 ? (tasks.length ? "帶我看完整教學" : "好，開始") : last ? "知道了" : "下一步";

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="first-tour-title"
      aria-describedby="first-tour-body"
      style={{ position: "fixed", inset: 0, zIndex: 1000 }}
    >
      {/* 變暗的背景：有圈圈時由圈圈的影子蓋住，沒有就整片 */}
      {centered ? (
        <div style={{ position: "absolute", inset: 0, background: "rgba(30, 20, 10, 0.62)" }} />
      ) : (
        <>
          <div style={{ position: "absolute", inset: 0 }} />
          <div
            aria-hidden="true"
            style={{
              position: "fixed",
              top: spot.top - SPOT_PAD,
              left: spot.left - SPOT_PAD,
              width: spot.width + SPOT_PAD * 2,
              height: spot.height + SPOT_PAD * 2,
              borderRadius: 24,
              border: "4px solid #FFD27A",
              boxShadow: "0 0 0 9999px rgba(30, 20, 10, 0.62)",
              pointerEvents: "none",
            }}
          />
        </>
      )}

      <div
        ref={cardRef}
        key={step.id}
        className="fade-up"
        style={{
          // 置中不用 transform：fade-up 動畫的 transform 會把它蓋掉
          position: "fixed",
          left: 14,
          right: 14,
          margin: "0 auto",
          maxWidth: 420,
          top: centered ? Math.max(14, (viewport - cardHeight) / 2) : place?.top ?? 0,
          background: "var(--surface)",
          borderRadius: 24,
          padding: "18px 18px 14px",
          boxShadow: "0 16px 40px rgba(0, 0, 0, 0.25)",
          maxHeight: "calc(100% - 28px)",
          overflowY: "auto",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6 }}>
          {centered && <Mascot size={64} mood={last ? "excited" : "happy"} />}
          <h2 id="first-tour-title" style={{ margin: 0, fontSize: centered ? "var(--fs-xl)" : "var(--fs-lg)", fontWeight: 800, lineHeight: 1.3 }}>
            {index === 0 && tasks.length ? "先試一件事" : step.title}
          </h2>
        </div>
        <p id="first-tour-body" style={{ margin: "0 0 12px", fontSize: choosing ? "var(--fs-base)" : centered ? "var(--fs-lg)" : "var(--fs-base)", lineHeight: 1.55, color: "var(--ink-1)" }}>
          {index === 0 && tasks.length ? "選一個想做的，或先自己逛逛。" : step.body}
        </p>

        {index === 0 && tasks.length > 0 && (
          <div style={{ display: "grid", gap: 10, marginBottom: 12 }}>
            {tasks.map(task => <button key={task.label} className="btn-ghost" style={{
              padding: "10px 8px", fontSize: "var(--fs-base)", minHeight: 56, fontWeight: 800,
              background: "var(--surface-warm)", borderColor: "var(--primary)", borderRadius: 16,
            }} onClick={() => {
              stopGuideSpeech();
              onClose(false);
              task.start();
            }}>{task.label}</button>)}
          </div>
        )}
        <div aria-hidden="true" style={{ display: choosing ? "none" : "flex", justifyContent: "center", gap: 6, marginBottom: 10 }}>
          {steps.map((s, i) => (
            <span key={s.id} style={{
              width: i === index ? 22 : 8, height: 8, borderRadius: 4,
              background: i === index ? "var(--primary)" : "var(--line-strong)",
            }} />
          ))}
        </div>

        <button ref={primaryRef} className={index === 0 && tasks.length ? "btn-ghost" : "btn-primary"} style={{ width: "100%", ...(choosing ? { padding: "8px 4px", fontSize: "var(--fs-sm)" } : {}) }} onClick={next}>
          {primaryLabel}
        </button>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 6, gap: 8 }}>
          {canSpeakGuide() ? (
            <button
              onClick={toggleVoice}
              aria-pressed={speak}
              style={{ minHeight: 48, padding: "0 4px", fontSize: choosing ? "var(--fs-sm)" : "var(--fs-base)", fontWeight: 700, color: "var(--ink-2)" }}
            >
              {choosing ? (speak ? "🔊 語音開" : "🔇 語音關") : speak ? "🔊 念給我聽" : "🔇 不念"}
            </button>
          ) : <span />}
          {!last && (
            <button
              onClick={() => close(false)}
              style={{ minHeight: 48, padding: "0 4px", fontSize: choosing ? "var(--fs-sm)" : "var(--fs-base)", fontWeight: 700, color: "var(--ink-2)", textDecoration: "underline" }}
            >
              {index === 0 ? (tasks.length ? "自己逛逛" : "先不用") : "跳過"}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
