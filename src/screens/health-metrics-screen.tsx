"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { SubPage } from "@/components/sub-page";
import { ApiError, api, type HealthMetric } from "@/lib/api-client";
import { useToast } from "@/hooks/use-toast";
import { HealthTrends } from "@/components/health-trends";
import { bpLevel, glucoseLevel, splitPeriods, type GlucoseContext, type Level, type TrendRange } from "@/lib/health-trends";
import { metricFeedback, type MetricFeedback } from "@/lib/metric-feedback";
import { trackError, trackEvent } from "@/lib/telemetry";
import { checkMetricInput } from "@/lib/metric-input";
import { AppleDailyCard, AppleHealthCard } from "@/components/apple-health-card";
import { APPLE_HEALTH_SYNCED_EVENT } from "@/lib/apple-health-client";
import { APPLE_HEALTH_LABEL, APPLE_HEALTH_SOURCE } from "@/lib/apple-health";

interface HealthMetricsScreenProps {
  onBack: () => void;
}

type TabType = "weight" | "blood_pressure" | "blood_glucose";

const TAB_INFO: Record<TabType, { label: string; emoji: string; unit: string; color: string }> = {
  weight: { label: "體重", emoji: "⚖️", unit: "公斤", color: "#7AA779" },
  blood_pressure: { label: "血壓", emoji: "🩺", unit: "mmHg", color: "#C95B6E" },
  blood_glucose: { label: "血糖", emoji: "🩸", unit: "mg/dL", color: "#D9A441" },
};

