import type { ChapterOpening } from "./chapter-opening";
import type { Part3Task } from "./chapter-part3";
const CH8_DISCLAIMER =
  "本章提供一般性資訊整理與決策學習，不構成投資、法律、稅務或其他專業建議；不推薦商品、不預測報酬。";

// ── 書本第三部 V1.1（2026-12-08）：每頁的主任務卡（chapter-part3.ts；首屏按鈕捲到這張卡） ──
const CH8_RULE = "用模擬的選擇練習就好。這張卡只在這台手機：不推薦商品、不預測報酬，也不會替您署名或做決定。";

const TASK_0800: Part3Task = {
  cardTitle: "私人決策起點卡",
  lead: "四站選一站當起點（單選，可以改選；卡片只留現在選的），再說一句為什麼從這一站開始。具體在想的選擇可以之後再填。",
  rule: CH8_RULE,
  showGuide: true,
  fields: [
    {
      id: "station", kind: "choice", label: "我的決策起點（四選一）",
      options: [
        { id: "seat", label: "坐回主位", hint: "先說清楚這個選擇要守住什麼", href: "/smart/chapter/0801" },
        { id: "material", label: "看清材料", hint: "查來源、讀懂條款", href: "/smart/chapter/0802" },
        { id: "options", label: "打開選擇", hint: "底線、比較、第三條路", href: "/smart/chapter/0804" },
        { id: "decide", label: "留下決定", hint: "專業確認、私人備忘錄", href: "/smart/chapter/0810" },
      ],
    },
    { id: "why", kind: "text", label: "我從這一站開始，因為", placeholder: "例如：資料看了很多，現在最需要的是把決定和理由留下來" },
    { id: "choice", kind: "text", optional: true, label: "我最近在想的選擇（可以之後再填）", placeholder: "例如：要不要接受一項期限很緊的安排（不用寫金額、帳號）" },
  ],
  demo: { label: "從「留下決定」開始", values: { station: "decide", why: "資料已經看了不少，我最怕過一陣子忘了當時為什麼這樣決定。" } },
};

const TASK_0801: Part3Task = {
  cardTitle: "我的問題改寫卡",
  lead: "把外界問您的那一句照抄，再改寫成您自己的生活問題，寫下想守住的事。原句會一直留在改寫旁邊對照。",
  rule: CH8_RULE,
  fields: [
    { id: "outside", kind: "text", label: "外界的問法（照原句抄）", placeholder: "例如：這個方案好不好？現在不做就來不及了！" },
    { id: "keep", kind: "text", label: "我想守住的事", placeholder: "例如：每週陪家人的時間" },
    {
      id: "mine", kind: "text", label: "我的生活問題（改寫）", besideOf: "outside",
      starter: "這個選擇能否幫我守住{keep}？",
      placeholder: "按「用句架起個頭」，再改成您的話",
    },
  ],
  demo: { label: "「這個方案好不好」", values: { outside: "這個方案好不好？", keep: "每週陪家人的時間", mine: "這個選擇能否幫我守住每週陪家人的時間？" } },
};

const TASK_0802: Part3Task = {
  cardTitle: "我的來源階梯卡",
  lead: "先查一份資料就好：誰發布的、什麼時候更新、原始出處在哪裡。查不到的格子直接標「待補查」，暖暖不會替您補上日期。",
  rule: CH8_RULE,
  fields: [
    { id: "name", kind: "text", label: "這份資料是什麼、在哪裡看到", placeholder: "例如：群組轉傳的一張說明截圖" },
    { id: "publisher", kind: "pending", label: "發布者（誰寫的）", placeholder: "例如：截圖上寫「○○說明會」", help: "看不出是誰寫的，就標「待補查」。" },
    { id: "date", kind: "pending", label: "更新日期", placeholder: "例如：2026-03（看不到就標待補查）" },
    { id: "origin", kind: "pending", label: "原始來源位置", placeholder: "例如：官網哪一頁、文件第幾頁、哪一則貼文" },
    {
      id: "layer", kind: "choice", label: "它在第幾層", optional: true,
      options: [
        { id: "1", label: "第 1 層", hint: "官方或原始文件" },
        { id: "2", label: "第 2 層", hint: "提供者的說明" },
        { id: "3", label: "第 3 層", hint: "有作者、有依據的解讀" },
        { id: "4", label: "第 4 層", hint: "找不到完整出處的轉述" },
      ],
    },
  ],
  demo: {
    label: "一張沒有日期的模擬截圖",
    values: {
      name: "群組轉傳的理財說明截圖（模擬，看不到日期）",
      publisher: "截圖上寫「○○說明會」",
      date__pending: "1",
      origin: "LINE 群組轉傳，原始網址找不到",
      origin__pending: "1",
      layer: "4",
    },
  },
};

const TASK_0803: Part3Task = {
  cardTitle: "我的條款白話摘要卡",
  lead: "只挑一小段條款（先用模擬的也可以）。原文和生活話並排，寫清楚在第幾條；不確定的地方標「待確認」。",
  rule: CH8_RULE + "請不要貼上姓名、帳號或證件號碼。",
  fields: [
    { id: "where", kind: "text", label: "在第幾頁、第幾條", placeholder: "例如：第 3 條" },
    { id: "original", kind: "text", label: "原文（一小段）", placeholder: "例如：契約成立後 30 日內得申請取消…" },
    { id: "plain", kind: "pending", label: "我的生活話（一句）", besideOf: "original", pendingLabel: "可能是這個意思，待確認", placeholder: "例如：要取消得在 30 天內說…" },
    { id: "unknown", kind: "text", optional: true, label: "還不知道的", placeholder: "例如：「已發生的費用」包含哪些" },
  ],
  demo: {
    label: "虛構的取消條款第 3 條",
    values: {
      where: "第 3 條（虛構條款）",
      original: "第 3 條：契約成立後 30 日內得申請取消；逾期取消者，應負擔已發生之費用。",
      plain: "要取消得在 30 天內說；超過 30 天才取消，可能要付已經花掉的錢。",
      plain__pending: "1",
      unknown: "「已發生之費用」包含哪些，待確認",
    },
  },
};

