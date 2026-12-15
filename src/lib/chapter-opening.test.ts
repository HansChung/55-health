import { describe, expect, it } from "vitest";
import {
  CHAPTER_0100,
  CHAPTER_0102,
  CHAPTER_0103,
  buildMenuTranslatePrompt,
  buildStaffConfirmLine,
  buildPlantAskPrompt,
  buildOrganizeAskPrompt,
  buildSmartFlowAskPrompt,
  buildVisionAskPrompt,
  chapterCameraTryHref,
  chapterEntryHref,
  chapterPhotoTryHref,
  chapterPickKey,
  chapterDraftKey,
  chapterSparkHref,
  chapterSparkSource,
  chapterVoiceTryHref,
  filterBookGuideSections,
  getBookGuideSections,
  getChapterDeepLinkHint,
  getChapterOpening,
  isSparkSource,
  listChapterOpenings,
  practiceWhereLabel,
} from "./chapter-opening";

describe("chapter-opening", () => {
  it("getChapterOpening 0100", () => {
    const ch = getChapterOpening("0100");
    expect(ch?.title).toBe("風起了，調整風帆");
    expect(ch?.layout).toBe("routes");
    expect(ch?.entries).toHaveLength(4);
  });

  it("getChapterOpening 0102 ai-entry", () => {
    const ch = getChapterOpening("0102");
    expect(ch?.layout).toBe("ai-entry");
    expect(ch?.samplePrompt).toContain("簡單中文");
    expect(ch?.phonePaths?.length).toBeGreaterThan(3);
    // 書本範例全部改用暖暖：入口只教怎麼打開、打字問、用說的問暖暖，不再介紹其他 AI
    expect(ch?.phonePaths?.every((p) => p.id.startsWith("nuannuan"))).toBe(true);
    expect(JSON.stringify(ch)).not.toMatch(/Gemini|ChatGPT|Siri|Bixby|Google 助理|小愛|小布/);
    expect(ch?.entries).toBeUndefined();
  });

  it("getChapterOpening 0103 question-rewrite", () => {
    const ch = getChapterOpening("0103");
    expect(ch?.title).toContain("關鍵字");
    expect(ch?.layout).toBe("question-rewrite");
    expect(ch?.rewriteDemos).toHaveLength(3);
    expect(ch?.backgroundOptions?.length).toBeGreaterThan(2);
  });

  it("getChapterOpening 0104 organize-decide", () => {
    const ch = getChapterOpening("0104");
    expect(ch?.title).toContain("第二個大腦");
    expect(ch?.layout).toBe("organize-decide");
    expect(ch?.quote).toContain("仍然由您掌握");
    expect(ch?.organizeDemos).toHaveLength(2);
    expect(ch?.printCardTitle).toBe("三點一決定整理卡");
  });

  it("getChapterOpening 0105 vision-identify", () => {
    const ch = getChapterOpening("0105");
    expect(ch?.title).toContain("萬物皆可問");
    expect(ch?.layout).toBe("vision-identify");
    expect(ch?.quote).toContain("理解世界的入口");
    expect(ch?.visionDemos).toHaveLength(2);
    expect(ch?.printCardTitle).toBe("影像辨識安全卡");
  });

  it("getChapterOpening 0106 photo-search", () => {
    const ch = getChapterOpening("0106");
    expect(ch?.title).toContain("照片可以搜尋");
    expect(ch?.layout).toBe("photo-search");
    expect(ch?.warmKeywordSuggestions).toContain("台南");
    expect(ch?.printCardTitle).toBe("相簿搜尋關鍵字卡");
  });

  it("getChapterOpening 0107 note-capture", () => {
    const ch = getChapterOpening("0107");
    expect(ch?.layout).toBe("note-capture");
    expect(ch?.defaultNoteTitle).toBe("今天的小發現");
    expect(ch?.noteTagOptions?.length).toBe(3);
  });

  it("getChapterOpening 0108 smart-flow", () => {
    const ch = getChapterOpening("0108");
    expect(ch?.title).toContain("預備起飛");
    expect(ch?.layout).toBe("smart-flow");
    expect(ch?.quote).toContain("一拍、二問、三記下");
    expect(ch?.smartFlowDemos).toHaveLength(1);
  });

  it("getChapterOpening 0306 可選做完整 SHI", () => {
    const ch = getChapterOpening("0306");
    expect(ch?.layout).toBe("five-reflect");
    expect(ch?.fiveReflectMode).toBe("weekly");
    expect(ch?.appDeepLink?.href).toBe("/smart/shi");
    expect(ch?.appDeepLink?.label).toContain("智慧幸福檢測");
  });

  it("getChapterOpening 0200 Chapter 2 routes", () => {
    const ch = getChapterOpening("0200");
    expect(ch?.title).toBe("感官覺醒");
    expect(ch?.layout).toBe("routes");
    expect(ch?.entries?.length).toBe(5);
  });

  it("getChapterOpening 0203 menu-translate", () => {
    const ch = getChapterOpening("0203");
    expect(ch?.layout).toBe("menu-translate");
    expect(ch?.menuDemos).toHaveLength(1);
  });

  it("getChapterOpening 0211 sensory-habit", () => {
    const ch = getChapterOpening("0211");
    expect(ch?.layout).toBe("sensory-habit");
    expect(ch?.habitSceneOptions?.length).toBeGreaterThan(3);
  });

  it("getChapterOpening 0800-0810 chapter 8", () => {
    const hub = getChapterOpening("0800");
    expect(hub?.layout).toBe("decision-start");
    expect(hub?.title).toContain("財富智囊");
    expect(hub?.entries).toHaveLength(4);
    expect(hub?.capabilityNote).toContain("不推薦商品");

    expect(getChapterOpening("0801")?.layout).toBe("decision-seat");
    expect(getChapterOpening("0802")?.layout).toBe("source-ladder");
    expect(getChapterOpening("0803")?.layout).toBe("clause-translate");
    expect(getChapterOpening("0804")?.layout).toBe("life-baselines");
    expect(getChapterOpening("0805")?.layout).toBe("six-hats");
    expect(getChapterOpening("0805")?.samplePrompt).toContain("不投票");
    expect(getChapterOpening("0806")?.layout).toBe("same-scale");
    expect(getChapterOpening("0807")?.layout).toBe("stress-test");
    expect(getChapterOpening("0808")?.layout).toBe("third-path");
    expect(getChapterOpening("0809")?.layout).toBe("pro-confirm");
    const memo = getChapterOpening("0810");
    expect(memo?.layout).toBe("decision-memo");
    expect(memo?.appDeepLink?.href).toBe("/smart/radar");
    expect(memo?.atAGlance).toContain("不構成投資");
  });

  it("getChapterOpening 0900-0910 chapter 9", () => {
    const hub = getChapterOpening("0900");
    expect(hub?.layout).toBe("health-start");
    expect(hub?.title).toContain("全人健康");
    expect(hub?.entries).toHaveLength(4);
    expect(hub?.capabilityNote).toContain("不診斷");

    expect(getChapterOpening("0901")?.layout).toBe("judgment-rewrite");
    expect(getChapterOpening("0901")?.samplePrompt).toContain("不要診斷");
    expect(getChapterOpening("0902")?.layout).toBe("seven-day-clues");
    expect(getChapterOpening("0903")?.layout).toBe("timeline-nodes");
    expect(getChapterOpening("0904")?.layout).toBe("cross-observe");
    expect(getChapterOpening("0905")?.layout).toBe("four-signals");
    expect(getChapterOpening("0906")?.layout).toBe("source-review");
    expect(getChapterOpening("0907")?.layout).toBe("gentle-tweak");
    expect(getChapterOpening("0908")?.layout).toBe("noncausal-summary");
    expect(getChapterOpening("0909")?.layout).toBe("health-questions");
    const paper = getChapterOpening("0910");
    expect(paper?.layout).toBe("health-whitepaper");
    expect(paper?.appDeepLink?.href).toBe("/smart/radar");
    expect(paper?.atAGlance).toContain("不構成診斷");
  });

  it("getChapterOpening 1000-1010 chapter 10", () => {
    const hub = getChapterOpening("1000");
    expect(hub?.layout).toBe("travel-start");
    expect(hub?.title).toContain("旅遊研學");
    expect(hub?.entries).toHaveLength(4);
    expect(hub?.capabilityNote).toContain("不替您決定去哪裡");

    expect(getChapterOpening("1001")?.layout).toBe("travel-meaning");
    expect(getChapterOpening("1001")?.samplePrompt).toContain("不要替我決定去哪裡");
    expect(getChapterOpening("1002")?.layout).toBe("ground-baseline");
    expect(getChapterOpening("1003")?.layout).toBe("source-map");
    expect(getChapterOpening("1004")?.layout).toBe("feeling-table");
    expect(getChapterOpening("1005")?.layout).toBe("value-cost");
    expect(getChapterOpening("1006")?.layout).toBe("seven-rhythm");
    expect(getChapterOpening("1007")?.layout).toBe("travel-plan-b");
    expect(getChapterOpening("1008")?.layout).toBe("place-reading");
    expect(getChapterOpening("1009")?.layout).toBe("coauthor-pen");
    const portfolio = getChapterOpening("1010");
    expect(portfolio?.layout).toBe("travel-portfolio");
    expect(portfolio?.appDeepLink?.href).toBe("/smart/radar");
    expect(portfolio?.atAGlance).toContain("官方來源");
  });

  it("getChapterOpening p4-open and 1100-1110 chapter 11", () => {
    const part = getChapterOpening("p4-open");
    expect(part?.layout).toBe("part4-start");
    expect(part?.title).toContain("作品");
    expect(part?.entries).toHaveLength(4);
    expect(part?.capabilityNote).toContain("起點卡");

    const hub = getChapterOpening("1100");
    expect(hub?.layout).toBe("story-start");
    expect(hub?.title).toContain("故事傳承");
    expect(hub?.entries).toHaveLength(4);
    expect(hub?.capabilityNote).toContain("意向卡");

    expect(getChapterOpening("1101")?.layout).toBe("theme-boundary");
    expect(getChapterOpening("1102")?.layout).toBe("three-clues");
    expect(getChapterOpening("1103")?.layout).toBe("three-color-check");
    expect(getChapterOpening("1104")?.layout).toBe("story-core");
    expect(getChapterOpening("1104")?.samplePrompt).toContain("不要替我升華");
    expect(getChapterOpening("1105")?.layout).toBe("voice-draft");
    expect(getChapterOpening("1106")?.layout).toBe("form-blueprint");
    expect(getChapterOpening("1107")?.layout).toBe("coedit-truth");
    expect(getChapterOpening("1108")?.layout).toBe("shared-memory");
    expect(getChapterOpening("1109")?.layout).toBe("heirloom-kit");
    const passport = getChapterOpening("1110");
    expect(passport?.layout).toBe("share-passport");
    expect(passport?.appDeepLink?.href).toBe("/smart/radar");
    expect(passport?.atAGlance).toContain("分享護照");
  });

  it("getChapterOpening 1200-1210 chapter 12", () => {
    const hub = getChapterOpening("1200");
    expect(hub?.layout).toBe("stage-start");
    expect(hub?.title).toContain("世界舞台");
    expect(hub?.entries).toHaveLength(4);
    expect(hub?.capabilityNote).toContain("起點卡");

    expect(getChapterOpening("1201")?.layout).toBe("life-assets");
    expect(getChapterOpening("1202")?.layout).toBe("story-gallery");
    expect(getChapterOpening("1203")?.layout).toBe("work-enter");
    expect(getChapterOpening("1204")?.layout).toBe("smart-before-after");
    expect(getChapterOpening("1204")?.samplePrompt).toContain("不要評分");
    expect(getChapterOpening("1205")?.layout).toBe("smart-curve");
    expect(getChapterOpening("1206")?.layout).toBe("growth-story");
    expect(getChapterOpening("1206")?.samplePrompt).toContain("不要寫成宣傳文案");
    expect(getChapterOpening("1207")?.layout).toBe("five-distance");
    expect(getChapterOpening("1208")?.layout).toBe("invite-peer");
    expect(getChapterOpening("1209")?.layout).toBe("omo-waltz");
    const light = getChapterOpening("1210");
    expect(light?.layout).toBe("lighthouse");
    expect(light?.appDeepLink?.href).toBe("/smart/radar");
    expect(light?.atAGlance).toContain("九十天");
  });

  it("第四部 V1.1：22 頁首屏都是「就在這一頁做」，原本的工具留作 fallback；每頁都有練習卡", async () => {
    const { CHAPTER_QUICK } = await import("./chapter-quick");
    const { PART4_PRACTICES, BOUNDARY_OPTIONS, FORM_OPTIONS, PERSON_STATES, PASSPORT_DISTANCES, FIVE_DISTANCES, GROWTH_POSITIONS } =
      await import("./chapter-part4");
    const ids = [
      ...Array.from({ length: 11 }, (_, i) => `11${String(i).padStart(2, "0")}`),
      ...Array.from({ length: 11 }, (_, i) => `12${String(i).padStart(2, "0")}`),
    ];
    for (const id of ids) {
      const q = CHAPTER_QUICK[id];
      expect(q.action, id).toBe("here");
      expect(q.fallback?.action, id).not.toBe("here");
      expect([...q.goal].length, id).toBeLessThanOrEqual(20);
      const spec = PART4_PRACTICES[id];
      expect(spec, id).toBeTruthy();
      // 必填欄位都真的存在；示例只填存在的欄位（或其子欄位）
      const fieldIds = spec.fields.map((f) => f.id);
      for (const r of spec.requiredIds) expect(fieldIds, `${id} ${r}`).toContain(r);
      for (const k of Object.keys(spec.demo.values)) expect(fieldIds.some((f) => k === f || k.startsWith(`${f}_`)), `${id} ${k}`).toBe(true);
      // 卡片標題＝列印卡標題
      expect(getChapterOpening(id)?.printCardTitle, id).toBe(spec.cardTitle);
    }
    expect(Object.keys(PART4_PRACTICES).sort()).toEqual(ids);
    // 單選的選項照紙本
    expect(BOUNDARY_OPTIONS.map((o) => o.label)).toEqual(["想留下", "只供珍藏", "暫時不碰"]);
    expect(FORM_OPTIONS.map((o) => o.label)).toEqual(["故事卡", "圖文小冊", "聲音故事", "微影音"]);
    expect(PERSON_STATES.map((o) => o.label)).toEqual(["可呈現", "調整後呈現", "待確認", "不使用或撤回"]);
    expect(PASSPORT_DISTANCES.map((o) => o.label)).toEqual(["只給自己", "家人或指定對象", "受邀社群", "公開世界"]);
    expect(FIVE_DISTANCES.map((o) => o.label)).toEqual(["D1 只給自己", "D2 親近家人", "D3 同行夥伴", "D4 社區舞台", "D5 公共世界"]);
    expect(GROWTH_POSITIONS.map((o) => o.label)).toEqual(["起步", "正在形成", "已能運用", "願意帶人"]);
    const choice = (id: string, field: string) => {
      const f = PART4_PRACTICES[id].fields.find((x) => x.id === field);
      return f?.kind === "choice" ? f.options : [];
    };
    expect(choice("1101", "boundary")).toBe(BOUNDARY_OPTIONS);
    expect(choice("1106", "form")).toBe(FORM_OPTIONS);
    expect(choice("1108", "state")).toBe(PERSON_STATES);
    expect(choice("1110", "distance")).toBe(PASSPORT_DISTANCES);
    expect(choice("1207", "dist")).toBe(FIVE_DISTANCES);
    expect(choice("1205", "pos")).toBe(GROWTH_POSITIONS);
    // 錄音頁：三分鐘、六十秒
    const rec = (id: string) => PART4_PRACTICES[id].fields.find((f) => f.kind === "record");
    expect(rec("1105")).toMatchObject({ targetSeconds: 180 });
    expect(rec("1206")).toMatchObject({ targetSeconds: 60 });
    // 原本的工具不再是第一步：只出現在卡片後的延伸
    expect(PART4_PRACTICES["1105"].extend?.[0].href).toBe("/?open=stories&audio=1&from=chapter1105");
    expect(PART4_PRACTICES["1208"].extend?.[0].href).toContain("mode=greeting");
  });

  it("buildStaffConfirmLine：用飲食需要寫一句給店員的確認句", () => {
    expect(buildStaffConfirmLine("做不辣")).toBe("請問這道菜可以做不辣嗎？");
    expect(buildStaffConfirmLine("少油。", "焼き鳥定食")).toBe("請問「焼き鳥定食」可以少油嗎？");
    expect(buildStaffConfirmLine("")).toBe("請問這道菜裡面有哪些食材？");
  });

  it("buildPlantAskPrompt 要花和葉各一個特徵", () => {
    const p = buildPlantAskPrompt();
    expect(p).toContain("花和葉");
    expect(p).toContain("不確定");
  });

  it("buildMenuTranslatePrompt", () => {
    expect(buildMenuTranslatePrompt("少辣")).toContain("少辣");
  });

  it("buildOrganizeAskPrompt", () => {
    expect(buildOrganizeAskPrompt("")).toContain("不要替我決定");
    expect(buildOrganizeAskPrompt("  出門要帶什麼  ")).toContain("出門要帶什麼");
    expect(buildOrganizeAskPrompt("出門要帶什麼")).not.toContain("  ");
  });

  it("buildVisionAskPrompt", () => {
    expect(buildVisionAskPrompt()).toContain("簡單中文");
    expect(buildVisionAskPrompt("  小白花  ")).toContain("我拍的是：小白花");
  });

  it("buildSmartFlowAskPrompt", () => {
    expect(buildSmartFlowAskPrompt()).toBe("這是什麼？請用簡單中文說明。");
    expect(buildSmartFlowAskPrompt("小白花")).toContain("我拍的是：小白花");
  });

  it("chapterCameraTryHref 0105", () => {
    expect(chapterCameraTryHref("0105")).toContain("open=camera");
    expect(chapterPhotoTryHref("0105")).toContain("open=photo");
    expect(chapterCameraTryHref("0105")).toContain("from=chapter0105");
  });

  it("getChapterOpening 0208 photo-search is phone practice", () => {
    const ch = getChapterOpening("0208");
    expect(ch?.practiceWhere).toBe("phone");
    expect(ch?.capabilityNote).toContain("手機系統相簿");
    expect(ch?.continueBody).toContain("手機相簿");
  });

  it("practiceWhereLabel", () => {
    expect(practiceWhereLabel("phone")).toBe("請在手機完成");
    expect(practiceWhereLabel("paper")).toBe("本頁／紙本即可完成");
    expect(practiceWhereLabel("mixed")).toBe("暖暖可陪練一部分");
  });

  it("未知章節回 null", () => {
    expect(getChapterOpening("9999")).toBeNull();
  });

  it("chapterEntryHref 深連結", () => {
    const ask = CHAPTER_0100.entries![0];
    expect(chapterEntryHref("0100", ask)).toContain("open=voice");
    expect(chapterEntryHref("0100", ask)).toContain("from=chapter0100");

    const note = CHAPTER_0100.entries![3];
    expect(chapterEntryHref("0100", note)).toBe("/smart/spark?source=chapter0100");
  });

  it("chapterVoiceTryHref 0102", () => {
    expect(chapterVoiceTryHref("0102")).toContain("open=voice");
    expect(chapterVoiceTryHref("0102")).toContain("from=chapter0102");
  });

  it("chapterPickKey 各章獨立", () => {
    expect(chapterPickKey("0100")).not.toBe(chapterPickKey("0102"));
    expect(chapterDraftKey("0103")).toContain("0103");
  });

  it("isSparkSource", () => {
    expect(isSparkSource("chapter0100")).toBe(true);
    expect(isSparkSource("chapter0202")).toBe(true);
    expect(isSparkSource("invalid")).toBe(false);
  });

  it("chapterSparkSource / getChapterDeepLinkHint", () => {
    expect(chapterSparkSource("0202")).toBe("chapter0202");
    expect(chapterSparkHref("0202")).toContain("source=chapter0202");
    expect(getChapterDeepLinkHint("chapter0202")?.label).toContain("識花");
    // 沒有專屬提示：用章名、提示不提拍照；不存在的章才顯示「書本練習」
    expect(getChapterDeepLinkHint("chapter0102")?.label).toBe("喚醒沉睡的巨人");
    expect(getChapterDeepLinkHint("chapter0102")?.tips.join("")).not.toContain("拍");
    expect(getChapterDeepLinkHint("chapter0100", "voice")?.tips[0]).toContain("說");
    expect(getChapterDeepLinkHint("chapter0100", "camera")?.tips[0]).toContain("拍");
    expect(getChapterDeepLinkHint("chapter0100", "photo")?.tips[0]).toContain("拍");
    expect(getChapterDeepLinkHint("chapter9999")?.label).toBe("書本練習");
  });

  it("getBookGuideSections covers all chapters ch1–ch12", () => {
    const sections = getBookGuideSections();
    expect(sections.map((s) => s.id)).toEqual([
      "ch1",
      "ch2",
      "ch3",
      "ch4",
      "ch5",
      "ch6",
      "ch7",
      "ch8",
      "ch9",
      "ch10",
      "ch11",
      "ch12",
    ]);
    expect(listChapterOpenings().length).toBe(
      sections.reduce((n, s) => n + s.chapters.length, 0)
    );
    expect(sections[0].chapters.some((c) => c.id === "0102")).toBe(true);
    expect(sections[1].chapters.some((c) => c.id === "0203")).toBe(true);
    expect(sections[2].title).toBe("第三章｜優雅導航");
    expect(sections[2].chapters.some((c) => c.id === "0300")).toBe(true);
    expect(sections[3].title).toBe("第四章｜飲食文化");
    expect(sections[3].chapters.some((c) => c.id === "0400")).toBe(true);
    expect(sections[4].title).toBe("第五章｜理財防詐");
    expect(sections[4].chapters.some((c) => c.id === "0500")).toBe(true);
    expect(sections[5].title).toBe("第六章｜運動健身");
    expect(sections[5].chapters.some((c) => c.id === "0600")).toBe(true);
    expect(sections[6].title).toBe("第七章｜城市漫遊");
    expect(sections[6].chapters.some((c) => c.id === "0700")).toBe(true);
    expect(sections[7].chapters.some((c) => c.id === "0800")).toBe(true);
    expect(sections[8].title).toBe("第九章｜全人健康");
    expect(sections[8].chapters.some((c) => c.id === "0900")).toBe(true);
    expect(sections[9].title).toBe("第十章｜旅遊研學");
    expect(sections[9].chapters.some((c) => c.id === "1000")).toBe(true);
    expect(sections[10].title).toBe("第十一章｜故事傳承");
    expect(sections[10].chapters.some((c) => c.id === "1100")).toBe(true);
    expect(sections[10].chapters.some((c) => c.id === "p4-open")).toBe(true);
    expect(sections[11].title).toBe("第十二章｜世界舞台");
    expect(sections[11].chapters.some((c) => c.id === "1200")).toBe(true);
    expect(sections[11].chapters).toHaveLength(11);
  });

  it("filterBookGuideSections by QR and keyword", () => {
    const byQr = filterBookGuideSections("0203");
    expect(byQr.some((s) => s.chapters.some((c) => c.id === "0203"))).toBe(true);

    const byKeyword = filterBookGuideSections("點菜");
    expect(byKeyword.some((s) => s.chapters.some((c) => c.id === "0203"))).toBe(true);

    const byAlias = filterBookGuideSections("打字問");
    expect(byAlias.some((s) => s.chapters.some((c) => c.id === "0102"))).toBe(true);

    const by0400 = filterBookGuideSections("0400");
    expect(by0400.some((s) => s.chapters.some((c) => c.id === "0400"))).toBe(true);

    const byFraud = filterBookGuideSections("防詐");
    expect(byFraud.some((s) => s.id === "ch5")).toBe(true);
    expect(byFraud.some((s) => s.chapters.some((c) => c.id === "0500"))).toBe(true);

    const byCity = filterBookGuideSections("城市");
    expect(byCity.some((s) => s.id === "ch7")).toBe(true);
    expect(byCity.some((s) => s.chapters.some((c) => c.id === "0700"))).toBe(true);

    const byHealth = filterBookGuideSections("全人健康");
    expect(byHealth.some((s) => s.id === "ch9")).toBe(true);
    expect(byHealth.some((s) => s.chapters.some((c) => c.id === "0900"))).toBe(true);

    const byTravel = filterBookGuideSections("旅遊研學");
    expect(byTravel.some((s) => s.id === "ch10")).toBe(true);
    expect(byTravel.some((s) => s.chapters.some((c) => c.id === "1000"))).toBe(true);

    const byStory = filterBookGuideSections("故事傳承");
    expect(byStory.some((s) => s.id === "ch11")).toBe(true);
    expect(byStory.some((s) => s.chapters.some((c) => c.id === "1100"))).toBe(true);

    const byStage = filterBookGuideSections("世界舞台");
    expect(byStage.some((s) => s.id === "ch12")).toBe(true);
    expect(byStage.some((s) => s.chapters.some((c) => c.id === "1200"))).toBe(true);

    expect(filterBookGuideSections("不存在的關鍵字zzz")).toHaveLength(0);
    expect(filterBookGuideSections("").length).toBe(12);
  });
});

