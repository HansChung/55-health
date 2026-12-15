import type { ChapterOpening } from "./chapter-opening";
import type { Part3Task } from "./chapter-part3";
const CH10_DISCLAIMER =
  "交通、票價、開放時間、天候與入境規則會變動；重要資訊請在出發前回到最新官方來源重查。不輸入護照、票券碼、付款資料、完整地址或不必要的健康細節。";

// ── 書本第三部 V1.1（2026-12-08）：每頁的主任務卡（chapter-part3.ts；首屏按鈕捲到這張卡） ──
const CH10_RULE =
  "開放時間、票價、交通會變：寫下官方來源和重查日期。同行者的話照原話記；要不要分享，一項一項問過才算。這張卡只在這台手機，不會傳出去。";

const TASK_1000: Part3Task = {
  cardTitle: "旅遊研學起點卡",
  lead: "只寫一個出發理由：這趟最想帶回來的一件事。不用先看活動、不用先排行程。",
  rule: CH10_RULE,
  showGuide: true,
  fields: [
    { id: "reason", kind: "text", label: "這趟我想帶回的一件事", placeholder: "例如：帶回一段對家鄉河岸的新理解" },
  ],
  demo: { label: "家鄉河岸", values: { reason: "帶回一段對家鄉河岸的新理解" } },
  extensionNote: "想找現成的研學團再打開",
};

const TASK_1001: Part3Task = {
  cardTitle: "我的意義種子句",
  lead: "寫一件值得投入的事和「因為」，組成一句意義種子。寫完回頭看：少去一個熱門景點，這句還成立嗎？",
  rule: CH10_RULE,
  fields: [
    { id: "worth", kind: "text", label: "這趟值得投入的事", placeholder: "例如：陪媽媽慢慢走一次她小時候的河岸" },
    { id: "because", kind: "text", label: "因為", placeholder: "例如：她常說起那裡，我想聽她在現場說" },
    { id: "seed", kind: "text", label: "我的意義種子句（可以改）", starter: "這趟我想{worth}，因為{because}。", placeholder: "按「用句架起個頭」，再改成您的話" },
    { id: "spots", kind: "text", optional: true, removable: true, label: "原本想去的熱門景點", placeholder: "例如：老街、觀景台、夜市" },
    {
      id: "still", kind: "choice", label: "少去一個景點，這句還成立嗎？",
      options: [{ id: "成立", label: "還成立", hint: "主線不靠景點" }, { id: "要改", label: "要改一改", hint: "回上面改句子" }],
    },
  ],
  demo: {
    label: "陪媽媽走河岸",
    values: {
      worth: "陪媽媽慢慢走一次她小時候的河岸",
      because: "她常說起那裡，我想聽她在現場說",
      seed: "這趟我想陪媽媽慢慢走一次她小時候的河岸，因為她常說起那裡，我想聽她在現場說。",
      spots: "老街、觀景台、夜市",
    },
  },
};

const TASK_1002: Part3Task = {
  cardTitle: "我的現況基線卡",
  lead: "先放一項旅程條件：它是固定、可調，還是未知？未知的會標「待查」；查到官方資料後可以改成固定，原本的問題會留著。",
  rule: CH10_RULE,
  fields: [
    { id: "item", kind: "text", label: "一項旅程條件（照原本的問題寫）", placeholder: "例如：博物館當天是否開館" },
    {
      id: "place", kind: "choice", label: "放在哪裡（單選）", trackChange: true,
      options: [
        { id: "固定", label: "固定", hint: "已經確定，不會變" },
        { id: "可調", label: "可調", hint: "可以換時間或方式" },
        { id: "未知", label: "未知", hint: "還沒查到" },
      ],
      optionNotes: { 未知: "待查：請回官方來源確認" },
    },
    { id: "source", kind: "pending", optional: true, label: "官方來源與查到的日期", pendingLabel: "待查", linkable: true, placeholder: "例如：博物館官網「參觀資訊」，12/8 查" },
  ],
  demo: { label: "博物館是否開館", values: { item: "博物館當天是否開館", place: "未知" } },
};

const TASK_1003: Part3Task = {
  cardTitle: "我的來源地圖卡",
  lead: "先做一張來源卡：要查的資訊、官方來源（可以貼網址，回得到原頁）、更新日或「待查」，再寫什麼時候重查。暖暖不會替您填日期。",
  rule: CH10_RULE,
  fields: [
    { id: "info", kind: "text", label: "要查的資訊", placeholder: "例如：○○館開放時間" },
    { id: "source", kind: "text", label: "官方來源（名稱或網址）", linkable: true, placeholder: "例如：https://… 或「○○館官網」" },
    { id: "date", kind: "pending", label: "更新日", pendingLabel: "待查", placeholder: "例如：2026-12-01（看不到就標待查）" },
    { id: "recheck", kind: "text", label: "重查註記", placeholder: "例如：出發前一天再查一次", quickFills: ["出發前一天再查", "出發當天早上再查"] },
  ],
  demo: { label: "測試來源", values: { info: "○○館開放時間（測試）", source: "https://example.org/hours", date: "2026-12-01", recheck: "出發前一天再查" } },
};

