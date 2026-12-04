import type { ChapterOpening } from "./chapter-opening";

export const CHAPTER_0200: ChapterOpening = {
  id: "0200",
  qrCode: "0200",
  title: "感官覺醒",
  subtitle: "第二章｜章節開篇",
  layout: "routes",
  headerEmoji: "🌿",
  quote: "看見世界、問問世界、記下世界，AI 才會成為可重複的生活節奏。",
  atAGlance:
    "這一章用一個簡單節奏，重新打開與世界相遇的方式：拍下不懂的事物、用自然的話問一句、留下真正有用的一句。牽涉食用、安全、健康或重要決定時，仍要查看可靠來源。",
  tryPrompt:
    "從花、菜單、商品、料理或照片中，圈出一個最想重新看懂的生活場景。",
  reflectPrompt: "哪一個場景，最能喚醒我現在的好奇心？",
  reflectPlaceholder: "例如：最近常經過的路邊花，我想知道名字…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "掃碼進入暖暖，可先讀章首導讀文字，再選一條感官覺醒路線。各課會標明：請在暖暖、手機或紙本完成。",
  practiceWhere: "mixed",
  capabilityNote:
    "本章有的在暖暖（拍／問）、有的在手機相簿或紙本完成；進入各課會清楚標示。",
  printCardTitle: "感官覺醒路線卡",
  printCardDescription: "可列印：圈選最想重新看懂的場景與回望。",
  printButtonLabel: "列印路線卡",
  guideTitle: "感官覺醒章首導讀",
  guideDuration: "約 2 分鐘",
  guideParagraphs: [
    "上一章我們完成智慧啟航；這一章不急著學很多工具，而是用「看見、理解、保存」重新與世界相遇。",
    "看到不懂的花、外文菜單、商品標籤、一道料理或一張老照片，都可以先停一下、拍下來，再用自然的話問一句。",
    "本章從自然、旅行、消費與飲食，走到相簿、修圖與人生策展。每一步都可以選擇做或不做，也可以隨時重來。",
  ],
  guideFooterNote: "章首導讀請先閱讀以上文字；讀完即可開始練習。",
  footerGuideLabel: "閱讀 2 分鐘章首導讀",
  entries: [
    { id: "flower", label: "自然｜花", hint: "路邊小花、植物", emoji: "🌸", href: "/smart/chapter/0202" },
    { id: "menu", label: "旅行｜菜單", hint: "外文菜單、點餐", emoji: "🍽", href: "/smart/chapter/0203" },
    { id: "product", label: "消費｜商品", hint: "標籤、規格比較", emoji: "🏷", href: "/smart/chapter/0204" },
    { id: "dish", label: "飲食｜料理", hint: "一道餐點、食材", emoji: "🥗", href: "/smart/chapter/0206" },
    { id: "album", label: "相簿｜照片", hint: "搜尋請用手機相簿", emoji: "🖼", href: "/smart/chapter/0208" },
  ],
  routeFollowPrompts: [
    { id: "knowWant", label: "我已經知道／還想知道", placeholder: "例如：知道它是花，還想知道叫什麼名字…" },
    { id: "hopeWorry", label: "我期待／有點擔心", placeholder: "例如：期待叫得出名字，擔心 AI 說錯…" },
  ],
};