const TASK_0804: Part3Task = {
  cardTitle: "我的生活底線卡",
  lead: "安全、生活、關係三類只是分類，不用三項都填。先選一類，寫一項不能犧牲的底線和理由，就留下生活羅盤上的一個核心標記。",
  rule: CH8_RULE,
  fields: [
    {
      id: "type", kind: "choice", label: "這是哪一類底線",
      options: [
        { id: "safety", label: "安全底線", hint: "出了什麼事就要停" },
        { id: "life", label: "生活底線", hint: "不能失去的日常" },
        { id: "relation", label: "關係底線", hint: "不能犧牲的人和約定" },
      ],
    },
    { id: "line", kind: "text", label: "我的一項底線", placeholder: "例如：每週留一晚陪家人" },
    { id: "because", kind: "text", label: "因為", placeholder: "例如：孫子長得很快，錯過就回不來" },
  ],
  demo: { label: "關係底線：每週留一晚陪家人", values: { type: "relation", line: "每週留一晚陪家人", because: "孫子長得很快，這段時間錯過就回不來。" } },
};

const TASK_0805: Part3Task = {
  cardTitle: "我的一人董事會摘要卡",
  lead: "一次只想一頂帽子，可以隨時暫停，下次打開會停在同一頂。六頂走完，再用自己的話寫一句最想提醒自己的話。",
  rule: CH8_RULE + "暖暖不投票、不打分。",
  fields: [
    { id: "topic", kind: "text", label: "今天開會的選擇（用虛構的也可以）", placeholder: "例如：要不要報名一個三個月的課程" },
    { id: "hats", kind: "hats", label: "六頂帽子，一次一頂" },
    { id: "reminder", kind: "signoff", label: "最後一句：我想提醒自己", placeholder: "例如：先把退費規定問清楚，再決定" },
    {
      id: "helpful", kind: "choice", label: "哪一頂最有幫助", optional: true,
      options: [
        { id: "white", label: "白帽" }, { id: "red", label: "紅帽" }, { id: "yellow", label: "黃帽" },
        { id: "black", label: "黑帽" }, { id: "green", label: "綠帽" }, { id: "blue", label: "藍帽" },
      ],
    },
  ],
  demo: {
    label: "虛構選擇：要不要報名三個月的課程",
    values: {
      topic: "要不要報名一個三個月、要先付全額的課程（虛構）",
      hats_white: "知道上課時間和地點；不知道中途能不能退費",
      hats_red: "很期待學新東西，也怕上到一半跟不上",
      hats_yellow: "每週有固定出門、交朋友的理由",
      hats_black: "如果不能退費，等於把錢綁住三個月",
      hats_green: "先上一堂體驗課再決定",
      hats_blue: "這週打電話問退費規定，下週一重看",
    },
  },
};

const TASK_0806: Part3Task = {
  cardTitle: "我的同尺比較卡",
  lead: "只用一把您在乎的生活尺度，甲、乙各寫一句；不知道的就標「還不知道」。這張卡不排名、不推薦哪一個。",
  rule: CH8_RULE,
  fields: [
    { id: "scale", kind: "text", label: "我的生活尺度（一項，甲乙共用）", placeholder: "例如：能不能改時間" },
    { id: "a", kind: "pending", label: "甲在這把尺上", pendingLabel: "還不知道", placeholder: "例如：出發前 7 天可以免費改一次" },
    { id: "b", kind: "pending", label: "乙在這把尺上", pendingLabel: "還不知道", besideOf: "a", placeholder: "例如：規定沒寫" },
    { id: "now", kind: "pending", optional: true, label: "維持現況在這把尺上", pendingLabel: "還不知道", placeholder: "例如：本來就可以隨時改" },
    { id: "gap", kind: "text", label: "差異和缺口", placeholder: "例如：甲可以改；乙還不知道，要先問清楚" },
  ],
  demo: {
    label: "用「能不能改時間」比兩案",
    values: { scale: "能不能改時間", a: "出發前 7 天可以免費改一次", b: "規定上沒寫", b__pending: "1", gap: "甲可以改；乙還不知道，要先問清楚才比得下去。" },
  },
};

const TASK_0807: Part3Task = {
  cardTitle: "我的壓力測試卡",
  lead: "最重要的一格是「停止訊號」：出現什麼，您就先停下來重看。退路和求助寫在後面，可以略過。",
  rule: CH8_RULE + "不用寫帳號、證件或完整資產。",
  fields: [
    { id: "stop", kind: "text", label: "停止／重看訊號：出現這個，我就先暫停", placeholder: "例如：取消條件仍無法查證，就先暫停" },
    { id: "worst", kind: "text", label: "最不利的情況", placeholder: "例如：簽了才發現不能取消" },
    { id: "exit", kind: "text", optional: true, label: "我的退路", placeholder: "例如：先不付款，兩週後再看" },
    { id: "help", kind: "text", optional: true, label: "可以找誰求助", placeholder: "例如：請孩子陪我去問承辦人員" },
  ],
  demo: { label: "取消條件查不到就先停", values: { stop: "取消條件仍無法查證，就先暫停。", worst: "付了錢才發現不能取消，臨時要用錢時拿不回來。" } },
};

