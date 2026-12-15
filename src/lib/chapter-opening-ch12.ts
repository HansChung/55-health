import type { ChapterOpening } from "./chapter-opening";
const CH12_DISCLAIMER =
  "作品先由自己看見；私人版本也是完整成果；展示副本與私人主檔分開，分享距離可前進、可停留、也可返回。Google 與人工智慧工具只協助整理、建館、檢查與排練，不替您定義作品，也不替您發布。";

export const CHAPTER_1200: ChapterOpening = {
  id: "1200",
  qrCode: "1200",
  title: "世界舞台｜讓作品在合適的距離被看見",
  subtitle: "第十二章｜章節開篇",
  layout: "stage-start",
  headerEmoji: "🌍",
  quote: "世界舞台不是把自己推到人群中央，而是讓值得留下的成果，在合適的距離被看見。",
  atAGlance:
    "本章路線：找回散落的生命資產、點亮數位故事館、回望 SMART 成長、選擇分享距離，完成一次線上與現場的相遇，並留下九十日續航的小步。" +
    CH12_DISCLAIMER,
  tryPrompt: "選一件現在最想留下的作品，寫下自己看見的意義；不用上傳、不用公開，就完成世界舞台起點卡。",
  reflectPrompt: "即使沒有人按讚或評論，這件作品仍為生命留下了什麼？",
  reflectPlaceholder: "例如：即使沒有掌聲，這件作品仍讓我看見自己完成過的選擇…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "掃碼進入暖暖。暖暖會先用「已知／未知＋期待／擔心」依序提問，只整理成《世界舞台意向卡》，不搬檔、不下結論，也不公開。" +
    CH12_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote:
    "起點卡與路線可在本頁完成；提問可進暖暖。掃碼進入本頁即可練習；需要提問時可進暖暖語音一次一題。",
  printCardTitle: "世界舞台起點卡",
  printCardDescription: "可列印：一件作品與自己看見的意義。",
  printButtonLabel: "列印世界舞台起點卡",
  guideTitle: "章首導讀｜世界舞台",
  guideDuration: "約 2 分鐘",
  guideParagraphs: [
    "手機與雲端裡，已經留下不少成果：一道重新整理的拿手菜、一份健康對話摘要、一趟旅遊研學行程、幾張有故事的照片、一段自己的聲音，以及「數位傳家寶五件套」與「作品分享護照」。它們散落時看似只是檔案；放回生活脈絡後，卻是「我學會了、我完成了、我願意留下」的證明。",
    "世界舞台不必等於公開網站、很多觀眾或熱鬧發表。舞台可以只給自己，也可以邀請家人、朋友或一小群同行者。私人展館不是較小的成果，而是一座由本人決定入口、距離、節奏與界線的完整作品。",
    "健康延壽讓人生擁有更長的創作時間；快樂圓夢，讓這段時間有作品、有同行，也有新的方向。作品先被自己看見，再由自己決定：珍藏、邀請同行，或走向更大的世界。",
  ],
  guideFooterNote: "章首導讀請先閱讀以上文字；點亮一件想留下的作品後，再選路線。",
  footerGuideLabel: "閱讀 2 分鐘章首導讀",
  entries: [
    {
      id: "assets",
      label: "生命資產",
      hint: "找回三至五件",
      emoji: "🗺",
      href: "/smart/chapter/1201",
    },
    {
      id: "gallery",
      label: "故事館",
      hint: "私人入口先亮起",
      emoji: "🏛",
      href: "/smart/chapter/1202",
    },
    {
      id: "distance",
      label: "五種距離",
      hint: "可進也可退",
      emoji: "📏",
      href: "/smart/chapter/1207",
    },
    {
      id: "lighthouse",
      label: "數位燈塔",
      hint: "九十日小步",
      emoji: "🕯️",
      href: "/smart/chapter/1210",
    },
  ],
};

