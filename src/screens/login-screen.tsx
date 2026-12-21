"use client";

import { useEffect, useRef, useState } from "react";
import { Mascot } from "@/components/mascot";
import { Icon } from "@/components/icons";
import { createSupabaseBrowser } from "@/lib/supabase/client";
import { useBrand } from "@/hooks/use-brand";
import { browserKind, lineAutoLoginLeavesThisBrowser, lineErrorMessage, lineStartPath } from "@/lib/line-login";
import { inAppBrowser, lineExternalUrl, type InAppBrowser } from "@/lib/in-app-browser";
import { authErrorMessage } from "@/lib/google-login";
import { trackError, trackEvent } from "@/lib/telemetry";
import { useIsIosApp } from "@/lib/native-app";
import { nativeAppleLogin, nativeLineLogin, useHasNativeAuth, type NativeLoginResult } from "@/lib/native-auth";

interface LoginScreenProps {
  onDone: () => void;
}

export function LoginScreen({ onDone }: LoginScreenProps) {
  const supabase = createSupabaseBrowser();
  const brand = useBrand();
  const [step, setStep] = useState<"email" | "otp" | "success">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  // LINE 登入有設定好才顯示按鈕
  const [lineEnabled, setLineEnabled] = useState(false);
  // iPhone App 裡：LINE 用原生的 LINE SDK（跳到 LINE App 再回來），旁邊一定要有「透過 Apple 登入」（App Store 4.8）；
  // 舊版 App 沒有原生登入外掛 → 只留 Email。Google 不准在 App 內嵌的瀏覽器登入，App 裡不顯示
  const iosApp = useIsIosApp();
  const nativeAuth = useHasNativeAuth();
  const [appleEnabled, setAppleEnabled] = useState(false);
  const showApple = iosApp && nativeAuth && appleEnabled;
  const showLine = lineEnabled && (!iosApp || showApple);
  // Google 不准在 App 內建瀏覽器登入（LINE／Facebook／Android App）：LINE 裡改用手機瀏覽器打開，其他的不顯示 Google
  const [inApp, setInApp] = useState<InAppBrowser | null>(null);
  const showGoogle = !iosApp && inApp !== "facebook" && inApp !== "instagram" && inApp !== "webview";
  // 伺服器設好 Google 用戶端：走 nuan55.com 自己的登入流程（Google 同意畫面不再出現 supabase.co 網址）
  const [googleDirect, setGoogleDirect] = useState(false);

  // iPhone 主畫面的暖暖等：LINE 自動登入會跳到別的瀏覽器、接不回來 → 關掉自動登入，先告訴他要輸入 LINE 帳密
  const [lineNoAuto, setLineNoAuto] = useState(false);
  const [retryLine, setRetryLine] = useState(false);
  const lineLeaving = useRef(false);
  const emailField = useRef<HTMLInputElement>(null);
  const recovery = retryLine && !iosApp;

  useEffect(() => {
    const onReturn = (event: PageTransitionEvent) => {
      if (!event.persisted || !lineLeaving.current) return;
      lineLeaving.current = false;
      setLoading(false);
      setRetryLine(true);
    };
    window.addEventListener("pageshow", onReturn);
    return () => window.removeEventListener("pageshow", onReturn);
  }, []);

  useEffect(() => {
    setInApp(inAppBrowser(navigator.userAgent));
    setLineNoAuto(lineAutoLoginLeavesThisBrowser());
    fetch("/api/auth/line", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((d: { configured?: boolean; retry?: boolean }) => {
        if (d.retry) setRetryLine(true);
        setLineEnabled(Boolean(d.configured));
      })
      .catch(() => setLineEnabled(false));
    fetch("/api/auth/apple", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((d: { configured?: boolean }) => setAppleEnabled(Boolean(d.configured)))
      .catch(() => setAppleEnabled(false));
    fetch("/api/auth/google", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((d: { direct?: boolean }) => setGoogleDirect(Boolean(d.direct)))
      .catch(() => setGoogleDirect(false));
    // LINE／Google 登入沒成功轉回來：顯示原因，網址上的代碼拿掉
    const url = new URL(window.location.href);
    const code = url.searchParams.get("line_error");
    const lineErr = lineErrorMessage(code);
    if (code === "other_browser" || code === "expired") setRetryLine(true);
    const authErr = url.searchParams.get("auth_error");
    if (lineErr && code !== "other_browser" && code !== "expired") setError(lineErr);
    else if (authErr) {
      setError(authErrorMessage(authErr) ?? "");
      // 舊的 Supabase 流程失敗：伺服器沒記，這裡記（google_ 開頭的是新流程，伺服器已經記了）
      if (!authErr.startsWith("google_")) {
        trackError("google_login_failed", { reason: authErr.slice(0, 200), browser: browserKind(navigator.userAgent) });
      }
    }
    if (lineErr || authErr) {
      url.searchParams.delete("line_error");
      url.searchParams.delete("auth_error");
      const qs = url.searchParams.toString();
      window.history.replaceState({}, "", url.pathname + (qs ? `?${qs}` : ""));
    }
  }, []);

  // iPhone App 的原生登入：成功 → 伺服器已經把登入 cookie 寫進來，重新載入首頁
  const finishNative = (r: NativeLoginResult) => {
    if (r.ok) {
      window.location.replace("/");
      return;
    }
    setLoading(false);
    if (!r.cancelled) setError(r.message);
  };

  const signInWithLine = () => {
    setError("");
    setLoading(true);
    if (iosApp && nativeAuth) {
      void nativeLineLogin("login").then(finishNative);
      return;
    }
    if (lineLeaving.current) return;
    lineLeaving.current = true;
    window.location.href = lineStartPath("login", "/", recovery || lineAutoLoginLeavesThisBrowser());
  };

  const signInWithApple = () => {
    setError("");
    setLoading(true);
    void nativeAppleLogin("login").then(finishNative);
  };

  const sendOtp = async () => {
    setError("");
    setLoading(true);
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true },
    });
    setLoading(false);
    if (error) setError("傳送失敗：" + error.message);
    else setStep("otp");
  };

  const signInWithGoogle = async () => {
    setError("");
    const browser = browserKind(navigator.userAgent);
    if (inApp === "line") {
      // LINE 內建瀏覽器：Google 會擋（disallowed_useragent），先換到手機的瀏覽器打開暖暖，再按一次 Google
      trackEvent("google_login_external", { browser });
      window.location.href = lineExternalUrl(window.location.href);
      return;
    }
    trackEvent("google_login_start", { browser, direct: googleDirect });
    setLoading(true);
    if (googleDirect) {
      window.location.href = "/api/auth/google/start?next=/";
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: typeof window !== "undefined"
          ? `${window.location.origin}/auth/callback`
          : undefined,
      },
    });
    if (error) {
      setLoading(false);
      setError("Google 登入失敗：" + error.message);
    }
    // 成功會自動跳轉，不用 setLoading(false)
  };

  const verifyOtp = async () => {
    setError("");
    setLoading(true);
    const { error } = await supabase.auth.verifyOtp({
      email,
      token: otp,
      type: "email",
    });
    if (error) {
      // App Store 審查員的專用帳號＋固定驗證碼（審查員收不到信；沒設定時伺服器一律回 404）
      const review = await fetch("/api/auth/review-login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: otp }),
      }).then((r) => r.ok).catch(() => false);
      if (review) {
        window.location.href = "/";
        return;
      }
      setLoading(false);
      setError("驗證碼錯誤，請再試一次");
      return;
    }
    setLoading(false);
    setStep("success");
    setTimeout(onDone, 1500);
  };

  return (
    <div style={{
      position: "absolute", inset: 0, zIndex: 70,
      background: "linear-gradient(180deg, #FFF3DF 0%, var(--bg) 70%)",
      display: "flex", flexDirection: "column", paddingTop: 16,
      // 矮的手機或字放大時，下面的 Email 登入要捲得到
      overflowY: "auto", WebkitOverflowScrolling: "touch",
    }}>
      {step === "email" && (
        <>
          <div style={{
            flex: 1, display: "flex", flexDirection: "column",
            justifyContent: "center", alignItems: "center",
            padding: "32px 32px 0", textAlign: "center",
          }}>
            <Mascot size={recovery ? 66 : 120} mood="happy" />
            <h1 style={{ fontSize: "var(--fs-2xl)", fontWeight: 800, margin: "20px 0 8px" }}>
              {recovery ? "繼續登入" : `歡迎使用${brand.app_name}`}
            </h1>
            <p style={{ fontSize: "var(--fs-base)", color: "var(--ink-2)", margin: 0, lineHeight: 1.5, maxWidth: 320 }}>
              {recovery ? "這次留在網頁登入，不用切換 App。" : "第一次使用會自動建立帳號"}
            </p>

            {error && (
              <div style={{
                marginTop: 20, padding: "12px 16px",
                background: "var(--berry-soft)", borderRadius: 12,
                color: "var(--berry)", fontSize: "var(--fs-sm)",
              }}>{error}</div>
            )}
          </div>

          <div style={{ padding: "24px 24px 32px", display: "flex", flexDirection: "column", gap: 14 }}>
            {/* LINE 登入（長輩多半有 LINE，不用記密碼、不用收驗證碼） */}
            {showLine && (
              <button
                onClick={signInWithLine}
                disabled={loading}
                style={{
                  width: "100%", padding: "18px",
                  background: "#06C755",
                  border: "none",
                  borderRadius: "var(--r-pill)",
                  fontSize: "var(--fs-base)", fontWeight: 800,
                  color: "#fff",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 12,
                  cursor: "pointer", opacity: loading ? 0.5 : 1,
                  boxShadow: "var(--shadow-sm)",
                }}
              >
                <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#fff" d="M12 3C6.48 3 2 6.58 2 11c0 3.95 3.56 7.26 8.37 7.88.33.07.77.22.88.5.1.25.07.65.03.9l-.14.86c-.04.25-.2.99.87.54 1.07-.45 5.77-3.4 7.87-5.82C21.32 14.27 22 12.72 22 11c0-4.42-4.48-8-10-8z" />
                  <path fill="#06C755" d="M7.2 13.2H5.6V8.9h.9v3.5h.7zm1.7 0H8V8.9h.9zm3.9 0h-.8l-1.6-2.3v2.3h-.9V8.9h.8l1.6 2.3V8.9h.9zm3 0h-2.4V8.9h2.4v.8h-1.5v.9h1.5v.8h-1.5v.9h1.5z" />
                </svg>
                {loading ? "登入中…" : recovery ? "改用 LINE 網頁登入" : "用 LINE 登入"}
              </button>
            )}
            {showLine && (lineNoAuto || recovery) && !iosApp && (
              <p style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", textAlign: "center", margin: "-4px 0 0", lineHeight: 1.5 }}>
                LINE 可能會請您輸入帳號和密碼。請只在 LINE 的網頁輸入。
              </p>
            )}
            {recovery && (
              <div style={{ textAlign: "center", lineHeight: 1.6, fontSize: "var(--fs-sm)" }}>
                <button type="button" className="btn-ghost" disabled={loading} style={{ width: "100%", minHeight: 48 }}
                  onClick={() => { emailField.current?.focus(); emailField.current?.scrollIntoView({ block: "center" }); }}>
                  改用 Email 登入
                </button>
                <p style={{ margin: "6px 0 0" }}>以前只用 LINE 的話，請繼續用 LINE，才找得到原本的紀錄。</p>
              </div>
            )}
            {showLine && (
              <p style={{ fontSize: "var(--fs-xs)", color: "var(--ink-3)", textAlign: "center", margin: "-4px 0 0", lineHeight: 1.5 }}>
                用 LINE 登入時，經你同意後會取得 LINE 名稱和大頭貼（有提供 Email 的話也會取得），只用來建立帳號、寄健康報告與安全通知，不會寄廣告。
                <a href="/privacy#line-login" style={{ color: "var(--primary-deep)", marginLeft: 4 }}>隱私權政策</a>
              </p>
            )}

            {/* 透過 Apple 登入（iPhone App；樣子照 Apple 的規定：黑底白字、Apple 標誌，不比其他登入按鈕小） */}
            {showApple && (
              <button
                onClick={signInWithApple}
                disabled={loading}
                style={{
                  width: "100%", padding: "18px",
                  background: "#000",
                  border: "none",
                  borderRadius: "var(--r-pill)",
                  fontSize: "var(--fs-base)", fontWeight: 700,
                  color: "#fff",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 12,
                  cursor: "pointer", opacity: loading ? 0.5 : 1,
                  boxShadow: "var(--shadow-sm)",
                }}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#fff" d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
                </svg>
                {loading ? "登入中…" : "透過 Apple 登入"}
              </button>
            )}

            {/* Google 登入 */}
            {showGoogle && <button
              onClick={signInWithGoogle}
              disabled={loading}
              style={{
                width: "100%", padding: "18px",
                background: "#fff",
                border: "2px solid var(--line-strong)",
                borderRadius: "var(--r-pill)",
                fontSize: "var(--fs-base)", fontWeight: 700,
                color: "var(--ink-1)",
                display: "flex", alignItems: "center", justifyContent: "center", gap: 12,
                cursor: "pointer", opacity: loading ? 0.5 : 1,
                boxShadow: "var(--shadow-sm)",
              }}
            >
              <svg width="24" height="24" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              {loading ? "登入中…" : "用 Google 帳號登入"}
            </button>}
            {showGoogle && inApp === "line" && (
              <p style={{ fontSize: "var(--fs-xs)", color: "var(--ink-3)", textAlign: "center", margin: "-4px 0 0", lineHeight: 1.5 }}>
                在 LINE 裡面不能用 Google 登入：按上面的按鈕，會換到手機的瀏覽器打開暖暖，再按一次「用 Google 帳號登入」就可以。
              </p>
            )}
            {!iosApp && !showGoogle && (
              <p style={{ fontSize: "var(--fs-xs)", color: "var(--ink-3)", textAlign: "center", margin: 0, lineHeight: 1.5 }}>
                想用 Google 帳號登入？請用手機的瀏覽器（Safari 或 Chrome）打開 nuan55.com。
              </p>
            )}

            {/* 分隔線 */}
            {(showGoogle || showLine || showApple) && <div style={{
              display: "flex", alignItems: "center", gap: 12,
              margin: "4px 0", color: "var(--ink-3)", fontSize: "var(--fs-sm)",
            }}>
              <div style={{ flex: 1, height: 1, background: "var(--line)" }} />
              <span>或</span>
              <div style={{ flex: 1, height: 1, background: "var(--line)" }} />
            </div>}

            {/* Email 輸入 */}
            <input
              ref={emailField}
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="輸入您的 Email"
              style={{
                width: "100%", padding: "18px 20px",
                background: "var(--surface)",
                border: "2px solid var(--line-strong)",
                borderRadius: "var(--r-pill)",
                fontSize: "var(--fs-base)", fontWeight: 500,
                color: "var(--ink-1)",
                outline: "none", textAlign: "center",
              }}
            />

            <button
              onClick={sendOtp}
              disabled={loading || !email.includes("@")}
              style={{
                width: "100%", padding: "18px",
                background: "var(--primary)",
                border: "none",
                borderRadius: "var(--r-pill)",
                fontSize: "var(--fs-base)", fontWeight: 700,
                color: "#fff",
                cursor: "pointer",
                opacity: loading || !email.includes("@") ? 0.5 : 1,
                boxShadow: "var(--shadow-sm)",
              }}
            >
              {loading ? "傳送中…" : "用 Email 收驗證碼登入"}
            </button>

            <p style={{
              fontSize: "var(--fs-xs)", color: "var(--ink-3)", textAlign: "center",
              margin: "4px 0 0", lineHeight: 1.5,
            }}>
              我們會寄一組 6 位數驗證碼到您的信箱
            </p>
          </div>
        </>
      )}

      {step === "otp" && (
        <>
          <div style={{ padding: "8px 16px" }}>
            <button onClick={() => setStep("email")} aria-label="返回" style={{
              width: 48, height: 48, borderRadius: "50%",
              background: "var(--surface)", border: "1px solid var(--line)",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <Icon name="chevronL" size={26} color="var(--ink-1)" stroke={2.5} />
            </button>
          </div>

          <div style={{ padding: "12px 24px 0", flex: 1 }}>
            <h1 style={{ fontSize: "var(--fs-2xl)", fontWeight: 800, margin: "0 0 8px" }}>
              輸入驗證碼
            </h1>
            <p style={{ fontSize: "var(--fs-base)", color: "var(--ink-2)", margin: 0 }}>
              剛剛傳到 <strong style={{ color: "var(--ink-1)" }}>{email}</strong> 的驗證碼
            </p>

            <input
              type="text"
              inputMode="numeric"
              maxLength={8}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              placeholder="輸入驗證碼"
              autoFocus
              style={{
                width: "100%",
                marginTop: 36, marginBottom: 28,
                padding: "20px",
                background: "var(--surface)",
                border: "2px solid var(--line-strong)",
                borderRadius: "var(--r-md)",
                textAlign: "center",
                fontSize: "var(--fs-3xl)", fontWeight: 800,
                color: "var(--primary-deep)",
                letterSpacing: "8px",
                outline: "none",
                fontFamily: "ui-monospace, monospace",
              }}
            />

            {error && (
              <div style={{
                padding: "12px 16px", background: "var(--berry-soft)",
                borderRadius: 12, color: "var(--berry)", fontSize: "var(--fs-sm)",
                marginBottom: 16,
              }}>{error}</div>
            )}

            <button
              className="btn-primary"
              style={{ width: "100%", opacity: loading || otp.length < 6 ? 0.5 : 1 }}
              disabled={loading || otp.length < 6}
              onClick={verifyOtp}
            >
              {loading ? "驗證中..." : "確認"}
            </button>

            <div style={{
              marginTop: 20, display: "flex", justifyContent: "center", gap: 6,
              fontSize: "var(--fs-sm)", color: "var(--ink-2)",
            }}>
              沒收到？<button onClick={sendOtp} style={{ color: "var(--primary-deep)", fontWeight: 700 }}>重新傳送</button>
            </div>
            <div style={{ marginTop: 12, textAlign: "center", fontSize: "var(--fs-sm)" }}>
              <a href="/faq#otp" style={{ color: "var(--ink-2)", textDecoration: "underline", display: "inline-block", padding: "10px 12px" }}>一直收不到？看常見問題</a>
            </div>
          </div>
        </>
      )}

      {step === "success" && (
        <div style={{
          flex: 1, display: "flex", flexDirection: "column",
          alignItems: "center", justifyContent: "center", gap: 24,
          padding: 32, textAlign: "center",
        }}>
          <div className="pop"><Mascot size={180} mood="excited" /></div>
          <div className="fade-up">
            <h1 style={{ fontSize: "var(--fs-2xl)", fontWeight: 800, margin: "0 0 12px" }}>
              登入成功！
            </h1>
            <p style={{ fontSize: "var(--fs-lg)", color: "var(--ink-2)", margin: 0 }}>
              很高興認識您
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