const TASK_0808: Part3Task = {
  cardTitle: "我的第三條路卡",
  lead: "五個旋鈕只轉一個（單選）。寫下轉動後的第三條路和一個小嘗試；其他條件照原樣寫在最後一格，提醒自己沒有被改掉。",
  rule: CH8_RULE,
  fields: [
    { id: "stuck", kind: "text", label: "原本的兩難", placeholder: "例如：一次報完整套課程，或完全不報" },
    {
      id: "knob", kind: "choice", label: "只轉一個旋鈕",
      options: [
        { id: "時間", label: "時間", hint: "延後、分段" },
        { id: "範圍", label: "範圍", hint: "先做一小部分" },
        { id: "條件", label: "條件", hint: "加上前提" },
        { id: "資料", label: "資料", hint: "先補查" },
        { id: "目標", label: "目標", hint: "重新說目標" },
      ],
    },
    { id: "path", kind: "text", label: "第三條路（一句草稿，可以改）", starter: "只調整{knob}：", placeholder: "例如：先試其中一小部分" },
    { id: "small", kind: "text", label: "一個小嘗試", placeholder: "例如：先上第一堂體驗課" },
    { id: "same", kind: "text", label: "其他照原樣的條件", placeholder: "例如：開始日期 3/1、預算不變" },
  ],
  demo: {
    label: "只轉「範圍」",
    values: {
      stuck: "一次報完整套課程，或完全不報（虛構，3/1 開課）",
      knob: "範圍",
      path: "只調整範圍：先試其中一小部分，不一次做完。",
      small: "先上第一堂體驗課",
      same: "開始日期 3/1、每週一次，都不變",
    },
  },
};

const TASK_0809: Part3Task = {
  cardTitle: "我的專業確認提問卡",
  lead: "寫一題就算完成：一個可以查回原文的事實問題，帶去請教合格的專業人士。暖暖不代答，也不推薦商品。",
  rule: CH8_RULE,
  fields: [
    {
      id: "q", kind: "text", label: "我要問的事實問題（一題）", placeholder: "例如：取消限制寫在哪一條？",
      help: "可以想想：依據寫在哪裡？有沒有例外？",
    },
    { id: "loc", kind: "pending", label: "原文定位（第幾頁、第幾條）", pendingLabel: "待查", placeholder: "例如：第 3 條" },
    { id: "who", kind: "text", optional: true, label: "要問哪一類專業人士", placeholder: "例如：承辦單位、代書、會計師" },
  ],
  demo: { label: "虛構條款：取消限制在哪一條", values: { q: "取消限制載在哪一條？有沒有例外？", loc: "第 3 條（虛構條款）" } },
};

const TASK_0810: Part3Task = {
  cardTitle: "我的私人決策備忘錄",
  lead: "可以帶入前面幾節寫的，逐項確認、修改或撤掉；不知道的保留。最後一句和署名一定由您自己寫，確認後才私人保存在這台手機。",
  rule: CH8_RULE,
  confirmSave: true,
  fields: [
    { id: "question", kind: "text", removable: true, label: "我真正的問題", importFrom: [{ chapterId: "0801", keys: ["mine"] }] },
    { id: "baseline", kind: "text", removable: true, label: "守住的底線", importFrom: [{ chapterId: "0804", keys: ["line"] }] },
    { id: "known", kind: "text", removable: true, label: "已經確認的", importFrom: [{ chapterId: "0803", keys: ["plain"] }, { chapterId: "0806", keys: ["gap"] }] },
    { id: "unknown", kind: "text", removable: true, label: "還不知道的（保留）", importFrom: [{ chapterId: "0802", keys: ["date", "origin"] }, { chapterId: "0809", keys: ["q"] }] },
    { id: "stop", kind: "text", removable: true, label: "停止／重看訊號", importFrom: [{ chapterId: "0807", keys: ["stop"] }] },
    {
      id: "status", kind: "choice", label: "現在的狀態（單選）",
      options: [
        { id: "繼續查證", label: "繼續查證" }, { id: "暫停", label: "暫停" }, { id: "停止", label: "停止" },
        { id: "設定重看日", label: "設定重看日" }, { id: "條件清楚後執行", label: "條件清楚後執行" },
      ],
    },
    { id: "reason", kind: "text", label: "我的理由", placeholder: "例如：取消規定還查不到，我不想在不清楚時決定" },
    { id: "review", kind: "text", label: "重看安排", placeholder: "例如：12/23，或拿到正式文件時重看" },
    { id: "last", kind: "signoff", label: "最後一句（我的決定）", placeholder: "例如：我決定先暫停，等條款問清楚再說。" },
    { id: "sign", kind: "signoff", label: "署名", placeholder: "寫您的名字或稱呼" },
  ],
  demo: {
    label: "模擬一個要「暫停」的選擇",
    values: {
      question: "這個選擇能否幫我守住每週陪家人的時間？",
      baseline: "每週留一晚陪家人",
      known: "要取消得在 30 天內說",
      unknown: "更新日期（待補查）；取消限制載在哪一條",
      stop: "取消條件仍無法查證，就先暫停",
    },
  },
};