export const CHAPTER_1201: ChapterOpening = {
  id: "1201",
  qrCode: "1201",
  title: "找回散落的生命資產",
  subtitle: "第十二章",
  layout: "life-assets",
  headerEmoji: "🗺",
  quote: "散落的檔案重新回到生活脈絡，就成為一張屬於自己的生命資產地圖。",
  atAGlance:
    "一次只找三至五件，分進「好好生活」「走向更大的世界」「留下生命的光」三區，再圈出最想先進館的一至三件。" +
    CH12_DISCLAIMER,
  tryPrompt: "圈一件最有生命重量的資產：類型、位置簡稱、生活脈絡與選它的理由；不搬檔，原處留著就好。",
  reflectPrompt: "哪一件不是最精美，卻最有生命重量？",
  reflectPlaceholder: "例如：那張模糊合照不是最精美，卻最有重量…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "掃碼進入暖暖。可在本頁完成《生命資產卡》；登入後可「私人保存這張卡」（只存您填的文字，不讀取雲端、不搬檔、不替您排序）。" +
    CH12_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote:
    "資產卡可在本頁完成並私人保存；共同照片與聲音先標記待確認，健康／金融／身分資料保留私人原件。",
  printCardTitle: "生命資產卡",
  printCardDescription: "可列印：一件資產的類型、位置、生活脈絡與理由。",
  printButtonLabel: "列印生命資產卡",
  guideTitle: "資產地圖三步",
  guideDuration: "練習",
  guideParagraphs: [
    "盤點不是清空手機，也不是把所有雲端檔案重新命名。一次只找三至五件即可。",
    "重要的是找回脈絡，不是建立最完整的資料庫。",
    "少量而清楚，已足以開始。",
  ],
  guideFooterNote: "請先完成三區盤點，再圈選先進館作品。",
  footerGuideLabel: "閱讀資產地圖說明",
};

export const CHAPTER_1202: ChapterOpening = {
  id: "1202",
  qrCode: "1202",
  title: "點亮我的數位故事館",
  subtitle: "第十二章",
  layout: "story-gallery",
  headerEmoji: "🏛",
  quote: "一個館名、一句本人導覽、三個空展區，已經點亮第一座故事館。",
  atAGlance:
    "第一座數位故事館只需要一頁首頁：館名、一句導覽、三個展區，以及能安全回來修改的私人入口。新展館先維持私人或未發布。" +
    CH12_DISCLAIMER,
  tryPrompt: "完成一頁可以回來修改的私人故事館首頁：館名、本人一句導覽、三個可以先空著的展區；確認後保存。",
  reflectPrompt: "館名像自己的聲音，還是像平台範本？",
  reflectPlaceholder: "例如：館名讀起來像我會說的話，不像範本…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "掃碼進入暖暖。暖暖會先用「已知／未知＋期待／擔心」依序提問，只整理成《展館首頁草稿》，不登入網站、不代做，也不發布。" +
    CH12_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote:
    "首頁可在本頁完成；只填館名和導覽就能保存，登入後可私人保存到自己的暖暖帳戶。紙本展板、簡報或相簿也同樣完整。",
  printCardTitle: "私人故事館首頁卡",
  printCardDescription: "可列印：館名、一句導覽與三個展區。",
  printButtonLabel: "列印私人故事館首頁卡",
  guideTitle: "私人入口",
  guideDuration: "練習",
  guideParagraphs: [
    "想到建立網站，容易先被版型、按鈕、網址與公開設定困住。",
    "版面先求清楚，不必追求華麗；展區暫時空著，也不影響完成。",
    "能控制入口，比選到完美版型更重要。",
  ],
  guideFooterNote: "完成後確認能打開、能回到編輯、能找到權限設定。",
  footerGuideLabel: "閱讀展館說明",
};

