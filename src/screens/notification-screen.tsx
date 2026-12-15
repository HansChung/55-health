"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { SubPage } from "@/components/sub-page";
import { Toggle } from "@/components/toggle";
import { api, type NotificationSettings } from "@/lib/api-client";
import { useToast } from "@/hooks/use-toast";
import { disablePush, enableWebPush, isNativePush, pushServerReady } from "@/lib/push/client";
import { TAIWAN_COUNTIES } from "@/lib/weather";
import { DAILY_WEATHER_HOUR } from "@/lib/daily-weather";
import { dailyWeatherAvailable, saveDailyWeather } from "@/lib/daily-weather-client";
import { CHECKIN_DEADLINES, checkinPausedUntil, checkinSetting, dayLabel, deadlineLabel, isCheckinDeadline, type CheckinDeadline } from "@/lib/daily-checkin";
import { pauseDailyCheckin, saveDailyCheckin } from "@/lib/daily-checkin-client";
import { CheckinPauseSheet } from "@/components/checkin-pause-sheet";

interface NotificationScreenProps {
  onBack: () => void;
}

const DEFAULT_SETTINGS: NotificationSettings = {
  meal_breakfast: { on: true, time: "07:00" },
  meal_lunch: { on: true, time: "12:00" },
  meal_dinner: { on: true, time: "18:00" },
  water: { on: true, interval_hours: 2 },
  walk: { on: true, time: "15:00" },
  blood_pressure: { on: false, times: ["08:00", "20:00"] },
  family_alerts: { on: true },
  web_push: { on: false },
};