const TASK_1004: Part3Task = {
  cardTitle: "我的感受與價值卡",
  lead: "照原話記一位同行者的期待，一個字都不改。看得到的界線可以補上；對方還沒確認前，這張卡保持私人、狀態是「待確認」。",
  rule: CH10_RULE,
  fields: [
    { id: "who", kind: "text", label: "同行者（稱呼就好）", placeholder: "例如：姊姊" },
    { id: "words", kind: "text", label: "對方的原話（一字不改）", placeholder: "例如：我不想一直趕車，中午想坐下來好好吃飯。" },
    { id: "boundary", kind: "text", optional: true, label: "看得到的界線", placeholder: "例如：一天不超過兩次轉車" },
    {
      id: "status", kind: "choice", label: "狀態", defaultOption: "待確認",
      options: [{ id: "待確認", label: "待確認", hint: "還沒請對方看過" }, { id: "對方確認過", label: "對方確認過", hint: "對方說這樣記可以" }],
    },
  ],
  demo: { label: "測試同行者的一句話", values: { who: "同行的姊姊（測試）", words: "我不想一直趕車，中午想坐下來好好吃飯。" } },
  extensionNote: "想請暖暖幫忙整理大家的期待，可以用這個（原話仍以您記的為準）",
};

const TASK_1005: Part3Task = {
  cardTitle: "我的價值與代價取捨卡",
  lead: "只看一項安排：值得的地方和最大的代價並排寫，再由您決定保留、暫留或先不排。",
  rule: CH10_RULE,
  fields: [
    { id: "item", kind: "text", label: "一項安排", placeholder: "例如：下午加一站文化館參觀" },
    { id: "value", kind: "text", label: "值得的地方", placeholder: "例如：能看到家鄉的老照片展" },
    { id: "cost", kind: "text", label: "最大的代價", besideOf: "value", placeholder: "例如：要多轉一趟車，約 40 分鐘" },
    {
      id: "decide", kind: "choice", label: "我的決定（單選）",
      options: [{ id: "保留", label: "保留" }, { id: "暫留", label: "暫留", hint: "當天看體力再說" }, { id: "先不排", label: "先不排" }],
    },
    { id: "why", kind: "text", label: "我的取捨說明", placeholder: "例如：值得看，但轉車太累，先暫留，當天精神好再去" },
    { id: "risk", kind: "text", optional: true, label: "風險細項", placeholder: "例如：最後一班回程車的時間要查" },
  ],
  demo: { label: "文化館＋多一趟轉乘", values: { item: "下午加一站文化館參觀", value: "能看到家鄉的老照片展", cost: "要多轉一趟車，約 40 分鐘" } },
};

const TASK_1006: Part3Task = {
  cardTitle: "我的七段研學節奏",
  lead: "先把一段休息留白放在最上面，例如 14:00–14:30。七段可以上下調換；哪一段的時間碰到留白，會馬上提醒您。",
  rule: CH10_RULE,
  fields: [
    {
      id: "rhythm", kind: "rest", label: "休息留白＋七段節奏",
      items: [
        { id: "settle", label: "安頓" }, { id: "locate", label: "定位" }, { id: "read", label: "閱讀" },
        { id: "explore", label: "探索" }, { id: "refill", label: "補給" }, { id: "review", label: "回看" },
        { id: "close", label: "收束" },
      ],
    },
  ],
  demo: {
    label: "虛構的一日行程",
    values: {
      rhythm_start: "14:00", rhythm_end: "14:30", rhythm_how: "坐在河邊的長椅喝水，不趕下一站",
      rhythm_0_time: "09:30–10:00", rhythm_1_time: "10:00–10:30", rhythm_2_time: "10:30–12:00",
      rhythm_3_time: "13:00–14:00", rhythm_4_time: "12:00–13:00", rhythm_5_time: "14:30–15:30",
      rhythm_6_time: "15:30–16:00",
    },
  },
};

const TASK_1007: Part3Task = {
  cardTitle: "我的備援方案轉向卡",
  lead: "寫一條轉向規則：當某件事發生，把原本的安排改成替代安排，而且還保住這趟的主線。需要再查的地方標「需重查」。",
  rule: CH10_RULE,
  fields: [
    { id: "trigger", kind: "text", label: "當這件事發生", placeholder: "例如：下雨" },
    { id: "original", kind: "text", label: "原本的安排", placeholder: "例如：下午河岸散步" },
    { id: "alt", kind: "text", label: "改成", placeholder: "例如：去河邊的地方文史館看老照片" },
    { id: "rule", kind: "text", label: "我的轉向規則", starter: "當{trigger}，把{original}改為{alt}。", placeholder: "按「用句架起個頭」，再改成您的話" },
    { id: "mainline", kind: "text", label: "還保住的主線", placeholder: "例如：仍是讀懂這條河" },
    { id: "recheck", kind: "pending", label: "需要重查的地方", pendingLabel: "需重查", placeholder: "例如：文史館週一有沒有開" },
  ],
  demo: {
    label: "雨天改去文史館",
    values: {
      trigger: "下雨", original: "下午河岸散步", alt: "去河邊的地方文史館看老照片",
      rule: "當下雨，把下午河岸散步改為去河邊的地方文史館看老照片。",
      mainline: "仍是讀懂這條河", recheck: "文史館週一有沒有開", recheck__pending: "1",
    },
  },
};