export const CHAPTER_1203: ChapterOpening = {
  id: "1203",
  qrCode: "1203",
  title: "讓作品走進展館",
  subtitle: "第十二章",
  layout: "work-enter",
  headerEmoji: "🖼",
  quote: "少而清楚的代表作，在同一個入口裡會彼此照亮。",
  atAGlance:
    "挑一至三件代表作安排展區與導覽；原始檔另建展示副本，從受邀者角度實測權限。" +
    CH12_DISCLAIMER,
  tryPrompt: "先選一件作品，完成進館四項檢查：放進哪個展區、一句導覽、另存展示副本、觀看權限；主檔一直是私人的。",
  reflectPrompt: "少了哪一件，展館反而更清楚？",
  reflectPlaceholder: "例如：少了第三件，展館反而更清楚…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "掃碼進入暖暖。暖暖會先用「已知／未知＋期待／擔心」依序提問，只整理成《作品進館卡》，不接收原始檔、不改權限，也不發布。" +
    CH12_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote: "進館卡可在本頁完成；健康、金融、住址與即時定位不直接放進展館。",
  printCardTitle: "作品進館卡",
  printCardDescription: "可列印：作品、展區、導覽、展示副本與觀看權限。",
  printButtonLabel: "列印作品進館卡",
  guideTitle: "少量策展",
  guideDuration: "練習",
  guideParagraphs: [
    "展館有了骨架，下一步不是把所有檔案搬上去，而是挑一至三件最能代表自己的作品。",
    "私人主檔與展示版分開，日後調整或撤回更從容。",
    "嵌入檔案不等於權限正確；放入前後都要從受邀者角度實測。",
  ],
  guideFooterNote: "請完成進館安排後，再實測一次權限。",
  footerGuideLabel: "閱讀進館說明",
};

export const CHAPTER_1204: ChapterOpening = {
  id: "1204",
  qrCode: "1204",
  title: "回到起點，看見現在",
  subtitle: "第十二章",
  layout: "smart-before-after",
  headerEmoji: "🔁",
  quote: "從以前、證據到現在，成長不再只是模糊感覺。",
  atAGlance:
    "SMART 成長回望不從分數開始，而從作品與生活證據開始。每一維只回答：以前常怎麼做、現在多了什麼選擇、哪件作品能證明。" +
    CH12_DISCLAIMER,
  tryPrompt: "選一個 SMART 方向，做一筆前後比較：以前、具體生活證據、現在多了什麼選擇。",
  reflectPrompt: "哪一項變化最出乎意料？哪一維不是更高，而是走得更穩？",
  reflectPlaceholder: "例如：最出乎意料的是我更敢暫停；R 不是更高，而是更穩…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "掃碼進入暖暖。暖暖會先用「已知／未知＋期待／擔心」依序提問，只整理成《SMART 前後證據表》，不評分、不排名，也不替您判定成長。" +
    CH12_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote: "證據表可在本頁完成；某一維保持不變、暫時退回或想跳過，都可以如實留下。",
  printCardTitle: "前後證據卡",
  printCardDescription: "可列印：方向、以前、證據與現在。",
  printButtonLabel: "列印前後證據卡",
  guideTitle: "以前・證據・現在",
  guideDuration: "回望",
  guideParagraphs: [
    "一路完成許多章節後，最容易記得做過哪些任務，卻不一定看見自己現在多了什麼選擇。",
    "人工智慧只能協助分類，不替您判定成長。",
    "作品成為證據後，成長就成為一份可以被自己相信的生活改變。",
  ],
  guideFooterNote: "其餘面向可繼續，也可以先留白。",
  footerGuideLabel: "閱讀成長回望說明",
  samplePrompt:
    "請一次只問一題，幫我整理 SMART 前後證據。請依序問：我想先看哪個面向（S／M／A／R／T）？以前常怎麼做？現在多了什麼選擇？哪件作品或經驗能證明？請不要評分、排名或替我判定成長。",
};