export function NotificationScreen({ onBack }: NotificationScreenProps) {
  const toast = useToast();
  const [settings, setSettings] = useState<NotificationSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushConfigured, setPushConfigured] = useState(false);
  // iPhone App 裡是手機的原生通知（mount 後才知道，避免 hydration 不一致）
  const [nativePush, setNativePush] = useState(false);
  useEffect(() => { setNativePush(isNativePush()); }, []);
  const [weatherAvailable, setWeatherAvailable] = useState(false);
  const [weatherBusy, setWeatherBusy] = useState(false);
  const [weatherPicking, setWeatherPicking] = useState(false);
  const [checkinBusy, setCheckinBusy] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);

  useEffect(() => {
    Promise.all([
      api.getProfile(),
      api.getVapidPublicKey().catch(() => ({ configured: false, publicKey: null, apns: false })),
    ])
      .then(([{ profile }, vapid]) => {
        if (profile.notification_settings) {
          setSettings({ ...DEFAULT_SETTINGS, ...profile.notification_settings });
        }
        setPushConfigured(pushServerReady(vapid));
      })
      .catch(console.error)
      .finally(() => setLoading(false));
    dailyWeatherAvailable().then(setWeatherAvailable).catch(() => undefined);
  }, []);

  // 每天早上天氣：開（沒選縣市就先選）、關（縣市留著，下次打開不用再選）、換縣市
  const saveWeather = async (on: boolean, county: string | null) => {
    if (on && !county) {
      setWeatherPicking(true);
      toast.info("先選你住的縣市");
      return;
    }
    setWeatherBusy(true);
    try {
      const updated = await saveDailyWeather({ on, county });
      setSettings({ ...DEFAULT_SETTINGS, ...(updated.notification_settings ?? {}) });
      setWeatherPicking(false);
      if (on) toast.success(`每天早上 ${DAILY_WEATHER_HOUR} 點告訴你${county}的天氣`);
    } catch (e) {
      console.error("儲存天氣提醒失敗:", e);
      toast.error(on ? "要按「允許」通知才收得到，請再試一次" : "沒存成功，請再試一次。");
    }
    setWeatherBusy(false);
  };
  // 每日平安打卡：開關、換時間（關掉時時間留著）
  const checkin = checkinSetting(settings.daily_checkin);
  const saveCheckin = async (on: boolean, deadline: CheckinDeadline) => {
    setCheckinBusy(true);
    try {
      const { profile, pushOk } = await saveDailyCheckin({ on, deadline });
      setSettings({ ...DEFAULT_SETTINGS, ...(profile.notification_settings ?? {}) });
      if (on) {
        toast.success(
          pushOk
            ? `${deadlineLabel(deadline)}前沒按「我今天很好」，先提醒你，兩小時後通知家人`
            : `${deadlineLabel(deadline)}前沒按會通知家人（這支手機沒開通知，收不到提醒）`
        );
      }
    } catch (e) {
      console.error("儲存平安打卡失敗:", e);
      toast.error("沒存成功，請再試一次。");
    }
    setCheckinBusy(false);
  };
  // 出門、住院：暫停幾天／提早恢復
  const pausedUntil = checkinPausedUntil(checkin);
  const resumeCheckin = async () => {
    setCheckinBusy(true);
    try {
      const profile = await pauseDailyCheckin(null);
      setSettings({ ...DEFAULT_SETTINGS, ...(profile.notification_settings ?? {}) });
      toast.success("恢復了，照常每天報平安");
    } catch (e) {
      console.error("恢復平安打卡失敗:", e);
      toast.error("沒恢復成功，請再試一次。");
    }
    setCheckinBusy(false);
  };
  const weatherCounty = settings.daily_weather?.county ?? null;
  const weatherOn = Boolean(settings.daily_weather?.on && weatherCounty);

  const updateSetting = async (key: keyof NotificationSettings, value: unknown) => {
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);
    setSaving(true);
    try {
      await api.updateProfile({ notification_settings: newSettings });
    } catch (e) {
      console.error("儲存通知設定失敗:", e);
      toast.error("沒存成功，請再試一次。");
    }
    setSaving(false);
  };

  const toggleWebPush = async (on: boolean) => {
    if (!on) {
      setPushBusy(true);
      try {
        await disablePush();
        await updateSetting("web_push", { on: false });
        toast.success(isNativePush() ? "已關閉這支手機的通知。" : "已關閉瀏覽器推播。");
      } catch (e) {
        console.error(e);
        toast.error("關閉推播失敗，請再試一次。");
      }
      setPushBusy(false);
      return;
    }

    if (!pushConfigured) {
      toast.info(isNativePush() ? "iPhone 通知還在準備中，請晚一點再試。" : "伺服器尚未設定推播金鑰，請管理員設定 VAPID。");
      return;
    }

    setPushBusy(true);
    try {
      await enableWebPush();
      await updateSetting("web_push", { on: true });
      // 馬上送一則給自己，確認真的收得到
      api.testPush().catch(() => undefined);
      toast.success(isNativePush() ? "已開啟這支手機的通知。有事會馬上通知您（戴 Apple Watch 也會收到）。" : "已開啟瀏覽器推播。異常時會即時通知您。");
    } catch (e) {
      console.error(e);
      const msg = e instanceof Error ? e.message : "開啟推播失敗";
      toast.error(msg);
      setSettings((s) => ({ ...s, web_push: { on: false } }));
    }
    setPushBusy(false);
  };

  return (
    <SubPage title="提醒通知" onBack={onBack}>
      {loading ? (
        <div style={{ textAlign: "center", padding: 40, color: "var(--ink-2)" }}>載入中…</div>
      ) : (
        <>
          <div style={{
            display: "flex", gap: 14, marginBottom: 22,
            padding: "14px 16px",
            background: "var(--surface-warm)",
            borderRadius: "var(--r-md)", border: "1px solid var(--line)",
          }}>
            <div style={{
              width: 44, height: 44, borderRadius: "50%",
              background: "var(--primary-soft)", flexShrink: 0,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <Icon name="bell" size={24} color="var(--primary-deep)" />
            </div>
            <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", lineHeight: 1.5, flex: 1 }}>
              適合的提醒會讓您更安心。<strong style={{ color: "var(--primary-deep)" }}>不會太多</strong>，只在該提醒的時候才響。
              {saving && <span style={{ color: "var(--sage)", marginLeft: 6 }}>儲存中…</span>}
            </div>
          </div>

          <SectionTitle>用餐提醒</SectionTitle>
          <Card>
            <NotifRow icon="🍚" label="早餐記錄"
              time={settings.meal_breakfast?.time ?? "07:00"}
              on={settings.meal_breakfast?.on ?? true}
              onChange={(on) => updateSetting("meal_breakfast", { ...settings.meal_breakfast, on })}
            />
            <NotifRow icon="🍱" label="午餐記錄"
              time={settings.meal_lunch?.time ?? "12:00"}
              on={settings.meal_lunch?.on ?? true}
              onChange={(on) => updateSetting("meal_lunch", { ...settings.meal_lunch, on })}
            />
            <NotifRow icon="🍲" label="晚餐記錄"
              time={settings.meal_dinner?.time ?? "18:00"}
              on={settings.meal_dinner?.on ?? true}
              onChange={(on) => updateSetting("meal_dinner", { ...settings.meal_dinner, on })}
              last
            />
          </Card>

          <SectionTitle>健康提醒</SectionTitle>
          <Card>
            <NotifRow icon="💧" label="喝水提醒"
              time={`每 ${settings.water?.interval_hours ?? 2} 小時一次`}
              on={settings.water?.on ?? true}
              onChange={(on) => updateSetting("water", { ...settings.water, on })}
            />
            <NotifRow icon="🚶" label="散步提醒"
              time={settings.walk?.time ?? "15:00"}
              on={settings.walk?.on ?? true}
              onChange={(on) => updateSetting("walk", { ...settings.walk, on })}
            />
            <NotifRow icon="🩺" label="量血壓"
              time={(settings.blood_pressure?.times ?? ["08:00", "20:00"]).join(" · ")}
              on={settings.blood_pressure?.on ?? false}
              onChange={(on) => updateSetting("blood_pressure", { ...settings.blood_pressure, on })}
              last
            />
          </Card>

          {weatherAvailable && (
            <>
              <SectionTitle>每天早上</SectionTitle>
              <Card>
                <NotifRow icon="🌤️" label="天氣和健康提醒"
                  time={
                    weatherBusy
                      ? "處理中…"
                      : weatherCounty
                        ? `${String(DAILY_WEATHER_HOUR).padStart(2, "0")}:00 · ${weatherCounty}`
                        : "選縣市後開啟"
                  }
                  on={weatherOn}
                  onChange={(on) => saveWeather(on, weatherCounty)}
                  last={!(weatherOn || weatherPicking)}
                />
                {(weatherOn || weatherPicking) && (
                  <label style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", fontSize: "var(--fs-base)" }}>
                    <span style={{ flexShrink: 0, color: "var(--ink-2)" }}>縣市</span>
                    <select
                      value={weatherCounty ?? ""}
                      disabled={weatherBusy}
                      onChange={(e) => e.target.value && saveWeather(true, e.target.value)}
                      style={{
                        flex: 1, minHeight: 48, padding: "8px 10px", borderRadius: 12, fontSize: "var(--fs-base)",
                        border: "2px solid var(--line-strong)", background: "var(--surface)", color: "var(--ink-1)",
                      }}
                    >
                      <option value="">請選縣市</option>
                      {TAIWAN_COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </label>
                )}
              </Card>
            </>
          )}

          <SectionTitle>每日平安打卡</SectionTitle>
          <Card>
            <NotifRow icon="👋" label="沒報平安就通知家人"
              time={checkinBusy ? "處理中…" : `每天${deadlineLabel(checkin.deadline)}前按「我今天很好」`}
              on={checkin.on}
              onChange={(on) => saveCheckin(on, checkin.deadline)}
              last={!checkin.on}
            />
            {checkin.on && (
              <label style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", fontSize: "var(--fs-base)" }}>
                <span style={{ flexShrink: 0, color: "var(--ink-2)" }}>幾點前</span>
                <select
                  value={checkin.deadline}
                  disabled={checkinBusy}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (isCheckinDeadline(v)) void saveCheckin(true, v);
                  }}
                  style={{
                    flex: 1, minHeight: 48, padding: "8px 10px", borderRadius: 12, fontSize: "var(--fs-base)",
                    border: "2px solid var(--line-strong)", background: "var(--surface)", color: "var(--ink-1)",
                  }}
                >
                  {CHECKIN_DEADLINES.map((h) => <option key={h} value={h}>{deadlineLabel(h)}</option>)}
                </select>
              </label>
            )}
            {checkin.on && (
              <div style={{
                display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10,
                padding: "12px 16px", borderTop: "1px solid var(--line)", fontSize: "var(--fs-base)",
              }}>
                <span style={{ flex: "1 1 180px", lineHeight: 1.5, fontWeight: pausedUntil ? 800 : 400, color: pausedUntil ? "var(--ink-1)" : "var(--ink-2)" }}>
                  {pausedUntil ? `⏸️ 暫停到 ${dayLabel(pausedUntil)}，這幾天不會通知家人` : "要出門、住院？可以先暫停幾天"}
                </span>
                <button
                  type="button"
                  className="btn-ghost"
                  disabled={checkinBusy}
                  style={{ minHeight: 48, padding: "8px 18px", fontSize: "var(--fs-base)", flexShrink: 0 }}
                  onClick={() => (pausedUntil ? void resumeCheckin() : setPauseOpen(true))}
                >
                  {pausedUntil ? "恢復" : "⏸️ 暫停幾天"}
                </button>
              </div>
            )}
          </Card>
          {pauseOpen && (
            <CheckinPauseSheet
              onClose={() => setPauseOpen(false)}
              onDone={(profile) => setSettings({ ...DEFAULT_SETTINGS, ...(profile.notification_settings ?? {}) })}
            />
          )}

          <SectionTitle>家人通知</SectionTitle>
          <Card>
            <NotifRow icon="👨" label="家人收到警示"
              time="連續沒吃飯 / 健康異常（Email）"
              on={settings.family_alerts?.on ?? true}
              onChange={(on) => updateSetting("family_alerts", { on })}
            />
            <NotifRow
              icon="📲"
              label={nativePush ? "手機即時通知" : "瀏覽器即時推播"}
              time={
                pushBusy
                  ? "處理中…"
                  : pushConfigured
                    ? "異常預警可推到此裝置（需允許通知）"
                    : "伺服器尚未設定推播金鑰"
              }
              on={settings.web_push?.on ?? false}
              onChange={toggleWebPush}
              last
            />
          </Card>

          <div style={{
            marginTop: 24, padding: 14,
            background: "var(--surface-warm)", borderRadius: 12,
            fontSize: "var(--fs-xs)", color: "var(--ink-3)", textAlign: "center", lineHeight: 1.55,
          }}>
            {nativePush
              ? "需要允許通知；有戴 Apple Watch 的話，手機鎖著時通知也會出現在手錶上。"
              : "瀏覽器推播需允許通知權限；關閉分頁後仍可能收到（依瀏覽器而定）。用餐／喝水等定時提醒在原生 App 背景排程較穩定。"}
          </div>

          <div style={{ height: 24 }} />
        </>
      )}
    </SubPage>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      fontSize: "var(--fs-sm)", fontWeight: 700,
      color: "var(--ink-2)", margin: "20px 4px 10px", letterSpacing: "0.5px",
    }}>{children}</div>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      background: "var(--surface)", borderRadius: "var(--r-lg)",
      border: "1px solid var(--line)", overflow: "hidden",
      boxShadow: "var(--shadow-sm)",
    }}>{children}</div>
  );
}

function NotifRow({ icon, label, time, on, onChange, last }: {
  icon: string; label: string; time: string; on: boolean; onChange: (on: boolean) => void; last?: boolean;
}) {
  return (
    <div style={{
      padding: "14px 16px",
      display: "flex", alignItems: "center", gap: 14,
      borderBottom: last ? "none" : "1px solid var(--line)",
    }}>
      <div style={{
        width: 44, height: 44, borderRadius: 12,
        background: "var(--bg-deep)",
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: 22, flexShrink: 0,
      }}>{icon}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: "var(--fs-base)", fontWeight: 600 }}>{label}</div>
        <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)" }}>{time}</div>
      </div>
      <Toggle on={on} onChange={onChange} />
    </div>
  );
}
