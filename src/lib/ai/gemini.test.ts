import { describe, it, expect, vi } from "vitest";
import { analyzeFoodImage, getGeminiModel, modelText, parseModelJson, resolveGeminiConfig, shouldFallBack, lk888FallbackModel } from "./gemini";

describe("resolveGeminiConfig", () => {
  it("有 LK888_API_KEY → 走邁笙，預設 gem-3.8-flash", () => {
    const c = resolveGeminiConfig({ LK888_API_KEY: "sk-lk", GEMINI_API_KEY: "g" });
    expect(c).toEqual({
      provider: "lk888",
      apiKey: "sk-lk",
      model: "gem-3.8-flash",
      baseUrl: "https://api.lk888.ai",
    });
  });

  it("可用 LK888_VISION_MODEL / LK888_API_BASE 覆蓋", () => {
    const c = resolveGeminiConfig({
      LK888_API_KEY: "sk-lk",
      LK888_VISION_MODEL: "gem-3.5-flash",
      LK888_API_BASE: "https://proxy.example.com/",
    });
    expect(c.model).toBe("gem-3.5-flash");
    expect(c.baseUrl).toBe("https://proxy.example.com");
  });

  it("GEMINI_PROVIDER=google 強制走 Google 直連", () => {
    const c = resolveGeminiConfig({ GEMINI_PROVIDER: "google", LK888_API_KEY: "sk-lk", GEMINI_API_KEY: "g" });
    expect(c).toEqual({ provider: "google", apiKey: "g", model: "gemini-2.5-flash" });
  });

  it("沒有邁笙 key → 走 Google；指定的 googleModel 優先", () => {
    expect(resolveGeminiConfig({ GEMINI_API_KEY: "g", GEMINI_MODEL: "gemini-2.5-flash-lite" }).model).toBe(
      "gemini-2.5-flash-lite"
    );
    expect(resolveGeminiConfig({ GEMINI_API_KEY: "g" }, { googleModel: "gemini-2.5-flash" }).provider).toBe("google");
  });

  it("Google 直連仍保留 2.5-pro 保險絲", () => {
    expect(resolveGeminiConfig({ GEMINI_API_KEY: "g", GEMINI_MODEL: "gemini-2.5-pro" }).model).toBe(
      "gemini-2.5-flash"
    );
  });

  it("文字任務（AI 建議）走邁笙預設 gem-3.5-flash-lite，可用 LK888_TEXT_MODEL 改", () => {
    expect(resolveGeminiConfig({ LK888_API_KEY: "sk-lk" }, { task: "text" }).model).toBe("gem-3.5-flash-lite");
    expect(
      resolveGeminiConfig({ LK888_API_KEY: "sk-lk", LK888_TEXT_MODEL: "gem-3.8-flash" }, { task: "text" }).model
    ).toBe("gem-3.8-flash");
    // 看圖的模型設定不影響文字任務
    expect(
      resolveGeminiConfig({ LK888_API_KEY: "sk-lk", LK888_VISION_MODEL: "gem-3.1-pro" }, { task: "text" }).model
    ).toBe("gem-3.5-flash-lite");
  });

  it("文字任務走 Google 直連時用呼叫端指定的 lite", () => {
    expect(
      resolveGeminiConfig({ GEMINI_API_KEY: "g" }, { task: "text", googleModel: "gemini-2.5-flash-lite" })
    ).toEqual({ provider: "google", apiKey: "g", model: "gemini-2.5-flash-lite" });
  });

  it("GEMINI_PROVIDER=lk888 但沒 key → apiKey 為 null（呼叫端回報未設定）", () => {
    expect(resolveGeminiConfig({ GEMINI_PROVIDER: "lk888" }).apiKey).toBeNull();
  });
});

