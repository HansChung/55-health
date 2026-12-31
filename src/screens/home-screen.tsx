"use client";

// ────────────────────────────────────────────────
// 首頁：一打開就是生活羅盤（「今天想做什麼？」五個類別＋中間問暖暖），點一類換到類別頁
// 羅盤上面只准放一樣矮的東西：報平安的按鈕（一顆，或一行「今天報過了」）——再多，小螢幕開大字時羅盤就被擠到第一個畫面外
// 羅盤下面：今天要緊的事（回診、生日、家人狀況、還沒吃的藥；有才出現）→ 找功能（打字或用說的）、全部功能 → 詢問卡和提醒
// 熱量環、暖暖的建議、三餐在「飲食」分頁（diet-screen）
// ────────────────────────────────────────────────

import { useState, useEffect } from "react";
import type { NotificationSettings, PartnerCampaign, ProfileData, ProfileMedication } from "@/lib/api-client";
import type { HealthAlert } from "@/lib/health-alerts";
import { Icon } from "@/components/icons";
import { LockedFeatureCard } from "@/components/locked-feature-card";
import { NavCard } from "@/components/nav-card";
import { DailyWeatherCard } from "@/components/daily-weather-card";
import { DailyCheckinCard } from "@/components/daily-checkin-card";
import { DictationButton } from "@/components/dictation-button";
import { FeatureRowList } from "@/components/feature-row";
import { LifeCompass } from "@/components/life-compass";
import { UpcomingAppointmentCard } from "@/components/upcoming-appointment-card";
import { UpcomingBirthdayCard } from "@/components/upcoming-birthday-card";
import { FamilyVoiceHomeCard } from "@/components/family-voice";
import { hasFeature, type SubscriptionTier } from "@/lib/feature-gates";
import { COMPASS_CENTER, COMPASS_DIRECTIONS, categoryItems, searchMenu, type MenuActions, type MenuId } from "@/lib/feature-menu";
import type { CategoryView } from "@/screens/category-screen";
import { usePaymentsHidden } from "@/lib/native-app";
import { dailyHighlight } from "@/lib/partner-deals";
import { NewYearCard } from "@/components/new-year-card";
import { LineOfficialCard } from "@/components/line-official-card";

/** 從哪裡打開功能的（記錄用） */
export type MenuSource = "search" | "category" | "all" | "ask" | "daily";

interface HomeScreenProps {
  /** 類別頁開著的時候首頁先藏起來（不卸載：捲到哪裡、卡片讀到的資料都還在） */
  hidden?: boolean;
  displayName?: string | null;
  subscriptionTier: SubscriptionTier;
  menuActions: MenuActions;
  onMealPhoto?: () => void;
  onReviewDay?: () => void;
  onOpen: (id: MenuId, from: MenuSource) => void;
  onCategory: (category: CategoryView) => void;
  medicationReminders?: { med: ProfileMedication; time: string }[];
  onTakeMedication?: (medication: ProfileMedication, time: string) => void;
  healthAlerts?: HealthAlert[];
  onAlertsCenter?: () => void;
  /** 在地好康（全部）：首頁只拿來挑今天推薦的一則、算有幾則 */
  partnerCampaigns?: PartnerCampaign[];
  /** 打開好康頁 */
  onDeals?: () => void;
  /** 今天、明天有回診時的卡片點下去 */
  onClinic?: () => void;
  /** 3 天內有家人生日時的卡片點下去 */
  onBirthdays?: () => void;
  /** 家人的話（家人錄的語音留言）；功能關掉就沒有 */
  onVoiceNotes?: () => void;
  /** 變了就重新讀家人的話（登入好了、從功能頁回到首頁） */
  voiceRefreshKey?: string;
  caregiver?: { count: number; needsAttention: boolean } | null;
  onCaregiver?: () => void;
  /** 報平安、每天早上天氣：還沒設定過就在首頁問一次 */
  notificationSettings?: NotificationSettings | null;
  onProfileUpdated?: (profile: ProfileData) => void;
}