export function HealthMetricsScreen({ onBack }: HealthMetricsScreenProps) {
  const [tab, setTab] = useState<TabType>("weight");
  const [metrics, setMetrics] = useState<HealthMetric[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [range, setRange] = useState<TrendRange>(30);
  // 趨勢要和前一段比 → 讀 2 倍天數；下面的列表只列這一段
  const [allMetrics, setAllMetrics] = useState<HealthMetric[]>([]);

  // 剛存完那一筆的回饋（在不在範圍、跟上次比）；換分頁或按「知道了」就收起來
  const [feedback, setFeedback] = useState<MetricFeedback | null>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  useEffect(() => { setFeedback(null); }, [tab]);
  // 存完捲到回饋那裡（子頁的捲動位置不會自己回到上面）
  useEffect(() => {
    if (feedback) feedbackRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [feedback]);

  // 快速換分頁、換天數時，只用最後一次請求的結果（舊的晚回來不要蓋掉）
  const requestId = useRef(0);

  const reload = async () => {
    const id = ++requestId.current;
    setLoading(true);
    try {
      const { metrics } = await api.listMetrics(tab, range * 2);
      if (id !== requestId.current) return;
      setAllMetrics(metrics);
      setMetrics(splitPeriods(metrics, range).current.reverse());
    } catch (e) {
      console.error(e);
    }
    if (id === requestId.current) setLoading(false);
  };

  useEffect(() => {
    reload();
  }, [tab, range]);

  // 從 Apple 健康匯入了新的紀錄 → 重讀
  useEffect(() => {
    const onSynced = () => { reload(); };
    window.addEventListener(APPLE_HEALTH_SYNCED_EVENT, onSynced);
    return () => window.removeEventListener(APPLE_HEALTH_SYNCED_EVENT, onSynced);
  }, [tab, range]);

  return (
    <SubPage
      title="健康紀錄"
      onBack={onBack}
      accent="linear-gradient(180deg, #FBE6D4 0%, transparent 100%)"
      footer={
        <button className="btn-primary" style={{ width: "100%" }} onClick={() => setShowAdd(true)}>
          <Icon name="plus" size={26} color="#fff" stroke={2.8} />
          新增{TAB_INFO[tab].label}記錄
        </button>
      }
    >
      {/* iPhone App：連接 Apple 健康 */}
      <AppleHealthCard />
      <AppleDailyCard />

      {/* Tabs */}
      <div style={{
        display: "flex", gap: 8, marginBottom: 20,
        background: "var(--surface)", borderRadius: 14, padding: 6,
        border: "1px solid var(--line)",
      }}>
        {(Object.keys(TAB_INFO) as TabType[]).map((t) => {
          const info = TAB_INFO[t];
          const active = tab === t;
          return (
            <button
              key={t}
              onClick={() => setTab(t)}
              style={{
                flex: 1, padding: "10px 8px", borderRadius: 10,
                background: active ? info.color : "transparent",
                color: active ? "#fff" : "var(--ink-2)",
                fontSize: "var(--fs-sm)", fontWeight: 700,
                border: "none", display: "flex", flexDirection: "column",
                alignItems: "center", gap: 2,
              }}
            >
              <span style={{ fontSize: 20 }}>{info.emoji}</span>
              {info.label}
            </button>
          );
        })}
      </div>

      {/* 剛存完的回饋 */}
      {feedback && (
        <div ref={feedbackRef} style={{ scrollMarginTop: 8 }}>
          <FeedbackCard feedback={feedback} onClose={() => setFeedback(null)} />
        </div>
      )}

      {/* 最新數值 */}
      <LatestCard tab={tab} metrics={allMetrics} />

      {/* 趨勢 */}
      {!loading && <HealthTrends kind={tab} metrics={allMetrics} range={range} onRange={setRange} />}

      {/* 列表 */}
      <div style={{ fontSize: "var(--fs-sm)", fontWeight: 700, color: "var(--ink-2)", marginBottom: 12 }}>
        最近 {range} 天的記錄
      </div>
      {loading ? (
        <div style={{ padding: 30, textAlign: "center", color: "var(--ink-2)" }}>載入中…</div>
      ) : metrics.length === 0 ? (
        <div style={{
          background: "var(--surface)", borderRadius: 16,
          padding: 40, textAlign: "center", border: "1px dashed var(--line-strong)",
        }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>{TAB_INFO[tab].emoji}</div>
          <div style={{ fontSize: "var(--fs-base)", fontWeight: 700, marginBottom: 4 }}>還沒記錄</div>
          <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)" }}>
            點下方按鈕開始記錄 {TAB_INFO[tab].label}
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {metrics.map((m) => (
            <MetricRow key={m.id} metric={m} onDeleted={reload} />
          ))}
        </div>
      )}

      {showAdd && (
        <AddMetricSheet
          tab={tab}
          previousMetric={allMetrics[0]}
          onClose={() => setShowAdd(false)}
          onSaved={(metric) => {
            // 先用存檔前的清單算（allMetrics 是這個分頁的、新的在前），再重讀
            const fb = metricFeedback(tab, metric, allMetrics);
            if (fb) trackEvent("metric_feedback", { kind: tab, tone: fb.tone });
            setFeedback(fb);
            setShowAdd(false);
            reload();
          }}
        />
      )}
    </SubPage>
  );
}

/** 量完的回饋：good 綠、note 暖色、care 紅框（要留意） */
const FEEDBACK_TONE: Record<MetricFeedback["tone"], { bg: string; border: string; title: string; icon: string }> = {
  good: { bg: "#EAF3E7", border: "#C3DDBB", title: "#3F6B3E", icon: "✅" },
  note: { bg: "#FFF3E2", border: "#F0CFA0", title: "var(--ink-1)", icon: "📝" },
  care: { bg: "#FFF1F0", border: "var(--berry)", title: "var(--berry)", icon: "⚠️" },
};

function FeedbackCard({ feedback, onClose }: { feedback: MetricFeedback; onClose: () => void }) {
  const tone = FEEDBACK_TONE[feedback.tone];
  return (
    <div role="status" className="fade-up" style={{
      marginBottom: 20, padding: 18, borderRadius: 18, background: tone.bg,
      border: `2px solid ${tone.border}`, display: "flex", flexDirection: "column", gap: 8,
    }}>
      <div style={{ fontSize: "var(--fs-lg)", fontWeight: 800, color: tone.title, lineHeight: 1.4, overflowWrap: "anywhere" }}>
        <span aria-hidden="true">{tone.icon} </span>{feedback.title}
      </div>
      {feedback.lines.map((line) => (
        <p key={line} style={{ margin: 0, fontSize: "var(--fs-base)", lineHeight: 1.6, color: "var(--ink-1)", overflowWrap: "anywhere" }}>{line}</p>
      ))}
      <button
        type="button"
        onClick={onClose}
        style={{
          alignSelf: "flex-end", minHeight: 48, padding: "8px 22px", borderRadius: "var(--r-pill)", cursor: "pointer", fontFamily: "inherit",
          fontSize: "var(--fs-base)", fontWeight: 800, color: "var(--ink-1)", background: "var(--surface)", border: "2px solid var(--line-strong)",
        }}
      >
        知道了
      </button>
    </div>
  );
}

function LatestCard({ tab, metrics }: { tab: TabType; metrics: HealthMetric[] }) {
  const latest = metrics[0];
  const info = TAB_INFO[tab];

  if (!latest) {
    return (
      <div className="card" style={{
        padding: 24, marginBottom: 20, textAlign: "center",
        background: "linear-gradient(180deg, #FFF9EF, #FFFFFF)",
      }}>
        <div style={{ fontSize: 48, marginBottom: 8 }}>{info.emoji}</div>
        <div style={{ fontSize: "var(--fs-base)", color: "var(--ink-2)" }}>
          還沒記錄{info.label}
        </div>
      </div>
    );
  }

  const status = getStatus(tab, latest);

  return (
    <div className="card" style={{
      padding: 24, marginBottom: 20,
      background: "linear-gradient(180deg, #FFF9EF, #FFFFFF)",
    }}>
      <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", marginBottom: 6 }}>
        最新{info.label}
      </div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginBottom: 8 }}>
        {tab === "weight" && (
          <>
            <span style={{ fontSize: "var(--fs-3xl)", fontWeight: 800, color: info.color }}>
              {latest.weight_kg}
            </span>
            <span style={{ fontSize: "var(--fs-lg)", color: "var(--ink-2)" }}>{info.unit}</span>
          </>
        )}
        {tab === "blood_pressure" && (
          <>
            <span style={{ fontSize: "var(--fs-3xl)", fontWeight: 800, color: info.color }}>
              {latest.systolic}/{latest.diastolic}
            </span>
            <span style={{ fontSize: "var(--fs-lg)", color: "var(--ink-2)" }}>{info.unit}</span>
          </>
        )}
        {tab === "blood_glucose" && (
          <>
            <span style={{ fontSize: "var(--fs-3xl)", fontWeight: 800, color: info.color }}>
              {latest.glucose_mg_dl}
            </span>
            <span style={{ fontSize: "var(--fs-lg)", color: "var(--ink-2)" }}>{info.unit}</span>
          </>
        )}
      </div>
      {status && (
        <div style={{
          display: "inline-block",
          padding: "4px 10px", borderRadius: 999,
          background: status.color + "22", color: status.color,
          fontSize: "var(--fs-xs)", fontWeight: 700,
        }}>
          {status.label}
        </div>
      )}
      <div style={{ fontSize: "var(--fs-xs)", color: "var(--ink-3)", marginTop: 8 }}>
        {new Date(latest.measured_at).toLocaleString("zh-TW", {
          month: "long", day: "numeric", hour: "2-digit", minute: "2-digit",
        })}
      </div>
    </div>
  );
}

