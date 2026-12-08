"use client";

// ────────────────────────────────────────────────
// 世界地圖＋圖釘（旅遊地圖用）
// 地圖：MapLibre GL（開放原始碼）＋ OpenFreeMap 的圖磚（OpenStreetMap 資料；免費、不用金鑰）
// 地圖元件很大，所以用到才載入（dynamic import）；舊手機沒有 WebGL 畫不出來時 onFail，外面改成只顯示清單
// 橘色＝存好的地方；藍色＝剛找到、還沒存的（candidate）
// ────────────────────────────────────────────────

import { useEffect, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as MlMap, Marker as MlMarker } from "maplibre-gl";
import { pinsBounds, type TravelPin } from "@/lib/travel-pins";

const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
/** 還沒有圖釘時：看得到台灣和東亞 */
const HOME = { center: [121, 24] as [number, number], zoom: 2.2 };

type Lib = typeof import("maplibre-gl");

const zoomBtn: React.CSSProperties = {
  width: 48, height: 48, borderRadius: 12, border: "2px solid var(--line-strong)", background: "var(--surface)", color: "var(--ink-1)",
  fontSize: 26, fontWeight: 800, lineHeight: 1, cursor: "pointer", fontFamily: "inherit", boxShadow: "var(--shadow-sm)",
};

export function WorldPinMap({
  pins, candidate, focusId, onFail,
}: {
  pins: TravelPin[];
  /** 剛找到、還沒存的地方：地圖飛過去、放一個藍色圖釘 */
  candidate: { lat: number; lng: number; name: string } | null;
  /** 清單上點了哪一個：地圖飛過去 */
  focusId: string | null;
  onFail: () => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const libRef = useRef<Lib | null>(null);
  const markersRef = useRef<MlMarker[]>([]);
  const candidateRef = useRef<MlMarker | null>(null);
  // ready＝地圖建好了，可以放圖釘、移動鏡頭（不用等圖磚）；shown＝第一批圖磚畫好了（拿掉「地圖打開中」）
  // 圖磚慢的時候 load 要等很久，圖釘不能跟著等
  const [ready, setReady] = useState(false);
  const [shown, setShown] = useState(false);
  const failRef = useRef(onFail);
  failRef.current = onFail;

  useEffect(() => {
    let alive = true;
    let map: MlMap | null = null;
    import("maplibre-gl")
      .then((mod) => {
        if (!alive || !boxRef.current) return;
        const lib = ((mod as unknown as { default?: Lib }).default ?? mod) as Lib;
        libRef.current = lib;
        map = new lib.Map({
          container: boxRef.current,
          style: STYLE_URL,
          center: HOME.center,
          zoom: HOME.zoom,
          attributionControl: { compact: true },
          // 兩指轉動、傾斜對長輩只會造成混亂
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
        });
        map.touchZoomRotate.disableRotation();
        mapRef.current = map;
        setReady(true);
        map.once("load", () => { if (alive) setShown(true); });
        // 地圖的樣式（OpenFreeMap）拿不到：MapLibre 不會丟錯，只會發 error 事件 → 改成只顯示清單
        // （樣式拿到之後的錯誤多半是某一塊圖磚沒來，不用整個放棄）
        map.on("error", (ev) => {
          if (!alive || map?.isStyleLoaded()) return;
          console.warn("[travel-map] 地圖樣式沒載入:", ev?.error);
          failRef.current();
        });
        // 圖磚一直沒來（網路慢）也不要永遠蓋著「打開中」：至少圖釘看得到
        setTimeout(() => { if (alive) setShown(true); }, 8000);
      })
      .catch((e) => {
        console.warn("[travel-map] 地圖沒載入:", e);
        if (alive) failRef.current();
      });
    return () => {
      alive = false;
      markersRef.current = [];
      candidateRef.current = null;
      mapRef.current = null;
      map?.remove();
    };
  }, []);

  // 存好的圖釘
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!ready || !map || !lib) return;
    for (const m of markersRef.current) m.remove();
    markersRef.current = pins.map((p) =>
      new lib.Marker({ color: "#E8845A" })
        .setLngLat([p.lng, p.lat])
        .setPopup(new lib.Popup({ offset: 28, closeButton: false }).setText(p.name))
        .addTo(map)
    );
  }, [ready, pins]);

  const showAll = () => {
    const map = mapRef.current;
    if (!map) return;
    const b = pinsBounds(pins);
    if (!b) map.flyTo({ center: HOME.center, zoom: HOME.zoom });
    else if (pins.length === 1) map.flyTo({ center: [pins[0].lng, pins[0].lat], zoom: 5 });
    else map.fitBounds(b, { padding: 60, maxZoom: 7, duration: 800 });
  };

  // 一開始、圖釘數量變了（沒有正在看剛找到的地方）：把全部圖釘放進畫面
  const count = pins.length;
  useEffect(() => {
    if (ready && !candidate) showAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, count]);

  // 剛找到的地方
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!ready || !map || !lib) return;
    candidateRef.current?.remove();
    candidateRef.current = null;
    if (!candidate) return;
    candidateRef.current = new lib.Marker({ color: "#2F6FB5" }).setLngLat([candidate.lng, candidate.lat]).addTo(map);
    map.flyTo({ center: [candidate.lng, candidate.lat], zoom: 9, duration: 1200 });
  }, [ready, candidate]);

  // 清單上點了一個
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !focusId) return;
    const p = pins.find((x) => x.id === focusId);
    if (p) map.flyTo({ center: [p.lng, p.lat], zoom: Math.max(map.getZoom(), 8), duration: 1000 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, focusId]);

  return (
    <div style={{ position: "relative", borderRadius: 16, overflow: "hidden", border: "1px solid var(--line)", background: "#DDE8EE" }}>
      <div ref={boxRef} role="application" aria-label="世界地圖，橘色圖釘是去過的地方" style={{ width: "100%", height: "min(56vh, 420px)", minHeight: 280 }} />
      {!shown && (
        <div role="status" style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "var(--fs-lg)", fontWeight: 700, color: "var(--ink-2)" }}>
          地圖打開中…
        </div>
      )}
      <div style={{ position: "absolute", right: 10, top: 10, display: "flex", flexDirection: "column", gap: 8 }}>
        <button type="button" aria-label="放大" style={zoomBtn} onClick={() => mapRef.current?.zoomIn()}>＋</button>
        <button type="button" aria-label="縮小" style={zoomBtn} onClick={() => mapRef.current?.zoomOut()}>－</button>
        <button type="button" aria-label="看全部去過的地方" style={{ ...zoomBtn, fontSize: 22 }} onClick={showAll}>🌏</button>
      </div>
    </div>
  );
}
