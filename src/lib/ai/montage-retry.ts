import type { TravelVideoRow } from "./travel-video-server";
import { montagePhotoPath, subtitleMontage } from "./travel-montage-server";
import { MONTAGE_MAX_PHOTOS, MONTAGE_MIN_PHOTOS, type MontageState } from "../travel-video";

export type RetryMode = "voice" | "captions" | "restore";

export function prepareRetry(row: TravelVideoRow, owner: string, version: string, mode: RetryMode, now: string): MontageState | null {
  const state = row.montage;
  if (row.user_id !== owner || row.kind !== "montage" || row.deleted_at || row.updated_at !== version || !state ||
      (row.lease_until && Date.parse(row.lease_until) > Date.parse(now))) return null;
  const restore = mode === "restore";
  if (restore) {
    if (row.status !== "succeeded" || !state.subtitles_only || !row.video_path || (state.revoice_count ?? 0) >= 2) return null;
  } else if (row.status !== "failed" || row.video_path || (state.retry_count ?? 0) >= 3) return null;
  if (state.photos.length < MONTAGE_MIN_PHOTOS || state.photos.length > MONTAGE_MAX_PHOTOS ||
      state.photos.some((p, i) => p.path !== montagePhotoPath(owner, row.id, i) || !p.line.trim())) return null;

  const next: MontageState = {
    ...state, failure_stage: undefined, attempts: 0, restarted_at: now, restoring_voice: restore, subtitles_only: false,
    retry_count: (state.retry_count ?? 0) + (restore ? 0 : 1),
    revoice_count: (state.revoice_count ?? 0) + (restore ? 1 : 0),
    photos: state.photos.map(p => ({ ...p, audio_path: null, narration_seconds: null, clip_path: null, clip_seconds: null })),
  };
  return mode === "captions" ? subtitleMontage(next) : next;
}