const TASK_1008: Part3Task = {
  cardTitle: "我的地方閱讀問題卡",
  lead: "選一個在地主題，寫一個到現場想追問的問題就完成。資料和現場觀察可以略過；拍照放在延伸。",
  rule: CH10_RULE,
  fields: [
    { id: "theme", kind: "text", label: "在地主題", placeholder: "例如：家鄉河岸的舊渡口" },
    { id: "question", kind: "text", label: "我到現場想追問的問題", placeholder: "例如：以前的人每天怎麼過河？現在還看得到哪些痕跡？" },
    { id: "source", kind: "text", optional: true, linkable: true, label: "可以回查的資料", placeholder: "例如：鄉公所的地方誌網頁" },
    { id: "observe", kind: "text", optional: true, label: "現場觀察", placeholder: "到了再寫" },
    { id: "views", kind: "text", optional: true, label: "不同來源的說法", placeholder: "例如：地方誌說…；在地阿伯說…" },
  ],
  demo: { label: "河岸舊渡口", values: { theme: "家鄉河岸的舊渡口", question: "以前的人每天怎麼過河？現在還看得到哪些痕跡？" } },
  extensionNote: "到了現場想拍照問暖暖再打開",
};

const TASK_1009: Part3Task = {
  cardTitle: "我的同行者共編摘要",
  lead: "把一個行程區塊交給同行者：寫下交給對方的原話。對方可以說可改、分流、拒絕或撤回；還沒回就是「未回覆」。改一個區塊，不會動到其他區塊。",
  rule: CH10_RULE,
  fields: [
    { id: "blocks", kind: "blocks", label: "交出去的行程區塊" },
  ],
  demo: {
    label: "測試同行者兩個區塊",
    values: {
      blocks__n: "2",
      blocks_0_name: "下午 14:00–16:00 河岸散步", blocks_0_who: "測試同行者：小明",
      blocks_0_words: "這段你想怎麼走都可以改，也可以分開走，四點在橋頭會合。",
      blocks_1_name: "晚餐地點", blocks_1_who: "測試同行者：小明",
      blocks_1_words: "晚餐你想吃什麼都可以提，不想一起吃也沒關係。",
    },
  },
  extensionNote: "旅行結束後想把照片做成影片送給同伴",
};

const TASK_1010: Part3Task = {
  cardTitle: "我的 55+ 旅遊研學策展書",
  lead: "可以帶入前面幾節：意義、基線、來源、節奏、備援、共編，逐項確認、修改或撤掉，勾一項要重查的。最後一句和署名一定由您自己寫；按確認才私人保存，要不要分享另外由您決定。",
  rule: CH10_RULE,
  confirmSave: true,
  fields: [
    { id: "meaning", kind: "text", removable: true, label: "意義", importFrom: [{ chapterId: "1001", keys: ["seed"] }, { chapterId: "1000", keys: ["reason"] }] },
    { id: "baseline", kind: "text", removable: true, label: "基線", importFrom: [{ chapterId: "1002", keys: ["item", "place"] }] },
    { id: "sources", kind: "text", removable: true, label: "來源與重查日期", importFrom: [{ chapterId: "1003", keys: ["info", "source", "date", "recheck"] }] },
    { id: "rhythm", kind: "text", removable: true, label: "節奏與留白", importFrom: [{ chapterId: "1006", keys: ["@rest:rhythm"] }] },
    { id: "backup", kind: "text", removable: true, label: "備援", importFrom: [{ chapterId: "1007", keys: ["rule"] }] },
    { id: "coauthor", kind: "text", removable: true, label: "共編（區塊與回覆）", importFrom: [{ chapterId: "1009", keys: ["@blocks:blocks"] }] },
    { id: "recheck", kind: "pending", label: "勾一項出發前要重查的", pendingLabel: "待重查", placeholder: "例如：文史館開館時間" },
    { id: "last", kind: "signoff", label: "最後一句", placeholder: "例如：這趟不求多，只求陪媽媽把河岸走完。" },
    { id: "sign", kind: "signoff", label: "署名", placeholder: "寫您的名字或稱呼" },
  ],
  demo: {
    label: "用測試草案",
    values: {
      meaning: "這趟我想陪媽媽慢慢走一次她小時候的河岸，因為她常說起那裡。",
      baseline: "博物館當天是否開館（未知，待查）",
      sources: "○○館開放時間｜https://example.org/hours｜2026-12-01｜出發前一天再查",
      rhythm: "留白 14:00–14:30：坐在河邊喝水",
      backup: "當下雨，把下午河岸散步改為去河邊的地方文史館看老照片。",
      coauthor: "下午 14:00–16:00 河岸散步（未回覆）",
      recheck: "文史館開館時間", recheck__pending: "1",
    },
  },
  extensionNote: "旅行之後想做成回憶影片再打開",
};

