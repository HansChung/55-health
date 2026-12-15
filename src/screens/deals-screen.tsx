"use client";

// ────────────────────────────────────────────────
// 在地好康：全部合作活動列在這一頁（首頁只放一張入口卡）
// 跟使用者慢性病有關的排前面（伺服器排好）；捲到才記曝光，點了才記點擊
// ────────────────────────────────────────────────

import { useCallback, useEffect, useRef, useState } from "react";
import { SubPage } from "@/components/sub-page";
import { PartnerCampaignCard } from "@/components/partner-campaign-card";
import { LineOfficialCard } from "@/components/line-official-card";
import { api, type PartnerCampaign } from "@/lib/api-client";

interface DealsScreenProps {
  onBack: () => void;
  onOpenDeal: (campaign: PartnerCampaign) => void;
}

export function DealsScreen({ onBack, onOpenDeal }: DealsScreenProps) {
  const [campaigns, setCampaigns] = useState<PartnerCampaign[] | null>(null);
  const [failed, setFailed] = useState(false);
  /** 這次打開已經記過曝光的（同一則捲上捲下不重複記） */
  const seen = useRef(new Set<string>());

  const load = useCallback(() => {
    setFailed(false);
    api.listPartnerCampaigns()
      .then(({ campaigns }) => setCampaigns(campaigns))
      .catch((e) => {
        console.error("載入在地好康失敗:", e);
        setFailed(true);
      });
  }, []);

  useEffect(() => { load(); }, [load]);

  const onSeen = useCallback((campaign: PartnerCampaign) => {
    if (seen.current.has(campaign.id)) return;
    seen.current.add(campaign.id);
    api.trackPartnerCampaign(campaign.id, "impression").catch(console.error);
  }, []);

  const note = (text: string) => (
    <div style={{ fontSize: "var(--fs-base)", color: "var(--ink-2)", lineHeight: 1.6, padding: "24px 4px", textAlign: "center" }}>
      {text}
    </div>
  );

  return (
    <SubPage title="在地好康" onBack={onBack}>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", lineHeight: 1.5 }}>
          暖暖的合作店家和活動。點一下看詳細。
        </div>

        {failed ? (
          <>
            {note("好康沒有載入成功，請再試一次。")}
            <button
              onClick={load}
              style={{
                minHeight: 56, borderRadius: "var(--r-md)", border: "2px solid var(--primary)",
                background: "var(--surface)", color: "var(--primary-deep)",
                fontSize: "var(--fs-base)", fontWeight: 800, fontFamily: "inherit", cursor: "pointer",
              }}
            >
              再試一次
            </button>
          </>
        ) : campaigns === null ? (
          note("好康載入中…")
        ) : campaigns.length === 0 ? (
          note("現在還沒有好康。有新的會放在這裡，也會出現在首頁。")
        ) : (
          <>
            <div style={{ fontSize: "var(--fs-sm)", fontWeight: 800, color: "var(--ink-1)" }}>
              共 {campaigns.length} 則
            </div>
            {campaigns.map((campaign) => (
              <PartnerCampaignCard key={campaign.id} campaign={campaign} onClick={onOpenDeal} onSeen={onSeen} />
            ))}
          </>
        )}

        {/* 有新好康時在 LINE 上說（好康多了以後，不用每天打開來看） */}
        <div style={{ marginTop: 8 }}>
          <LineOfficialCard from="deals" text="有新的好康，55+ 會在 LINE 上告訴你。" />
        </div>
      </div>
    </SubPage>
  );
}