export const CHAPTER_0800: ChapterOpening = {
  id: "0800",
  qrCode: "0800",
  title: "財富智囊｜把複雜選擇放上自己的決策桌",
  subtitle: "第八章｜章節開篇",
  layout: "decision-start",
  mainTask: TASK_0800,
  headerEmoji: "🧭",
  quote: "資訊可以由人工智慧整理；生活的答案，不能外包。",
  atAGlance:
    "本章路線：從真正問題、可信來源與生活底線出發，經過比較、壓力測試與專業確認，最後留下一頁可以重看的決策備忘錄。" +
    CH8_DISCLAIMER,
  tryPrompt: "直接選一個決策起點：坐回主位、看清材料、打開選擇、留下決定，四站單選、可以改選；再說一句為什麼從這一站開始。",
  reflectPrompt: "資料變多時，我是更踏實，還是更容易被催促？",
  reflectPlaceholder: "例如：資料愈多，我愈容易被「現在不做就來不及」推動…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "暖暖將從這個真實問題開始，一次只問一題；紙本閱讀時，也可以直接把答案留在本頁。" +
    CH8_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote:
    "問題卡與路線可在本頁完成；提問可進暖暖。暖暖不推薦商品、不預測報酬，也不替您做財務決定。",
  printCardTitle: "我的私人決策起點卡",
  printCardDescription: "可列印：重要選擇、真正影響的生活，以及今天最想先看清楚的事。",
  printButtonLabel: "列印問題卡",
  guideTitle: "章首導讀｜財富智囊",
  guideDuration: "約 2 分鐘",
  guideParagraphs: [
    "真正讓人猶豫的，往往不只是費用或期限，而是幾年後的生活：想陪家人旅行時是否仍有餘裕？臨時需要支援家人時能否從容？情況改變後，是否還保有退出與重新選擇的空間？",
    "重要的財務決定，表面上在比較方案，實際上是在安排未來的自由。AI 可以整理資料、標出差異、協助提出問題；它不知道哪些日常最值得守住，也不能替任何人承擔決定後的生活。",
    "本章不推薦商品、不預測報酬，也不要求立刻做出結論。十個小步會陪您走到一頁可以重看的決策備忘錄。",
  ],
  guideFooterNote: "章首導讀請先閱讀以上文字；留下一個真實問題後，再選路線。",
  footerGuideLabel: "閱讀 2 分鐘章首導讀",
  entries: [
    { id: "seat", label: "坐回主位", hint: "先說清楚要守住什麼", emoji: "🪑", href: "/smart/chapter/0801" },
    { id: "material", label: "看清材料", hint: "誰寫、何時更新、條款", emoji: "📚", href: "/smart/chapter/0802" },
    { id: "options", label: "打開選擇", hint: "底線、比較、第三條路", emoji: "⚖", href: "/smart/chapter/0804" },
    { id: "decide", label: "留下決定", hint: "專業確認、私人備忘錄", emoji: "📝", href: "/smart/chapter/0810" },
  ],
  decisionStartDemos: [
    {
      id: "family",
      label: "案例｜餘裕與家人",
      choice: "是否接受一項期限緊、看起來機會難得的安排",
      lifeImpact: "未來陪家人旅行的餘裕，以及臨時支援家人時的從容",
      wantClear: "退出與重新選擇的空間到底有多大",
      reflectNote: "資料變多時，我更容易被催促，而不是更踏實。",
    },
  ],
};

export const CHAPTER_0801: ChapterOpening = {
  id: "0801",
  qrCode: "0801",
  title: "坐回決策主位",
  subtitle: "第八章",
  layout: "decision-seat",
  mainTask: TASK_0801,
  headerEmoji: "🪑",
  quote: "真正的主導權，從重新說出自己的問題開始。",
  atAGlance:
    "先別急著問哪個最好；先說清楚，這個決定要替生活守住什麼。先分開已知／未知與期待／擔心，再用自己的語言改寫問題。" +
    CH8_DISCLAIMER,
  tryPrompt: "把外界的問法照抄下來，改寫成自己的生活問題：「這個選擇能否幫我守住＿＿」，再寫下想守住的事。",
  reflectPrompt: "改寫後，這個問題是否更像「我的問題」？",
  reflectPlaceholder: "例如：改寫後，我發現真正想守住的是調整生活的自由…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "暖暖可用「已知／未知＋期待／擔心」依序提問，只整理您的回答，不替您下結論。" +
    CH8_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote:
    "問題改寫可在本頁完成；提問可進暖暖。暖暖不替您決定，也不推薦方案。",
  printCardTitle: "我的問題改寫卡",
  printCardDescription: "可列印：表面問題、已知／未知、期待／擔心、真正問題與底線。",
  printButtonLabel: "列印改寫卡",
  guideTitle: "坐回主位",
  guideDuration: "心法",
  guideParagraphs: [
    "問題可能不在於缺少答案，而是問題還沒有真正屬於自己。",
    "次序可以更穩：先由自己定義問題，再讓資料、工具與專業意見進場。",
    "決策主位不是一張孤單的椅子，而是一個清楚知道誰負責最後選擇的位置。",
  ],
  guideFooterNote: "請先完成五分鐘問題改寫。",
  footerGuideLabel: "閱讀決策主位說明",
  samplePrompt:
    "請一次只問一題，幫我把決策問題說清楚。請依序問：我表面上在問什麼？目前已知與仍未知是什麼？我真正期待與最擔心的是什麼？最後請用我的語言整理：我真正想解決的是什麼，以及最不能犧牲的是什麼。請不要替我下結論，也不要推薦商品。",
  decisionSeatDemos: [
    {
      id: "rewrite",
      label: "案例｜機會催促",
      surfaceQ: "這個安排好不好、現在要不要做",
      knownUnknown: "已知期限與大概費用；未知退出條件與生活影響",
      expectWorry: "期待抓住機會；擔心失去陪家人與調整生活的餘裕",
      realQ: "這個選擇能否守住我未來幾年的從容與重新選擇空間",
      mustKeep: "照顧家人與臨時支援時仍保有餘裕",
      reflectNote: "改寫後，這個問題更像我的問題。",
    },
  ],
};