export const CHAPTER_0201: ChapterOpening = {
  id: "0201",
  qrCode: "0201",
  title: "數位華爾滋：一拍、二問、三記下",
  subtitle: "第二章",
  layout: "smart-flow",
  headerEmoji: "💃",
  quote: "一拍、二問、三記下，讓 AI 成為新的生活直覺。",
  atAGlance:
    "「二問」是第二個步驟的名稱，不是規定問兩次。拍下、理解、保存串成一條可重複的流程，好奇心就變成日常動作。",
  tryPrompt:
    "拍下一個今天看到但不了解的東西，請 AI 簡單說明，再留下最有用的一句話。",
  reflectPrompt: "我今天留下了哪一句真正有用的話？",
  reflectPlaceholder: "例如：我留下的是回答裡「常清炒或煮湯」那一句…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "掃碼進入暖暖，可依序「拍一下→問一句」；「三記下」請寫在本頁或手機備忘錄，也可點成光點。",
  practiceWhere: "mixed",
  capabilityNote:
    "一拍、二問可在暖暖完成；三記下用本頁欄位、手機備忘錄，或點成光點即可。",
  printCardTitle: "數位華爾滋隨身卡",
  printCardDescription: "可列印：一拍、二問、三記下，以及今天留下的那句話。",
  printButtonLabel: "列印隨身卡",
  guideTitle: "數位華爾滋",
  guideDuration: "約 30 秒",
  guideParagraphs: [
    "人本來就是透過看見、提問與記憶來認識世界。數位華爾滋把這份自然找回來。",
    "一拍：把眼前不懂的事物拍下來。二問：用自己的話問 AI 一句。三記下：從這一次的回答裡，挑出真正有用的一句保存；自己另外看到的，用括號標「我自己加的」。",
    "若答案牽涉安全、健康或重要選擇，可加問：「我還需要向哪裡確認？」",
  ],
  guideFooterNote: "請先跟著本頁三步驟做一次；完成後可進暖暖再練。",
  footerGuideLabel: "閱讀三拍示範",
  smartFlowDemos: [
    {
      id: "waltz",
      label: "案例｜今天的小發現",
      snapNote: "市場裡不認識的綠色蔬菜（葉子長長、莖是白的）",
      askQuestion: "這是什麼蔬菜？通常怎麼煮？請用簡單方式說明。",
      askAnswer: "看起來可能是青江菜一類的葉菜，常見做法是清炒或煮湯。實際是哪一種，可以問攤販。",
      savedLine: "可能是青江菜一類的葉菜，常清炒或煮湯；是哪一種再問攤販。（我自己加的：莖是白的。）",
      reflectNote: "留下的那句來自回答的第一句，括號裡是我自己看到的。明天可以換一個場景再跳一次。",
    },
  ],
};

export const CHAPTER_0202: ChapterOpening = {
  id: "0202",
  qrCode: "0202",
  title: "自然篇：路邊小花都有身世",
  subtitle: "第二章",
  layout: "vision-identify",
  headerEmoji: "🌸",
  quote: "當花有了名字，世界就多了一位朋友；重要用途仍要再查證。",
  atAGlance:
    "在不影響植物與環境的距離，拍同一株植物的花，也拍它的葉子。請 AI 說明可能名稱，並各指出一個花和葉的特徵，讓您對照照片看得到的地方。名稱只是線索；若牽涉食用、藥用或寵物風險，請查閱可靠圖鑑或詢問專業人員。",
  tryPrompt: "拍同一株植物的花和葉，請 AI 說明可能名稱，並各指出一個看得到的特徵。",
  reflectPrompt: "AI 的哪一點回答，需要我再查證？",
  reflectPlaceholder: "例如：能不能觸碰或採摘，需要查圖鑑…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "掃碼進入暖暖，可拍一下請通用 AI 說明。這不是專用識花 App；食用、藥用、寵物安全請再查證。",
  practiceWhere: "mixed",
  capabilityNote:
    "暖暖可陪您拍照提問；結果僅供參考，不等於植物學鑑定。",
  printCardTitle: "植物辨識查證卡",
  printCardDescription: "可列印：拍的植物、AI 摘要、需查證的一點、今天認識了…",
  printButtonLabel: "列印查證卡",
  guideTitle: "識花微示範",
  guideDuration: "一則案例",
  guideParagraphs: [
    "散步時看到漂亮小花，現在可以用手機為好奇打開第一扇門。",
    "花和葉都拍，AI 才有東西可以比對：花瓣幾片、什麼顏色；葉子是圓是尖、邊緣有沒有鋸齒。",
    "AI 依影像提出可能答案，不等於植物學鑑定。先對照一個看得到的特徵，再留一個待查點；欣賞名稱可以，食用藥用要查證。",
  ],
  guideFooterNote: "請先用本頁案例練習。",
  footerGuideLabel: "閱讀識花示範",
  visionSafetyTips: [
    {
      id: "ok",
      label: "適合試拍",
      items: ["路邊常見花草", "公園標示植物", "不採摘、不碰觸"],
    },
    {
      id: "avoid",
      label: "請勿只靠 AI 判斷",
      items: ["能否食用或藥用", "寵物是否安全", "是否為保護植物"],
    },
  ],
  visionFieldText: {
    itemLabel: "我拍的花和葉（同一株，可選填）",
    itemPlaceholder: "例如：公園長椅旁的小白花，花和葉各拍一張…",
    answerLabel: "AI 說的可能名稱和特徵",
    answerPlaceholder: "例如：可能是繁縷一類；花瓣五片裂開，葉子卵形對生…",
    extraLabel: "我對照照片，對得上的一個特徵",
    extraPlaceholder: "例如：葉子真的是兩片對生…",
  },
  visionDemos: [
    {
      id: "flower",
      label: "案例｜路邊小白花",
      itemLabel: "公園長椅旁的小白花（花和葉各拍一張）",
      askPrompt: "這可能是什麼植物？請從花和葉各說一個看得到的特徵。",
      aiAnswerSummary: "可能是繁縷一類的野花。花：白色小花，花瓣看起來像十片，其實是五片各自裂成兩半。葉：小小的卵形，兩片對生。",
      trustLevel: "enjoy",
      verifyNote: "我對得上：葉子真的是兩片對生。待查：花瓣是不是五片裂開；能不能採摘要查圖鑑。",
    },
  ],
};

