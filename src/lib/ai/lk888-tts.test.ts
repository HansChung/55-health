import { describe, it, expect, vi } from "vitest";
import {
  buildTtsStyle,
  buildTtsRequest,
  parseCloneResponse,
  synthesizeNarration,
  wavDurationSeconds,
} from "./lk888-tts";

/** 產生一段 PCM WAV：24kHz 單聲道 16-bit */
function makeWav(seconds: number, extraChunk = false): Buffer {
  const sampleRate = 24000, bytesPerSample = 2;
  const dataBytes = Math.round(seconds * sampleRate) * bytesPerSample;
  const fmt = Buffer.alloc(24);
  fmt.write("fmt ", 0); fmt.writeUInt32LE(16, 4); fmt.writeUInt16LE(1, 8); fmt.writeUInt16LE(1, 10);
  fmt.writeUInt32LE(sampleRate, 12); fmt.writeUInt32LE(sampleRate * bytesPerSample, 16);
  fmt.writeUInt16LE(bytesPerSample, 20); fmt.writeUInt16LE(16, 22);
  const list = extraChunk ? Buffer.concat([Buffer.from("LIST"), Buffer.from([4, 0, 0, 0]), Buffer.from("INFO")]) : Buffer.alloc(0);
  const dataHeader = Buffer.alloc(8); dataHeader.write("data", 0); dataHeader.writeUInt32LE(dataBytes, 4);
  const body = Buffer.concat([Buffer.from("WAVE"), fmt, list, dataHeader, Buffer.alloc(dataBytes)]);
  const riff = Buffer.alloc(8); riff.write("RIFF", 0); riff.writeUInt32LE(body.length, 4);
  return Buffer.concat([riff, body]);
}

describe("wavDurationSeconds", () => {
  it("算出秒數，中間有其他區塊也找得到 data", () => {
    expect(wavDurationSeconds(makeWav(9.5))).toBeCloseTo(9.5, 3);
    expect(wavDurationSeconds(makeWav(2, true))).toBeCloseTo(2, 3);
  });

  it("不是 WAV 就丟錯", () => {
    expect(() => wavDurationSeconds(Buffer.from("ID3 mp3 data......"))).toThrow();
  });
});

describe("buildTtsStyle", () => {
  it("阿嬤／阿公：長輩語氣、慢慢念，台灣口音（與實測過的指示完全相同）", () => {
    expect(buildTtsStyle("female")).toBe(
      "Read slowly in a warm, kind, elderly Taiwanese grandmother's voice, with a gentle Taiwanese Mandarin accent"
    );
    expect(buildTtsStyle("male")).toContain("elderly Taiwanese grandfather");
  });

  it("年輕女聲／男聲：二十多歲語氣（與實測過的指示完全相同）", () => {
    expect(buildTtsStyle("young_female")).toBe(
      "Read in a warm, friendly, young Taiwanese woman's voice (in their late twenties), with a natural Taiwanese Mandarin accent, at a relaxed pace"
    );
    expect(buildTtsStyle("young_male")).toContain("young Taiwanese man's voice");
  });
});

describe("口音", () => {
  it("預設台灣口音：指示和原本實測過的一模一樣", () => {
    expect(buildTtsStyle("female", "taiwan")).toBe(buildTtsStyle("female"));
  });

  it("換口音：不提台灣人設、帶口音描述、要求一字不改", () => {
    const p = buildTtsStyle("male", "sichuan");
    expect(p).toContain("elderly grandfather");
    expect(p).not.toContain("Taiwanese grandfather");
    expect(p).toContain("Sichuan accent");
    expect(p).toContain("without adding or changing any word");
    expect(p).not.toContain("好漂亮");
    expect(buildTtsStyle("young_female", "cantonese")).toContain("young woman in her late twenties");
    expect(buildTtsStyle("female", "taigi")).toContain("Taiwanese Hokkien accent");
  });
});