export const CHAPTER_0802: ChapterOpening = {
  id: "0802",
  qrCode: "0802",
  title: "建立可信來源階梯",
  subtitle: "第八章",
  layout: "source-ladder",
  mainTask: TASK_0802,
  headerEmoji: "🪜",
  quote: "先看誰寫、為何寫、何時更新，再看它說了什麼。",
  atAGlance:
    "四層來源：官方／原始文件 → 提供者說明 → 有作者依據的解讀 → 找不到完整出處的轉述。找不到時標示「待補查」。" +
    CH8_DISCLAIMER,
  tryPrompt: "查清一份資料的發布者與更新日期，寫下原始來源位置；查不到就標「待補查」，不要猜日期。",
  reflectPrompt: "我是否曾因一句話說得肯定，就忘了追問來源？",
  reflectPlaceholder: "例如：群組截圖說「可以隨時處理」，我就忘了追問出處…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "暖暖可帶您完成「來源五問」，並把缺少的正式資料留下來；找不到來源時直接標示待補查。" +
    CH8_DISCLAIMER,
  practiceWhere: "paper",
  capabilityNote:
    "來源卡在本頁完成。暖暖可協助分類，但不能替沒有出處的句子補上來源。",
  printCardTitle: "我的來源階梯卡",
  printCardDescription: "可列印：資料名稱、層級、可確認、不能證明、待補查。",
  printButtonLabel: "列印來源卡",
  guideTitle: "可信來源",
  guideDuration: "查證",
  guideParagraphs: [
    "同一句「可以隨時處理」，若出現在正式文件、提供者說明或群組截圖，能回答的問題並不相同。",
    "判斷來源，先看發布者、目的、日期與完整程度。",
    "可信不是「看起來很專業」，而是知道這句話從哪裡來，也知道它不能單獨證明什麼。",
  ],
  guideFooterNote: "請先完成一份最重要資料的來源五問。",
  footerGuideLabel: "閱讀來源階梯說明",
  sourceLadderDemos: [
    {
      id: "official",
      label: "案例｜正式說明",
      sourceMeta: "官方產品說明／發布單位：○○／更新日期：2026-03",
      layer: "第 1 層｜官方或原始文件",
      confirms: "費用項目名稱與申請流程文字",
      cannotProve: "是否適合我的生活底線與風險承受",
      toCheck: "提前終止條件的完整段落與例外",
      reflectNote: "說過肯定的句子，仍要追問來源。",
    },
  ],
};

export const CHAPTER_0803: ChapterOpening = {
  id: "0803",
  qrCode: "0803",
  title: "把條款翻成生活語言",
  subtitle: "第八章",
  layout: "clause-translate",
  mainTask: TASK_0803,
  headerEmoji: "🔎",
  quote: "好的白話摘要，不只容易懂，也知道每一句從哪裡來。",
  atAGlance:
    "只選一小段條款，翻成四個生活問題：要付什麼、何時受限制、生活可能受到什麼影響、還有哪些未知。每一句都要能回到原文。" +
    CH8_DISCLAIMER,
  tryPrompt: "把一小段條款翻成一句生活話：原文、第幾條、生活話並排；不確定就標「待確認」。",
  reflectPrompt: "哪個原本簡單的名詞，翻成生活後才發現需要追問？",
  reflectPlaceholder: "例如：「可以提前終止」其實還要問何時、費用與例外…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "暖暖可提供「四欄白話摘要」；使用來源工具時，請逐項保留引用，文件未說明就寫「待確認」。" +
    CH8_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote:
    "白話摘要在本頁完成。請勿上傳含完整帳號、證件或不必要資產細節的文件；重要句子請自行回原文核對。",
  printCardTitle: "我的條款白話摘要卡",
  printCardDescription: "可列印：條款要旨、頁碼、費用／限制、生活後果與待確認。",
  printButtonLabel: "列印白話摘要卡",
  guideTitle: "生活語言",
  guideDuration: "轉譯",
  guideParagraphs: [
    "白話必須忠於原文，不能把限制、例外與未知一起刪掉。",
    "每一句摘要也要能回到頁碼、段落或原始連結。",
    "白話不是把小字刪短，而是讓費用、限制與未知都能回到生活，也能回到原文。",
  ],
  guideFooterNote: "請只挑一段真正影響決定的條款。",
  footerGuideLabel: "閱讀條款轉譯說明",
  clauseTranslateDemos: [
    {
      id: "exit",
      label: "案例｜提前終止",
      clauseSummary: "文件稱可提前終止（第 12 頁第 3 段）",
      payLimit: "可能需支付手續費；特定期間內限制取回",
      lifeUnknown: "臨時需要用錢時可能無法立即取回；例外條件仍待確認",
      reflectNote: "「可以提前終止」翻成生活後，才發現要追問例外。",
    },
  ],
};