export const CHAPTER_0203: ChapterOpening = {
  id: "0203",
  qrCode: "0203",
  title: "旅行篇：點菜的勇氣，就是自由的滋味",
  subtitle: "第二章",
  layout: "menu-translate",
  headerEmoji: "🍽",
  quote: "先翻譯、再問需要、現場確認，陌生菜單就能變成安心選擇。",
  atAGlance:
    "拍清楚菜單一小段，請 AI 翻譯菜名與食材，再補上清淡、少辣、過敏等需要。真正點餐前，請向現場人員確認。",
  tryPrompt: "找一張外文菜單，請 AI 翻譯兩道菜，再加入一項自己的飲食需要。",
  reflectPrompt: "哪一項資訊一定要向店家確認？",
  reflectPlaceholder: "例如：能不能做不辣，要請店員確認…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "掃碼進入暖暖，用「拍照問暖暖」拍菜單，暖暖會把菜名翻成中文、點出哪些符合您的飲食需要。翻譯僅供參考，點餐前請務必向店家確認。",
  practiceWhere: "mixed",
  capabilityNote:
    "暖暖可陪您翻譯與整理選項；過敏與實際菜色請向現場人員確認。",
  printCardTitle: "安心點餐確認卡",
  printCardDescription: "可列印：菜單摘要、飲食需要、需向店家確認的事項。",
  printButtonLabel: "列印點菜卡",
  guideTitle: "點餐情境",
  guideDuration: "一則案例",
  guideParagraphs: [
    "外文菜單的緊張，常來自缺少一點看得懂的安心感。",
    "AI 整理可能選項，但菜名與食材仍可能因店家而不同。",
    "若有嚴重過敏，應使用過敏翻譯卡或尋求專業協助。",
  ],
  guideFooterNote: "請先用本頁完成翻譯與確認欄位。",
  footerGuideLabel: "閱讀點餐情境",
  menuDemos: [
    {
      id: "jp",
      label: "案例｜日式菜單兩道菜",
      menuSnippet: "焼き鳥定食、野菜サラダ",
      dietaryNeed: "做不辣",
      translationSummary: "焼き鳥定食＝烤雞肉串套餐（通常附白飯、味噌湯）；野菜サラダ＝蔬菜沙拉。有沒有辣，菜單上看不出來。",
      confirmWithStaff: "請問「焼き鳥定食」可以做不辣嗎？",
    },
  ],
};

