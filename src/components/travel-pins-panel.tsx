"use client";

// ────────────────────────────────────────────────
// 旅遊地圖・世界地圖那一頁：地圖＋「去過哪裡？打地名找」＋去過的地方清單
// 加一個地方：打地名（或用說的）→ 按「找」→ 選一個結果（地圖飛過去、藍色圖釘）→「加上這個地方」
// 不做邊打邊找：地名服務規定不行，長輩打字慢也用不到
// ────────────────────────────────────────────────

import { useEffect, useState } from "react";
import { WorldPinMap } from "@/components/world-pin-map";
import { DictationButton } from "@/components/dictation-button";
import { api, ApiError } from "@/lib/api-client";
import { useToast } from "@/hooks/use-toast";
import { trackEvent } from "@/lib/telemetry";
import { appendDictation } from "@/lib/dictation";
import { PIN_LIMITS, SEARCH_MAX, normalizeSearchQuery, pinsShareText, pinsSummary, type PlaceResult, type TravelPin } from "@/lib/travel-pins";

const inputStyle: React.CSSProperties = {
  width: "100%", background: "var(--surface)", border: "2px solid var(--line-strong)", borderRadius: "var(--r-md)",
  padding: "14px 16px", fontSize: "var(--fs-lg)", fontWeight: 600, color: "var(--ink-1)", outline: "none", fontFamily: "inherit",
};
const note: React.CSSProperties = { fontSize: "var(--fs-sm)", color: "var(--ink-3)", lineHeight: 1.6 };

