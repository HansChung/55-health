import { taipeiDay, addDays } from "./daily-checkin";
import type { ClickEventRow } from "./admin-clicks";

const tasks = [
  ["問暖暖", "ask", "ask_sent"],
  ["開始故事訪談", "stories", "story_start"],
  ["每日一題", "brain_game", "brain_answer"],
  ["建立遊記", "travel_video", "travel_montage_create"],
  ["拍餐點並儲存", "camera", "meal_saved"],
] as const;

export function productMetrics(events: ClickEventRow[], admins: string[], profiles: { id: string; created_at: string }[], now: Date) {
  const excluded = new Set(admins);
  const byUser = new Map<string, ClickEventRow[]>();
  const totals: Record<string, number> = Object.create(null);
  for (const e of events) {
    if (!e.user_id || excluded.has(e.user_id) || e.kind !== "usage") continue;
    const list = byUser.get(e.user_id) ?? [];
    list.push(e);
    byUser.set(e.user_id, list);
    totals[e.name] = (totals[e.name] ?? 0) + 1;
  }
  const flows = tasks.map(([label, key, outcome]) => {
    let started = 0, completed = 0;
    for (const rows of byUser.values()) {
      const starts = rows.filter(r => key === "camera" ? r.name === "meal_camera_open"
        : r.name === "menu_open" && (r.detail as {id?: string} | null)?.id === key);
      if (!starts.length) continue;
      started++;
      if (rows.some(r => r.name === outcome && starts.some(s => {
        const ms = Date.parse(r.created_at) - Date.parse(s.created_at);
        return ms >= 0 && ms <= 600000;
      }))) completed++;
    }
    return { label, started, completed };
  });
  const today = taipeiDay(now);
  let eligible = 0, returned = 0, activated = 0, observed = 0;
  for (const p of profiles) {
    if (excluded.has(p.id)) continue;
    const created = Date.parse(p.created_at);
    const day = taipeiDay(new Date(created));
    const rows = byUser.get(p.id) ?? [];
    if (now.getTime() - created >= 600000) {
      observed++;
      if (rows.some(r => tasks.some(t => t[2] === r.name) && Date.parse(r.created_at) >= created &&
        Date.parse(r.created_at) <= created + 600000)) activated++;
    }
    const end = addDays(day, 7);
    if (end >= today) continue;
    eligible++;
    if (rows.some(r => {
      const d = taipeiDay(new Date(r.created_at));
      return r.name === "app_open" && d > day && d <= end;
    })) returned++;
  }
  return { flows, eligible, returned, activated, observed,
    submitted: totals.ask_submit ?? 0, failed: totals.ask_failed ?? 0,
    picked: totals.meal_photo_selected ?? 0, analyzed: totals.photo_analyze ?? 0,
    saved: totals.meal_saved ?? 0, reused: totals.meal_reused ?? 0 };
}

// LINE 授權可能跨瀏覽器，開始與回傳不能逐筆配對。只用已有明確結果的網頁登入計算。
export function lineLoginMetrics(rows: Pick<ClickEventRow, "name" | "detail">[]) {
  let starts = 0, ok = 0, fresh = 0, failed = 0, missing = 0, recovered = 0;
  for (const { name, detail } of rows) {
    const d = detail as Record<string, unknown> | null;
    if (d?.mode !== "login" || d.native) continue;
    if (name === "line_login_start") starts++;
    if (name === "line_login_ok") {
      ok++;
      if (d.new_account === true) fresh++;
      if (d.retry === true) recovered++;
    }
    if (name === "line_login_failed") {
      failed++;
      if (d.code === "other_browser") missing++;
    }
  }
  return { starts, ok, fresh, failed, missing, recovered };
}