describe("buildTtsRequest", () => {
  it("舊環境仍指定已停用的 3.1 時改走豆包，台灣國語只送原文", () => {
    vi.stubEnv("LK888_TTS_MODEL", "gem-3.1-tts");
    try {
      const r = buildTtsRequest("大家好", { kind: "preset", voice: "young_female", accent: "taigi" });
      expect(r).toMatchObject({ model: "doubao-seed-tts-3.0", prompt: "大家好", params: {
        voice_id: "multi_female_xiaohe_taiwan_v3_uranus_bigtts", language_code: "zh-CN-x-taiwan", format: "wav",
      } });
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("AI 聲音：doubao-seed-tts-3.0＋預設音色＋口音指示", () => {
    const r = buildTtsRequest("好漂亮", { kind: "preset", voice: "young_male", accent: "hakka" });
    expect(r.model).toBe("doubao-seed-tts-3.0");
    expect(r.params.voice_id).toBe("multi_male_taocheng_v3_uranus_bigtts");
    expect(r.params.instructions).toContain("Hakka");
    expect(r.prompt).toBe("好漂亮");
  });

  it("我的聲音：speech-2.8＋複製的音色、HD，只送原句（語氣指示會被念出來）", () => {
    const r = buildTtsRequest("好漂亮", { kind: "clone", providerVoiceId: "LK_1_2" });
    expect(r).toEqual({ model: "speech-2.8", prompt: "好漂亮", params: { voice_id: "LK_1_2", quality: "hd" } });
  });
});

describe("parseCloneResponse", () => {
  it("成功：取 voice_id、試聽、到期時間", () => {
    expect(
      parseCloneResponse(200, { voice_id: "LK_9", demo_audio: "https://cdn/demo.mp3", expires_at: "2026-10-07T10:00:00+08:00", model: "speech-2.8" })
    ).toEqual({ voiceId: "LK_9", demoUrl: "https://cdn/demo.mp3", expiresAt: "2026-10-07T10:00:00+08:00" });
    expect(parseCloneResponse(200, { voice_id: "LK_9" })).toEqual({ voiceId: "LK_9", demoUrl: null, expiresAt: null });
  });

  it("失敗：看 HTTP 狀態；402 是平台餘額不足；錄音太短帶著平台訊息", () => {
    expect(() => parseCloneResponse(402, { error: { message: "余额不足", type: "payment_required" } })).toThrowError(
      expect.objectContaining({ code: "insufficient_balance" })
    );
    expect(() => parseCloneResponse(400, { error: { message: "voice duration too short", type: "invalid_request" } })).toThrow(
      /voice duration too short/
    );
    expect(() => parseCloneResponse(200, {})).toThrowError(expect.objectContaining({ code: "bad_response" }));
  });
});

describe("synthesizeNarration（攔截 fetch）", () => {
  it("送出 doubao-seed-tts-3.0、輪詢到完成、下載音檔並算秒數", async () => {
    vi.stubEnv("LK888_API_KEY", "sk-test");
    vi.useFakeTimers();
    const wav = makeWav(3.2);
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      calls.push(String(url));
      if (String(url).endsWith("/v1/media/generate")) {
        const body = JSON.parse(String(init?.body));
        expect(body).toMatchObject({ model: "doubao-seed-tts-3.0", params: { voice_id: "multi_male_m191_v3_uranus_bigtts", format: "wav", language_code: "zh-CN-x-taiwan" } });
        return new Response(JSON.stringify({ code: 200, data: { task_id: 77 } }));
      }
      if (String(url).includes("/v1/skills/task-status")) {
        return new Response(JSON.stringify({ state: "success", is_final: true, error: null, cost: 0.03, result_urls: ["https://cdn/a.wav"], result_url: "https://cdn/a.wav" }));
      }
      return new Response(new Uint8Array(wav));
    });
    try {
      const p = synthesizeNarration("今天來到日月潭", { kind: "preset", voice: "male" });
      await vi.advanceTimersByTimeAsync(2_500);
      const r = await p;
      expect(r.seconds).toBeCloseTo(3.2, 3);
      expect(r.taskId).toBe("77");
      expect(r.platformCost).toBe(0.03);
      expect(calls[2]).toBe("https://cdn/a.wav");
    } finally {
      vi.useRealTimers();
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    }
  });
});

describe("synthesizeNarration 總期限", () => {
  it("平台一直沒做好：在 45 秒內放棄並回報 timeout，不會拖過 route 的 60 秒", async () => {
    vi.stubEnv("LK888_API_KEY", "sk-test");
    vi.useFakeTimers();
    let polls = 0;
    vi.stubGlobal("fetch", async (url: string) => {
      if (String(url).endsWith("/v1/media/generate")) return new Response(JSON.stringify({ code: 200, data: { task_id: 5 } }));
      polls++;
      return new Response(JSON.stringify({ state: "running", is_final: false, error: null, result_urls: [] }));
    });
    try {
      const started = Date.now();
      const p = synthesizeNarration("好漂亮", { kind: "preset", voice: "female" });
      const assertion = expect(p).rejects.toMatchObject({ code: "timeout" });
      await vi.advanceTimersByTimeAsync(46_000);
      await assertion;
      expect(Date.now() - started).toBeLessThanOrEqual(46_000);
      expect(polls).toBeGreaterThan(10);
    } finally {
      vi.useRealTimers();
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    }
  });
});

describe("平台拒絕建立配音", () => {
  it.each([403, 404, 429])("主模型 %i 時只換一次，使用實際回答模型", async (code) => {
    vi.useFakeTimers();
    vi.stubEnv("LK888_API_KEY", "test");
    const models: string[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      if (url.endsWith("/generate")) {
        const body = JSON.parse(String(init.body));
        models.push(body.model);
        expect(body.prompt).toBe("大家好");
        return Response.json(models.length === 1 ? { code } : { code: 200, data: { task_id: 88 } });
      }
      if (url.includes("task-status")) return Response.json({ state: "success", is_final: true, result_url: "https://cdn/a.wav" });
      return new Response(new Uint8Array(makeWav(2)));
    });
    try {
      const result = synthesizeNarration("大家好", { kind: "preset", voice: "female" });
      await vi.advanceTimersByTimeAsync(2500);
      expect((await result).model).toBe("doubao-tts-2.0");
      expect(models).toEqual(["doubao-seed-tts-3.0", "doubao-tts-2.0"]);
    } finally {
      vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs();
    }
  });

  it("我的聲音不換成平台音色，網路中斷也不另建同一任務", async () => {
    vi.stubEnv("LK888_API_KEY", "test");
    const fetch = vi.fn().mockResolvedValueOnce(Response.json({ code: 403 })).mockRejectedValueOnce(new TypeError("network"));
    vi.stubGlobal("fetch", fetch);
    try {
      await expect(synthesizeNarration("大家好", { kind: "clone", providerVoiceId: "LK_test" })).rejects.toMatchObject({ httpStatus: 403 });
      await expect(synthesizeNarration("大家好", { kind: "preset", voice: "male" })).rejects.toThrow("network");
      expect(fetch).toHaveBeenCalledTimes(2);
    } finally { vi.unstubAllGlobals(); vi.unstubAllEnvs(); }
  });
});