export const CHAPTER_1000: ChapterOpening = {
  id: "1000",
  qrCode: "1000",
  title: "旅遊研學｜把一次出發策展成有意義的旅程",
  subtitle: "第十章｜章節開篇",
  layout: "travel-start",
  mainTask: TASK_1000,
  headerEmoji: "🧭",
  quote: "先決定為何值得，再安排去哪裡；先守住旅程主線，再為驚艷留下空間。",
  atAGlance:
    "本章路線：從排行程到旅遊研學策展。十個小步把意義、基線、來源、同行價值、取捨、七段節奏、備援與地方閱讀線收進《55+ 旅遊研學策展書》。" +
    CH10_DISCLAIMER,
  tryPrompt: "只寫一個出發理由：這趟最想帶回來的一件事。不用先看活動頁。",
  reflectPrompt: "我是在蒐集景點，還是在策展一段值得記住與分享的生活？",
  reflectPlaceholder: "例如：我比較像在塞滿景點，而不是守住想陪家人好好吃飯的主線…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "暖暖會從「為何出發」開始，一次只問一題；只整理意義、界線與成果期待，不替您決定去哪裡。" +
    CH10_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote:
    "問題卡與路線可在本頁完成；提問可進暖暖。暖暖不替您決定去哪裡，也不輸入護照、票券或付款資料。",
  printCardTitle: "我的旅遊研學起點卡",
  printCardDescription: "可列印：為何值得、不能犧牲的價值，以及希望帶回的成果。",
  printButtonLabel: "列印理由卡",
  guideTitle: "章首導讀｜旅遊研學",
  guideDuration: "約 2 分鐘",
  guideParagraphs: [
    "行程看起來豐富，真正想完成的事反而逐漸模糊。旅行也可以是重新讀懂一條河、一座城，以及自己下一個黃金十年的生活半徑。",
    "先由自己界定為何出發、什麼不能犧牲，以及誰擁有最後決定；AI 協助搜尋、比較、模擬與整理。",
    "動態資訊仍在出發前回到最新官方頁面確認。策展書不是塞滿景點的行程表，而是遇到變化仍能走得更穩的知識型旅程。",
  ],
  guideFooterNote: "章首導讀請先閱讀以上文字；留下此行真正值得的理由後，再選路線。",
  footerGuideLabel: "閱讀 2 分鐘章首導讀",
  entries: [
    {
      id: "meaning",
      label: "意義種子",
      hint: "先決定為何值得",
      emoji: "🌱",
      href: "/smart/chapter/1001",
    },
    {
      id: "baseline",
      label: "現況基線",
      hint: "固定、可調與未知",
      emoji: "📋",
      href: "/smart/chapter/1002",
    },
    {
      id: "rhythm",
      label: "七段節奏",
      hint: "留白與備援",
      emoji: "⏱",
      href: "/smart/chapter/1006",
    },
    {
      id: "portfolio",
      label: "策展書",
      hint: "可修改、可共編",
      emoji: "📔",
      href: "/smart/chapter/1010",
    },
  ],
  travelStartDemos: [
    {
      id: "river",
      label: "案例｜三天兩夜",
      whyGo: "陪家人重新讀懂一條河，並留一頓好好說話的飯",
      mustKeep: "不要太趕；每天只留一個真正高潮",
      bringBack: "一頁可分享的地方閱讀短記與共同回憶",
      reflectNote: "我比較像在蒐集景點；真正想策展的是同行與理解。",
    },
  ],
};

export const CHAPTER_1001: ChapterOpening = {
  id: "1001",
  qrCode: "1001",
  title: "從排行程到生活策展",
  subtitle: "第十章",
  layout: "travel-meaning",
  mainTask: TASK_1001,
  headerEmoji: "🌱",
  quote: "先決定這段時間為何值得，再決定去哪裡。",
  atAGlance:
    "先收束三個問題：為何出發、希望帶回什麼、什麼不能犧牲。把答案收成一則意義種子句；少去一個熱門景點後仍要成立。" +
    CH10_DISCLAIMER,
  tryPrompt: "寫一句旅程的意義種子：值得投入的事＋因為；再回頭看，少去一個景點這句還成立嗎？",
  reflectPrompt: "少去一個熱門景點後，這句意義是否仍然成立？",
  reflectPlaceholder: "例如：少去一個名店後，陪家人好好吃飯仍然成立…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "暖暖可依序詢問「意義、期待、不能犧牲、希望留下的成果」，只整理您的語句，不替您選擇主題。" +
    CH10_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote: "意義種子句可在本頁完成。暖暖不替您選擇主題或決定去哪裡。",
  printCardTitle: "我的意義種子句",
  printCardDescription: "可列印：想完成、共同經歷與帶回的成果。",
  printButtonLabel: "列印種子句",
  guideTitle: "意義打開生活半徑",
  guideDuration: "心法",
  guideParagraphs: [
    "行程愈完整，卻可能愈難回答：這趟出發，真正想帶回來的是什麼？",
    "55+ 不是縮小生活半徑，而是更知道時間值得留給什麼。",
    "意義先清楚，景點才有角色，備案也不再像失敗。",
  ],
  guideFooterNote: "請先完成一則意義種子句。",
  footerGuideLabel: "閱讀生活策展說明",
  samplePrompt:
    "請一次只問一題，幫我寫出旅遊研學的意義種子句。請依序問：這次真正想完成什麼？希望共同經歷或重新理解什麼？希望帶回哪一項可留下成果？什麼不能犧牲？請不要替我決定去哪裡，也不要推薦必須去的景點。",
  travelMeaningDemos: [
    {
      id: "seed",
      label: "案例｜意義種子",
      wantDone: "陪家人完成一趟不趕的河邊漫遊",
      shareLive: "重新理解這條河與今日生活的關係",
      bringBack: "一頁地方閱讀短記，可回家後再改",
      reflectNote: "少去一個熱門景點後，這句意義仍然成立。",
    },
  ],
};

