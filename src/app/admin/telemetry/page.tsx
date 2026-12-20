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
  ask_sent: "問暖暖收到回答",
  ask_open: "打開問暖暖", ask_example: "選擇範例", ask_submit: "送出問題", ask_failed: "回答失敗",
  story_read: "閱讀故事", story_audio_open: "打開錄音", story_resume: "續寫故事", story_interview_open: "開啟訪談",
  meal_camera_open: "點拍餐點", meal_photo_selected: "拍好或選好餐點照片", meal_camera_ready: "相機可用",
  meal_camera_unavailable: "相機無法開啟", meal_analysis_failed: "餐點辨識失敗", meal_save_failed: "餐點儲存失敗",
  meal_reused: "沿用昨天或常吃餐點", montage_retry: "遊記重新製作",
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
          <option value={1}>過去 24 小時</option>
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
          {data.reports === null && <p role="alert">檢舉清單暫時無法載入</p>}
          {!!data.reports?.length && <section style={{ ...card, marginBottom: 16, overflowWrap: "anywhere" }}>
            <h2>待處理檢舉（最早 50 件）</h2>
            {data.reports.map(r => <p key={r.id}>
              {new Date(r.created_at).toLocaleString("zh-TW")} · {r.kind === "video" ? "影片" : "故事"} {r.work_id}
              {r.target_id !== r.work_id && <> · 留言 {r.target_id}</>}
              <button className="btn-ghost" onClick={async () => {
                if (!window.confirm("已查核內容並完成必要處理？這只會將檢舉結案。")) return;
                const res = await fetch("/api/admin/telemetry", { method: "PATCH", headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ id: r.id }) }).catch(() => null);
                if (!res?.ok) return window.alert("結案失敗，請稍後再試");
                setData(d => d && ({ ...d, reports: d.reports?.filter(x => x.id !== r.id) }));
              }}>標記已處理</button>
            </p>)}
          </section>}
          {data.lineLogins && <section style={{ ...card, marginBottom: 16, lineHeight: 1.8 }}>
            <h2 style={{ fontSize: 18, margin: 0 }}>LINE 網頁登入</h2>
            <div>開始 {data.lineLogins.starts} 次　成功 {data.lineLogins.ok} 次（新帳號 {data.lineLogins.fresh} 次）　失敗 {data.lineLogins.failed} 次</div>
            <div>未帶回登入憑證 {data.lineLogins.missing} 次　啟用備援後成功 {data.lineLogins.recovered} 次</div>
            <small>有回傳結果的成功率 {pct(data.lineLogins.ok, data.lineLogins.ok + data.lineLogins.failed)}。依次數計算，含管理員和取消，不含原生 App、帳號綁定及未回傳的嘗試。備援成功從本次更新起記錄。</small>
          </section>}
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

          <section style={{ ...card, marginBottom: 20, lineHeight: 1.8, overflowWrap: "anywhere" }}>
            <h2 style={{ fontSize: 18, margin: 0 }}>AI 服務檢查</h2>
            <small>開啟這頁時查詢邁笙渠道狀態，未實際生成內容。</small>
            {data.health?.map(h => (
              <div key={h.label} style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 6, borderBottom: "1px solid #334155", padding: "6px 0" }}>
                <span>{h.label} · {h.model}</span>
                <strong style={{ color: h.status === "可用" ? "#86efac" : "#fbbf24" }}>{h.status !== "可用" && "⚠ "}{h.status}</strong>
              </div>
            ))}
            <h3 style={{ fontSize: 16 }}>遊記配音 · 期間內最近 1,000 筆（含管理員）</h3>
            {data.stages && <p>新版尚未修復的遊記（含補配音失敗，最多 1,000 支） · 配音 {data.stages[0]} · 製作片段 {data.stages[1]} · 合成 {data.stages[2]}</p>}
            {data.montage?.map(g => <p key={g.model}>{g.model} · {g.points} 算力 · {g.affected} 支曾有配音失敗
              <br />最後成功　{g.lastSuccess ? new Date(g.lastSuccess).toLocaleString("zh-TW", { timeZone: "Asia/Taipei" }) : "期間內無紀錄"}</p>)}
            {!data.montage?.length && <p>{data.montage ? "期間內沒有配音紀錄" : "暫時讀不到配音紀錄"}</p>}
            <a href="/admin/costs" style={{ color: "#7dd3fc" }}>查看每月成本 →</a>
          </section>
          {data.product ? <section style={{ ...card, marginBottom: 20, lineHeight: 1.8 }}>
            <h2 style={{ fontSize: 18, margin: 0 }}>使用者完成了什麼？</h2>
            <small>排除管理員。從選單開啟後 10 分鐘內完成的人數，每人每項只算一次。拍餐點從點擊拍照入口起算。</small>
            {data.product.flows.map(f => <div key={f.label} style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", borderBottom: "1px solid #334155", padding: "8px 0" }}>
              <span>{f.label}</span><strong>{f.completed} / {f.started} 人　{pct(f.completed, f.started)}</strong>
            </div>)}
            <p>註冊後 10 分鐘內完成上列任一操作　{data.product.activated} / {data.product.observed} 人<br />
            註冊隔天至第 7 天曾回訪　{data.product.returned} / {data.product.eligible} 人</p>
            <small>新會員只計入已滿觀察期者。看七日回訪請選 30 天。下列為事件次數，新增事件從更新後開始記錄。</small>
            <div>提問送出 {data.product.submitted} 次 · 回答失敗 {data.product.failed} 次</div>
            <div>選好照片 {data.product.picked} 次 · 辨識成功 {data.product.analyzed} 次 · 存餐 {data.product.saved} 次 · 沿用餐點 {data.product.reused} 次</div>
          </section> : <p>會員或事件資料不完整，暫不顯示完成率。</p>}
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
