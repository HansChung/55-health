"use client";

import { useEffect, useState } from "react";
import { api, type AdminTelemetry } from "@/lib/api-client";

const USAGE_LABEL: Record<string, string> = {
  app_open: "開啟 App",
  photo_analyze: "拍照辨識",
  meal_saved: "儲存餐點",
  voice_start: "語音對話",
  smart_submit: "完成幸福檢測",
  iot_simulate: "模擬感測",
  home_category: "點羅盤類別",
  menu_open: "打開功能",
  nav_tab: "換下面的分頁",
  ask_sent: "問暖暖",
  photo_ask: "拍照問暖暖",
  daily_checkin: "報平安",
  greeting_card_share: "祝福卡片傳給家人",
  greeting_card_save: "祝福卡片存成圖片",
  travel_map_mark: "旅遊地圖點縣市",
  travel_map_share_image: "旅遊地圖傳圖片",
  travel_map_share: "旅遊地圖傳文字",
  promo_redeemed: "兌換碼兌換成功",
  promo_redeem_failed: "兌換碼沒成功",
  travel_map_pin_add: "世界地圖加地方",
  travel_map_search: "世界地圖找地方",
  daily_checkin_paused: "暫停報平安",
  daily_checkin_resumed: "恢復報平安",
  scam_check: "查可疑訊息",
  brain_answer: "每日一題",
  metric_feedback: "量完的回饋",
  dictation_start: "用說的",
};

type Clicks = NonNullable<AdminTelemetry["clicks"]>;

const pct = (n: number, of: number) => (of > 0 ? `${Math.round((n / of) * 100)}%` : "—");

/** 台北時間的「11/30」 */
const taipeiDay = (iso: string) =>
  new Date(iso).toLocaleDateString("zh-TW", { timeZone: "Asia/Taipei", month: "numeric", day: "numeric" });

function Bars({ rows, color, empty }: { rows: { key: string; label: string; emoji: string; count: number; users: number }[]; color: string; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  if (rows.length === 0) return <div style={{ color: "#64748b", fontSize: 14 }}>{empty}</div>;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {rows.map((r) => (
        <div key={r.key} style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div className="adm-bar-label" style={{ width: 130, color: r.count > 0 ? "#e2e8f0" : "#64748b", fontSize: 14 }}>
            <span aria-hidden="true">{r.emoji} </span>{r.label}
          </div>
          <div style={{ flex: 1, background: "#0f172a", borderRadius: 6, overflow: "hidden", height: 22 }}>
            <div style={{ width: `${(r.count / max) * 100}%`, height: "100%", background: color }} />
          </div>
          <div className="adm-bar-value" style={{ width: 110, textAlign: "right", color: "#94a3b8", fontSize: 13 }}>
            {r.count} 次 · {r.users} 人
          </div>
        </div>
      ))}
    </div>
  );
}