export const CHAPTER_0804: ChapterOpening = {
  id: "0804",
  qrCode: "0804",
  title: "守住三項生活底線",
  subtitle: "第八章",
  layout: "life-baselines",
  mainTask: TASK_0804,
  headerEmoji: "🧭",
  quote: "看懂方案不等於適合生活；底線要在比較與推薦之前先被看見。",
  atAGlance:
    "安全底線、生活底線、關係底線——表格告訴您有哪些路；三項生活底線，提醒哪些方向不能偏離。" +
    CH8_DISCLAIMER,
  tryPrompt: "選一項不能犧牲的底線（安全、生活或關係），寫一項就好，再寫「因為」。",
  reflectPrompt: "哪項底線最容易在漂亮數字或限時壓力下被放到後面？",
  reflectPlaceholder: "例如：關係底線最容易被「現在不做就錯過」放到後面…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "暖暖可把三項底線整理成一張卡，並在後續比較時固定放在最前面。" +
    CH8_DISCLAIMER,
  practiceWhere: "paper",
  capabilityNote: "底線卡在本頁／紙本完成。底線由您定義，暖暖不評分、不排序方案。",
  printCardTitle: "我的生活底線卡",
  printCardDescription: "可列印：安全、生活、關係三項底線。",
  printButtonLabel: "列印底線卡",
  guideTitle: "生活羅盤",
  guideDuration: "底線",
  guideParagraphs: [
    "資料變整齊後，人很容易把「看懂」誤認為「適合」。",
    "感受與風險都不是阻止選擇的理由，而是讓資料擁有一只生活羅盤。",
    "能做決定，不是因為掌握所有資訊，而是沒有把自己從決策裡拿掉。",
  ],
  guideFooterNote: "請先寫下三項不能偏離的條件。",
  footerGuideLabel: "閱讀生活底線說明",
  lifeBaselinesDemos: [
    {
      id: "three",
      label: "案例｜三項底線",
      safety: "如果臨時需要一筆緊急支援卻無法取用，我就暫停或重新評估",
      life: "這個選擇不能讓我失去每年與家人短旅行的餘裕",
      relationship: "決定前，我要先和配偶說清楚退出條件與影響",
      reflectNote: "限時壓力下，關係底線最容易被放到後面。",
    },
  ],
};

export const CHAPTER_0805: ChapterOpening = {
  id: "0805",
  qrCode: "0805",
  title: "召開一人董事會",
  subtitle: "第八章",
  layout: "six-hats",
  mainTask: TASK_0805,
  headerEmoji: "🎩",
  quote: "成熟的決定，不讓最大聲的意見勝出，而讓重要角度各自說完。",
  atAGlance:
    "白帽事實、紅帽感受、黃帽價值、黑帽風險、綠帽替代、藍帽下一步。您是主持人；AI 只是會議整理者，不投票、不打分。" +
    CH8_DISCLAIMER,
  tryPrompt: "走完一場可暫停的一人董事會：一次只想一頂帽子，中途可以暫停、下次接著；最後寫一句提醒自己的話。",
  reflectPrompt: "哪個角度帶來了原本沒有看見的內容？",
  reflectPlaceholder: "例如：黑帽讓我看見退出時間比想像久…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "暖暖可主持可暫停的六帽會議，完成後只整理摘要，不投票、不打分，也不替您決定。" +
    CH8_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote:
    "六帽會議可在本頁記錄；暖暖可一次一題協助整理。暖暖不投票、不打分、不替您決定。",
  printCardTitle: "我的一人董事會摘要卡",
  printCardDescription: "可列印：待查事項、下一小步與重看日。",
  printButtonLabel: "列印董事會卡",
  guideTitle: "六帽決策桌",
  guideDuration: "約 12 分鐘",
  guideParagraphs: [
    "如果聲音混在一起，最後很容易只剩「做」或「不做」。",
    "六帽把思考工作分開；重要角度都亮過，才更容易看清要走的路。",
    "這是本章唯一一次完整六帽會議，往後只使用最需要的角度。",
  ],
  guideFooterNote: "一次只回答一題；事實、感受與推測分開。",
  footerGuideLabel: "閱讀一人董事會說明",
  samplePrompt:
    "請主持一次可暫停的一人董事會。先確認我的問題與三項生活底線，再依序只問一題：白帽（事實與未知）、紅帽（期待與擔心）、黃帽（可能價值）、黑帽（風險與底線）、綠帽（替代方案）、藍帽（下一步與重看時間）。完成後只整理摘要，不投票、不打分，也不替我決定。請勿要求帳號、證件或不必要的完整資產資料。",
  sixHatsDemos: [
    {
      id: "board",
      label: "案例｜會議收束",
      toCheck: "提前終止費用與例外條件的正式文件頁碼",
      nextStep: "先完成條款白話摘要，再做同尺比較",
      reviewDate: "兩週後重看：正式文件是否補齊",
      reflectNote: "黑帽帶來了原本沒看見的退出限制。",
    },
  ],
};

export const CHAPTER_0806: ChapterOpening = {
  id: "0806",
  qrCode: "0806",
  title: "用同一把生活尺度比較",
  subtitle: "第八章",
  layout: "same-scale",
  mainTask: TASK_0806,
  headerEmoji: "📏",
  quote: "不打分、不加總、不推薦；先讓每條路的代價與未知清楚出現。",
  atAGlance:
    "把方案 A、方案 B 與維持現況放在一起。共同尺度：費用、彈性、最不利生活影響、目前未知。不足處標示待補查，不排名。" +
    CH8_DISCLAIMER,
  tryPrompt: "用同一項生活尺度比較甲乙：一把尺、甲乙各一句、寫下差異和還不知道的。不排名、不推薦。",
  reflectPrompt: "同尺比較後，我看見了哪項原先忽略的代價？",
  reflectPlaceholder: "例如：維持現況也有代價——猶豫本身消耗心力…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "暖暖可建立一張不評分的同尺比較表，並把資料不足處送回查證清單。" +
    CH8_DISCLAIMER,
  practiceWhere: "paper",
  capabilityNote:
    "同尺比較在本頁完成。暖暖可協助列表，但不打總分、不選冠軍、不推薦商品。",
  printCardTitle: "我的同尺比較卡",
  printCardDescription: "可列印：方案與維持現況、四項尺度、待補查與看見的代價。",
  printButtonLabel: "列印比較卡",
  guideTitle: "同一把尺",
  guideDuration: "比較",
  guideParagraphs: [
    "公平比較不是請工具算出第一名，而是讓每條路都接受同一把生活尺度。",
    "別忘了把「維持現況」放進來，它同樣有好處、代價與風險。",
    "重點不是預測哪條路會贏，而是看清每條路真正要求您付出什麼。",
  ],
  guideFooterNote: "只用已確認資料；不足處標示待補查，不排名。",
  footerGuideLabel: "閱讀同尺比較說明",
  sameScaleDemos: [
    {
      id: "three-ways",
      label: "案例｜三條路",
      optionsNote: "方案 A／方案 B／維持現況",
      scalesNote: "費用清楚度、彈性、最不利生活影響、目前未知",
      ignoredCost: "方案 A 的退出時間可能打亂臨時支援家人的能力",
      reflectNote: "同尺後才看見彈性這項原先被忽略的代價。",
    },
  ],
};