export const CHAPTER_0204: ChapterOpening = {
  id: "0204",
  qrCode: "0204",
  title: "消費篇：精明消費不是省錢，是懂得價值",
  subtitle: "第二章",
  layout: "product-compare",
  headerEmoji: "🏷",
  quote: "AI 幫忙整理差異；需要、適合與值得，仍由您判斷。",
  atAGlance:
    "拍下公開的商品標籤或規格，請 AI 整理用途、差異與待確認事項。請勿上傳收據個資、會員或付款資訊。",
  tryPrompt: "挑兩件不含個資的商品標示，請 AI 整理三項差異與一項待確認資訊，再用需要、適合、值得三問自己決定。",
  reflectPrompt: "哪一個條件最影響我的最後決定？",
  reflectPlaceholder: "例如：使用頻率、收納空間、保固…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "掃碼進入暖暖，可以拍商品標示問暖暖，或打字問暖暖整理差異。購買決定請您自己做；本頁也可先填完三問卡。",
  practiceWhere: "mixed",
  capabilityNote:
    "暖暖可整理差異與待確認事項；需要、適合、值得，仍由您判斷。",
  printCardTitle: "需要、適合、值得三問卡",
  printCardDescription: "可列印：兩件商品、三項差異、待確認、最影響決定的一項。",
  printButtonLabel: "列印三問卡",
  guideTitle: "價值比較案例",
  guideDuration: "一則案例",
  guideParagraphs: [
    "精明消費不是永遠選最便宜，而是把資訊看清楚後，做出適合自己的決定。",
    "AI 比較可能不完整；購買前仍要查看正式標示、保固與可靠評價。",
    "回到使用頻率、預算、收納空間與真正需求。",
  ],
  guideFooterNote: "請先用本頁完成比較練習。",
  footerGuideLabel: "閱讀價值比較案例",
  productCompareDemos: [
    {
      id: "kettle",
      label: "案例｜兩款電熱壺（虛構商品）",
      productA: "A 款 1.7L 快煮壺（虛構）",
      productB: "B 款 1.5L 保溫壺（虛構）",
      threeDiffs: [
        "容量：A 1.7 公升，B 1.5 公升",
        "保溫：A 煮好就停，B 可保溫 4 小時",
        "保固：A 一年，B 兩年",
      ],
      verifyItem: "兩款都只寫「不鏽鋼內膽」，是哪一種不鏽鋼，要看盒子或問店員",
      decisionFactor: "需要：我每天早上只煮一次。適合：1.5 公升就夠，保溫正好。值得：多一年保固。先決定買 B，內膽材質問清楚再結帳。",
    },
  ],
};

export const CHAPTER_0205: ChapterOpening = {
  id: "0205",
  qrCode: "0205",
  title: "知識篇：好奇心讓心持續明亮",
  subtitle: "第二章",
  layout: "curiosity-ask",
  headerEmoji: "✨",
  quote: "每天保留一個真心想問的問題，世界就會持續打開。",
  atAGlance:
    "把問題用自己的話說出來，請 AI 用簡單中文解釋，再追問與生活的關係。遇到歷史、科學、法律、醫療或最新消息，應再查看可靠來源。",
  tryPrompt: "問 AI 一個今天真正好奇的問題，請它用生活例子簡單說明。",
  reflectPrompt: "哪一個新理解，讓我想繼續探索？",
  reflectPlaceholder: "例如：原來傍晚的陽光要走比較遠的路…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "掃碼進入暖暖，可用語音問出您的好奇心問題；本頁也可先寫好再列印問題卡。",
  practiceWhere: "nuannuan",
  capabilityNote: "好奇提問很適合用語音；重要資訊仍請再查可靠來源。",
  printCardTitle: "每日好奇問題卡",
  printCardDescription: "可列印：今天的問題、新理解、想繼續探索的一點。",
  printButtonLabel: "列印問題卡",
  guideTitle: "好奇心導讀",
  guideDuration: "約 2 分鐘",
  guideParagraphs: [
    "生活裡常有一閃而過的疑問；願意問，就是學習的開始。",
    "可以追問：「這和我的生活有什麼關係？」或「可以舉一個日常例子嗎？」",
    "學習的目的不是收集所有答案，而是知道哪些事情值得再走一步。",
  ],
  guideFooterNote: "請先閱讀文字導讀並完成今日問題。",
  footerGuideLabel: "閱讀好奇心導讀",
  curiosityDemos: [
    {
      id: "cloud",
      label: "案例｜為什麼雲會變色",
      question: "傍晚的雲為什麼有時特別紅？",
      aiAnswer: "傍晚太陽低，陽光要斜斜穿過比中午更厚的空氣；藍光在路上被散掉，留下紅、橘光照在雲上。生活例子：傍晚的太陽本身也比中午看起來更橘、比較不刺眼。",
      insight: "我懂了：傍晚陽光走的路比較長，所以雲偏紅。想再問：早上的朝霞也是同樣的道理嗎？",
    },
  ],
};