export const CHAPTER_1002: ChapterOpening = {
  id: "1002",
  qrCode: "1002",
  title: "先寫下現況基線",
  subtitle: "第十章",
  layout: "ground-baseline",
  mainTask: TASK_1002,
  headerEmoji: "📋",
  quote: "先把真實條件說清楚，人工智慧的建議才有可用的地面。",
  atAGlance:
    "把條件分成固定、可調與未知。後續每項建議都必須回到這張現況基線卡接受檢驗。" +
    CH10_DISCLAIMER,
  tryPrompt: "把一項旅程條件放在正確位置：固定、可調或未知（單選）；未知標待查，查到官方資料再改。",
  reflectPrompt: "哪些條件是本人說出的，哪些只是我或人工智慧的推測？",
  reflectPlaceholder: "例如：日期是固定；體力推測不應寫進固定欄…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "暖暖可逐項整理「固定／可調／未知」，不補造答案，也不要求輸入證件、付款或完整健康資料。" +
    CH10_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote:
    "基線卡可在本頁完成。不輸入護照、票券碼、付款資料、完整地址或不必要健康細節；不能因年齡推測體力。",
  printCardTitle: "我的現況基線卡",
  printCardDescription: "可列印：固定、可調與未知三欄。",
  printButtonLabel: "列印基線卡",
  guideTitle: "現況基線三欄",
  guideDuration: "整理",
  guideParagraphs: [
    "畫面愈完整，愈容易忽略真正影響執行的生活條件。",
    "固定是不能移動的任務、日期或價值；可調是地點與順序；未知需查證。",
    "條件變動就更新卡片，而不是勉強追上失效行程。",
  ],
  guideFooterNote: "請先完成三欄基線卡。",
  footerGuideLabel: "閱讀現況基線說明",
  groundBaselineDemos: [
    {
      id: "baseline",
      label: "案例｜三欄基線",
      fixed: "週五晚出發、週日晚回家；每天不超過一個真正高潮",
      flexible: "午餐地點、午後順序、是否進館",
      unknown: "週六午後天候、一處場館是否臨時休館、同行者回覆",
      reflectNote: "固定是我們說出的；天候不應被猜成確定答案。",
    },
  ],
};

export const CHAPTER_1003: ChapterOpening = {
  id: "1003",
  qrCode: "1003",
  title: "建立可回查的來源地圖",
  subtitle: "第十章",
  layout: "source-map",
  mainTask: TASK_1003,
  headerEmoji: "🗺",
  quote: "可信不等於永遠有效；來源與重查日期同樣重要。",
  atAGlance:
    "建立官方、文化與經驗三張來源卡：留下日期、適用範圍、限制與重查點。衝突只並列，不猜誰正確。" +
    CH10_DISCLAIMER,
  tryPrompt: "做一張回得到原頁的來源卡：資訊、官方來源、更新日或「待查」、什麼時候重查。",
  reflectPrompt: "我能否在一分鐘內回到每個重要說法的原始來源？",
  reflectPlaceholder: "例如：交通說法可回到官方頁；貼文不能取代開放時間…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "暖暖可整理來源名稱、日期、適用範圍與重查點；來源衝突只並列，不替您判定真偽或時效。" +
    CH10_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote:
    "來源卡可在本頁完成；也可以把來源內容貼到「打字問暖暖」，請暖暖整理名稱、日期與重查點。動態資訊出發前必須重查最新官方頁面。",
  printCardTitle: "我的來源地圖卡",
  printCardDescription: "可列印：官方、文化與經驗三張來源卡。",
  printButtonLabel: "列印來源卡",
  guideTitle: "官方、文化與經驗",
  guideDuration: "查證",
  guideParagraphs: [
    "來源地圖不追求更多連結，而是分清用途。",
    "官方回答現在能不能做；文化資料回答為何值得理解；經驗補充感受。",
    "重要資訊仍要回到原頁核對。",
  ],
  guideFooterNote: "請先建立三張來源卡。",
  footerGuideLabel: "閱讀來源地圖說明",
  sourceMapDemos: [
    {
      id: "map",
      label: "案例｜三來源",
      official: "交通局／場館官方頁｜查證日：出發前一週｜重查：出發當日清晨",
      culture: "地方館舍簡介與可信地方史摘要｜附原頁與適用範圍",
      experience: "朋友步行經驗｜標明不能取代官方開放時間",
      reflectNote: "每個重要說法都能在一分鐘內回到原頁。",
    },
  ],
};