/** onPins 收「怎麼改」而不是改好的清單：同時加、拿掉好幾個時，每個都套在最新的清單上（不會把剛拿掉的又放回來） */
export function TravelPinsPanel({ pins, onPins }: { pins: TravelPin[]; onPins: (update: (prev: TravelPin[]) => TravelPin[]) => void }) {
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<PlaceResult[] | null>(null);
  const [picked, setPicked] = useState<PlaceResult | null>(null);
  const [pinNote, setPinNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);

  // 選了別的結果：備註清掉
  useEffect(() => { setPinNote(""); }, [picked]);

  const { places, countries } = pinsSummary(pins);

  const search = async () => {
    const q = normalizeSearchQuery(query);
    if (!q) {
      toast.error("請打地名，例如「東京鐵塔」「日月潭」");
      return;
    }
    setSearching(true);
    setPicked(null);
    try {
      const r = await api.searchTravelPlaces(q);
      setResults(r.results);
      trackEvent("travel_map_search", { found: r.results.length });
    } catch (e) {
      setResults(null);
      toast.error(e instanceof ApiError ? e.message : "沒找到，請再試一次");
    }
    setSearching(false);
  };

  const add = async () => {
    if (!picked || saving) return;
    setSaving(true);
    try {
      const { pin } = await api.addTravelPin({ name: picked.name, lat: picked.lat, lng: picked.lng, country: picked.country, note: pinNote });
      onPins((prev) => [pin, ...prev.filter((p) => p.id !== pin.id)]);
      setPicked(null);
      setResults(null);
      setQuery("");
      setFocusId(pin.id);
      trackEvent("travel_map_pin_add");
      toast.success(`「${pin.name}」標好了 📍`);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "沒存到，請再試一次");
    }
    setSaving(false);
  };

  const remove = async (pin: TravelPin) => {
    if (!window.confirm(`要把「${pin.name}」從地圖上拿掉嗎？`)) return;
    setRemoving(pin.id);
    try {
      await api.deleteTravelPin(pin.id);
      onPins((prev) => prev.filter((p) => p.id !== pin.id));
      trackEvent("travel_map_pin_remove");
      toast.success("拿掉了");
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "沒拿掉，請再試一次");
    }
    setRemoving(null);
  };

  const share = async () => {
    const text = pinsShareText(pins);
    trackEvent("travel_map_share", { count: places, world: true });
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
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="card" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <div style={{ fontSize: "var(--fs-base)", fontWeight: 700, color: "var(--ink-2)" }}>我去過</div>
        <div style={{ display: "flex", alignItems: "baseline", columnGap: 14, rowGap: 0, flexWrap: "wrap" }}>
          <span style={{ whiteSpace: "nowrap" }}>
            <span style={{ fontSize: "var(--fs-3xl, 40px)", fontWeight: 900, color: "var(--primary-deep)", lineHeight: 1.1 }}>{places}</span>
            <span style={{ fontSize: "var(--fs-lg)", fontWeight: 800 }}> 個地方</span>
          </span>
          {countries > 0 && (
            <span style={{ whiteSpace: "nowrap" }}>
              <span style={{ fontSize: "var(--fs-2xl, 30px)", fontWeight: 900, color: "var(--primary-deep)", lineHeight: 1.1 }}>{countries}</span>
              <span style={{ fontSize: "var(--fs-lg)", fontWeight: 800 }}> 個國家</span>
            </span>
          )}
        </div>
        <div style={{ fontSize: "var(--fs-base)", color: "var(--ink-2)", lineHeight: 1.5 }}>
          {places === 0 ? "在下面打一個去過的地方，把它標上地圖" : "橘色圖釘是去過的地方，點圖釘看名字"}
        </div>
      </div>

      {mapFailed ? (
        <div className="card" style={{ ...note, fontSize: "var(--fs-base)" }}>這支手機畫不出地圖，不過下面一樣可以把去過的地方記下來。</div>
      ) : (
        <WorldPinMap pins={pins} candidate={picked} focusId={focusId} onFail={() => setMapFailed(true)} />
      )}

      {/* 加一個地方 */}
      <div className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <label htmlFor="pin-search" style={{ fontSize: "var(--fs-lg)", fontWeight: 800 }}>📍 去過哪裡？打地名找</label>
        <input
          id="pin-search"
          value={query}
          maxLength={SEARCH_MAX}
          placeholder="例如：東京鐵塔、巴黎、日月潭"
          autoComplete="off"
          enterKeyHint="search"
          disabled={searching}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") void search(); }}
          style={inputStyle}
        />
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <DictationButton where="travel_map" disabled={searching} onText={(t) => setQuery((v) => appendDictation(v, t, SEARCH_MAX).replace(/[，。]/g, " "))} />
          <button className="btn-primary" style={{ flex: "1 1 140px" }} disabled={searching} onClick={search}>{searching ? "找找看…" : "🔎 找"}</button>
        </div>

        {results && results.length === 0 && (
          <div style={{ fontSize: "var(--fs-base)", color: "var(--ink-2)", lineHeight: 1.6 }}>
            沒找到這個地方。換個寫法試試看：寫城市或有名的景點（例如把「阿嬤家附近的公園」改成「台南公園」）。
          </div>
        )}
        {results && results.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ fontSize: "var(--fs-base)", fontWeight: 700, color: "var(--ink-2)" }}>是哪一個？點一下</div>
            {results.map((r, i) => {
              const on = picked === r;
              return (
                <button key={`${r.lat},${r.lng},${i}`} type="button" aria-pressed={on} onClick={() => setPicked(r)} style={{
                  display: "flex", flexDirection: "column", gap: 2, width: "100%", minHeight: 60, padding: "10px 14px", textAlign: "left",
                  borderRadius: "var(--r-md)", cursor: "pointer", fontFamily: "inherit", color: "var(--ink-1)",
                  border: `2px solid ${on ? "var(--primary)" : "var(--line-strong)"}`, background: on ? "var(--primary-soft)" : "var(--surface)",
                }}>
                  <span style={{ fontSize: "var(--fs-lg)", fontWeight: 800, lineHeight: 1.3, wordBreak: "break-word" }}>{r.name}</span>
                  {r.detail && <span style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", lineHeight: 1.4, wordBreak: "break-word" }}>{r.detail}</span>}
                </button>
              );
            })}
          </div>
        )}

        {picked && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingTop: 4 }}>
            <div style={{ fontSize: "var(--fs-base)", lineHeight: 1.6 }}>地圖上藍色的圖釘就是「<b>{picked.name}</b>」。對的話按下面的按鈕。</div>
            <input
              value={pinNote}
              maxLength={PIN_LIMITS.note}
              placeholder="想寫一句話嗎？例如：2019 年跟女兒去（可以不寫）"
              autoComplete="off"
              disabled={saving}
              onChange={(e) => setPinNote(e.target.value)}
              style={{ ...inputStyle, fontSize: "var(--fs-base)" }}
            />
            <button className="btn-primary" disabled={saving} onClick={add}>{saving ? "標上去…" : "📍 加上這個地方"}</button>
          </div>
        )}
      </div>

      {/* 去過的地方 */}
      {pins.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontSize: "var(--fs-lg)", fontWeight: 800 }}>去過的地方</div>
          {pins.map((p) => (
            <div key={p.id} className="card" style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px" }}>
              <button type="button" onClick={() => setFocusId(p.id)} aria-label={`在地圖上看${p.name}`} style={{
                flex: 1, minWidth: 0, minHeight: 52, textAlign: "left", background: "none", border: "none", cursor: "pointer", fontFamily: "inherit", color: "var(--ink-1)", padding: 0,
              }}>
                <div style={{ fontSize: "var(--fs-lg)", fontWeight: 800, lineHeight: 1.3, wordBreak: "break-word" }}>📍 {p.name}</div>
                <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", lineHeight: 1.4, wordBreak: "break-word" }}>
                  {[p.country, p.note].filter(Boolean).join("・")}
                </div>
              </button>
              <button type="button" onClick={() => remove(p)} disabled={removing === p.id} aria-label={`拿掉${p.name}`} style={{
                flexShrink: 0, minWidth: 56, minHeight: 48, borderRadius: "var(--r-pill)", border: "2px solid var(--line-strong)", background: "var(--surface)",
                color: "var(--ink-2)", fontSize: "var(--fs-sm)", fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
              }}>{removing === p.id ? "…" : "拿掉"}</button>
            </div>
          ))}
          <button className="btn-ghost" onClick={share}>💬 把去過的地方傳給家人</button>
        </div>
      )}

      <div style={note}>地圖資料來自 OpenStreetMap。找地方時只會把您打的地名送出去查，不會送您的帳號資料。</div>
    </div>
  );
}