export const CHAPTER_0206: ChapterOpening = {
  id: "0206",
  qrCode: "0206",
  title: "美食篇：舌尖下的秘密",
  subtitle: "第二章",
  layout: "vision-identify",
  headerEmoji: "🥗",
  quote: "先看懂一道菜，再做適合自己的選擇；AI 不是醫療或營養診斷。",
  atAGlance:
    "拍下餐點請 AI 整理可能食材與烹調特色。若有過敏、慢性病或特殊飲食需求，請查看標示並諮詢合格專業人員。",
  tryPrompt: "拍一道餐點，請 AI 分開說：照片看得到的食材，和照片看不出來的配料或用量；再留下一句自己的觀察。",
  reflectPrompt: "今天哪一項觀察最貼近我的生活？",
  reflectPlaceholder: "例如：青菜只有一小份，下次可以多點一份…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "掃碼進入暖暖，可拍餐點做溫和觀察。這不是營養診斷；有過敏或特殊飲食請查標示或問專業人員。",
  practiceWhere: "nuannuan",
  capabilityNote:
    "暖暖相機適合餐點觀察練習；請把結果當參考，不是醫療建議。",
  printCardTitle: "一道菜觀察卡",
  printCardDescription: "可列印：餐點、可能食材、溫和觀察、最貼近生活的一項。",
  printButtonLabel: "列印觀察卡",
  guideTitle: "餐桌示範",
  guideDuration: "一則案例",
  guideParagraphs: [
    "一道熟悉料理裡，藏著食材、烹調與文化。",
    "不必把每一餐變成考試；先分清楚兩件事：照片看得到什麼（顏色、蔬菜、蛋白質來源），照片看不出什麼（油、鹽、糖用了多少）。",
    "身體感受與實際需要仍由您掌握。",
  ],
  guideFooterNote: "請先用本頁完成觀察練習。",
  footerGuideLabel: "閱讀餐桌示範",
  visionSafetyTips: [
    {
      id: "ok",
      label: "適合觀察",
      items: ["日常餐點、顏色與食材", "烹調方式特色", "一般性飲食提醒"],
    },
    {
      id: "avoid",
      label: "請勿只靠 AI",
      items: ["過敏與用藥飲食", "精確營養計算", "疾病診斷"],
    },
  ],
  visionFieldText: {
    itemLabel: "我拍的餐點（可選填）",
    itemPlaceholder: "例如：中午的雞腿便當…",
    answerLabel: "照片看得到的食材",
    answerPlaceholder: "例如：白飯、一隻雞腿、半顆滷蛋、一小份青菜…",
    extraLabel: "照片看不出、要問店家的事",
    extraPlaceholder: "例如：醬汁用了多少油和鹽…",
    hideTrust: true,
  },
  visionDemos: [
    {
      id: "lunch",
      label: "案例｜便當一份",
      itemLabel: "外食雞腿便當",
      askPrompt: "請分開說：照片裡看得到的食材，和照片看不出來的配料或用量。",
      aiAnswerSummary: "看得到：白飯、一隻雞腿、半顆滷蛋、一小份燙青菜。",
      trustLevel: "verify",
      verifyNote: "照片看不出：醬汁和油、鹽用了多少，雞腿是炸的還是滷的。這些要問店家。",
    },
  ],
};