export const CHAPTER_1004: ChapterOpening = {
  id: "1004",
  qrCode: "1004",
  title: "讓感受與價值進入策展桌",
  subtitle: "第十章",
  layout: "feeling-table",
  mainTask: TASK_1004,
  headerEmoji: "🪑",
  quote: "最好的路線不只走得通，也要讓同行者願意一起走。",
  atAGlance:
    "完成感受與價值四句：最期待、最擔心、最值得保留的體驗，以及希望保留的留白或私人界線。" +
    CH10_DISCLAIMER,
  tryPrompt: "照原話記一個同行期待，一字不改；看得到的界線可以補上，對方確認前保持「待確認」、不分享。",
  reflectPrompt: "我是否真正聽見同行者，而不是替對方解釋？",
  reflectPlaceholder: "例如：我聽見對方怕趕車，而不是替他說「其實沒關係」…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "暖暖可用「已知／未知＋期待／擔心」依序提問，只整理每位同行者的回答，不替任何人下結論。" +
    CH10_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote: "四句對話可在本頁完成。暖暖不把沉默當成同意，也不公開私人回答。",
  printCardTitle: "我的感受與價值卡",
  printCardDescription: "可列印：期待、擔心、共同價值與留白。",
  printButtonLabel: "列印策展桌卡",
  guideTitle: "感受與價值策展桌",
  guideDuration: "同行",
  guideParagraphs: [
    "若只看距離與評分，很容易排出合理卻不屬於這群人的行程。",
    "感受不是軟弱，也不是直接否決，它是策展條件的一部分。",
    "保留一定想經歷的時刻、希望避免的壓力，與一段留白。",
  ],
  guideFooterNote: "請先完成四句對話。",
  footerGuideLabel: "閱讀策展桌說明",
  feelingTableDemos: [
    {
      id: "table",
      label: "案例｜四句",
      expect: "河邊慢走與一頓好好說話的飯",
      worry: "轉乘太趕、午後沒有休息",
      keepValue: "每天一個真正高潮，其餘可取消",
      blankBound: "不想公開行程細節與照片",
      reflectNote: "我聽見同行者的擔心，而不是替對方解釋。",
    },
  ],
};

export const CHAPTER_1005: ChapterOpening = {
  id: "1005",
  qrCode: "1005",
  title: "看清價值、代價與風險",
  subtitle: "第十章",
  layout: "value-cost",
  mainTask: TASK_1005,
  headerEmoji: "⚖",
  quote: "每加入一個安排，都要知道它會拿走哪一段時間與餘裕。",
  atAGlance:
    "比較三項候選：支持哪個核心價值、最大代價與依賴、取消後主線如何繼續。只保留能支持意義且有停止條件的安排。" +
    CH10_DISCLAIMER,
  tryPrompt: "寫出一項安排的價值和最大代價，並排比較，再由自己決定保留、暫留或先不排。",
  reflectPrompt: "我是在保護旅程主線，還是在保護一張塞滿的清單？",
  reflectPlaceholder: "例如：刪掉一個熱門餐廳後，主線仍成立…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "暖暖可把三項安排放在同一把尺上比較價值、代價與替代；最後保留或刪除仍由您決定。" +
    CH10_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote: "取捨卡可在本頁完成。暖暖不誇大風險，也不替您決定什麼值得。",
  printCardTitle: "我的價值與代價取捨卡",
  printCardDescription: "可列印：價值、代價與替代。",
  printButtonLabel: "列印取捨卡",
  guideTitle: "價值與代價天平",
  guideDuration: "取捨",
  guideParagraphs: [
    "問題不在景點好不好，而是它會拿走什麼。",
    "被刪除的安排不是失敗，而是替真正重要的體驗騰出空間。",
    "動態資訊仍需回到來源卡重查。",
  ],
  guideFooterNote: "請先比較三項候選。",
  footerGuideLabel: "閱讀取捨說明",
  valueCostDemos: [
    {
      id: "tradeoff",
      label: "案例｜三題取捨",
      value: "支持「好好吃飯與慢走」的核心意義",
      costStop: "兩次轉乘＋固定入場；若緩衝少於 30 分就停止",
      continueHow: "改為同主題河岸散步，主線仍成立",
      reflectNote: "我在保護主線，而不是保護塞滿的清單。",
    },
  ],
};

export const CHAPTER_1006: ChapterOpening = {
  id: "1006",
  qrCode: "1006",
  title: "設計七段有呼吸的研學節奏",
  subtitle: "第十章",
  layout: "seven-rhythm",
  mainTask: TASK_1006,
  headerEmoji: "⏱",
  quote: "留白不是沒有安排，而是把選擇權留在現場。",
  atAGlance:
    "把一天整理成七段：安頓、定位、閱讀、探索、補給、回看、收束。每天只保留一個真正高潮，並標出休息灣、緩衝與可取消段。" +
    CH10_DISCLAIMER,
  tryPrompt: "先保留一段可以安心休息的時間，放在七段節奏最上面；其他段怎麼調，都不能占用它。",
  reflectPrompt: "這張節奏圖是否讓人走得更穩，也仍有臨場選擇？",
  reflectPlaceholder: "例如：午後可取消段讓我們有餘裕臨時停留…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "暖暖可依序整理七段節奏與可取消段，不依年齡推測體力，也不替您排滿所有空白。" +
    CH10_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote: "節奏圖可在本頁完成。不能把 55+ 預設為衰弱或只能放慢。",
  printCardTitle: "我的七段研學節奏",
  printCardDescription: "可列印：七段功能、高潮、休息灣與可取消段。",
  printButtonLabel: "列印節奏圖",
  guideTitle: "七段研學節奏",
  guideDuration: "節奏",
  guideParagraphs: [
    "七段不是七個景點，而是七種節奏功能。",
    "轉乘、找路、喝水與一場好談話都需要時間。",
    "走得更穩，是讓理解、關係與驚艷真正發生。",
  ],
  guideFooterNote: "請先畫出七段節奏。",
  footerGuideLabel: "閱讀七段節奏說明",
  sevenRhythmDemos: [
    {
      id: "rhythm",
      label: "案例｜一日七段",
      rhythmNote: "安頓→河岸定位→館舍閱讀→自由探索→休息補給→共同回看→從容收束",
      peakRest: "真正高潮：午後河岸閱讀；休息灣：咖啡店坐 30 分",
      cancelable: "晚間加點可取消；若下雨改備援",
      reflectNote: "節奏讓人走得更穩，也仍有臨場選擇。",
    },
  ],
};

