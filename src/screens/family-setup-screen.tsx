"use client";

// ────────────────────────────────────────────────
// 家人幫忙設定：家人在「家人狀況」按「幫○○設定」打開
// 健康狀況和用藥、緊急聯絡卡用長輩自己的那兩頁（換成 familySetupBackend），回診提醒、報平安直接在這頁改
// 長輩沒打開「幫我設定」→ 說明怎麼請長輩打開，可以推播請長輩同意
// 規則見 lib/family-setup.ts
// ────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useState } from "react";
import { SubPage } from "@/components/sub-page";
import { Toggle } from "@/components/toggle";
import { ClinicAppointments } from "@/components/clinic-appointments";
import { ChronicDiseaseScreen } from "@/screens/chronic-disease-screen";
import { EmergencyCardScreen } from "@/screens/emergency-card-screen";
import { api, ApiError, familySetupBackend, type FamilySetupElder, type ProfileData } from "@/lib/api-client";
import { useToast } from "@/hooks/use-toast";
import { trackEvent } from "@/lib/telemetry";
import { CHECKIN_DEADLINES, checkinPausedUntil, checkinSetting, dayLabel, deadlineLabel, type CheckinDeadline } from "@/lib/daily-checkin";
import { conditionLabels } from "@/lib/ask";
import { normalizeEmergencyInfo, isEmergencyEmpty } from "@/lib/emergency-card";

type View = "menu" | "health" | "emergency";

export function FamilySetupScreen({ elderId, elderName, onBack }: { elderId: string; elderName: string; onBack: () => void }) {
  const backend = useMemo(() => familySetupBackend(elderId), [elderId]);
  const [elder, setElder] = useState<FamilySetupElder | null>(null);
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "noPermission" | "error">("loading");
  const [view, setView] = useState<View>("menu");
  const [reload, setReload] = useState(0);
  const name = elder?.name ?? elderName;

  useEffect(() => {
    let alive = true;
    setState("loading");
    api.familySetup(elderId)
      .then((r) => {
        if (!alive) return;
        setElder(r.elder);
        setProfile(r.profile);
        setState("ready");
      })
      .catch((e) => {
        if (!alive) return;
        setState(e instanceof ApiError && e.status === 403 ? "noPermission" : "error");
      });
    return () => { alive = false; };
  }, [elderId, reload]);

  // 從健康狀況頁回來要重讀（藥、慢性病可能改了，緊急聯絡卡也會顯示）
  const backToMenu = useCallback(() => { setView("menu"); setReload((n) => n + 1); }, []);

  if (state === "ready" && elder && view === "health") {
    return (
      <ChronicDiseaseScreen
        onBack={backToMenu}
        tier="free"
        backend={backend}
        elder={{ name, canMedicationReminders: elder.canMedicationReminders }}
      />
    );
  }
  if (state === "ready" && profile && view === "emergency") {
    return (
      <EmergencyCardScreen
        onBack={() => setView("menu")}
        profile={profile}
        onProfileUpdated={setProfile}
        onEditHealth={() => setView("health")}
        backend={backend}
        elderName={name}
      />
    );
  }

  return (
    <SubPage title={`幫${name}設定`} onBack={onBack} accent="linear-gradient(180deg, #DCEBD8 0%, transparent 100%)">
      {state === "loading" && <div style={{ padding: 40, textAlign: "center", color: "var(--ink-2)" }}>載入中…</div>}
      {state === "error" && (
        <div style={{ padding: 30, textAlign: "center" }}>
          <div style={{ marginBottom: 12, color: "var(--ink-2)" }}>沒讀到，請再試一次</div>
          <button type="button" className="btn-ghost" onClick={() => setReload((n) => n + 1)}>再試一次</button>
        </div>
      )}
      {state === "noPermission" && <AskPermission elderId={elderId} name={name} onRetry={() => setReload((n) => n + 1)} />}
      {state === "ready" && profile && elder && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", lineHeight: 1.6, background: "var(--surface-warm)", border: "1px solid var(--gold-soft)", borderRadius: "var(--r-md)", padding: 14 }}>
            💡 你在這裡改的，會直接變成{name}手機上的設定，也會推播告訴{name}。
          </div>

          <MenuRow
            icon="💊"
            title="健康狀況和用藥"
            detail={healthSummary(profile)}
            onClick={() => { trackEvent("family_setup_open", { part: "health" }); setView("health"); }}
          />
          <MenuRow
            icon="🆘"
            title="緊急聯絡卡"
            detail={emergencySummary(profile)}
            onClick={() => { trackEvent("family_setup_open", { part: "emergency" }); setView("emergency"); }}
          />
          <CheckinSetting
            name={name}
            profile={profile}
            onSave={async (value) => {
              const r = await backend.updateProfile({ daily_checkin: value });
              setProfile(r.profile);
            }}
          />
          <div className="card" style={{ padding: "4px 18px 18px" }}>
            <ClinicAppointments backend={backend} elderName={name} />
          </div>
        </div>
      )}
    </SubPage>
  );
}

function healthSummary(p: ProfileData): string {
  const conds = conditionLabels(p.chronic_conditions);
  const meds = (p.medications ?? []).length;
  const parts = [conds.length ? conds.join("、") : "還沒填慢性病", meds ? `${meds} 種藥` : "還沒有藥"];
  return parts.join("　·　");
}

function emergencySummary(p: ProfileData): string {
  const info = normalizeEmergencyInfo(p.emergency_contact);
  if (isEmergencyEmpty(info)) return "還沒填";
  return info.contacts.length ? `聯絡人：${info.contacts.map((c) => c.name || c.phone).join("、")}` : "已填，還沒有聯絡人";
}