export const CHAPTER_1205: ChapterOpening = {
  id: "1205",
  qrCode: "1205",
  title: "我的 SMART 成長曲線",
  subtitle: "第十二章",
  layout: "smart-curve",
  headerEmoji: "🕸",
  quote: "五個方向同樣重要；輪廓幫助回望，不提供總分，也不把人生排成名次。",
  atAGlance:
    "把前後證據畫成 SMART RADAR 或五張成長卡。每一維可自選：起步、正在形成、已能運用、願意帶人。數字只是位置，真正支撐的是生活證據。" +
    CH12_DISCLAIMER,
  tryPrompt: "把同一份證據放到一個 SMART 方向和一個位置（起步／正在形成／已能運用／願意帶人），寫下理由；沒有總分，也不排名。",
  reflectPrompt: "哪一維最想感謝自己？哪一維不需要更高，只需要更穩？",
  reflectPlaceholder: "例如：最想感謝 A；T 不需要更高，只需要更穩…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "掃碼進入暖暖。暖暖會先用「已知／未知＋期待／擔心」依序提問，只整理成《SMART 成長卡》，不自動計算總分，也不比較他人。" +
    CH12_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote: "成長卡可在本頁完成；不必為了圖形漂亮而填得更高。",
  printCardTitle: "SMART 成長點",
  printCardDescription: "可列印：一個方向、一份證據、一個位置與理由。",
  printButtonLabel: "列印SMART 成長點",
  guideTitle: "成長輪廓",
  guideDuration: "回望",
  guideParagraphs: [
    "這張圖不回答「我有多好」，只幫助看見哪些已展開、哪些正在形成、哪些值得繼續照顧。",
    "保持不變可能代表原本就很穩；暫時退回，也可能是生活正在重新調整。",
    "能看見自己的形狀，知道下一步想照顧哪一處，已是一份成熟的自我理解。",
  ],
  guideFooterNote: "完成後確認每個位置是否找得到證據。",
  footerGuideLabel: "閱讀成長曲線說明",
};

export const CHAPTER_1206: ChapterOpening = {
  id: "1206",
  qrCode: "1206",
  title: "把成長說成一段故事",
  subtitle: "第十二章",
  layout: "growth-story",
  headerEmoji: "🎙",
  quote: "一件作品、一個轉折、一個現在與一個下一步，讓成長回到本人聲音。",
  atAGlance:
    "選一件代表作，依「從哪裡開始／途中學會／現在更能／接下來想」口述六十至九十秒，整理成仍像自己的導覽詞。" +
    CH12_DISCLAIMER,
  tryPrompt: "錄下約六十秒的成長故事並聽回：代表作、開始、轉折、現在、下一步；可以重錄，文字稿不會蓋掉原聲。",
  reflectPrompt: "哪一句最像自己？刪去哪一句，故事反而更真？",
  reflectPlaceholder: "例如：「慢慢來」最像自己；刪去像宣傳的那句反而更真…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "掃碼進入暖暖。暖暖會先用「已知／未知＋期待／擔心」依序提問，只整理成《展館導覽詞》草稿，保留原聲、不代寫，也不發布。" +
    CH12_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote:
    "錄音與回聽可在本頁完成，只存在這台手機；AI 補入的細節必須逐句確認，共同記憶沿用三色核可。",
  printCardTitle: "成長故事原聲卡",
  printCardDescription: "可列印：代表作、已留下的原聲長度與可選文字稿。",
  printButtonLabel: "列印成長故事原聲卡",
  guideTitle: "四段式導覽",
  guideDuration: "練習",
  guideParagraphs: [
    "真正有力量的導覽，常從一件作品開始。",
    "不必把五個 SMART 字母全部說完，只要讓一項成長回到具體生活。",
    "一段好的導覽詞不必毫無缺口；讀起來仍像自己，就值得放在展館入口。",
  ],
  guideFooterNote: "請朗讀一遍，刪去不像自己或未經確認的句子。",
  footerGuideLabel: "閱讀導覽詞說明",
  samplePrompt:
    "請一次只問一題，幫我整理展館導覽詞。請依序問：代表作是什麼？我從哪裡開始？途中學會什麼？現在更能什麼？接下來想什麼？請用我的語言整理成九十至一百五十字，保留原聲用語，不要寫成宣傳文案，也不要發布。",
};