export const CHAPTER_0207: ChapterOpening = {
  id: "0207",
  qrCode: "0207",
  title: "五色高纖食譜庫",
  subtitle: "第二章",
  layout: "recipe-card",
  headerEmoji: "🌈",
  quote: "少量、可回看的記錄，比一次精密卻難持續的計算更有用。",
  atAGlance:
    "用容易完成的格式記下一道料理：名稱、主要顏色、可能的蔬菜或全穀來源、一句感受。這不是健康評分，也不需要每天打卡。",
  tryPrompt: "完成一張料理卡，只記名稱、顏色、纖維來源與一句感受。",
  reflectPrompt: "一週後，我願意保留哪一個小變化？",
  reflectPlaceholder: "例如：午餐多選一份綠色蔬菜…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "請直接在本頁填寫。可列印、點成光點，或登入後「私人保存這張卡」以便換機回看（僅您可看）。",
  practiceWhere: "paper",
  capabilityNote:
    "本頁即可完成食譜卡；登入後可私人保存到暖暖回看。也可列印或點成光點。",
  printCardTitle: "五色高纖食譜卡",
  printCardDescription: "可列印：料理名稱、顏色、纖維來源、一句感受。",
  printButtonLabel: "列印食譜卡",
  guideTitle: "食譜卡範例",
  guideDuration: "一張卡",
  guideParagraphs: [
    "一次看懂餐點很有趣；持續留下簡單記錄，才會看見自己的生活節奏。",
    "AI 可協助整理文字，但照片辨識與營養推估都可能不準確。",
    "一週後回看三到五張卡，找出一個願意保留的小變化。",
  ],
  guideFooterNote: "請先使用下方欄位完成一張卡；完成後可列印或點成光點保存。",
  footerGuideLabel: "看食譜卡範例",
  recipeCardDemos: [
    {
      id: "salad",
      label: "案例｜蔬菜沙拉",
      dishName: "綜合蔬菜沙拉",
      colors: "綠、紅、黃",
      fiberSource: "葉菜、番茄、玉米",
      feeling: "清爽，但醬料可以少一點。",
    },
  ],
};

export const CHAPTER_0208: ChapterOpening = {
  id: "0208",
  qrCode: "0208",
  title: "照片搜尋：回憶不必被埋沒",
  subtitle: "第二章",
  layout: "photo-search",
  headerEmoji: "🔍",
  quote: "一個有溫度的詞，可以讓被埋沒的回憶重新浮現；寫下來的，是自己確認過的事。",
  atAGlance:
    "請在手機「照片／相簿」App 用地名（例如淡水、台南）或大概的日期（例如 2019、去年夏天）搜尋，縮小範圍後選一張。回到本頁核對時間、地點、人物，哪些確定、哪些待查，只把確定的寫成一句。",
  tryPrompt:
    "在手機相簿用地名或日期搜尋，選一張照片；回到本頁核對時間、地點、人物，把已確認的寫成一句。",
  reflectPrompt: "時間、地點、人物，哪些我能確認？",
  reflectPlaceholder: "例如：地點確定是淡水，哪一年還要問老同學…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "搜尋請在您的手機相簿完成。回本頁寫下回憶、列印卡片，或把這句話點成光點。",
  practiceWhere: "phone",
  capabilityNote:
    "請用手機系統相簿搜尋；暖暖幫您留下回憶與光點，不取代相簿功能。",
  printCardTitle: "相簿搜尋關鍵字卡",
  printCardDescription: "可列印：搜尋詞、一句回憶、這張照片讓我想起…",
  printButtonLabel: "列印關鍵字卡",
  guideTitle: "相簿搜尋示範",
  guideDuration: "文字案例",
  guideParagraphs: [
    "手機裡有很多照片，真正想找時卻常滑不到。用地名或日期搜尋，可以一下子縮小範圍。",
    "相簿給的是候選，回憶要由自己核對：時間、地點、人物，哪些確定，哪些還要問家人。",
    "只把確定的寫成一句；不確定的先標「待查」，不要寫進去。",
  ],
  guideFooterNote: "請先在手機相簿用地名或日期搜尋，再回本頁核對與書寫。",
  footerGuideLabel: "閱讀相簿搜尋示範",
  warmKeywordSuggestions: ["淡水", "台南", "2019", "去年夏天", "12月"],
  photoSearchVerify: true,
  photoSearchDemos: [
    {
      id: "tamsui",
      label: "案例｜搜尋「淡水」",
      searchKeyword: "淡水",
      memoryNote: "在淡水河邊，和兩位老同學一起看夕陽。",
      reflectNote: "地點和人物確定；是哪一年拍的還不確定，先標待查，下次問老同學。",
    },
  ],
};