function MetricRow({ metric, onDeleted }: { metric: HealthMetric; onDeleted: () => void }) {
  const toast = useToast();
  const info = TAB_INFO[metric.metric_type as TabType];

  const handleDelete = async () => {
    if (!confirm(metric.source === APPLE_HEALTH_SOURCE
      ? "刪除這筆從 Apple 健康帶進來的記錄？\n之後同步不會再把它帶回來；「健康」App 裡的不會動。"
      : "刪除這筆記錄？")) return;
    try {
      await api.deleteMetric(metric.id);
      onDeleted();
    } catch (e) {
      console.error("刪除健康記錄失敗:", e);
      toast.error("刪除沒成功，請再試一次。");
    }
  };

  return (
    <div style={{
      background: "var(--surface)", borderRadius: 14,
      padding: "12px 14px", border: "1px solid var(--line)",
      display: "flex", alignItems: "center", gap: 12,
    }}>
      <div style={{ fontSize: 28 }}>{info.emoji}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: "var(--fs-base)", fontWeight: 700 }}>
          {metric.metric_type === "weight" && `${metric.weight_kg} 公斤`}
          {metric.metric_type === "blood_pressure" && `${metric.systolic}/${metric.diastolic} mmHg${metric.pulse ? ` · 脈搏 ${metric.pulse}` : ""}`}
          {metric.metric_type === "blood_glucose" && (
            <>
              {metric.glucose_mg_dl} mg/dL
              {metric.glucose_context && (
                <span style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", marginLeft: 6 }}>
                  ({GLUCOSE_CONTEXT_LABEL[metric.glucose_context]})
                </span>
              )}
            </>
          )}
        </div>
        <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)" }}>
          {new Date(metric.measured_at).toLocaleString("zh-TW", {
            month: "long", day: "numeric", hour: "2-digit", minute: "2-digit",
          })}
          {metric.source === APPLE_HEALTH_SOURCE && <span> · 來自{APPLE_HEALTH_LABEL}</span>}
        </div>
        {metric.notes && (
          <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", marginTop: 2 }}>
            📝 {metric.notes}
          </div>
        )}
      </div>
      <button onClick={handleDelete} aria-label="刪除這筆記錄" style={{ padding: 8 }}>
        <Icon name="x" size={18} color="var(--ink-3)" stroke={2.5} />
      </button>
    </div>
  );
}