export const CHAPTER_1207: ChapterOpening = {
  id: "1207",
  qrCode: "1207",
  title: "五種距離，我來決定",
  subtitle: "第十二章",
  layout: "five-distance",
  headerEmoji: "📏",
  quote: "五種距離同樣完整，可以前進、停留，也可以返回。",
  atAGlance:
    "分享有五種可切換距離：D1 只給自己、D2 親近家人、D3 同行夥伴、D4 社區舞台、D5 公共世界。先問願意給誰看，再處理權限，並準備返回的路。" +
    CH12_DISCLAIMER,
  tryPrompt: "只為一件作品選一個分享距離（D1 只給自己到 D5 公共世界）；距離是草案，不是實際授權，可以改回、也可以撤回。",
  reflectPrompt: "這個距離讓自己安心嗎？若明天改變心意，是否真的能退回？",
  reflectPlaceholder: "例如：D2 讓我安心；連結可關閉，真的能退回…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "掃碼進入暖暖。暖暖會先用「已知／未知＋期待／擔心」依序提問，只整理成《五距離分享卡》，不建立連結、不改權限，也不發布。" +
    CH12_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote: "分享卡可在本頁完成；住址、即時定位、證件、金融與不必要健康細節先從展示版移除。",
  printCardTitle: "五距離分享卡",
  printCardDescription: "可列印：作品、目前距離（草案）與撤回方式。",
  printButtonLabel: "列印五距離分享卡",
  guideTitle: "五種距離",
  guideDuration: "心法",
  guideParagraphs: [
    "五種距離不是由低到高的成就階梯。私人展館已是完整成果。",
    "涉及家人照片、聲音或共同記憶時，回看《作品分享護照》。",
    "能前進，也能回來，才是真正屬於自己的舞台。",
  ],
  guideFooterNote: "請用另一個帳號或外部視角測試實際權限。",
  footerGuideLabel: "閱讀五距離說明",
};

export const CHAPTER_1208: ChapterOpening = {
  id: "1208",
  qrCode: "1208",
  title: "邀請合適的人同行",
  subtitle: "第十二章",
  layout: "invite-peer",
  headerEmoji: "🤝",
  quote: "邀請從合適的人與合適距離開始；人不必多，心意要說清楚。",
  atAGlance:
    "選一至五位合適對象，寫清楚為何想到他、希望一起看什麼、分享距離與不轉傳提醒；最後由本人決定是否發送。" +
    CH12_DISCLAIMER,
  tryPrompt: "寫給一位同行者一句邀請：說清楚可以婉拒、請不要轉傳，選一個合適距離；完成只存草稿，不會傳送。",
  reflectPrompt: "這次邀請是為了連結，還是為了證明？對方是否能輕鬆說不？",
  reflectPlaceholder: "例如：是為了連結；對方可以輕鬆說不方便…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "掃碼進入暖暖。暖暖會先用「已知／未知＋期待／擔心」依序提問，只整理成《同行邀請單》，不讀取聯絡人、不替您選人，也不發送。" +
    CH12_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote: "邀請單可在本頁完成；人工智慧不讀取通訊錄、不替您選人，更不能代按發送。",
  printCardTitle: "同行邀請單",
  printCardDescription: "可列印：對象、邀請草稿與合適距離。",
  printButtonLabel: "列印同行邀請單",
  guideTitle: "合適同行",
  guideDuration: "練習",
  guideParagraphs: [
    "被看見不等於被理解。人不必多，關係對了，作品才有機會抵達。",
    "邀請不只是一串網址，而是一句「這件作品讓我想起您，也想和您一起看看」。",
    "未回覆也不表示作品不重要。",
  ],
  guideFooterNote: "共同記憶當事人若尚未確認，就先不放進邀請版。",
  footerGuideLabel: "閱讀邀請說明",
};