function MenuRow({ icon, title, detail, onClick }: { icon: string; title: string; detail: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="card"
      style={{
        display: "flex", alignItems: "center", gap: 14, padding: "16px 18px", minHeight: 76, width: "100%",
        textAlign: "left", cursor: "pointer", fontFamily: "inherit", border: "1px solid var(--line)",
      }}
    >
      <span style={{ fontSize: 30 }}>{icon}</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: "var(--fs-lg)", fontWeight: 800, color: "var(--ink-1)" }}>{title}</span>
        <span style={{ display: "block", fontSize: "var(--fs-sm)", color: "var(--ink-2)", marginTop: 2 }}>{detail}</span>
      </span>
      <span style={{ fontSize: "var(--fs-lg)", color: "var(--ink-3)" }}>›</span>
    </button>
  );
}

function CheckinSetting({ name, profile, onSave }: {
  name: string;
  profile: ProfileData;
  onSave: (value: { on: boolean; deadline: CheckinDeadline }) => Promise<void>;
}) {
  const toast = useToast();
  const setting = checkinSetting(profile.notification_settings?.daily_checkin);
  const paused = checkinPausedUntil(setting);
  const [busy, setBusy] = useState(false);

  const save = async (value: { on: boolean; deadline: CheckinDeadline }) => {
    if (busy) return;
    setBusy(true);
    try {
      await onSave(value);
      trackEvent("family_setup_checkin", { on: value.on, deadline: value.deadline });
      toast.success(value.on ? `好了！${deadlineLabel(value.deadline)}前${name}沒報平安，會通知你` : "已經關掉每日報平安");
    } catch (e) {
      toast.error(e instanceof ApiError && !e.isNetwork ? e.message : "沒存成功，請再試一次");
    }
    setBusy(false);
  };

  return (
    <div className="card" style={{ padding: "16px 18px", opacity: busy ? 0.7 : 1 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <span style={{ fontSize: 30 }}>👋</span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: "var(--fs-lg)", fontWeight: 800 }}>每日報平安</span>
          <span style={{ display: "block", fontSize: "var(--fs-sm)", color: "var(--ink-2)", marginTop: 2, lineHeight: 1.5 }}>
            {name}每天按一下「我今天很好」；時間到了還沒按，先提醒{name}，再通知你
          </span>
        </span>
        <Toggle on={setting.on} onChange={(on) => save({ on, deadline: setting.deadline })} />
      </div>
      {setting.on && (
        <>
          <div style={{ fontSize: "var(--fs-sm)", fontWeight: 800, color: "var(--ink-2)", margin: "14px 0 8px" }}>幾點前要報平安</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            {CHECKIN_DEADLINES.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => h !== setting.deadline && save({ on: true, deadline: h })}
                style={{
                  minHeight: 52, borderRadius: 999, cursor: "pointer", fontFamily: "inherit",
                  background: h === setting.deadline ? "var(--primary-soft)" : "var(--surface)",
                  border: `2px solid ${h === setting.deadline ? "var(--primary)" : "var(--line)"}`,
                  fontSize: "var(--fs-base)", fontWeight: 700, color: "var(--ink-1)",
                }}
              >
                {deadlineLabel(h)}
              </button>
            ))}
          </div>
          {paused && (
            <div style={{ marginTop: 10, fontSize: "var(--fs-sm)", color: "var(--ink-2)" }}>
              {name}暫停到 {dayLabel(paused)}（出門或住院），這幾天不會通知你
            </div>
          )}
        </>
      )}
    </div>
  );
}

function AskPermission({ elderId, name, onRetry }: { elderId: string; name: string; onRetry: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState(false);

  const ask = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await api.requestFamilySetup(elderId);
      trackEvent("family_setup_request", { sent: r.sent });
      if (r.already) { onRetry(); return; }
      setAsked(true);
      toast.success(
        r.recent ? `剛剛已經問過${name}了，等${name}按同意`
          : r.sent > 0 ? `已經傳通知給${name}了`
          : `${name}的手機沒開通知，請當面或打電話請${name}打開`
      );
    } catch (e) {
      toast.error(e instanceof ApiError && !e.isNetwork ? e.message : "沒送出，請再試一次");
    }
    setBusy(false);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div className="card" style={{ padding: 20, lineHeight: 1.6 }}>
        <div style={{ fontSize: 40, textAlign: "center" }}>🤝</div>
        <div style={{ fontSize: "var(--fs-lg)", fontWeight: 800, textAlign: "center", margin: "6px 0 10px" }}>
          要{name}同意，你才能幫忙設定
        </div>
        <div style={{ fontSize: "var(--fs-base)", color: "var(--ink-2)" }}>
          同意後，你可以幫{name}設定用藥和提醒時間、回診提醒、緊急聯絡卡、每日報平安。
        </div>
      </div>
      <button type="button" className="btn-primary" onClick={ask} disabled={busy} style={{ width: "100%", opacity: busy ? 0.6 : 1 }}>
        {busy ? "送出中…" : asked ? "再問一次" : "📣 傳通知請他同意"}
      </button>
      <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", lineHeight: 1.6 }}>
        或請{name}打開暖暖：我的 → 家人共享 → 在你的名字下面打開「幫我設定」。
      </div>
      <button type="button" className="btn-ghost" onClick={onRetry} style={{ width: "100%" }}>
        {name}同意了，重新整理
      </button>
    </div>
  );
}