function AddMetricSheet({ tab, previousMetric, onClose, onSaved }: {
  tab: TabType;
  previousMetric?: HealthMetric;
  onClose: () => void;
  onSaved: (metric: HealthMetric) => void;
}) {
  const toast = useToast();
  const info = TAB_INFO[tab];
  // 預填上次的值（方便長者快速記錄）
  const [weight, setWeight] = useState(previousMetric?.weight_kg?.toString() ?? "");
  const [systolic, setSystolic] = useState(previousMetric?.systolic?.toString() ?? "");
  const [diastolic, setDiastolic] = useState(previousMetric?.diastolic?.toString() ?? "");
  const [pulse, setPulse] = useState("");
  const [glucose, setGlucose] = useState("");
  const [glucoseContext, setGlucoseContext] = useState<"fasting" | "before_meal" | "after_meal" | "bedtime">("fasting");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    // 先在手機上檢查：空白、填錯格、高低壓填反，直接告訴他哪一格（以前空白會變成 0 送出，只看到「沒存成功」）
    const check = checkMetricInput(tab, { weight, systolic, diastolic, pulse, glucose });
    if (!check.ok) {
      toast.error(check.message);
      trackEvent("metric_input_invalid", { kind: tab });
      return;
    }
    setSaving(true);
    try {
      const body: Partial<HealthMetric> = {
        metric_type: tab,
        measured_at: new Date().toISOString(),
        notes: notes.trim() || null,
        ...check.values,
      };
      if (tab === "blood_glucose") body.glucose_context = glucoseContext;
      const { metric } = await api.createMetric(body);
      onSaved(metric);
    } catch (e) {
      console.error("儲存健康記錄失敗:", e);
      const status = e instanceof ApiError ? e.status : 0;
      const network = e instanceof ApiError && e.isNetwork;
      trackError("metric_save_failed", { kind: tab, status, network });
      toast.error(
        status === 401
          ? "登入過期了，請重新登入後再記一次。"
          : e instanceof ApiError && !network && e.message
            ? e.message
            : "網路好像不太穩，沒存成功，請再按一次儲存。"
      );
    }
    setSaving(false);
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: "absolute", inset: 0, zIndex: 100,
        background: "rgba(45, 28, 14, 0.5)",
        display: "flex", alignItems: "flex-end",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="fade-up"
        style={{
          width: "100%", background: "var(--bg)",
          borderRadius: "28px 28px 0 0",
          padding: "12px 24px 32px",
          maxHeight: "85%", overflowY: "auto",
        }}
      >
        <div style={{ width: 48, height: 5, borderRadius: 3, background: "var(--line-strong)", margin: "6px auto 16px" }} />

        <h2 style={{ fontSize: "var(--fs-xl)", fontWeight: 800, margin: "0 0 6px" }}>
          {info.emoji} 新增{info.label}
        </h2>
        <p style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", margin: "0 0 20px" }}>
          {new Date().toLocaleString("zh-TW", { month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })}
        </p>

        {tab === "weight" && (
          <Field label="體重（公斤）">
            <BigInput value={weight} onChange={setWeight} placeholder="例 65.5" suffix="kg" />
          </Field>
        )}

        {tab === "blood_pressure" && (
          <>
            <Field label="收縮壓 / 高壓（上面那個數字）">
              <BigInput value={systolic} onChange={setSystolic} placeholder="例 120" suffix="mmHg" />
            </Field>
            <Field label="舒張壓 / 低壓（下面那個數字）">
              <BigInput value={diastolic} onChange={setDiastolic} placeholder="例 80" suffix="mmHg" />
            </Field>
            <Field label="脈搏（可選）">
              <BigInput value={pulse} onChange={setPulse} placeholder="例 72" suffix="次/分" />
            </Field>
          </>
        )}

        {tab === "blood_glucose" && (
          <>
            <Field label="血糖值（mg/dL）">
              <BigInput value={glucose} onChange={setGlucose} placeholder="例 100" suffix="mg/dL" />
            </Field>
            <Field label="什麼時候量的？">
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {([
                  { v: "fasting", label: "空腹" },
                  { v: "before_meal", label: "餐前" },
                  { v: "after_meal", label: "餐後 2 小時" },
                  { v: "bedtime", label: "睡前" },
                ] as const).map((opt) => (
                  <button
                    key={opt.v}
                    onClick={() => setGlucoseContext(opt.v)}
                    style={{
                      padding: "12px", borderRadius: 12,
                      background: glucoseContext === opt.v ? "var(--primary)" : "var(--surface)",
                      color: glucoseContext === opt.v ? "#fff" : "var(--ink-1)",
                      border: glucoseContext === opt.v ? "none" : "2px solid var(--line-strong)",
                      fontSize: "var(--fs-sm)", fontWeight: 700,
                    }}
                  >{opt.label}</button>
                ))}
              </div>
            </Field>
          </>
        )}

        <Field label="備註（可選）">
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="例如：剛吃完飯、運動完"
            style={{
              width: "100%", padding: "12px 14px",
              border: "2px solid var(--line-strong)", borderRadius: 12,
              fontSize: "var(--fs-base)", outline: "none", fontFamily: "inherit",
            }}
          />
        </Field>

        <button
          className="btn-primary"
          style={{ width: "100%", marginTop: 12, opacity: saving ? 0.5 : 1 }}
          disabled={saving}
          onClick={save}
        >
          {saving ? "儲存中…" : "儲存"}
        </button>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 18 }}>
      <div style={{ fontSize: "var(--fs-sm)", fontWeight: 700, color: "var(--ink-2)", marginBottom: 8 }}>
        {label}
      </div>
      {children}
    </div>
  );
}

