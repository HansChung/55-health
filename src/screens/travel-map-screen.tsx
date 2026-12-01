"use client";

// ────────────────────────────────────────────────
// 旅遊地圖：兩頁
// ・🌏 世界地圖：真的地圖＋圖釘，去過的地方打地名加上去（TravelPinsPanel；全世界都可以標）
// ・台灣縣市：去過的縣市足跡（下面這些）
// 世界地圖要 add-travel-pins.sql：沒跑（GET 503）就不顯示分頁，只有台灣縣市
// ── 台灣縣市 ──
// 22 個縣市排成格子地圖，去過的亮起來；點一個縣市看為什麼亮（哪支影片、哪一團）、自己點「我去過／沒去過」
// 去過＝自己點的＋從出遊影片、研學團找到的（伺服器算好，這裡只顯示）
// 分享：把地圖畫成一張圖（travel-map-image，在手機上畫）。圖在資料一到、每次點完就先畫好：
//   iPhone 的分享選單一定要在按下的當下打開，按了才畫會被擋
// ────────────────────────────────────────────────

import { useEffect, useRef, useState } from "react";
import { SubPage } from "@/components/sub-page";
import { Mascot } from "@/components/mascot";
import { api, ApiError } from "@/lib/api-client";
import { useToast } from "@/hooks/use-toast";
import { trackEvent } from "@/lib/telemetry";
import type { TaiwanCounty } from "@/lib/weather";
import { COUNTY_TOTAL, MAP_COLS, MAP_TILES, travelMapCheer, travelMapShareText, visitedCount, type CountyVisit } from "@/lib/travel-map";
import { mapImageSpec, renderMapImage } from "@/lib/travel-map-image";
import { downloadFile, saveMode, shareFile, type SaveMode } from "@/lib/save-media";
import { TravelPinsPanel } from "@/components/travel-pins-panel";
import type { TravelPin } from "@/lib/travel-pins";

const SOURCE_TEXT = { mark: "你自己點的", video: "從你的出遊影片找到的", tour: "你參加過這裡的研學團" } as const;

/** 「2026-05-01」→「2026 年 5 月」 */
function monthLabel(day: string): string {
  const [y, m] = day.split("-");
  return `${y} 年 ${Number(m)} 月`;
}

