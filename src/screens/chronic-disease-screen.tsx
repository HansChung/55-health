"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { Mascot } from "@/components/mascot";
import { SubPage } from "@/components/sub-page";
import { Toggle } from "@/components/toggle";
import { LockedFeatureCard } from "@/components/locked-feature-card";
import { selfBackend, type AlertThresholdSettings, type ProfileBackend, type ProfileMedication } from "@/lib/api-client";
import { useToast } from "@/hooks/use-toast";
import { paymentsHidden } from "@/lib/native-app";
import { hasFeature, type SubscriptionTier } from "@/lib/feature-gates";
import { inferMedicationReminderTimes, isTakenToday, markDoseTaken } from "@/lib/medication-utils";
import { useAuth, type AppProfile } from "@/hooks/use-auth";
import {
  chronicSuggestedThresholds,
  resolveAlertThresholds,
} from "@/lib/alerts/thresholds";

interface ChronicDiseaseScreenProps {
  onBack: () => void;
  onScanPrescription?: () => void;
  tier: SubscriptionTier;
  /** 家人幫忙設定：讀寫長輩的資料（familySetupBackend） */
  backend?: ProfileBackend;
  /** 家人幫忙設定：長輩是誰、長輩的方案能不能設用藥提醒 */
  elder?: { name: string; canMedicationReminders: boolean };
}

const CONDITIONS = [
  { id: "hypertension", label: "高血壓", icon: "💢", tip: "少鹽、注意血壓" },
  { id: "diabetes", label: "糖尿病", icon: "🩸", tip: "控制醣類、規律進食" },
  { id: "prediabetes", label: "糖尿病前期", icon: "⚠️", tip: "減糖、運動" },
  { id: "cholesterol", label: "高血脂", icon: "🫀", tip: "少油、多蔬果" },
  { id: "gout", label: "痛風", icon: "🦴", tip: "少海鮮、多喝水" },
  { id: "kidney", label: "腎臟病", icon: "🫘", tip: "低鉀、低磷" },
  { id: "osteoporosis", label: "骨質疏鬆", icon: "🦴", tip: "補鈣、曬太陽" },
  { id: "none", label: "都沒有", icon: "🙂", tip: "保持健康習慣" },
];