function BigInput({ value, onChange, placeholder, suffix }: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  suffix: string;
}) {
  return (
    <div style={{
      display: "flex", alignItems: "center",
      background: "var(--surface)", border: "2px solid var(--line-strong)",
      borderRadius: 14, padding: "4px 16px",
    }}>
      <input
        className="metric-big-input"
        type="text"
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        style={{
          flex: 1, padding: "16px 0",
          border: "none", outline: "none",
          fontSize: "var(--fs-2xl)", fontWeight: 800,
          color: "var(--ink-1)", background: "transparent",
          fontFamily: "ui-monospace, monospace",
        }}
      />
      <span style={{ fontSize: "var(--fs-base)", color: "var(--ink-2)", fontWeight: 600 }}>
        {suffix}
      </span>
    </div>
  );
}

// ─── helpers ───

const GLUCOSE_CONTEXT_LABEL: Record<string, string> = {
  fasting: "空腹",
  before_meal: "餐前",
  after_meal: "餐後",
  bedtime: "睡前",
};

/** 分級沿用 health-trends（趨勢圖、家人看到的同一套）：血糖任何時候低於 70 都算偏低 */
function getStatus(tab: TabType, m: HealthMetric): { label: string; color: string } | null {
  if (tab === "blood_pressure" && m.systolic && m.diastolic) {
    return STATUS_LABEL.bp[bpLevel(m.systolic, m.diastolic)];
  }
  if (tab === "blood_glucose" && m.glucose_mg_dl) {
    const level = glucoseLevel(m.glucose_mg_dl, (m.glucose_context ?? null) as GlucoseContext | null);
    return level ? STATUS_LABEL.glucose[level] : null;
  }
  return null;
}

const STATUS_LABEL: Record<"bp" | "glucose", Record<Level, { label: string; color: string }>> = {
  bp: {
    high: { label: "⚠️ 偏高", color: "#C95B6E" },
    warn: { label: "⚠️ 偏高警戒", color: "#D9A441" },
    low: { label: "⚠️ 偏低", color: "#5BA0C9" },
    normal: { label: "✅ 正常", color: "#7AA779" },
  },
  glucose: {
    high: { label: "⚠️ 偏高（糖尿病範圍）", color: "#C95B6E" },
    warn: { label: "⚠️ 偏高警戒", color: "#D9A441" },
    low: { label: "⚠️ 偏低，先吃點糖或果汁", color: "#5BA0C9" },
    normal: { label: "✅ 正常", color: "#7AA779" },
  },
};