export const CHAPTER_0807: ChapterOpening = {
  id: "0807",
  qrCode: "0807",
  title: "進行最壞情境壓力測試",
  subtitle: "第八章",
  layout: "stress-test",
  mainTask: TASK_0807,
  headerEmoji: "🌉",
  quote: "韌性不是相信不會出事，而是在決定前看見承重、出口與求助。",
  atAGlance:
    "承重：最不利時生活能承受到什麼程度？出口：出現哪些訊號就暫停？求助：哪些未知必須交給合格專業人士確認？" +
    CH8_DISCLAIMER,
  tryPrompt: "寫下一個看得出來的停止訊號：出現什麼就先暫停重看；退路和求助可以之後再補。",
  reflectPrompt: "知道出口後，我的擔心是否變得更清楚、也更可承擔？",
  reflectPlaceholder: "例如：知道出口後，擔心變得更具體，也比較可討論…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "暖暖可整理承重、出口與求助三項標記；請勿輸入帳號、證件或不必要的完整資產資料。" +
    CH8_DISCLAIMER,
  practiceWhere: "paper",
  capabilityNote:
    "壓力測試卡在本頁完成。請勿輸入帳號、證件或不必要的完整資產資料。",
  printCardTitle: "我的壓力測試卡",
  printCardDescription: "可列印：最不利情況、停止條件、專業確認事項。",
  printButtonLabel: "列印壓力測試卡",
  guideTitle: "三個安全標記",
  guideDuration: "測試",
  guideParagraphs: [
    "把這些情況先說出來，不是預測悲觀未來，而是了解自己能承受什麼。",
    "風險檢查要冷靜、不誇大，也不假裝風險能被完全消除。",
    "真正的韌性，是知道出現變化時仍有出口，也知道可以向誰求助。",
  ],
  guideFooterNote: "請寫下一個清楚的停止條件。",
  footerGuideLabel: "閱讀壓力測試說明",
  stressTestDemos: [
    {
      id: "bridge",
      label: "案例｜出口訊號",
      worstCase: "資金暫時不能取用超過三個月，影響臨時支援家人",
      stopSignal: "出現無法在約定時間內取用、或費用持續不明時，就暫停重看",
      proCheck: "退出程序時程與費用計算方式，需向合格專業人士確認",
      reflectNote: "知道出口後，擔心變得更清楚，也更可承擔。",
    },
  ],
};

export const CHAPTER_0808: ChapterOpening = {
  id: "0808",
  qrCode: "0808",
  title: "打開第三條路",
  subtitle: "第八章",
  layout: "third-path",
  mainTask: TASK_0808,
  headerEmoji: "🚪",
  quote: "成熟的選擇，不只接受現成答案；也可以重新設計下一步。",
  atAGlance:
    "做與不做之間，往往還有一條可以重新設計的路。五個旋鈕：時間、範圍、條件、資料、目標。" +
    CH8_DISCLAIMER,
  tryPrompt: "只轉動一個旋鈕（時間、範圍、條件、資料、目標選一個），寫一句第三條路和一個小嘗試；其他條件照原樣。",
  reflectPrompt: "哪個旋鈕一轉動，我就不再覺得只能被迫選邊？",
  reflectPlaceholder: "例如：先把時間延後並設定重看日，就不再覺得只能二選一…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "暖暖可從五個旋鈕各提出一個問題，再由您選一個最值得繼續評估的替代方案。" +
    CH8_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote:
    "第三條路卡在本頁完成。延後、縮小或加條件都是可由您主持的成熟選擇，不是失敗。",
  printCardTitle: "我的第三條路卡",
  printCardDescription: "可列印：僵局、調整的旋鈕、新的小方案與重看條件。",
  printButtonLabel: "列印第三條路卡",
  guideTitle: "五個旋鈕",
  guideDuration: "重設計",
  guideParagraphs: [
    "眼前常像只剩兩個極端：現在立刻做，或完全放棄。",
    "時間可以延後，範圍可以縮小，條件可以加上前提，資料可以退回補查，目標也可以重新改寫。",
    "第三條路不是一定要折衷，而是讓選擇重新擁有時間、條件與餘裕。",
  ],
  guideFooterNote: "請只先轉動一個最有幫助的旋鈕。",
  footerGuideLabel: "閱讀第三條路說明",
  thirdPathDemos: [
    {
      id: "delay",
      label: "案例｜延後重看",
      stalemate: "現在立刻做 vs 完全放棄，兩邊都不踏實",
      knob: "時間",
      newPlan: "先補齊正式文件與退出條件，兩週後重看再決定是否試一小步",
      reflectNote: "時間旋鈕一轉，就不再覺得只能被迫選邊。",
    },
  ],
};