export function ChronicDiseaseScreen({ onBack, onScanPrescription, tier, backend = selfBackend, elder }: ChronicDiseaseScreenProps) {
  const toast = useToast();
  // 存好後把最新的資料交給首頁（不然首頁的用藥提醒、拍藥袋還拿著舊清單，按「已吃」會把舊的蓋回去）
  const { setProfileDirectly } = useAuth();
  // 家人幫忙設定時改的是長輩的資料，不能放進自己的個人資料
  const keepProfile = (p: unknown) => { if (!elder) setProfileDirectly(p as AppProfile); };
  const [selected, setSelected] = useState<string[]>([]);
  const [meds, setMeds] = useState<ProfileMedication[]>([]);
  const [thresholds, setThresholds] = useState<AlertThresholdSettings>({});
  const [loading, setLoading] = useState(true);
  /** 讀不到資料時不給存：空白的表單一按儲存，會把原本的慢性病和藥全部清掉 */
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadKey, setLoadKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [newMedName, setNewMedName] = useState("");
  const [newMedDose, setNewMedDose] = useState("");
  const [showAddMed, setShowAddMed] = useState(false);
  const canUseMedicationReminders = elder ? elder.canMedicationReminders : hasFeature(tier, "medication_reminders");
  const resolvedPreview = resolveAlertThresholds({
    chronic_conditions: selected,
    alert_thresholds: thresholds,
  });

  useEffect(() => {
    setLoading(true);
    setLoadFailed(false);
    backend.getProfile()
      .then(({ profile }) => {
        setSelected(profile.chronic_conditions ?? []);
        setMeds((profile.medications ?? []).map(normalizeMedication));
        setThresholds(profile.alert_thresholds ?? {});
      })
      .catch((e) => {
        console.error(e);
        setLoadFailed(true);
      })
      .finally(() => setLoading(false));
  }, [backend, loadKey]);

  const toggle = (id: string) => {
    if (id === "none") {
      setSelected(selected.includes("none") ? [] : ["none"]);
      return;
    }
    setSelected((s) => {
      const next = s.filter((x) => x !== "none");
      return next.includes(id) ? next.filter((x) => x !== id) : [...next, id];
    });
  };

  const addMed = () => {
    if (!newMedName.trim()) return;
    const text = newMedDose.trim();
    setMeds([...meds, {
      name: newMedName.trim(),
      dose: text,
      time: text,
      reminder_enabled: canUseMedicationReminders,
      reminder_times: canUseMedicationReminders ? inferMedicationReminderTimes(text) : [],
      taken_today: false,
      added_at: new Date().toISOString(),
    }]);
    setNewMedName("");
    setNewMedDose("");
    setShowAddMed(false);
  };

  const removeMed = (idx: number) => {
    setMeds(meds.filter((_, i) => i !== idx));
  };

  const updateMed = async (idx: number, patch: Partial<ProfileMedication>) => {
    const next = meds.map((m, i) => i === idx ? { ...m, ...patch } : m);
    setMeds(next);
    try {
      const { profile } = await backend.updateProfile({ medications: next });
      keepProfile(profile);
    } catch (e) {
      console.error("儲存用藥提醒失敗:", e);
      toast.error("用藥提醒沒存成功，請再試一次。");
    }
  };

  const applySuggestedThresholds = () => {
    const suggested = chronicSuggestedThresholds(selected);
    setThresholds(suggested);
    toast.success("已套用依慢性病建議的警戒值，可再微調後儲存。");
  };

  const setThresholdField = (key: keyof AlertThresholdSettings, raw: string) => {
    const n = Number(raw);
    setThresholds((prev) => {
      const next = { ...prev };
      if (!raw.trim() || !Number.isFinite(n)) {
        delete next[key];
      } else {
        next[key] = n;
      }
      return next;
    });
  };

  const save = async () => {
    if (loading || loadFailed) return;
    setSaving(true);
    try {
      const { profile } = await backend.updateProfile({
        chronic_conditions: selected,
        medications: meds,
        alert_thresholds: thresholds,
      });
      keepProfile(profile);
      if (elder) toast.success(`存好了，也通知${elder.name}了`);
      onBack();
    } catch (e) {
      console.error("儲存慢性病設定失敗:", e);
      toast.error("沒存成功，請再試一次。");
    }
    setSaving(false);
  };

  return (
    <SubPage
      title={elder ? `${elder.name}的健康狀況` : "健康狀況"}
      onBack={onBack}
      accent="linear-gradient(180deg, #FBE6D4 0%, transparent 100%)"
      footer={
        <button
          className="btn-primary"
          style={{ width: "100%", opacity: saving || loading || loadFailed ? 0.6 : 1 }}
          disabled={saving || loading || loadFailed}
          onClick={save}
        >
          <Icon name="check" size={26} color="#fff" stroke={3} />
          {saving ? "儲存中…" : "儲存"}
        </button>
      }
    >
      {loading ? (
        <div style={{ textAlign: "center", padding: 40, color: "var(--ink-2)" }}>載入中…</div>
      ) : loadFailed ? (
        <div style={{ textAlign: "center", padding: "40px 8px", color: "var(--ink-2)", fontSize: "var(--fs-base)" }}>
          <div style={{ marginBottom: 16 }}>資料沒讀到，先不要改，免得把原本的資料蓋掉。</div>
          <button className="btn-ghost" style={{ width: "100%" }} onClick={() => setLoadKey((k) => k + 1)}>
            再讀一次
          </button>
        </div>
      ) : (
        <>
          <div style={{
            display: "flex", gap: 14, marginBottom: 22,
            padding: "14px 16px",
            background: "var(--surface-warm)",
            borderRadius: "var(--r-md)", border: "1px solid var(--line)",
          }}>
            <Mascot size={50} mood="happy" />
            <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", lineHeight: 1.5, flex: 1 }}>
              {elder ? `幫${elder.name}勾好慢性病，暖暖會幫${elder.name}留意每餐的` : "告訴我您的狀況，我會幫您留意每餐的"}<strong style={{ color: "var(--primary-deep)" }}>鹽、糖、油</strong>，給更貼心的建議
            </div>
          </div>

          <div style={{ fontSize: "var(--fs-sm)", fontWeight: 700, color: "var(--ink-2)", marginBottom: 12 }}>
            {elder ? `${elder.name}有哪些狀況？（可複選）` : "您有哪些狀況？（可複選）"}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 28 }}>
            {CONDITIONS.map((c) => {
              const on = selected.includes(c.id);
              return (
                <button key={c.id} onClick={() => toggle(c.id)} style={{
                  textAlign: "left", padding: "14px",
                  borderRadius: 16,
                  background: on ? "var(--primary-soft)" : "var(--surface)",
                  border: on ? "3px solid var(--primary)" : "2px solid var(--line)",
                  display: "flex", flexDirection: "column", gap: 4,
                  minHeight: 96, position: "relative",
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 26, lineHeight: 1 }}>{c.icon}</span>
                    {on && (
                      <div style={{
                        position: "absolute", top: 10, right: 10,
                        width: 24, height: 24, borderRadius: "50%",
                        background: "var(--primary)",
                        display: "flex", alignItems: "center", justifyContent: "center",
                      }}>
                        <Icon name="check" size={16} color="#fff" stroke={3.5} />
                      </div>
                    )}
                  </div>
                  <div style={{ fontSize: "var(--fs-base)", fontWeight: 700, color: on ? "var(--primary-deep)" : "var(--ink-1)" }}>
                    {c.label}
                  </div>
                  <div style={{ fontSize: "var(--fs-xs)", color: "var(--ink-2)" }}>{c.tip}</div>
                </button>
              );
            })}
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 12 }}>
            <div style={{ fontSize: "var(--fs-sm)", fontWeight: 700, color: "var(--ink-2)" }}>
              常用藥物
            </div>
            <button onClick={() => setShowAddMed(!showAddMed)} style={{
              fontSize: "var(--fs-sm)", color: "var(--primary-deep)", fontWeight: 700,
              display: "flex", alignItems: "center", gap: 4,
            }}>
              <Icon name="plus" size={18} color="var(--primary-deep)" stroke={2.5} />
              {showAddMed ? "取消" : "手動新增"}
            </button>
          </div>

          {!canUseMedicationReminders && elder && (
            <div style={{ marginBottom: 12, fontSize: "var(--fs-sm)", color: "var(--ink-2)", lineHeight: 1.5 }}>
              {elder.name}的方案還沒有用藥提醒，可以先幫忙記下藥名和吃法。
            </div>
          )}
          {!canUseMedicationReminders && !elder && (
            <div style={{ marginBottom: 12 }}>
              <LockedFeatureCard
                feature="medication_reminders"
                title="用藥提醒"
                description="可先記錄慢性病與藥物名稱；升級專業版後，才能設定提醒時間與標記今天已吃。"
                compact
              />
            </div>
          )}

          {/* 拍藥袋（AI 辨識）大按鈕 */}
          {onScanPrescription && hasFeature(tier, "ai_photo") && (
            <button
              onClick={onScanPrescription}
              style={{
                width: "100%", padding: "16px 18px", marginBottom: 12,
                background: "linear-gradient(135deg, #FBE6D4, #F7E6BD)",
                border: "2px solid var(--gold-soft)",
                borderRadius: 16,
                display: "flex", alignItems: "center", gap: 14,
                cursor: "pointer", textAlign: "left",
              }}
            >
              <div style={{
                width: 48, height: 48, borderRadius: 12,
                background: "var(--berry-soft)",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 28, flexShrink: 0,
              }}>💊</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: "var(--fs-base)", fontWeight: 700, color: "var(--berry)" }}>
                  📸 拍藥袋自動辨識
                </div>
                <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)" }}>
                  AI 幫您看藥名、用法、注意事項
                </div>
              </div>
              <Icon name="chevronR" size={22} color="var(--ink-3)" />
            </button>
          )}

          {showAddMed && (
            <div style={{
              background: "var(--surface-warm)", borderRadius: 12,
              padding: 14, marginBottom: 12,
              border: "1px solid var(--line)",
            }}>
              <input
                value={newMedName}
                onChange={(e) => setNewMedName(e.target.value)}
                placeholder="藥物名稱"
                style={{ ...miniInput, marginBottom: 8 }}
              />
              <input
                value={newMedDose}
                onChange={(e) => setNewMedDose(e.target.value)}
                placeholder="劑量（例如：每天早上 1 顆）"
                style={miniInput}
              />
              <button onClick={addMed} style={{
                marginTop: 10, width: "100%",
                padding: "10px", borderRadius: 10,
                background: "var(--primary)", color: "#fff",
                fontSize: "var(--fs-sm)", fontWeight: 600,
              }}>新增</button>
            </div>
          )}

          {meds.length === 0 && !showAddMed && (
            <div style={{ padding: 20, textAlign: "center", color: "var(--ink-3)", fontSize: "var(--fs-sm)" }}>
              還沒有藥物記錄
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {meds.map((m, i) => (
              <div key={i} style={{
                background: "var(--surface)", borderRadius: 16, padding: 16,
                border: "1px solid var(--line)",
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                  <div style={{
                    width: 48, height: 48, borderRadius: 12,
                    background: "var(--berry-soft)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 24, flexShrink: 0,
                  }}>💊</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: "var(--fs-base)", fontWeight: 700 }}>{m.name}</div>
                    {m.dose && <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)" }}>{m.dose}</div>}
                  </div>
                  <button onClick={() => removeMed(i)} aria-label={`移除藥物 ${m.name}`} style={{ padding: 8 }}>
                    <Icon name="x" size={20} color="var(--ink-3)" stroke={2.5} />
                  </button>
                </div>

                <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--line)" }}>
                  {!canUseMedicationReminders ? (
                    <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)" }}>
                      {/* 家人模式、不收費時、iPhone App 裡都不出現升級字樣 */}
                      {elder || paymentsHidden() ? "這個方案還沒有用藥提醒。" : "用藥提醒需升級專業版後使用。"}
                    </div>
                  ) : (
                    <>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                    <div>
                      <div style={{ fontSize: "var(--fs-sm)", fontWeight: 700 }}>用藥提醒</div>
                      <div style={{ fontSize: "var(--fs-xs)", color: "var(--ink-2)", marginTop: 2 }}>
                        {(m.reminder_times ?? []).join("、") || "尚未設定時間"}
                      </div>
                    </div>
                    <Toggle
                      on={m.reminder_enabled !== false}
                      onChange={(on) => updateMed(i, { reminder_enabled: on })}
                    />
                  </div>

                  {m.reminder_enabled !== false && (
                    <ReminderTimes
                      times={m.reminder_times ?? []}
                      onChange={(times) => updateMed(i, { reminder_times: times })}
                    />
                  )}
                  {/* 家人幫忙設定：吃藥是長輩自己按的，這裡只看 */}
                  {m.reminder_enabled !== false && elder && (
                    <div style={{ marginTop: 10, fontSize: "var(--fs-sm)", fontWeight: 700, color: isTakenToday(m) ? "#4F7A4E" : "var(--ink-2)" }}>
                      {isTakenToday(m) ? `✅ ${elder.name}今天吃過了` : `${elder.name}今天還沒吃完`}
                    </div>
                  )}
                  {m.reminder_enabled !== false && !elder && (
                    <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 10 }}>
                      <button
                        onClick={() => updateMed(i, markDoseTaken(m, null))}
                        style={{
                          flex: 1, padding: "10px 12px", borderRadius: 10,
                          background: isTakenToday(m) ? "var(--sage-soft)" : "var(--primary-soft)",
                          color: isTakenToday(m) ? "#4F7A4E" : "var(--primary-deep)",
                          fontSize: "var(--fs-sm)", fontWeight: 700,
                          border: "1px solid var(--line)",
                        }}
                      >
                        {isTakenToday(m) ? "今天已吃" : "標記今天已吃"}
                      </button>
                    </div>
                  )}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div style={{
            marginTop: 28, marginBottom: 12,
            fontSize: "var(--fs-sm)", fontWeight: 700, color: "var(--ink-2)",
          }}>
            家人預警警戒值（選填）
          </div>
          <div style={{
            background: "var(--surface)", borderRadius: 16,
            border: "1px solid var(--line)", padding: 14, marginBottom: 16,
          }}>
            <p style={{
              margin: "0 0 12px", fontSize: "var(--fs-xs)", color: "var(--ink-2)", lineHeight: 1.55,
            }}>
              用於通知家人的異常預警。空白則用系統預設；可先「套用建議」再微調。
              目前生效：血壓高 {resolvedPreview.bpSystolicHigh}/{resolvedPreview.bpDiastolicHigh}、
              空腹血糖 {resolvedPreview.glucoseFastingHigh}、失聯 {resolvedPreview.inactivityDays} 天。
            </p>
            <button
              type="button"
              onClick={applySuggestedThresholds}
              style={{
                width: "100%", marginBottom: 12, padding: "10px 12px",
                borderRadius: 10, border: "1px solid var(--line-strong)",
                background: "var(--surface-warm)", fontWeight: 700,
                fontSize: "var(--fs-sm)", cursor: "pointer", fontFamily: "inherit",
              }}
            >
              依目前慢性病套用建議警戒值
            </button>
            <ThresholdField
              label="失聯天數"
              value={thresholds.inactivityDays}
              placeholder={String(resolvedPreview.inactivityDays)}
              onChange={(v) => setThresholdField("inactivityDays", v)}
            />
            <ThresholdField
              label="收縮壓偏高（mmHg）"
              value={thresholds.bpSystolicHigh}
              placeholder={String(resolvedPreview.bpSystolicHigh)}
              onChange={(v) => setThresholdField("bpSystolicHigh", v)}
            />
            <ThresholdField
              label="舒張壓偏高（mmHg）"
              value={thresholds.bpDiastolicHigh}
              placeholder={String(resolvedPreview.bpDiastolicHigh)}
              onChange={(v) => setThresholdField("bpDiastolicHigh", v)}
            />
            <ThresholdField
              label="空腹血糖偏高（mg/dL）"
              value={thresholds.glucoseFastingHigh}
              placeholder={String(resolvedPreview.glucoseFastingHigh)}
              onChange={(v) => setThresholdField("glucoseFastingHigh", v)}
            />
            <ThresholdField
              label="非空腹血糖偏高（mg/dL）"
              value={thresholds.glucoseHigh}
              placeholder={String(resolvedPreview.glucoseHigh)}
              onChange={(v) => setThresholdField("glucoseHigh", v)}
              last
            />
          </div>
        </>
      )}
    </SubPage>
  );
}

