"use client";

// 「🗣️ 用說的」：按一下說話，說完自動變成文字
// 有瀏覽器內建辨識就用它；App（Android WebView）、Firefox 改成錄一句 → 伺服器聽寫（都不能錄音才不顯示）

import { useEffect, useRef } from "react";
import { useDictation } from "@/hooks/use-dictation";
import { useToast } from "@/hooks/use-toast";
import { trackEvent } from "@/lib/telemetry";
import { dictationErrorMessage } from "@/lib/dictation";
import { ensureAiConsent } from "@/lib/ai-consent-client";

export function DictationButton({
  onText,
  disabled,
  where,
  compact,
}: {
  /** 聽到的一整句（呼叫端自己接到欄位裡） */
  onText: (text: string) => void;
  disabled?: boolean;
  /** 統計用：留言／口白／遊記 */
  where: string;
  /** 小按鈕（遊記每張照片旁邊） */
  compact?: boolean;
}) {
  const toast = useToast();
  const { supported, mode, listening, transcribing, interim, listen, stop } = useDictation(where);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  if (!supported) return null;

  const toggle = async () => {
    if (transcribing) return;
    if (listening) return stop();
    // 錄音會交給 AI 聽寫：還沒同意過就先問，同意了才開麥克風（內建辨識不經過我們的 AI，不用問）
    if (mode === "record" && !(await ensureAiConsent())) return;
    // 等同意的時候已經離開這一頁：不要在看不到按鈕的地方開麥克風
    if (!mounted.current) return;
    trackEvent("dictation_start", { where, mode });
    listen(
      (text) => {
        onText(text);
        trackEvent("dictation_text", { where, mode, chars: [...text].length });
      },
      (code, message) => {
        // 伺服器有說原因（方案不夠、次數用完、功能關掉）就照它說；否則用代碼對應的話
        const msg = code === "no-speech" || code === "network" ? dictationErrorMessage(code) : message || dictationErrorMessage(code);
        if (code !== "aborted") trackEvent("dictation_error", { where, mode, code });
        if (msg) toast.error(msg);
      }
    );
  };

  return (
    <span style={{ display: "inline-flex", flexDirection: "column", alignItems: "flex-start", gap: 4, minWidth: 0 }}>
      <button
        type="button"
        onClick={() => void toggle()}
        disabled={(disabled && !listening) || transcribing}
        aria-pressed={listening}
        aria-busy={transcribing}
        aria-label={transcribing ? "正在轉成文字" : listening ? "停止聽寫" : "用說的輸入文字"}
        style={{
          padding: compact ? "6px 10px" : "8px 14px",
          minHeight: compact ? 36 : 44,
          borderRadius: 999,
          border: `2px solid ${listening ? "var(--danger, #c0392b)" : "var(--primary)"}`,
          background: listening ? "#FDECEA" : "var(--surface)",
          color: listening ? "var(--danger, #c0392b)" : "var(--primary-deep, var(--ink-1))",
          fontSize: compact ? "var(--fs-xs)" : "var(--fs-sm)",
          fontWeight: 800,
          whiteSpace: "nowrap",
          cursor: "pointer",
          opacity: disabled && !listening ? 0.5 : 1,
        }}
      >
        {transcribing ? "⏳ 轉成文字…" : listening ? "🔴 請說話…" : "🗣️ 用說的"}
      </button>
      {listening && mode === "record" && (
        <span role="status" style={{ fontSize: "var(--fs-xs)", color: "var(--ink-2)", maxWidth: 240 }}>
          說完停一下會自動送出，也可以再按一下
        </span>
      )}
      {listening && interim && (
        <span role="status" style={{ fontSize: "var(--fs-xs)", color: "var(--ink-2)", maxWidth: 240 }}>
          聽到：{interim}
        </span>
      )}
    </span>
  );
}
