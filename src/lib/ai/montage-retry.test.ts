import { describe, expect, it } from "vitest";
import { prepareRetry } from "./montage-retry";
import { montageAllPaths, montageVideoPath } from "./travel-montage-server";
import { montageHealth } from "./model-health";
import type { TravelVideoRow } from "./travel-video-server";
import { montageStage } from "../travel-video";

const now = "2026-12-19T12:30:00.000Z";
const version = "2026-12-19T12:16:00.000Z";
function sample() {
  return {
    user_id: "u", id: "v", kind: "montage", status: "failed", updated_at: version,
    montage: { attempts: 5, music: "warm", photos: [0, 1, 2].map(i => ({
      path: `u/v/photo-${i}.jpg`, line: "今天出遊", clip_path: "old", audio_path: "old",
      narration_seconds: 9, clip_seconds: 10,
    })) },
  } as TravelVideoRow;
}

describe("遊記重試", () => {
  it("清空已刪的中間檔，保留配樂、照片與原文", () => {
    const row = sample();
    const state = prepareRetry(row, "u", version, "voice", now)!;
    expect(state).toMatchObject({ music: "warm", restarted_at: now, attempts: 0, retry_count: 1 });
    expect(state.photos[2]).toMatchObject({ path: "u/v/photo-2.jpg", line: "今天出遊", audio_path: null, clip_path: null });
    expect(montageStage(state)).toBe("tts");
    const retried = { ...row, montage: state };
    expect(montageVideoPath(retried)).not.toBe(montageVideoPath(row));
    expect(montageAllPaths(retried)).toEqual(expect.arrayContaining([montageVideoPath(row), montageVideoPath(retried)]));
    expect(montageStage(prepareRetry(row, "u", version, "captions", now)!)).toBe("clips");
  });
  it("不能重送、跨帳號、用舊版本或讀取已刪素材", () => {
    const row = sample();
    for (const changes of [{ user_id: "b" }, { status: "queued" }, { status: "running" }, { updated_at: now },
      { deleted_at: now }, { lease_until: "2026-12-19T13:00:00Z" }, { kind: "mv" }]) {
      expect(prepareRetry({ ...row, ...changes } as TravelVideoRow, "u", version, "voice", now)).toBeNull();
    }
    row.montage!.retry_count = 3;
    expect(prepareRetry(row, "u", version, "voice", now)).toBeNull();
    row.montage!.retry_count = 1;
    row.montage!.photos[0].path = "another/video/photo-0.jpg";
    expect(prepareRetry(row, "u", version, "voice", now)).toBeNull();
  });
  it("只准已完成的字幕版補配音，最多兩次", () => {
    const row = sample();
    row.status = "succeeded";
    row.video_path = "u/v/video.mp4";
    expect(prepareRetry(row, "u", version, "restore", now)).toBeNull();
    row.montage!.subtitles_only = true;
    expect(prepareRetry(row, "u", version, "restore", now)).toMatchObject({ restoring_voice: true, revoice_count: 1, subtitles_only: false });
    row.montage!.revoice_count = 2;
    expect(prepareRetry(row, "u", version, "restore", now)).toBeNull();
  });
  it("多句配音失敗只計一支，重試成功仍記錄實際成本", () => {
    const failed = { model: "test", success: false, created_at: version, video: "v", points: null };
    expect(montageHealth([failed, failed, { ...failed, success: true, created_at: now, points: "0.0093" }]))
      .toEqual([{ model: "test", affected: 1, lastSuccess: now, points: 0.0093 }]);
  });
});