export const CHAPTER_1007: ChapterOpening = {
  id: "1007",
  qrCode: "1007",
  title: "建立真正的備援方案",
  subtitle: "第十章",
  layout: "travel-plan-b",
  mainTask: TASK_1007,
  headerEmoji: "🔀",
  quote: "好的備援方案保留旅程意義，不必保留原來每個景點。",
  atAGlance:
    "完成備援轉向卡：啟動條件與共同確認、轉向後仍保留的核心價值、需重查／取消／通知的項目。" +
    CH10_DISCLAIMER,
  tryPrompt: "寫一條轉向規則：當＿＿發生，把＿＿改為＿＿，而且還保住旅程主線；要再查的標「需重查」。",
  reflectPrompt: "轉向後，我們仍知道為何出發嗎？",
  reflectPlaceholder: "例如：換地點後仍是「讀懂這條河與好好吃飯」…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "暖暖可依序整理觸發條件、保留價值與轉向選項，只呈現選擇，不替您啟動或決定備援方案。" +
    CH10_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote: "備援卡可在本頁完成。暖暖不替您啟動備援，也不補造官方資訊。",
  printCardTitle: "我的備援方案轉向卡",
  printCardDescription: "可列印：觸發、保留價值與重查項目。",
  printButtonLabel: "列印備援卡",
  guideTitle: "三條優雅轉向",
  guideDuration: "備援",
  guideParagraphs: [
    "備案不是另一張塞滿清單，而是守住意義的第二條好路。",
    "可換地點、換形式或縮短範圍。",
    "來源卡重查點與取捨卡停止條件要一起帶入。",
  ],
  guideFooterNote: "請先完成轉向卡。",
  footerGuideLabel: "閱讀備援方案說明",
  travelPlanBDemos: [
    {
      id: "planb",
      label: "案例｜轉向卡",
      trigger: "場館臨時休館或午後大雨；任一人可提出，兩人確認後轉向",
      keepValue: "仍保留河岸理解與一頓好好說話的飯",
      recheck: "重查天候與替代場館開放；取消原預約並通知同行",
      reflectNote: "轉向後，我們仍知道為何出發。",
    },
  ],
};

export const CHAPTER_1008: ChapterOpening = {
  id: "1008",
  qrCode: "1008",
  title: "建立地方閱讀線",
  subtitle: "第十章",
  layout: "place-reading",
  mainTask: TASK_1008,
  headerEmoji: "📖",
  quote: "真正的旅遊研學，不只抵達一個地方，也讀懂它如何成為今天的樣子。",
  atAGlance:
    "完成三至五站地方閱讀線：每站一個核心問題、可信來源、現場觀察與回看問題。衝突並列，重要句子回原頁。" +
    CH10_DISCLAIMER,
  tryPrompt: "寫一個到現場想追問的地方問題：一個在地主題、一個問題；資料和照片可以略過。",
  reflectPrompt: "這條閱讀線是在增加知識，還是幫我重新理解地方與自己的關係？",
  reflectPlaceholder: "例如：它幫我看見河流與今日生活的關係，而不只是知識點…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "暖暖可把核准來源整理成三至五站閱讀線，保留引用與衝突，不替地方歷史下唯一結論。" +
    CH10_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote:
    "閱讀線可在本頁完成；也可以把核准的來源貼到「打字問暖暖」，請暖暖排成三至五站。不把搜尋摘要冒充原文。",
  printCardTitle: "我的地方閱讀線",
  printCardDescription: "可列印：問題、各站來源、觀察與回看。",
  printButtonLabel: "列印閱讀線",
  guideTitle: "河流文明閱讀線",
  guideDuration: "閱讀",
  guideParagraphs: [
    "看過景點介紹，不等於讀懂地方。",
    "遇到來源衝突，並列差異與適用範圍。",
    "不是增加更多知識點，而是讓抵達變成理解。",
  ],
  guideFooterNote: "請先寫一個真正想理解的地方問題。",
  footerGuideLabel: "閱讀地方閱讀線說明",
  placeReadingDemos: [
    {
      id: "line",
      label: "案例｜三站",
      placeQ: "這條河如何成為今天人們散步與生活的地方？",
      stations: "記憶碑→舊碼頭→河岸修復段；每站一來源與一觀察",
      lookBack: "現場與來源是否互相補足？何處仍待確認？",
      reflectNote: "閱讀線幫我重新理解地方與自己的關係。",
    },
  ],
};