export const CHAPTER_0209: ChapterOpening = {
  id: "0209",
  qrCode: "0209",
  title: "魔法橡皮擦：修復遺憾",
  subtitle: "第二章",
  layout: "photo-edit-safe",
  headerEmoji: "✨",
  quote: "先備份原檔，再移除干擾；修圖可以整理回憶，不應改寫事實。",
  atAGlance:
    "請用手機系統的照片編輯功能練習。開始前先複製一份或確認原檔仍在。證件、新聞、交易或需真實性的照片，不應誤導。",
  tryPrompt:
    "挑一張非重要紀錄照片，先留原檔、複製一份，只在副本上移除一個小干擾；放大比較前後，再決定保留哪一張。",
  reflectPrompt: "修改後更接近我想留下的感受嗎？",
  reflectPlaceholder: "例如：路人走開後，焦點回到孫子的笑容…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "修圖請在手機照片編輯完成（暖暖尚無橡皮擦功能）。本頁幫您完成「先備份、再比較」的安全檢查。",
  practiceWhere: "phone",
  capabilityNote:
    "請用手機系統修圖；暖暖提供安全檢查卡與回望，不提供生成式擦除。",
  printCardTitle: "安全修圖檢查卡",
  printCardDescription: "可列印：已備份原檔、移除項目、前後感受比較。",
  printButtonLabel: "列印檢查卡",
  guideTitle: "安全修圖示範",
  guideDuration: "約 30 秒",
  guideParagraphs: [
    "喜歡的照片有時被路人或雜物搶走注意力；編修可以讓焦點回到想保存的人與景。",
    "四步做：原檔留著、複製一份、在副本上修、放大比較後再決定。結果不理想，原檔還在。",
    "修圖是整理回憶，不是改寫事實。",
  ],
  guideFooterNote: "請先在手機完成修圖，再回本頁填寫檢查卡。",
  footerGuideLabel: "閱讀安全修圖要點",
  photoEditDemos: [
    {
      id: "passerby",
      label: "案例｜移除背景路人",
      backupNote: "已複製原檔到「修圖備份」相簿",
      editAction: "移除右側一半的路人剪影",
      compareNote: "焦點回到孫子與海浪，邊緣略需放大檢查。",
    },
  ],
};

export const CHAPTER_0210: ChapterOpening = {
  id: "0210",
  qrCode: "0210",
  title: "人生策展：照片不是雜亂，是人生作品集",
  subtitle: "第二章",
  layout: "photo-curate",
  headerEmoji: "🖼",
  quote: "三張照片、一個主題，就能把零散記錄變成自己的生活作品。",
  atAGlance:
    "在手機相簿選三張照片，回到本頁取一個主題、為每張寫一句說明。不需要公開，也不必上傳照片到暖暖。",
  tryPrompt: "在手機相簿選三張照片，取一個主題，為每張寫一句說明。",
  reflectPrompt: "這組照片最想替我保留什麼？",
  reflectPlaceholder: "例如：這一段時間我們常一起出門散步…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "選照片請在手機相簿完成，照片留在手機；策展卡在本頁填寫、預覽或列印。要不要給別人看，由您決定。想做成影片，可另外到「出遊回憶影片」。",
  practiceWhere: "paper",
  capabilityNote:
    "照片留在您的手機；暖暖幫您整理主題與說明，並可點成光點。",
  printCardTitle: "三張照片策展卡",
  printCardDescription: "可列印：主題、三張照片各一句說明、最想保留的意義。",
  printButtonLabel: "列印策展卡",
  guideTitle: "微型作品集",
  guideDuration: "範例",
  guideParagraphs: [
    "相簿裡的照片看似零散，用主題重新觀看，便開始變成作品集。",
    "例如「我走過的海邊」「家裡的味道」「和朋友的好時光」。",
    "策展不是包裝得完美，而是重新看見自己走過的路。",
  ],
  guideFooterNote: "請先用本頁完成私人策展卡。",
  footerGuideLabel: "閱讀微型作品集範例",
  photoCurateDemos: [
    {
      id: "sea",
      label: "案例｜我走過的海邊",
      theme: "我走過的海邊",
      captions: [
        "第一次帶孫子看海，他撿了好多貝殼。",
        "黃昏時分，老伴與我並肩看夕陽。",
        "冬天北海岸，風很大但心很暖。",
      ],
      reflectNote: "想保留的是家人一起出門的時光。",
    },
  ],
};