export const CHAPTER_0809: ChapterOpening = {
  id: "0809",
  qrCode: "0809",
  title: "決定前完成專業確認",
  subtitle: "第八章",
  layout: "pro-confirm",
  mainTask: TASK_0809,
  headerEmoji: "🖊",
  quote: "專業確認要把事實問清楚，而不是把決定交出去。",
  atAGlance:
    "先寫一個可以查回原文的事實問題就好；想多問，再補上依據、限制與例外、是否有利益關係。會後分成：已確認、待確認、不同觀點、利益揭露。" +
    CH8_DISCLAIMER,
  tryPrompt: "寫一個帶去請教合格專業人士的事實問題，附上原文定位或標「待查」。一題就算完成。",
  reflectPrompt: "我是在確認事實，還是不知不覺請對方替我做生活決定？",
  reflectPlaceholder: "例如：我要確認文件依據，而不是問「您覺得我該怎麼做」…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "暖暖可整理會前提問與會後四欄紀錄；不同問題可能需要不同資格與服務範圍的專業人士。" +
    CH8_DISCLAIMER,
  practiceWhere: "paper",
  capabilityNote:
    "提問卡在本頁完成。暖暖不是律師、會計師或投資顧問，也不安排專業預約。",
  printCardTitle: "我的專業確認提問卡",
  printCardDescription: "可列印：三個會前問題與會後四欄紀錄空格。",
  printButtonLabel: "列印確認卡",
  guideTitle: "兩支筆",
  guideDuration: "確認",
  guideParagraphs: [
    "專業確認的目的，不是請對方替方案蓋章，而是讓關鍵問題得到可回查的回答。",
    "專業人士負責其範圍內的事實與意見；您負責把這些內容放回自己的生活底線。",
    "帶著清楚問題求助，得到的是更可靠的事實，而不是把生活選擇權交出去。",
  ],
  guideFooterNote: "請先寫好三個會前問題。",
  footerGuideLabel: "閱讀專業確認說明",
  proConfirmDemos: [
    {
      id: "three-q",
      label: "案例｜三問",
      q1: "正式文件或依據在哪一頁、哪一條？",
      q2: "適用哪些情況？有哪些限制與例外？",
      q3: "這是事實、專業判斷或假設？是否有佣酬／轉介等利益關係？",
      reflectNote: "我要確認事實，而不是請對方替我做生活決定。",
    },
  ],
};

export const CHAPTER_0810: ChapterOpening = {
  id: "0810",
  qrCode: "0810",
  title: "完成私人決策備忘錄",
  subtitle: "第八章",
  layout: "decision-memo",
  mainTask: TASK_0810,
  headerEmoji: "📝",
  quote: "決定可以改變；清楚留下理由，讓未來的自己有路可回。",
  atAGlance:
    "目前狀態可以是：繼續查證、暫停、停止、設定重看日，或條件清楚後執行。真正值得簽下的，是理由、底線、未知與重新選擇的權利。" +
    CH8_DISCLAIMER,
  tryPrompt: "整理私人決策備忘錄：帶入已確認的、保留不知道的；最後一句和署名由您親自寫，確認後私人保存。",
  reflectPrompt: "哪一句必須由我親自修改，才真正代表我的生活？",
  reflectPlaceholder: "例如：最後狀態必須由我改成「設定重看日」，才代表我的節奏…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "暖暖可把本章回答整理成可編輯草案；不保存帳號、證件號碼或不必要的完整資產資料。最後文字請親自修改。" +
    CH8_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote:
    "備忘錄草案可在本頁完成並點成光點。暖暖不保存帳號、證件或不必要完整資產資料，也不替您做最終決定。",
  printCardTitle: "我的私人決策備忘錄",
  printCardDescription: "可列印：目前狀態、理由／底線、待確認與重看條件。",
  printButtonLabel: "列印決策備忘錄",
  guideTitle: "可重看的一頁",
  guideDuration: "章末",
  guideParagraphs: [
    "成熟的收束，不一定是「現在立刻做」。繼續查證、暫停、停止、設定重看日，都是可以被正式寫下的決策狀態。",
    "所謂「簽下」，不是法律簽名，也不是保證結果一定正確。",
    "它只是清楚留下：當時根據什麼做決定、什麼不能犧牲、哪些仍不知道，以及什麼情況出現時，有權重新打開這一頁。",
  ],
  guideFooterNote: "請整理草案後，親自改成代表自己生活的最後一筆。",
  footerGuideLabel: "閱讀決策備忘錄說明",
  decisionMemoDemos: [
    {
      id: "memo",
      label: "案例｜設定重看日",
      status: "設定重看日",
      reasonBaseline: "在退出條件未確認前，不執行；守住臨時支援家人的餘裕",
      pendingReview: "待確認退出費用與例外；兩週後重看正式文件是否補齊",
      reflectNote: "最後狀態必須由我親自改成「設定重看日」。",
    },
  ],
  appDeepLink: {
    href: "/smart/radar",
    label: "打開圓夢藍圖，留下決策光點 →",
  },
};

export const CHAPTER_8_OPENINGS: Record<string, ChapterOpening> = {
  "0800": CHAPTER_0800,
  "0801": CHAPTER_0801,
  "0802": CHAPTER_0802,
  "0803": CHAPTER_0803,
  "0804": CHAPTER_0804,
  "0805": CHAPTER_0805,
  "0806": CHAPTER_0806,
  "0807": CHAPTER_0807,
  "0808": CHAPTER_0808,
  "0809": CHAPTER_0809,
  "0810": CHAPTER_0810,
};