export const CHAPTER_1009: ChapterOpening = {
  id: "1009",
  qrCode: "1009",
  title: "把第二支筆交給同行者",
  subtitle: "第十章",
  layout: "coauthor-pen",
  mainTask: TASK_1009,
  headerEmoji: "✍️",
  quote: "分享企劃的目的，不是展示用心，而是把第二支筆真正留給同行者。",
  atAGlance:
    "完成同行者共編摘要：最期待、想修改、保持私人；保留確認／待決定／不參與／保持私人／撤回五種狀態。" +
    CH10_DISCLAIMER,
  tryPrompt: "把一個行程區塊交給同行者修改：寫下交給對方的原話，記下可改、分流、拒絕、撤回或未回覆。",
  reflectPrompt: "企劃是否真的容許對方說不、分流或稍後再決定？",
  reflectPlaceholder: "例如：對方可以只參加半天，或撤回照片分享…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "暖暖可分別整理同行者的期待、擔心與分享界線；沉默不視為同意，任何人都可修改或撤回。" +
    CH10_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote: "共編摘要可在本頁完成。沉默、已讀或家人關係不得視為同意。",
  printCardTitle: "我的同行者共編摘要",
  printCardDescription: "可列印：期待、修改、私人界線與五種狀態。",
  printButtonLabel: "列印共編摘要",
  guideTitle: "同行者共同執筆",
  guideDuration: "共編",
  guideParagraphs: [
    "用心安排不等於對方已經同意。",
    "同意分享某一項，不等於同意全部公開。",
    "只分享一頁草案，第二支筆仍在同行者手中。",
  ],
  guideFooterNote: "請先完成共編摘要。",
  footerGuideLabel: "閱讀共編說明",
  coauthorPenDemos: [
    {
      id: "coauthor",
      label: "案例｜共編",
      expectEdit: "最期待河邊慢走；想修改午後節奏，改為更多留白",
      privateBound: "照片與完整路線保持私人；故事可口述不公開",
      statusNote: "狀態：確認主線／午後待決定／夜間不參與",
      reflectNote: "企劃容許對方說不、分流或稍後再決定。",
    },
  ],
};

export const CHAPTER_1010: ChapterOpening = {
  id: "1010",
  qrCode: "1010",
  title: "完成《55+ 旅遊研學策展書》",
  subtitle: "第十章",
  layout: "travel-portfolio",
  mainTask: TASK_1010,
  headerEmoji: "📔",
  quote: "真正可執行，不是全部確定，而是意義清楚、來源可查、遇到變化仍有下一步。",
  atAGlance:
    "整合意義、現況基線、來源、七段節奏與備援方案；標示已確認、待確認、來源衝突與重查日期。由您與同行者確認、修改、決定分享並親自署名。" +
    CH10_DISCLAIMER,
  tryPrompt: "整理策展書草案：意義、基線、來源、節奏、備援、共編逐項確認；最後一句和署名由您親自寫，確認後私人保存。",
  reflectPrompt: "這份成果是否仍屬於我與同行者，而不是屬於工具？",
  reflectPlaceholder: "例如：最後重查日期與署名是我親自寫下的…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "暖暖可把本章回答整理成可編輯策展書草案；不補造資料，最後版本與分享範圍仍由您和同行者確認。" +
    CH10_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote:
    "策展書草案可在本頁完成並點成光點。動態資料出發前須重查；不輸入護照、票券碼或付款資料。",
  printCardTitle: "我的 55+ 旅遊研學策展書",
  printCardDescription: "可列印：意義、基線、來源、節奏、備援與重查日期。",
  printButtonLabel: "列印策展書",
  guideTitle: "一頁策展書",
  guideDuration: "章末",
  guideParagraphs: [
    "真正的躍升，是收束成可執行、可共編，也能持續更新的策展書。",
    "每個未知都有下一步，每位同行者保有修改與撤回權，就可以啟用。",
    "策展書屬於自己與同行者，不屬於工具。",
  ],
  guideFooterNote: "請整理草案後，親自核對並署名。",
  footerGuideLabel: "閱讀策展書說明",
  travelPortfolioDemos: [
    {
      id: "portfolio",
      label: "案例｜策展書",
      meaningBase: "意義：讀懂一條河並好好吃飯；基線：週末兩天、每天一個高潮",
      sourceRhythm: "來源三卡已建；七段節奏含休息灣與可取消段",
      planBShare: "備援：雨天改河岸散步；分享界線：照片需另行同意",
      reflectNote: "這份成果屬於我與同行者，並由我親自署名。",
    },
  ],
  appDeepLink: {
    href: "/smart/radar",
    label: "打開圓夢藍圖，留下旅遊研學光點 →",
  },
};

export const CHAPTER_10_OPENINGS: Record<string, ChapterOpening> = {
  "1000": CHAPTER_1000,
  "1001": CHAPTER_1001,
  "1002": CHAPTER_1002,
  "1003": CHAPTER_1003,
  "1004": CHAPTER_1004,
  "1005": CHAPTER_1005,
  "1006": CHAPTER_1006,
  "1007": CHAPTER_1007,
  "1008": CHAPTER_1008,
  "1009": CHAPTER_1009,
  "1010": CHAPTER_1010,
};