describe("parseModelJson", () => {
  it("一般 JSON", () => {
    expect(parseModelJson<{ a: number }>('{"a":1}')).toEqual({ a: 1 });
  });

  it("包在 ```json 區塊也能解析", () => {
    expect(parseModelJson<{ a: number }>('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(parseModelJson<{ a: number }>('```\n{"a":2}\n```')).toEqual({ a: 2 });
  });

  it("不是 JSON 就丟錯", () => {
    expect(() => parseModelJson("抱歉我看不懂")).toThrow();
  });
});

describe("analyzeFoodImage 走邁笙", () => {
  it("打到 lk888 的 Gemini 相容端點、帶 key，並回傳 gem 模型用量", async () => {
    vi.stubEnv("LK888_API_KEY", "sk-test-lk888");
    vi.stubEnv("GEMINI_PROVIDER", "");
    const calls: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      calls.push({ url: String(url), init });
      return new Response(
        JSON.stringify({
          candidates: [{
            content: { role: "model", parts: [{ text: '{"items":[],"total":{"cal":100,"protein":1,"carb":2,"fat":3},"tip":"好"}' }] },
            finishReason: "STOP",
          }],
          usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 34, totalTokenCount: 46 },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    });

    try {
      const { result, usage } = await analyzeFoodImage("AAAA", "image/jpeg");

      expect(calls).toHaveLength(1);
      expect(calls[0].url).toBe("https://api.lk888.ai/v1beta/models/gem-3.8-flash:generateContent");
      expect(new Headers(calls[0].init.headers).get("x-goog-api-key")).toBe("sk-test-lk888");
      const body = JSON.parse(String(calls[0].init.body));
      expect(body.contents[0].parts[1]).toEqual({ inlineData: { data: "AAAA", mimeType: "image/jpeg" } });
      expect(body.generationConfig.responseMimeType).toBe("application/json");
      expect(result.total.cal).toBe(100);
      expect(usage).toEqual({ inputTokens: 12, outputTokens: 34, model: "gem-3.8-flash", provider: "lk888" });
    } finally {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    }
  });
});

describe("getGeminiModel 文字任務走邁笙", () => {
  it("AI 建議打到 gem-3.5-flash-lite 端點", async () => {
    vi.stubEnv("LK888_API_KEY", "sk-test-lk888");
    vi.stubEnv("GEMINI_PROVIDER", "");
    const urls: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      urls.push(String(url));
      return new Response(
        JSON.stringify({
          candidates: [{ content: { role: "model", parts: [{ text: '{"headline":"晚餐吃清淡點","reason":"午餐偏油","recommendations":[]}' }] }, finishReason: "STOP" }],
          usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 6 },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    });

    try {
      const { model, config } = getGeminiModel(
        { responseMimeType: "application/json" },
        { task: "text", googleModel: "gemini-2.5-flash-lite" }
      );
      const res = await model.generateContent([{ text: "hi" }]);
      expect(config).toMatchObject({ provider: "lk888", model: "gem-3.5-flash-lite" });
      expect(urls).toEqual(["https://api.lk888.ai/v1beta/models/gem-3.5-flash-lite:generateContent"]);
      expect(parseModelJson<{ headline: string }>(res.response.text()).headline).toBe("晚餐吃清淡點");
    } finally {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    }
  });
});

describe("modelText：跳過「思考過程」段落（lk888 AM-cli 會一起回傳）", () => {
  const response = (parts: { text?: string; thought?: boolean }[]) => ({
    candidates: [{ content: { parts } }],
    text: () => parts.map((p) => p.text ?? "").join(""),
  });
  it("只留真正的回答（2026-10-27 拍照全部失敗的實際回應）", () => {
    expect(modelText(response([
      { thought: true, text: "**Analyzing the Image of the Orange**\n\nOkay, the user wants me to analyze..." },
      { text: '{"items":[{"name":"橘子"}]}' },
    ]))).toBe('{"items":[{"name":"橘子"}]}');
  });
  it("沒有思考段落時照舊", () => {
    expect(modelText(response([{ text: "您好" }, { text: "呀" }]))).toBe("您好呀");
  });
  it("沒有 candidates 時退回 SDK 的 text()", () => {
    expect(modelText({ text: () => "備用" })).toBe("備用");
  });
});

describe("parseModelJson：前後多了文字也拿得到 JSON", () => {
  it("純 JSON、```json 區塊", () => {
    expect(parseModelJson('{"a":1}')).toEqual({ a: 1 });
    expect(parseModelJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
  });
  it("前面有說明文字", () => {
    expect(parseModelJson('Okay, here it is:\n{"items":[{"name":"橘子"}]}')).toEqual({ items: [{ name: "橘子" }] });
  });
  it("前面有文字、後面是 ```json 區塊 → 取最後一個區塊", () => {
    expect(parseModelJson('想一想 {不是 JSON}\n```json\n{"a":2}\n```')).toEqual({ a: 2 });
  });
  it("真的不是 JSON 還是丟錯", () => {
    expect(() => parseModelJson("看不懂")).toThrow();
  });
});

describe("看圖模型備援（2026-11-12 gem-3.8-flash 的線路全部臨時下線）", () => {
  const lk = resolveGeminiConfig({ LK888_API_KEY: "sk" });

  it("走邁笙的看圖任務：預設備援 gem-3.5-flash-lite，可改、可關", () => {
    expect(lk888FallbackModel({}, "vision", lk)).toBe("gem-3.5-flash-lite");
    expect(lk888FallbackModel({ LK888_VISION_FALLBACK_MODEL: "gem-3.5-flash" }, "vision", lk)).toBe("gem-3.5-flash");
    expect(lk888FallbackModel({ LK888_VISION_FALLBACK_MODEL: "none" }, "vision", lk)).toBeNull();
    expect(lk888FallbackModel({}, "vision", { ...lk, model: "gem-3.5-flash-lite" })).toBeNull();
    expect(lk888FallbackModel({}, "vision", resolveGeminiConfig({ GEMINI_API_KEY: "g" }))).toBeNull();
  });

  it("走邁笙的文字任務（2026-12-17 gem-3.5-flash-lite 滿載）：預設備援 gem-3.8-flash，可改、可關；看圖的設定不影響文字", () => {
    const text = resolveGeminiConfig({ LK888_API_KEY: "sk" }, { task: "text" });
    expect(lk888FallbackModel({}, "text", text)).toBe("gem-3.8-flash");
    expect(lk888FallbackModel({ LK888_TEXT_FALLBACK_MODEL: "gem-3.5-flash" }, "text", text)).toBe("gem-3.5-flash");
    expect(lk888FallbackModel({ LK888_TEXT_FALLBACK_MODEL: "none" }, "text", text)).toBeNull();
    expect(lk888FallbackModel({ LK888_VISION_FALLBACK_MODEL: "none" }, "text", text)).toBe("gem-3.8-flash");
    expect(lk888FallbackModel({}, "text", { ...text, model: "gem-3.8-flash" })).toBeNull();
    expect(lk888FallbackModel({}, "text", resolveGeminiConfig({ GEMINI_API_KEY: "g" }, { task: "text" }))).toBeNull();
  });

  it("線路下線、限流、5xx、連不上才換；請求本身錯了不換", () => {
    expect(shouldFallBack({ status: 404 })).toBe(true);
    expect(shouldFallBack({ status: 403 })).toBe(true);
    expect(shouldFallBack({ status: 429 })).toBe(true);
    expect(shouldFallBack({ status: 502 })).toBe(true);
    expect(shouldFallBack(new TypeError("fetch failed"))).toBe(true);
    expect(shouldFallBack({ status: 400 })).toBe(false);
    expect(shouldFallBack({ status: 401 })).toBe(false);
    const abort = new Error("aborted");
    abort.name = "AbortError";
    expect(shouldFallBack(abort)).toBe(false);
  });

  const ok = (text: string) =>
    new Response(
      JSON.stringify({
        candidates: [{ content: { role: "model", parts: [{ text }] }, finishReason: "STOP" }],
        usageMetadata: { promptTokenCount: 7, candidatesTokenCount: 8 },
      }),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  const fail = (status: number) =>
    new Response(JSON.stringify({ error: { code: status, message: "你为该模型勾选的渠道分组均无法处理本次请求" } }), {
      status,
      headers: { "content-type": "application/json" },
    });

  async function withFetch(responses: Response[], run: (urls: string[]) => Promise<void>) {
    vi.stubEnv("LK888_API_KEY", "sk-test-lk888");
    vi.stubEnv("GEMINI_PROVIDER", "");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const urls: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      urls.push(String(url));
      return responses.shift()!;
    });
    try {
      await run(urls);
    } finally {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    }
  }

  it("gem-3.8-flash 回 403 → 改用 gem-3.5-flash-lite，用量記成真的回答的模型", async () => {
    await withFetch([fail(403), ok('{"items":[],"total":{"cal":50,"protein":1,"carb":2,"fat":3},"tip":"好"}')], async (urls) => {
      const { result, usage } = await analyzeFoodImage("AAAA", "image/jpeg");
      expect(urls).toEqual([
        "https://api.lk888.ai/v1beta/models/gem-3.8-flash:generateContent",
        "https://api.lk888.ai/v1beta/models/gem-3.5-flash-lite:generateContent",
      ]);
      expect(result.total.cal).toBe(50);
      expect(usage.model).toBe("gem-3.5-flash-lite");
    });
  });

  it("400 不換模型，照樣丟錯", async () => {
    await withFetch([fail(400)], async (urls) => {
      await expect(analyzeFoodImage("AAAA")).rejects.toThrow();
      expect(urls).toHaveLength(1);
    });
  });

  it("備援也失敗 → 丟出備援的錯誤", async () => {
    await withFetch([fail(403), fail(503)], async (urls) => {
      await expect(analyzeFoodImage("AAAA")).rejects.toThrow(/503/);
      expect(urls).toHaveLength(2);
    });
  });

  it("文字任務：gem-3.5-flash-lite 回 429 滿載 → 改用 gem-3.8-flash，用量記成真的回答的模型", async () => {
    await withFetch([fail(429), ok("天冷先暖身再量")], async (urls) => {
      const { model, config } = getGeminiModel({}, { task: "text" });
      const res = await model.generateContent("hi");
      expect(modelText(res.response)).toBe("天冷先暖身再量");
      expect(urls).toEqual([
        "https://api.lk888.ai/v1beta/models/gem-3.5-flash-lite:generateContent",
        "https://api.lk888.ai/v1beta/models/gem-3.8-flash:generateContent",
      ]);
      expect(config.model).toBe("gem-3.8-flash");
    });
  });

  it("文字任務：LK888_TEXT_FALLBACK_MODEL=none 就不備援", async () => {
    await withFetch([fail(429)], async (urls) => {
      vi.stubEnv("LK888_TEXT_FALLBACK_MODEL", "none");
      const { model } = getGeminiModel({}, { task: "text" });
      await expect(model.generateContent("hi")).rejects.toThrow();
      expect(urls).toHaveLength(1);
    });
  });

  it("主模型正常時只打一次、模型不變", async () => {
    await withFetch([ok("嗨")], async (urls) => {
      const { model, config } = getGeminiModel({});
      await model.generateContent("hi");
      expect(urls).toHaveLength(1);
      expect(config.model).toBe("gem-3.8-flash");
    });
  });
});