export const CHAPTER_1209: ChapterOpening = {
  id: "1209",
  qrCode: "1209",
  title: "一場 OMO 華爾滋",
  subtitle: "第十二章",
  layout: "omo-waltz",
  headerEmoji: "💃",
  quote: "技術退到邊緣，作品、本人的聲音與真實相遇留在中央。",
  atAGlance:
    "線上入口與現場相遇彼此補充。準備三至五分鐘導覽：一件作品、一項成長、一個希望，並備好 Plan B；結束後只邀請一項簡單回應。" +
    CH12_DISCLAIMER,
  tryPrompt: "完成一次三到五分鐘的微型首演：一件作品、一位觀眾、線上或現場；對方的回應可以不寫，也能記完。",
  reflectPrompt: "哪一刻最有「作品真的抵達了」的感覺？",
  reflectPlaceholder: "例如：妹妹說出那句「慢慢來」時，作品真的抵達了…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "掃碼進入暖暖。暖暖會先用「已知／未知＋期待／擔心」依序提問，只整理成《OMO 發表紀錄》，不錄製活動、不評分，也不公開。" +
    CH12_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote: "發表紀錄可在本頁完成；若需要錄音錄影，必須先取得在場者同意。",
  printCardTitle: "微型首演紀錄",
  printCardDescription: "可列印：作品、觀眾、形式、替代方式與自願回應。",
  printButtonLabel: "列印微型首演紀錄",
  guideTitle: "OMO 相遇",
  guideDuration: "練習",
  guideParagraphs: [
    "發表可以很小：在家與一位家人看一頁展館，或透過視訊與遠方朋友相聚。",
    "網路不穩時，可改用簡報、PDF、紙本故事卡或直接口述。",
    "不以人數、掌聲或留言量評分。",
  ],
  guideFooterNote: "作品、本人的聲音與合適的人真正相遇，就是圓夢最真實的掌聲。",
  footerGuideLabel: "閱讀 OMO 說明",
};

export const CHAPTER_1210: ChapterOpening = {
  id: "1210",
  qrCode: "1210",
  title: "成為數位燈塔",
  subtitle: "第十二章",
  layout: "lighthouse",
  headerEmoji: "🕯️",
  quote: "燈塔不必照得最遠；小而持續的光，也能陪自己與他人走得更穩。",
  atAGlance:
    "寫下燈塔宣言與九十天內能完成的一件小事，並準備備案。下一個黃金十年，已從一件真實作品、一段溫暖連結與一個穩穩的小步開始。" +
    CH12_DISCLAIMER,
  tryPrompt: "寫下一個九十天內可以開始的燈塔行動：為誰、九十天成果、現在就能開始的第一步，合成一句本人承諾。",
  reflectPrompt: "如果只照亮一小段路，最希望是哪一段？什麼節奏能讓自己走得更穩？",
  reflectPlaceholder: "例如：最希望照亮家人重新說故事的那段；每週一小步的節奏更穩…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "掃碼進入暖暖。暖暖會先用「已知／未知＋期待／擔心」依序提問，只整理成《九十日續航卡》，不排名、不催促，也不公開。" +
    CH12_DISCLAIMER,
  practiceWhere: "mixed",
  capabilityNote: "續航卡可在本頁完成並點成光點。提醒只服務自己，不形成打卡壓力。",
  printCardTitle: "九十日續航卡",
  printCardDescription: "可列印：本人承諾、回看日期。",
  printButtonLabel: "列印九十日續航卡",
  guideTitle: "數位燈塔",
  guideDuration: "章末",
  guideParagraphs: [
    "終章不是把自己推向更大的曝光，而是確認哪些經驗值得繼續留下。",
    "數位燈塔的力量來自穩定與真實，不來自站得最高或照得最遠。",
    "也為行動準備備案：縮小、改期、離線、換一位同行者，或暫時休息。",
  ],
  guideFooterNote: "下一個黃金十年，已從一個穩穩的小步開始。",
  footerGuideLabel: "閱讀燈塔說明",
  appDeepLink: {
    href: "/smart/radar",
    label: "打開圓夢藍圖，留下世界舞台光點 →",
  },
};

export const CHAPTER_12_OPENINGS: Record<string, ChapterOpening> = {
  "1200": CHAPTER_1200,
  "1201": CHAPTER_1201,
  "1202": CHAPTER_1202,
  "1203": CHAPTER_1203,
  "1204": CHAPTER_1204,
  "1205": CHAPTER_1205,
  "1206": CHAPTER_1206,
  "1207": CHAPTER_1207,
  "1208": CHAPTER_1208,
  "1209": CHAPTER_1209,
  "1210": CHAPTER_1210,
};