export function TravelMapScreen({ onBack, onMakeVideo, name }: {
  onBack: () => void;
  onMakeVideo?: () => void;
  /** 圖上的名字（「美玉的台灣足跡」）；沒有就寫「我的」 */
  name?: string | null;
}) {
  const toast = useToast();
  const [visits, setVisits] = useState<CountyVisit[] | null>(null);
  const [canMark, setCanMark] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<TaiwanCounty | null>(null);
  const [busy, setBusy] = useState(false);
  const detailRef = useRef<HTMLDivElement>(null);
  // 分享用的圖：畫好的檔案＋預覽網址；mode＝這台裝置怎麼給出去（分享選單／下載）
  const [image, setImage] = useState<{ file: File; url: string } | null>(null);
  const [mode, setMode] = useState<SaveMode>("download");
  // 世界地圖的圖釘：undefined＝還在讀；null＝這台伺服器還沒有（沒跑 SQL）或讀不到 → 不顯示世界地圖
  const [pins, setPins] = useState<TravelPin[] | null | undefined>(undefined);
  const [tab, setTab] = useState<"world" | "taiwan">("world");

  useEffect(() => {
    let alive = true;
    api.travelPins()
      .then((r) => { if (alive) setPins(r.pins); })
      .catch(() => { if (alive) { setPins(null); setTab("taiwan"); } });
    return () => { alive = false; };
  }, []);

  useEffect(() => { setMode(saveMode()); }, []);

  useEffect(() => {
    if (!visits) return;
    let alive = true;
    let url: string | null = null;
    renderMapImage(mapImageSpec(visits, name))
      .then((file) => {
        if (!alive) return;
        url = URL.createObjectURL(file);
        setImage({ file, url });
      })
      .catch((e) => {
        console.warn("[travel-map] 圖沒畫出來:", e);
        if (alive) setImage(null);
      });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [visits, name]);

  useEffect(() => {
    let alive = true;
    setFailed(false);
    api.travelMap()
      .then((r) => { if (alive) { setVisits(r.visits); setCanMark(r.canMark); } })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [attempt]);

  // 點了縣市：下面的說明捲進畫面（小螢幕地圖很長，不捲看不到）
  useEffect(() => {
    if (selected) detailRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selected]);

  const byCounty = new Map((visits ?? []).map((v) => [v.county, v]));
  const count = visitedCount(visits ?? []);
  const current = selected ? byCounty.get(selected) ?? null : null;
  const currentLabel = selected ? selected.replace("臺", "台") : "";

  const mark = async (visited: boolean) => {
    if (!selected || busy) return;
    setBusy(true);
    try {
      const r = await api.markTravelMapCounty(selected, visited);
      setVisits(r.visits);
      setCanMark(r.canMark);
      trackEvent("travel_map_mark", { visited });
      toast.success(visited ? `${currentLabel}點亮了 ✨` : `${currentLabel}關掉了`);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "沒存到，請再試一次");
    }
    setBusy(false);
  };

  // App（Android）沒辦法把手機上畫的圖直接存進相簿：能開分享選單就用，不能就下載
  const canShareImage = (file: File) => {
    try {
      return typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
    } catch {
      return false;
    }
  };

  const shareImage = async () => {
    if (!image) return;
    trackEvent("travel_map_share_image", { count, mode });
    try {
      if (mode !== "download" && canShareImage(image.file)) {
        const r = await shareFile(image.file, "我的台灣足跡");
        if (r === "retry") toast.error("沒打開分享，請再按一次");
        return;
      }
      downloadFile(image.file);
      toast.success("圖片下載好了，可以在相簿或「下載」裡找到");
    } catch (e) {
      console.warn("[travel-map] share image failed:", e);
      toast.error("沒分享成功，請再試一次");
    }
  };

  const share = async () => {
    const text = travelMapShareText(visits ?? []);
    trackEvent("travel_map_share", { count });
    try {
      if (navigator.share) {
        await navigator.share({ text });
        return;
      }
      await navigator.clipboard.writeText(text);
      toast.success("複製好了，貼到 LINE 給家人");
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      toast.error("沒分享成功，請再試一次");
    }
  };

  return (
    <SubPage title="旅遊地圖" onBack={onBack} accent="linear-gradient(180deg, #E3EEDD 0%, transparent 100%)">
      {pins && (
        <div role="tablist" aria-label="旅遊地圖" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 14 }}>
          {([["world", "🌏 世界"], ["taiwan", "台灣縣市"]] as const).map(([key, text]) => {
            const on = tab === key;
            return (
              <button key={key} type="button" role="tab" aria-selected={on}
                onClick={() => { setTab(key); trackEvent("travel_map_tab", { tab: key }); }}
                style={{
                  minHeight: 52, padding: "8px 6px", borderRadius: "var(--r-pill)", cursor: "pointer", fontFamily: "inherit",
                  fontSize: "var(--fs-base)", fontWeight: 800, color: "var(--ink-1)", lineHeight: 1.3,
                  border: `2px solid ${on ? "var(--primary)" : "var(--line-strong)"}`, background: on ? "var(--primary-soft)" : "var(--surface)",
                }}>
                {text}
              </button>
            );
          })}
        </div>
      )}

      {pins === undefined ? (
        <div className="card" role="status" style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <Mascot size={48} mood="thinking" />
          <div style={{ fontSize: "var(--fs-lg)", fontWeight: 700 }}>正在打開地圖…</div>
        </div>
      ) : pins && tab === "world" ? (
        <TravelPinsPanel pins={pins} onPins={(update) => setPins((prev) => (prev ? update(prev) : prev))} />
      ) : failed ? (
        <div className="card" style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ fontSize: "var(--fs-lg)", fontWeight: 800 }}>地圖沒有讀到</div>
          <button className="btn-primary" onClick={() => setAttempt((n) => n + 1)}>再試一次</button>
        </div>
      ) : !visits ? (
        <div className="card" role="status" style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <Mascot size={48} mood="thinking" />
          <div style={{ fontSize: "var(--fs-lg)", fontWeight: 700 }}>正在打開地圖…</div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* 進度 */}
          <div className="card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ fontSize: "var(--fs-base)", fontWeight: 700, color: "var(--ink-2)" }}>我走過台灣</div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: "var(--fs-3xl, 40px)", fontWeight: 900, color: "var(--primary-deep)", lineHeight: 1.1 }}>{count}</span>
              <span style={{ fontSize: "var(--fs-lg)", fontWeight: 800 }}>／{COUNTY_TOTAL} 個縣市</span>
            </div>
            <div role="progressbar" aria-valuemin={0} aria-valuemax={COUNTY_TOTAL} aria-valuenow={count} aria-label="走過的縣市"
              style={{ height: 14, borderRadius: 7, background: "var(--line)", overflow: "hidden" }}>
              <div style={{ width: `${(count / COUNTY_TOTAL) * 100}%`, height: "100%", borderRadius: 7, background: "var(--primary)" }} />
            </div>
            <div style={{ fontSize: "var(--fs-base)", color: "var(--ink-2)", lineHeight: 1.5 }}>{travelMapCheer(count)}</div>
          </div>

          {/* 地圖：一格一個縣市，去過的亮起來 */}
          <div>
            <div style={{ fontSize: "var(--fs-base)", fontWeight: 800, marginBottom: 8 }}>👆 點一個縣市看看</div>
            <div style={{ display: "grid", gridTemplateColumns: `repeat(${MAP_COLS}, minmax(0, 1fr))`, gap: 8 }}>
              {MAP_TILES.map((t) => {
                const v = byCounty.get(t.county);
                const on = Boolean(v?.visited);
                const picked = selected === t.county;
                return (
                  <button
                    key={t.county}
                    type="button"
                    aria-pressed={picked}
                    aria-label={`${t.label}${on ? "，去過了" : "，還沒去過"}`}
                    onClick={() => setSelected(t.county)}
                    style={{
                      gridColumn: t.col + 1, gridRow: t.row + 1,
                      minHeight: 58, padding: "4px 2px", borderRadius: 14, cursor: "pointer", fontFamily: "inherit",
                      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 1,
                      fontSize: "min(var(--fs-base), 4.6vw)", fontWeight: 800, lineHeight: 1.2, whiteSpace: "nowrap",
                      color: on ? "#fff" : "var(--ink-2)",
                      background: on ? "var(--primary)" : "var(--surface)",
                      border: on ? "2px solid var(--primary-deep)" : "2px dashed var(--line-strong)",
                      boxShadow: picked ? "0 0 0 4px var(--ink-1)" : on ? "0 3px 0 var(--primary-deep)" : "none",
                    }}
                  >
                    <span aria-hidden="true" style={{ fontSize: "min(var(--fs-sm), 4vw)", lineHeight: 1 }}>{on ? "✓" : "　"}</span>
                    {t.label}
                  </button>
                );
              })}
            </div>
            <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-3)", lineHeight: 1.6, marginTop: 8 }}>
              橘色＝去過了。最左邊一排是離島：馬祖、金門、澎湖。
            </div>
          </div>

          {/* 點到的縣市 */}
          <div ref={detailRef}>
            {current && (
              <div className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                  <div style={{ fontSize: "var(--fs-xl)", fontWeight: 900 }}>{currentLabel}</div>
                  <span style={{
                    padding: "4px 12px", borderRadius: "var(--r-pill)", fontSize: "var(--fs-sm)", fontWeight: 800,
                    background: current.visited ? "var(--primary-soft)" : "var(--line)", color: "var(--ink-1)",
                  }}>{current.visited ? "✓ 去過了" : "還沒去過"}</span>
                </div>
                {current.visited && current.source && (
                  <div style={{ fontSize: "var(--fs-base)", color: "var(--ink-2)" }}>{SOURCE_TEXT[current.source]}</div>
                )}
                {current.items.length > 0 && (
                  <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6 }}>
                    {current.items.map((it, i) => (
                      <li key={i} style={{ fontSize: "var(--fs-base)", lineHeight: 1.5, padding: "8px 12px", borderRadius: "var(--r-md)", background: "var(--bg)", border: "1px solid var(--line)" }}>
                        <span aria-hidden="true">{it.kind === "video" ? "🎬 " : "🚌 "}</span>
                        <b style={{ wordBreak: "break-word" }}>{it.title}</b>
                        {/* 日期自己一行：跟名字擠同一行時，名字會斷在奇怪的地方 */}
                        <div style={{ color: "var(--ink-3)", fontSize: "var(--fs-sm)" }}>{it.kind === "video" ? "出遊影片" : "研學團"}・{monthLabel(it.date)}</div>
                      </li>
                    ))}
                  </ul>
                )}
                {!current.visited && current.items.length > 0 && (
                  <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-3)", lineHeight: 1.6 }}>上面的影片提到這裡，不過你把它關掉了。</div>
                )}
                {canMark ? (
                  current.visited ? (
                    <button className="btn-ghost" disabled={busy} onClick={() => mark(false)}>{busy ? "處理中…" : "我沒去過"}</button>
                  ) : (
                    <button className="btn-primary" disabled={busy} onClick={() => mark(true)}>{busy ? "處理中…" : "✅ 我去過這裡"}</button>
                  )
                ) : (
                  <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-3)", lineHeight: 1.6 }}>現在還不能自己點，過幾天再試。</div>
                )}
              </div>
            )}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ fontSize: "var(--fs-lg)", fontWeight: 800 }}>📤 分享給家人</div>
            {image ? (
              <>
                {/* 先看到傳出去的樣子 */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image.url} alt={`地圖圖片：走過 ${count}／${COUNTY_TOTAL} 個縣市`} style={{
                  width: "100%", maxWidth: 320, alignSelf: "center", borderRadius: 16, border: "1px solid var(--line)", boxShadow: "var(--shadow-sm)", display: "block",
                }} />
                <button className="btn-primary" onClick={shareImage}>
                  {mode === "download" ? "🖼️ 把地圖存成圖片" : "🖼️ 把這張圖傳給家人"}
                </button>
                <button className="btn-ghost" onClick={share}>💬 只傳文字</button>
              </>
            ) : (
              <button className="btn-primary" onClick={share}>💬 傳文字給家人</button>
            )}
            {onMakeVideo && (
              <button className="btn-ghost" onClick={onMakeVideo}>🎬 做一支出遊回憶影片</button>
            )}
            <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-3)", lineHeight: 1.6 }}>
              做出遊回憶影片時寫了地點（例如「日月潭」），那個縣市會自己亮起來。
            </div>
          </div>
        </div>
      )}
    </SubPage>
  );
}