function ClickSection({ clicks, card }: { clicks: Clicks; card: React.CSSProperties }) {
  const p = clicks.people;
  const h3 = { fontSize: 15, fontWeight: 700, color: "#e2e8f0", margin: "0 0 12px" } as const;
  const people: { label: string; value: number; color: string; note: string }[] = [
    { label: "打開 App 的人", value: p.opened, color: "#38bdf8", note: "登入的使用者" },
    { label: "點過羅盤類別", value: p.pickedCategory, color: "#fbbf24", note: pct(p.pickedCategory, p.opened) },
    { label: "打開過功能", value: p.openedFeature, color: "#4ade80", note: pct(p.openedFeature, p.opened) },
    { label: "打開就沒做別的事", value: p.idle, color: p.idle > 0 ? "#f87171" : "#4ade80", note: pct(p.idle, p.opened) },
  ];
  return (
    <div style={{ ...card, marginBottom: 24 }}>
      <h2 style={{ fontSize: 18, fontWeight: 700, color: "#fff", margin: "0 0 6px" }}>首頁點擊</h2>
      <div style={{ color: "#94a3b8", fontSize: 13, lineHeight: 1.6, marginBottom: 16 }}>
        看大家找不找得到功能。不算管理員。
        {clicks.clipped && ` 羅盤版首頁 ${taipeiDay(clicks.since)} 上線後才開始記錄，所以這一塊從那天算起。`}
      </div>

      <div className="adm-stats" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 24 }}>
        {people.map((s) => (
          <div key={s.label} style={{ background: "#0f172a", borderRadius: 8, padding: 14, textAlign: "center" }}>
            <div style={{ fontSize: 28, fontWeight: 800, color: s.color }}>{s.value}<span style={{ fontSize: 14, fontWeight: 600 }}> 人</span></div>
            <div style={{ fontSize: 13, color: "#e2e8f0", marginTop: 4 }}>{s.label}</div>
            <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>{s.note}</div>
          </div>
        ))}
      </div>

      <div className="adm-split" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 24 }}>
        <div>
          <h3 style={h3}>羅盤上點哪一類</h3>
          <Bars rows={clicks.categories} color="#fbbf24" empty="還沒有人點" />
        </div>
        <div>
          <h3 style={h3}>打開哪些功能</h3>
          <Bars rows={clicks.features} color="#4ade80" empty="還沒有人打開功能" />
        </div>
      </div>

      <div className="adm-split" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 24, marginTop: 24 }}>
        <div>
          <h3 style={h3}>功能是從哪裡打開的</h3>
          {clicks.sources.length === 0 ? <div style={{ color: "#64748b", fontSize: 14 }}>還沒有資料</div> : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {clicks.sources.map((s) => (
                <span key={s.key} style={{ background: "#0f172a", borderRadius: 999, padding: "6px 12px", fontSize: 13, color: "#e2e8f0" }}>
                  {s.label} <b style={{ color: "#4ade80" }}>{s.count}</b> 次
                </span>
              ))}
            </div>
          )}
        </div>
        <div>
          <h3 style={h3}>下面的分頁</h3>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {clicks.tabs.map((t) => (
              <span key={t.key} style={{ background: "#0f172a", borderRadius: 999, padding: "6px 12px", fontSize: 13, color: "#e2e8f0" }}>
                <span aria-hidden="true">{t.emoji} </span>{t.label} <b style={{ color: "#38bdf8" }}>{t.count}</b> 次・{t.users} 人
              </span>
            ))}
          </div>
        </div>
      </div>

      {clicks.neverOpened.length > 0 && (
        <div style={{ marginTop: 24 }}>
          <h3 style={h3}>這段時間沒人打開的功能（{clicks.neverOpened.length} 個）</h3>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {clicks.neverOpened.map((f) => (
              <span key={f.key} style={{ border: "1px solid #334155", borderRadius: 999, padding: "5px 11px", fontSize: 13, color: "#94a3b8" }}>
                <span aria-hidden="true">{f.emoji} </span>{f.label}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function TelemetryPage() {
  const [days, setDays] = useState(7);
  const [data, setData] = useState<AdminTelemetry | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    api.adminTelemetry(days)
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e) => { console.error(e); if (!cancelled) { setData(null); setFailed(true); } });
    return () => { cancelled = true; };
  }, [days]);

  const card = { background: "#1e293b", border: "1px solid #334155", borderRadius: 10, padding: 20 };
  const stat = { ...card, textAlign: "center" as const };

  return (
    <div>
      <div className="adm-header" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
        <h1 style={{ fontSize: 28, fontWeight: 700, color: "#fff", margin: 0 }}>使用與錯誤</h1>
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} style={{
          background: "#1e293b", color: "#fff", border: "1px solid #334155",
          padding: "8px 12px", borderRadius: 6, fontSize: 14,
        }}>
          <option value={1}>今天</option>
          <option value={7}>過去 7 天</option>
          <option value={30}>過去 30 天</option>
        </select>
      </div>

      {!data ? <div style={{ color: failed ? "#f87171" : "#94a3b8" }}>{failed ? "讀不到資料，請重新整理再試一次" : "載入中…"}</div> : (
        <>
          {data.truncated && (
            <div style={{ ...card, marginBottom: 16, borderColor: "#f59e0b", color: "#fbbf24", fontSize: 14 }}>
              這段時間的記錄太多，只算了最近的 2 萬筆；請選短一點的區間。
            </div>
          )}
          {/* 數字卡 */}
          <div className="adm-stats" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginBottom: 24 }}>
            <div style={stat}>
              <div style={{ fontSize: 32, fontWeight: 800, color: "#38bdf8" }}>{data.active_users}</div>
              <div style={{ fontSize: 13, color: "#94a3b8", marginTop: 4 }}>活躍使用者</div>
            </div>
            <div style={stat}>
              <div style={{ fontSize: 32, fontWeight: 800, color: "#fff" }}>{data.total_events}</div>
              <div style={{ fontSize: 13, color: "#94a3b8", marginTop: 4 }}>總事件數</div>
            </div>
            <div style={stat}>
              <div style={{ fontSize: 32, fontWeight: 800, color: data.error_count > 0 ? "#f87171" : "#4ade80" }}>{data.error_count}</div>
              <div style={{ fontSize: 13, color: "#94a3b8", marginTop: 4 }}>錯誤數</div>
            </div>
          </div>

          {data.clicks && <ClickSection clicks={data.clicks} card={card} />}

          {/* 功能使用排行 */}
          <div style={{ ...card, marginBottom: 24 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: "#fff", margin: "0 0 16px" }}>所有事件排行</h2>
            {data.usage.length === 0 ? (
              <div style={{ color: "#64748b" }}>尚無資料</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {data.usage.map((u) => (
                  <div key={u.name} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div className="adm-bar-label" style={{ width: 130, color: "#e2e8f0", fontSize: 14 }}>{USAGE_LABEL[u.name] ?? u.name}</div>
                    <div style={{ flex: 1, background: "#0f172a", borderRadius: 6, overflow: "hidden", height: 22 }}>
                      <div style={{
                        width: `${Math.min(100, (u.count / data.usage[0].count) * 100)}%`,
                        height: "100%", background: "#38bdf8",
                      }} />
                    </div>
                    <div className="adm-bar-value" style={{ width: 110, textAlign: "right", color: "#94a3b8", fontSize: 13 }}>
                      {u.count} 次 · {u.users} 人
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 錯誤 */}
          <div style={card}>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: "#fff", margin: "0 0 16px" }}>最近錯誤</h2>
            {data.recent_errors.length === 0 ? (
              <div style={{ color: "#4ade80" }}>✓ 期間內沒有錯誤</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {data.recent_errors.map((e, i) => (
                  <div key={i} style={{ background: "#0f172a", borderRadius: 8, padding: "10px 12px", borderLeft: "3px solid #f87171" }}>
                    <div style={{ color: "#fca5a5", fontSize: 13, fontWeight: 700 }}>{e.name}</div>
                    <div style={{ color: "#e2e8f0", fontSize: 13, marginTop: 2, wordBreak: "break-all" }}>{e.message || "（無訊息）"}</div>
                    <div style={{ color: "#64748b", fontSize: 11, marginTop: 2 }}>{e.path} · {new Date(e.at).toLocaleString("zh-TW")}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