const miniInput: React.CSSProperties = {
  width: "100%", padding: "10px 12px",
  background: "var(--surface)", border: "1px solid var(--line-strong)",
  borderRadius: 8, fontSize: "var(--fs-sm)",
  outline: "none", fontFamily: "inherit",
};

/** 一天吃幾次就有幾個時間；可以改、加、刪（至少留一個） */
function ReminderTimes({ times, onChange }: { times: string[]; onChange: (times: string[]) => void }) {
  const list = times.length > 0 ? times : ["08:00"];
  const set = (idx: number, value: string) => {
    if (!value) return;
    onChange(Array.from(new Set(list.map((t, i) => (i === idx ? value : t)))).sort());
  };
  const add = () => {
    const next = ["08:00", "13:00", "19:00", "21:30"].find((t) => !list.includes(t)) ?? "12:00";
    onChange(Array.from(new Set([...list, next])).sort());
  };
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginTop: 10 }}>
      {list.map((t, idx) => (
        <div key={`${t}-${idx}`} style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <input
            type="time"
            aria-label={`第 ${idx + 1} 次吃藥時間`}
            value={t}
            onChange={(e) => set(idx, e.target.value)}
            style={{ ...miniInput, width: 120, margin: 0 }}
          />
          {list.length > 1 && (
            <button
              type="button"
              aria-label={`刪掉 ${t} 這一次`}
              onClick={() => onChange(list.filter((_, i) => i !== idx))}
              style={{ minWidth: 44, minHeight: 44, borderRadius: 10, border: "1px solid var(--line)", background: "var(--surface)", fontSize: "var(--fs-base)" }}
            >×</button>
          )}
        </div>
      ))}
      {list.length < 6 && (
        <button
          type="button"
          onClick={add}
          style={{ minHeight: 44, padding: "0 12px", borderRadius: 10, border: "1px dashed var(--line-strong)", background: "transparent", fontSize: "var(--fs-sm)", fontWeight: 700 }}
        >＋ 加一個時間</button>
      )}
    </div>
  );
}

function normalizeMedication(med: ProfileMedication): ProfileMedication {
  const reminderText = [med.time, med.dose].filter(Boolean).join(" ");
  return {
    ...med,
    dose: med.dose ?? "",
    time: med.time ?? "",
    reminder_enabled: med.reminder_enabled ?? true,
    reminder_times: med.reminder_times?.length
      ? med.reminder_times
      : inferMedicationReminderTimes(reminderText),
    taken_today: isTakenToday(med),
  };
}

function ThresholdField({
  label,
  value,
  placeholder,
  onChange,
  last,
}: {
  label: string;
  value?: number;
  placeholder: string;
  onChange: (v: string) => void;
  last?: boolean;
}) {
  return (
    <label style={{
      display: "block",
      marginBottom: last ? 0 : 10,
    }}>
      <div style={{ fontSize: "var(--fs-xs)", fontWeight: 700, color: "var(--ink-3)", marginBottom: 4 }}>
        {label}
      </div>
      <input
        type="number"
        value={value ?? ""}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        style={miniInput}
      />
    </label>
  );
}