export const CHAPTER_0211: ChapterOpening = {
  id: "0211",
  qrCode: "0211",
  title: "感官全開：把好奇變成生活反射",
  subtitle: "第二章",
  layout: "sensory-habit",
  headerEmoji: "🌟",
  quote: "感官全開不是每天打卡，而是隨時能重新開始看見、提問與保存。",
  atAGlance:
    "走過全章，練習的是共同節奏：看見、提問、保存。未來七天任選三天各完成一次即可，不需連續；中斷後隨時可再開始。",
  tryPrompt: "未來七天任選三天，各完成一次看見、提問與保存；不需連續。",
  reflectPrompt: "哪一種生活場景，最容易讓我自然重新開始？",
  reflectPlaceholder: "例如：散步時看到花、吃外食時看菜單…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "請在本頁規劃三天並可列印七天卡。暖暖尚無連續打卡；沒有紀錄也不會失敗，隨時能重新開始。",
  practiceWhere: "paper",
  capabilityNote:
    "這是溫和計劃，不是打卡競賽；本頁／紙本即可完成，也可把一句話點成光點。",
  printCardTitle: "七天感官覺醒卡",
  printCardDescription: "可列印：選三天、各場景打勾、最容易重新開始的場景。",
  printButtonLabel: "列印七天卡",
  guideTitle: "七天溫和挑戰",
  guideDuration: "七天",
  guideParagraphs: [
    "今天辨認一朵花，明天翻譯一小段文字，週末找回一張照片——節奏可以很小。",
    "AI 的回答需要判斷；重要資訊要查證，私人內容要保護。",
    "當看見、提問、保存成為生活反射，感官便重新打開。",
  ],
  guideFooterNote: "沒有連續紀錄功能；請用下方欄位或紙本卡自己規劃即可。",
  footerGuideLabel: "閱讀七天溫和挑戰說明",
  habitSceneOptions: [
    { id: "nature", label: "自然｜看見一朵花", hint: "0202 識花", href: "/smart/chapter/0202" },
    { id: "menu", label: "旅行｜看懂菜單", hint: "0203 點餐", href: "/smart/chapter/0203" },
    { id: "shop", label: "消費｜比較商品", hint: "0204 價值", href: "/smart/chapter/0204" },
    { id: "ask", label: "知識｜問一個問題", hint: "0205 好奇", href: "/smart/chapter/0205" },
    { id: "food", label: "飲食｜觀察一道菜", hint: "0206 餐桌", href: "/smart/chapter/0206" },
    { id: "album", label: "相簿｜找回照片", hint: "0208 搜尋（手機相簿）", href: "/smart/chapter/0208" },
  ],
  habitDemos: [
    {
      id: "week",
      label: "案例｜溫和三天計畫",
      pickedScenes: ["nature", "food", "album"],
      planNote: "第 1 天散步識花、第 3 天午餐觀察、第 6 天在手機相簿搜尋「淡水」。",
      reflectNote: "散步時最容易自然停下來看見新事物。",
    },
  ],
};

export const CHAPTER_2_OPENINGS: Record<string, ChapterOpening> = {
  "0200": CHAPTER_0200,
  "0201": CHAPTER_0201,
  "0202": CHAPTER_0202,
  "0203": CHAPTER_0203,
  "0204": CHAPTER_0204,
  "0205": CHAPTER_0205,
  "0206": CHAPTER_0206,
  "0207": CHAPTER_0207,
  "0208": CHAPTER_0208,
  "0209": CHAPTER_0209,
  "0210": CHAPTER_0210,
  "0211": CHAPTER_0211,
};