const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];
/** 還沒吃的藥先顯示幾個（多的按「還有 N 個」展開），羅盤才不會被擠到下面 */
const MEDS_SHOWN = 2;

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 11) return "早安";
  if (h < 18) return "午安";
  return "晚安";
}

function getDateLabel(): string {
  const d = new Date();
  return `${d.getMonth() + 1}月${d.getDate()}日　星期${WEEKDAYS[d.getDay()]}`;
}

export function HomeScreen({
  hidden = false, displayName, subscriptionTier, menuActions, onOpen, onCategory,
  medicationReminders = [], onTakeMedication, healthAlerts = [], onAlertsCenter,
  partnerCampaigns = [], onDeals, onClinic, onBirthdays, onVoiceNotes, voiceRefreshKey = "", caregiver = null, onCaregiver,
  notificationSettings, onProfileUpdated, onMealPhoto, onReviewDay,
}: HomeScreenProps) {
  const noPay = usePaymentsHidden();
  const dealHighlight = dailyHighlight(partnerCampaigns);
  const [query, setQuery] = useState("");
  const [allMeds, setAllMeds] = useState(false);

  const has = (id: MenuId) => Boolean(menuActions[id]);
  const available = (Object.keys(menuActions) as MenuId[]).filter(has);
  const directions = COMPASS_DIRECTIONS.filter((d) => categoryItems(d).some(has));
  const centerEnabled = categoryItems(COMPASS_CENTER).some(has);

  const [hour, setHour] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setHour(new Date().getHours());
    update();
    const timer = window.setInterval(update, 60000);
    document.addEventListener("visibilitychange", update);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", update); };
  }, []);
  const daily = hour === null ? null
    : hour < 11 && menuActions.weather && hasFeature(subscriptionTier, "weather")
      ? { label: "🌤 出門前，看看今天天氣", open: () => onOpen("weather", "daily") }
    : hour >= 11 && hour < 14 && onMealPhoto
      ? { label: "📷 午餐吃什麼？拍下來", open: onMealPhoto }
    : hour >= 18 && onReviewDay
      ? { label: "📖 看看今天的飲食記錄", open: onReviewDay }
    : menuActions.brain_game && hasFeature(subscriptionTier, "brain_game")
      ? { label: "🧩 玩一題，動動腦", open: () => onOpen("brain_game", "daily") }
    : null;

  const searching = query.trim().length > 0;
  const results = searching ? searchMenu(query, available) : [];
  const meds = allMeds ? medicationReminders : medicationReminders.slice(0, MEDS_SHOWN);

  return (
    <div className="scroll-area" style={{ flex: 1, overflowY: "auto", paddingBottom: 140, display: hidden ? "none" : undefined }}>
      <div style={{ padding: "8px 24px 0" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", marginBottom: 4 }}>
              {getDateLabel()}
            </div>
            <h1 style={{ fontSize: "var(--fs-xl)", fontWeight: 800, margin: 0, letterSpacing: "-0.5px" }}>
              {getGreeting()}，{displayName || "您"}
            </h1>
          </div>
          <button onClick={onAlertsCenter} aria-label="提醒通知中心" style={{
            width: 52, height: 52, borderRadius: "50%",
            background: "var(--surface)", border: "1px solid var(--line)",
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: "var(--shadow-sm)", position: "relative", flexShrink: 0,
          }}>
            <Icon name="bell" size={26} color="var(--ink-1)" />
            {(healthAlerts.length > 0 || medicationReminders.length > 0) && (
              <span style={{
                position: "absolute", top: 10, right: 12,
                width: 10, height: 10, borderRadius: "50%",
                background: "var(--primary)", border: "2px solid var(--surface)",
              }} />
            )}
          </button>
        </div>
      </div>

      {/* 報平安（矮版）：每天要按的，唯一放在羅盤上面的東西 */}
      {onProfileUpdated && (
        <div data-tour="checkin">
          <DailyCheckinCard only="active" compact settings={notificationSettings} onSaved={onProfileUpdated} />
        </div>
      )}

      {/* 生活羅盤：選一類 */}
      <section aria-label="生活羅盤" style={{ paddingTop: 18 }}>
        <h2 style={{ fontSize: "var(--fs-lg)", fontWeight: 800, margin: 0, padding: "0 24px 8px" }}>今天想做什麼？</h2>
        <div data-tour="compass">
          <LifeCompass directions={directions} centerEnabled={centerEnabled} onPick={onCategory} />
        </div>
        {/* 說明放羅盤下面：放上面會多佔一行，小螢幕就看不到整個羅盤。字要短：320 px 開大字時一行放不下九個字 */}
        <div style={{ padding: "14px 24px 0", textAlign: "center", fontSize: "var(--fs-base)", fontWeight: 700, color: "var(--ink-2)" }}>👆 按一個看看</div>
      </section>

      {/* 今天要緊的事：有才出現（排在羅盤下面）。家人錄的話最先：每天回來打開的理由 */}
      {onVoiceNotes && <FamilyVoiceHomeCard onOpenAll={onVoiceNotes} refreshKey={voiceRefreshKey} />}
      {onClinic && <UpcomingAppointmentCard onOpen={onClinic} />}
      {onBirthdays && <UpcomingBirthdayCard onOpen={onBirthdays} />}
      {caregiver && onCaregiver && (
        <NavCard
          onClick={onCaregiver}
          emoji={caregiver.needsAttention ? "🔔" : "👨‍👩‍👧"}
          title="家人狀況"
          subtitle={
            caregiver.needsAttention
              ? `有長輩需要您關心　·　共 ${caregiver.count} 位`
              : `關心中的長輩 ${caregiver.count} 位　·　一切正常`
          }
          background={caregiver.needsAttention
            ? "linear-gradient(135deg, #FBE8EC 0%, #FFFFFF 100%)"
            : "linear-gradient(135deg, #EAF3E7 0%, #FFFFFF 100%)"}
          borderColor={caregiver.needsAttention ? "#E4A9B5" : "#C3DDBB"}
          iconBg={caregiver.needsAttention ? "#F7D7DE" : "#D5E8CE"}
        />
      )}
      {medicationReminders.length > 0 && (
        <div style={{ padding: "18px 24px 0" }}>
          <div className="card" style={{ padding: 16, border: "1px solid #F7BFC6", background: "linear-gradient(135deg, #FFF6F7 0%, #FFFFFF 100%)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
              <span style={{ fontSize: 22 }} aria-hidden="true">💊</span>
              <div style={{ fontSize: "var(--fs-base)", fontWeight: 800, color: "var(--berry)" }}>
                今天還沒吃的藥
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {meds.map(({ med, time }, index) => (
                <div key={`${med.name}-${time}-${index}`} style={{
                  display: "flex", alignItems: "center", gap: 10,
                  padding: 12, borderRadius: 14,
                  background: "var(--surface)", border: "1px solid var(--line)",
                }}>
                  <div style={{ fontSize: "var(--fs-sm)", fontWeight: 800, color: "var(--primary-deep)", minWidth: 48 }}>
                    {time}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: "var(--fs-base)", fontWeight: 700 }}>{med.name}</div>
                    {med.dose && <div style={{ fontSize: "var(--fs-xs)", color: "var(--ink-2)" }}>{med.dose}</div>}
                  </div>
                  <button
                    onClick={() => onTakeMedication?.(med, time)}
                    style={{
                      padding: "8px 14px", minHeight: 48, borderRadius: 999,
                      background: "var(--sage-soft)", color: "#4F7A4E",
                      fontSize: "var(--fs-sm)", fontWeight: 800,
                      border: "1px solid #B5D2B0",
                    }}
                  >
                    已吃
                  </button>
                </div>
              ))}
            </div>
            {medicationReminders.length > MEDS_SHOWN && (
              <button
                type="button"
                onClick={() => setAllMeds((v) => !v)}
                style={{ width: "100%", minHeight: 48, marginTop: 8, fontSize: "var(--fs-sm)", fontWeight: 800, color: "var(--primary-deep)" }}
              >
                {allMeds ? "收起來" : `還有 ${medicationReminders.length - MEDS_SHOWN} 個，點這裡看`}
              </button>
            )}
          </div>
        </div>
      )}

      {daily && !searching && (
        <div style={{ padding: "18px 24px 0" }}>
          <button type="button" className="btn-ghost" style={{ width: "100%", minHeight: 56, whiteSpace: "normal" }} onClick={daily.open}>
            {daily.label}
          </button>
        </div>
      )}

      {/* 找不到：打字或用說的 */}
      <section aria-label="找功能" style={{ padding: "24px 24px 0" }}>
        {/* 帶路圈這一塊：標題、輸入框、用說的（不含下面的結果和全部功能） */}
        <div data-tour="search">
          <label htmlFor="feature-search" style={{ display: "block", fontSize: "var(--fs-base)", fontWeight: 800, marginBottom: 8 }}>
            🔎 找功能
          </label>
          <div style={{ display: "flex", gap: 8, alignItems: "stretch" }}>
            <input
              id="feature-search"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value.slice(0, 40))}
              placeholder="例如：我想量血壓"
              enterKeyHint="search"
              style={{
                flex: 1, minWidth: 0, minHeight: 60, padding: "0 16px", fontSize: "var(--fs-base)", fontFamily: "inherit",
                color: "var(--ink-1)", background: "var(--surface)", border: "2px solid var(--line-strong)", borderRadius: "var(--r-md)",
              }}
            />
            {searching && (
              <button type="button" onClick={() => setQuery("")} className="btn-ghost" style={{ minHeight: 60, minWidth: 72, padding: "0 12px" }}>
                清除
              </button>
            )}
          </div>
          <div style={{ marginTop: 8 }}>
            <DictationButton where="features_search" onText={(t) => setQuery(t.slice(0, 40))} />
          </div>
        </div>
        {searching && (
          <div aria-live="polite" style={{ marginTop: 14 }}>
            {results.length > 0 ? (
              <>
                <div style={{ fontSize: "var(--fs-base)", fontWeight: 800, marginBottom: 10 }}>找到 {results.length} 個</div>
                <FeatureRowList ids={results} onOpen={(id) => onOpen(id, "search")} />
              </>
            ) : (
              <div className="card" style={{ border: "1px solid var(--line)", textAlign: "center" }}>
                <div style={{ fontSize: "var(--fs-base)", fontWeight: 800 }}>找不到「{query.trim()}」</div>
                <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", marginTop: 6, lineHeight: 1.5 }}>換個說法試試，或直接問暖暖</div>
                {menuActions.ask && (
                  <button type="button" onClick={() => onOpen("ask", "search")} className="btn-primary" style={{ width: "100%", marginTop: 14, minHeight: 60 }}>
                    💬 問暖暖
                  </button>
                )}
              </div>
            )}
          </div>
        )}
        <button type="button" onClick={() => onCategory("all")} className="btn-ghost" style={{ width: "100%", marginTop: 16, minHeight: 60 }}>
          📋 看全部功能
        </button>
      </section>

      {/* 新年賀卡（到 2027/1/7，網頁版限定）：在羅盤、今天要緊的事和搜尋下面，不把吃藥／回診擠下去 */}
      <NewYearCard />
      {/* 只問一次的詢問卡：報平安、每天早上天氣 */}
      {onProfileUpdated && <DailyCheckinCard only="offer" settings={notificationSettings} onSaved={onProfileUpdated} />}
      {onProfileUpdated && <DailyWeatherCard settings={notificationSettings} onSaved={onProfileUpdated} />}

      {!noPay && !hasFeature(subscriptionTier, "medication_reminders") && (
        <div style={{ padding: "18px 24px 0" }}>
          <LockedFeatureCard
            feature="medication_reminders"
            title="用藥提醒"
            description="升級專業版後，可記錄藥物時間並在首頁提醒今天還沒吃的藥。"
            compact
          />
        </div>
      )}

      {healthAlerts.length > 0 && (
        <div style={{ padding: "18px 24px 0" }}>
          <div className="card" style={{ padding: 18 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <Icon name="bell" size={20} color="var(--primary-deep)" />
              <div style={{ fontSize: "var(--fs-base)", fontWeight: 800, flex: 1 }}>暖暖提醒</div>
              {hasFeature(subscriptionTier, "alerts_center") && (
                <button
                  onClick={onAlertsCenter}
                  style={{ fontSize: "var(--fs-xs)", color: "var(--primary-deep)", fontWeight: 800 }}
                >
                  查看全部
                </button>
              )}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {healthAlerts.map((alert, index) => (
                <div key={`${alert.title}-${index}`} style={{
                  padding: 12, borderRadius: 14,
                  background: alert.level === "warning" ? "#FFF3DF" : "var(--surface-warm)",
                  border: alert.level === "warning" ? "1px solid var(--gold-soft)" : "1px solid var(--line)",
                }}>
                  <div style={{ fontSize: "var(--fs-sm)", fontWeight: 800, color: "var(--primary-deep)", marginBottom: 4 }}>
                    {alert.title}
                  </div>
                  <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", lineHeight: 1.5 }}>
                    {alert.message}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {!noPay && !hasFeature(subscriptionTier, "health_alerts") && (
        <div style={{ padding: "18px 24px 0" }}>
          <LockedFeatureCard
            feature="health_alerts"
            title="暖暖提醒"
            description="升級專業版後，可看到血壓、血糖、用藥與餐點狀態提醒。"
            compact
          />
        </div>
      )}

      {/* 在地好康：首頁只放一張入口卡（今天推薦一則＋看全部），全部的在好康頁 */}
      {dealHighlight && onDeals && (
        <div style={{ padding: "18px 24px 0" }}>
          <button
            onClick={onDeals}
            style={{
              width: "100%", textAlign: "left", fontFamily: "inherit", cursor: "pointer",
              background: "linear-gradient(135deg, #F7E6BD 0%, #FFFFFF 100%)",
              borderRadius: "var(--r-lg)", padding: 16,
              border: "1px solid var(--gold-soft)", boxShadow: "var(--shadow-sm)",
              display: "flex", alignItems: "center", gap: 12,
            }}
          >
            <div style={{
              width: 48, height: 48, borderRadius: 14, background: "var(--surface)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 26, flexShrink: 0,
            }}>
              🛍️
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: "var(--fs-base)", fontWeight: 800, color: "var(--ink-1)" }}>
                在地好康
              </div>
              <div style={{
                fontSize: "var(--fs-sm)", color: "var(--ink-2)", lineHeight: 1.4, marginTop: 2,
                overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
              }}>
                今天推薦：{dealHighlight.title}
              </div>
              <div style={{ fontSize: "var(--fs-sm)", color: "var(--primary-deep)", fontWeight: 800, marginTop: 4 }}>
                看全部 {partnerCampaigns.length} 則
              </div>
            </div>
            <Icon name="chevronR" size={22} color="var(--ink-3)" />
          </button>
        </div>
      )}

      {/* 55+ 的 LINE 官方帳號：加過或按「不用了」就不再出現 */}
      <div style={{ padding: "18px 24px 0" }}>
        <LineOfficialCard from="home" dismissible />
      </div>

      {!noPay && !hasFeature(subscriptionTier, "partner_offers") && (
        <div style={{ padding: "18px 24px 0" }}>
          <LockedFeatureCard
            feature="partner_offers"
            title="在地好康與合作優惠"
            description="升級專業版後，可看到適合您的健康友善合作活動與優惠。"
            compact
          />
        </div>
      )}
    </div>
  );
}
