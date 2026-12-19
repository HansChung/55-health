import { lk888ApiKey, lk888BaseUrl } from "./lk888";
import { ttsModel, BACKUP_TTS_MODEL, CLONE_TTS_MODEL } from "./lk888-tts";
import { resolveGeminiConfig } from "./gemini";
import { videoModel } from "./lk888-video";
import { SONG_MODEL } from "./lk888-music";

export async function modelHealth() {
  const key = lk888ApiKey();
  const models: [string, string][] = [["遊記配音", ttsModel()], ["我的聲音", CLONE_TTS_MODEL],
    ["單張影片", videoModel()], ["遊記 MV", SONG_MODEL]];
  if (process.env.LK888_TTS_FALLBACK_MODEL !== "none" && ttsModel() !== BACKUP_TTS_MODEL) {
    models.push(["備援配音", BACKUP_TTS_MODEL]);
  }
  for (const task of ["text", "vision"] as const) {
    const config = resolveGeminiConfig(process.env, { task });
    if (config.provider === "lk888") models.push([task === "text" ? "問暖暖" : "照片辨識", config.model]);
  }
  return Promise.all(models.map(async ([label, model]) => {
    let status = "查詢失敗";
    if (!key) status = "未設定金鑰";
    else try {
      const res = await fetch(`${lk888BaseUrl()}/v1/skills/models/${encodeURIComponent(model)}/pricing`, {
        headers: { Authorization: `Bearer ${key}` }, cache: "no-store", signal: AbortSignal.timeout(3500),
      });
      if (res.status === 404) status = "模型已停用或不存在";
      else if (res.ok) {
        const body = await res.json();
        if (body.available_for_this_key === true) status = "可用";
        if (body.available_for_this_key === false) {
          status = ["no_active_channel_group", "whitelisted_groups_inactive"].includes(body.unavailable_reason)
            ? "已選渠道暫停" : "金鑰未開通";
        }
      }
    } catch { /* 無法查詢時不誤報為正常 */ }
    return { label, model, status };
  }));
}

export function montageHealth(rows: {model: string; success: boolean; created_at: string; video: string | null; points: string | null}[]) {
  const models = new Map<string, { failures: Set<string>; lastSuccess: string | null; points: number }>();
  for (const r of rows) {
    const group = models.get(r.model) ?? { failures: new Set<string>(), lastSuccess: null, points: 0 };
    if (!r.success && r.video) group.failures.add(r.video);
    if (r.success && (!group.lastSuccess || r.created_at > group.lastSuccess)) group.lastSuccess = r.created_at;
    if (r.success && Number.isFinite(Number(r.points))) group.points += Number(r.points);
    models.set(r.model, group);
  }
  return [...models].map(([model, g]) => ({ model, affected: g.failures.size, lastSuccess: g.lastSuccess, points: +g.points.toFixed(4) }));
}