describe("書本第二部優化的小工具", () => {
  it("thisWeekLabel 用台北時間、週一開始", async () => {
    const { thisWeekLabel } = await import("./chapter-opening");
    // 2026-12-04（週五）台北中午
    expect(thisWeekLabel(new Date("2026-12-04T04:00:00Z"))).toBe("11/30–12/6 這一週");
    // 台北週一 00:30 = 前一天 UTC 16:30，仍算新的一週
    expect(thisWeekLabel(new Date("2026-11-29T16:30:00Z"))).toBe("11/30–12/6 這一週");
  });

  it("fillPromptTemplate 沒寫的換成＿＿，寫了就照抄", async () => {
    const { fillPromptTemplate } = await import("./chapter-opening");
    expect(fillPromptTemplate("吃「{meal}」，底線「{body}」", { meal: " 牛肉麵 ", body: "" })).toBe("吃「牛肉麵」，底線「＿＿」");
  });

  it("sensitiveHits 抓到網址、電話帳號、金額，一般句子不抓", async () => {
    const { sensitiveHits } = await import("./chapter-opening");
    expect(sensitiveHits("點 https://x.co 領獎")).toContain("網址");
    expect(sensitiveHits("打 0912-345-678")).toContain("電話或帳號");
    expect(sensitiveHits("要我先匯 3 萬")).toContain("金額");
    expect(sensitiveHits("假客服說帳戶異常，我掛斷後打官網電話確認")).toEqual([]);
    expect(sensitiveHits("12/1–12/7 這一週，2019 年去淡水")).toEqual([]);
  });
});

describe("書本第二部：SMART 五方向名稱統一", () => {
  it("第三章五方向用 S 社交與分享、M 意義、A 自主、R 韌性、T 信任與科技", async () => {
    const { CH3_SMART_DIRECTIONS } = await import("./chapter-opening-ch3");
    expect(CH3_SMART_DIRECTIONS.map((d) => `${d.letter} ${d.label}`)).toEqual([
      "S 社交與分享", "M 意義", "A 自主", "R 韌性", "T 信任與科技",
    ]);
  });

  it("第三到七章的頁面文字不再出現舊名稱「信賴」", async () => {
    const mods = await Promise.all([
      import("./chapter-opening-ch3"), import("./chapter-opening-ch4"), import("./chapter-opening-ch5"),
      import("./chapter-opening-ch6"), import("./chapter-opening-ch7"),
    ]);
    const text = JSON.stringify(mods);
    expect(text).not.toMatch(/信賴/);
  });
});
