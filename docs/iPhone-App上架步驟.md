# 暖暖 iPhone App：上架 App Store 步驟

App 是外殼：打開就載入 https://nuan55.com，網站更新 App 就跟著更新，**不用每次重新送審**。
只有改到 `ios/` 裡的東西（圖示、權限說明、原生程式）才要重新打包送審。

（最後更新：2026-12-14）

## 一、對照 App Store 審核規範

| 規範 | 會被退件的原因 | 現在的做法 | 狀態 |
|---|---|---|---|
| 3.1.1／3.1.3 數位內容要用 App 內購買 | 網站用 Stripe 賣專業版 | iPhone App 裡完全不提付款、方案、升級、兌換碼；`/api/stripe/checkout`、`/api/promo/redeem` 對 App 回 403。在網站訂閱的人登入 App 照樣能用 | ✅ 已做（但有風險，見「二、要您決定的事」第 1 點） |
| 4.2 只是把網站包起來 | 審查員覺得「跟用 Safari 開網站一樣」 | 加了網站做不到的原生功能：**Apple 推播**（報平安、回診、生日、天氣、影片做好…）、**直接存進「照片」**、**連接 Apple 健康**（自動匯入血壓、血糖、體重、步數、睡眠、安靜心率）、相機、麥克風 | ✅ 已做（送審備註要寫出來，見步驟 10） |
| 4.8 第三方登入要同時有「用 Apple 登入」 | 有 LINE、Google 登入 | iPhone App 裡：**用 LINE 登入**（LINE 官方 SDK）＋**透過 Apple 登入**（一樣大、一樣顯眼）＋ Email。Google 不放（Google 不准在 App 內嵌畫面登入）。舊版 App 沒有原生登入，就只顯示 Email | ✅ 程式已做，⬜ 您要設定（步驟 4、4-2） |
| 5.1.1(v) App 內要能刪除帳號 | — | 「我的 → 最下面 → 刪除帳號」，打「刪除」才按得下去；會先停 Stripe 訂閱。**用 Apple 登入過的帳號會先請 Apple 撤銷授權**（Apple 規定） | ✅ 已做（還沒用真帳號跑到底；撤銷要有步驟 4 的金鑰） |
| 5.1.1 隱私權政策 | 要有網址，內容要跟 App 實際收集的對得上 | https://nuan55.com/privacy，已補上血壓血糖用藥、照片錄音、推播代碼、App 內刪帳號 | ✅ 已做 |
| 5.1.3 HealthKit | 健康資料拿去做廣告、給第三方、存到 iCloud，或隱私權政策沒寫 | 只讀不寫；不用於廣告、不給第三方、不送 AI；隱私權政策有一段 `#apple-health`；HealthKit 用途說明（中文） | ✅ 已做，⬜ App 隱私標籤要勾（步驟 9） |
| 5.1.1 權限說明字串 | 用到相機／麥克風／相簿卻沒寫用途會直接被拒 | 相機、麥克風、讀相簿、加入相簿、讀「健康」都有中文說明（`ios/App/App/Info.plist`）；通知用系統預設對話框 | ✅ 已做 |
| App Privacy 標籤 | 填的跟實際不符 | 照步驟 9 的清單填 | ⬜ 您填 |
| 5.1.1(ix) 健康等高度管制領域 | 個人開發者帳號送健康相關 App 可能被要求用公司名義 | 建議用**組織（公司）**身分申請開發者帳號 | ⬜ 您決定（步驟 1） |
| 2.1 審查員要能登入 | 沒給測試帳號會被退 | 審查員專用登入（`APP_REVIEW_EMAIL`、`APP_REVIEW_CODE`） | ✅ 已做，⬜ 您要設定（步驟 3） |
| Web Push 在 App 裡收不到 | WKWebView 沒有網頁推播 | 改用 Apple 推播（APNs），見下面 | ✅ 程式已做，⬜ 您要建金鑰（步驟 4） |

## 二、要您決定的事

1. **要不要在 iPhone 賣專業版（App 內購買）？**
   現在的做法是 iPhone 版不賣、也不提；在網站訂閱的人登入後照樣能用。
   Apple 3.1.3(b) 寫的是「在別處買的可以在 App 裡用，**前提是 App 裡也買得到**」，所以審查員有可能要求加 App 內購買。
   - A（現在）：先這樣送審。被退的話再做 B。程式不用改。
   - B：做 App 內購買（StoreKit，可用 RevenueCat 省事），年營收 100 萬美元以下申請「小型企業方案」抽 15%。
     要另外在 App Store Connect 建訂閱商品、伺服器要能驗證 Apple 收據並更新 `subscription_tier`，大約是一個 PR 的工作量。
2. ~~只用 LINE 登入的人在 iPhone App 裡登不進去~~ → **已決定（2026-12-15）：把 LINE 登入放回 App，再加用 Apple 登入。** 程式已做好，
   您要做的設定在步驟 4、4-2、4-3。

## 三、已經做好的（程式裡）

- `ios/` 專案：Bundle ID `com.nuannuan.app`、名稱「暖暖」、只支援 iPhone、只能直式。
- 相機、麥克風、相簿的中文用途說明（`ios/App/App/Info.plist`）。
- App 圖示（橘子）和啟動畫面。
- 沒網路時的提示頁（`mobile-shell/offline.html`）。
- iOS 27 一定要的 Scene 啟動方式（`SceneDelegate.swift`；少了它 App 一打開就被系統關掉）。
- 在 iPhone App 裡自動藏起來（網頁版、Android 不變）：付款頁、升級按鈕、「升級後就能…」的字、兌換碼、Google 登入。
- **用 LINE 登入（iPhone App）**：用 LINE 官方 SDK。手機有裝 LINE → 跳到 LINE App 按「許可」→ 自動回到暖暖，已經登入；
  沒裝 LINE → 在 App 裡打開 LINE 的網頁登入。登入狀態留在 App 裡，不會跑到 Safari。規則跟網頁版一樣：同一個 LINE 登入同一個帳號；
  LINE 給的 Email 已經有暖暖帳號時**不自動合併**，請他先用 Email 登入、再到「我的 → 登入方式」連結。
- **透過 Apple 登入（iPhone App）**：系統內建（Face ID／密碼）。伺服器自己驗 Apple 的簽章，**不用在 Supabase 打開 Apple**（Supabase 的做法會把同一個 Email 的帳號自動合併，跟 LINE 的規則不一樣）。
  長輩選「隱藏我的電子郵件」時，帳號的 Email 是 Apple 的轉寄地址（見步驟 4-3）。Apple 給的 Email 已經有帳號 → 不自動合併，同上。
  已經有帳號的人可以在「我的 → 登入方式」連結 Apple ID。
  （資料表 `apple_accounts` 已在 2026-12-15 建到正式資料庫。網頁版和 Android 沒有 Apple 登入按鈕。）
- 「我的 → 刪除帳號」（網頁版也有）。
- 審查員專用登入。
- **Apple 推播**：長輩在 App 裡按「開啟通知」→ iPhone 問「允許通知嗎」→ 允許後，所有原本用網頁推播的提醒（報平安、回診、生日、天氣、影片做好、家人留言…）都會送到 iPhone。按通知會直接打開那一頁。
  戴 Apple Watch 的話，手機鎖著時手錶也會收到。
  （資料表 `native_push_tokens` 已在 2026-12-14 建到正式資料庫。）
- **存到「照片」**：影片和團體相簿的照片按「存到手機相簿」就直接存進「照片」，不用再跳分享選單。只要「加入照片」權限，看不到長輩其他照片。
- **連接 Apple 健康**：「首頁 → 健康平安 → 血壓血糖」（健康紀錄頁）最上面按「連接 Apple 健康」→ iPhone 跳出「健康」的授權畫面 → 長輩勾要分享的項目。
  第一次匯入最近 30 天的血壓、血糖、體重和每天的步數、睡眠、安靜心率，之後每次打開 App 自動拿新的。**只讀不寫**。匯入的紀錄標「來自 Apple 健康」，
  趨勢圖、家人看的趨勢、每週報告直接用得到；步數在「飲食 → 記錄運動」最上面。**匯入的舊資料不會觸發家人的異常通知**（只有 48 小時內量的才會）。
  （資料表欄位已在 2026-12-15 建到正式資料庫：`supabase/add-apple-health.sql`。）

- **主畫面小工具＋Siri**（iOS 17 起）：小工具「暖暖今天」顯示今天報平安了沒、還沒吃的藥（最多 2 個）、今天／明天的回診，
  按「👋 我今天很好」「已吃」不用打開 App。Siri 說「**跟暖暖報平安**」「**跟暖暖說我吃藥了**」（Apple 規定句子裡要有 App 名字，
  所以不能只說「我吃藥了」）；沒說哪一顆藥時，把時間到了、還沒按的那幾次一起記成已吃。鎖定畫面的小工具不顯示藥名。
- **Apple Watch**（watchOS 10 起，跟著 iPhone 的暖暖一起裝）：手錶上大字大按鈕——「👋 我今天很好」、今天還沒吃的藥（每個都有「✅ 已吃」）、
  今天／明天的回診；錶面可以放「暖暖今天」小圖示（只顯示報平安了沒、還有幾次藥，不顯示藥名）。iPhone 登入後自動把一組手錶專用的權杖交給手錶，
  「我的 → 已連結的裝置」看得到「Apple Watch」，可以單獨取消。
- **通知上的按鈕**：報平安提醒多一個「👋 報平安」按鈕；**吃藥提醒由 iPhone 自己照用藥清單排**（不用網路、伺服器不另外發），
  附「✅ 已吃」按鈕。iPhone 鎖著時這些提醒會出現在手錶上，在手錶上按也一樣。
  登入用「裝置權杖」（不是網頁的登入）：「我的 → 已連結的裝置」可以一個一個取消，90 天沒用自動失效，登出或換人登入時撤銷。
  （資料表 `device_tokens` 已在 2026-12-15 建到正式資料庫：`supabase/add-device-tokens.sql`。）
- **手錶記到跌倒、心跳異常時通知家人**（第三階段，**長輩自己打開，預設關**）：Apple Watch 記到跌倒、心跳太快／太慢、心律不規則時，
  iPhone 上的暖暖從「健康」讀到，通知長輩同意的家人（「我的 → 家人共享」每位家人一個開關；連接 Apple 健康後也會問一次）。
  只發給「健康警示」也開著的家人；24 小時以前的舊紀錄只記下來、不通知。這些家人在「家人狀況」看得到最近 14 天的「⌚ 手錶最近的紀錄」。
  **只有 iPhone 讀，手錶不讀。**
  限制：iPhone 鎖著時「健康」的資料讀不到，要等解鎖才送得出去（可能晚幾十分鐘）；要打開「設定 → 一般 → 背景 App 重新整理」才會在背景送。
  所以這**不是緊急求救**——真的跌倒，Apple Watch 自己的跌倒偵測會打 119／通知緊急聯絡人。
  （資料表 `watch_health_events` 已在 2026-12-15 建到正式資料庫：`supabase/add-watch-health-events.sql`。）

## 四、您要做的（照順序）

### 1. 申請 Apple Developer Program（US$99／年）

https://developer.apple.com/programs/enroll/ ，用您的 Apple ID 登入（要開雙重認證）。

- **建議用「組織」身分**（公司、工作室）：健康類 App 用個人帳號可能被要求改用公司名義（5.1.1(ix)），App Store 上顯示的賣家名稱也會是公司名。
  組織要先有 **D-U-N-S 鄧白氏編碼**（免費，Apple 申請頁有連結，約 1～2 週），審核再約 1～2 天。
- 個人身分比較快（約 1～2 天），賣家顯示您的本名。

### 1-1. iPhone 通知金鑰

推播和 Apple 登入共用一把金鑰，做法在下面「4. 建立 Apple 金鑰」。
如果您已經照舊說明在 Vercel 設好 `APNS_KEY_ID`、`APNS_TEAM_ID`、`APNS_KEY_P8`，不用重設，伺服器兩種名字都認；
Apple 登入那把另外做（步驟 4 只勾 Sign in with Apple），設成 `APPLE_SIGNIN_KEY_ID`、`APPLE_SIGNIN_PRIVATE_KEY`。

### 2. 打開 Xcode 專案

```bash
cd ~/Desktop/55
npm install
npx cap sync ios
open ios/App/App.xcodeproj
```

（`npx cap sync ios` 會產生 Xcode 需要的設定檔，每次拉新程式後都跑一次。）

Xcode 左邊點最上面的 **App** → 中間選 TARGETS 的 **App** → **Signing & Capabilities**：

- 勾 **Automatically manage signing**
- **Team** 選您的開發者帳號（第一次要先在 Xcode → Settings → Accounts 登入 Apple ID）
- 下面應該已經有 **Push Notifications**（專案裡已經設好）。沒有的話按「＋ Capability」加上。

Bundle Identifier 是 `com.nuannuan.app`，Xcode 會自動到 Apple Developer 網站登記（含推播權限）。

### 2-2. 小工具和 Siri 要的設定（Apple Developer 網站＋Xcode）

專案裡已經有小工具（TARGETS 多了一個 **NuanWidgetExtension**）和這些能力的設定檔，但 Apple 那邊要登記才能裝到真的 iPhone、上傳：

1. **App Group**：https://developer.apple.com/account → **Certificates, Identifiers & Profiles** → **Identifiers** →
   右上角下拉選 **App Groups** → **＋** → Description 填「暖暖共用」、Identifier 填 `group.com.nuannuan.app` → Continue → Register。
2. **App 的 App ID 打開 App Groups**：Identifiers → 點 `com.nuannuan.app` → 往下勾 **App Groups** → 右邊 **Configure** →
   勾 `group.com.nuannuan.app` → Continue → Save。
3. **小工具的 App ID**：Identifiers → **＋** → App IDs → App → Description「暖暖小工具」、Bundle ID 選 Explicit 填
   `com.nuannuan.app.widget` → 往下勾 **App Groups**（Configure 一樣勾 `group.com.nuannuan.app`）→ Continue → Register。
4. **Keychain 共用不用在網站設定**（Keychain Sharing 不是 App ID 的選項，只要兩個 target 是同一個 Team 就行）。在 Xcode 確認：
   TARGETS 的 **App** 和 **NuanWidgetExtension** 都選 **Signing & Capabilities** → 兩個都有 **App Groups**（勾著 `group.com.nuannuan.app`）
   和 **Keychain Sharing**（`com.nuannuan.app.shared`）。**NuanWidgetExtension 的 Team 也要選您的帳號**（跟 App 一樣）。
5. 有開「自動簽署」的話，Xcode 會自己更新描述檔；如果說描述檔不含 App Groups，按一下 **Try Again** 或重開 Xcode。

### 2-3. Apple Watch 要的設定（Apple Developer 網站＋Xcode）

專案裡多了兩個 TARGETS：**NuanWatch**（手錶 App）和 **NuanWatchWidgetExtension**（錶面小圖示）。先做完 2-2，再做這幾項：

1. **手錶 App 的 App ID**：https://developer.apple.com/account → **Certificates, Identifiers & Profiles** → **Identifiers** → **＋** →
   App IDs → App → Description「暖暖手錶」、Bundle ID 選 Explicit 填 `com.nuannuan.app.watchkitapp` → 往下勾 **App Groups**
   （右邊 Configure 勾 `group.com.nuannuan.app`）→ Continue → Register。
2. **錶面小圖示的 App ID**：一樣 **＋** → App IDs → App → Description「暖暖錶面」、Bundle ID 填 `com.nuannuan.app.watchkitapp.widget` →
   勾 **App Groups**（Configure 勾 `group.com.nuannuan.app`）→ Continue → Register。
3. **Xcode**：TARGETS 的 **NuanWatch** 和 **NuanWatchWidgetExtension** 各自點進去 → **Signing & Capabilities** → **Team 選您的帳號**
   （跟 App 一樣），確認兩個都有 **App Groups**（`group.com.nuannuan.app`）和 **Keychain Sharing**（`com.nuannuan.app.shared`）。
4. 不用另外開推播：手錶上的提醒是 iPhone 轉過去的。手錶 App 不讀 Apple 健康（第三階段也只有 iPhone 讀）。

### 2-4. 手錶健康事件通知家人要的設定（Apple Developer 網站＋Xcode）

1. **App ID 的 HealthKit**：https://developer.apple.com/account → **Identifiers** → 點 `com.nuannuan.app` → 確認 **HealthKit** 有勾
   （連接 Apple 健康時已經勾了）。HealthKit 底下如果有 **Background Delivery** 的選項，也勾起來 → **Save**。
2. **Xcode**：TARGETS 的 **App** → **Signing & Capabilities** → **HealthKit** 那一格 → 勾 **Background Delivery**
   （專案裡的 `App.entitlements` 已經加好 `com.apple.developer.healthkit.background-delivery`，打勾後 Xcode 會用同一個設定，不會重複）。
   如果 Xcode 說描述檔不含這個權限，按 **Try Again** 讓它重新產生描述檔。
3. 不用新的 App ID、不用改手錶的設定（手錶不讀）。
4. **App 隱私**（步驟 9）：「健康與健身 → 健康」原本就勾了，不用多勾；但要記得這幾項也會給長輩同意的家人（用途仍然只選「App 功能」）。
5. **審查備註**（步驟 9 的備註已經加上一句說明，直接貼即可）。
5. **上架時**：App Store Connect 的版本頁面往下會多一個 **Apple Watch** 區塊，要放手錶截圖（至少 1 張，例如 Apple Watch Series 12 46mm
   模擬器按 ⌘S）。手錶 App 跟 iPhone App 一起審、一起上架，不用另外建 App。

**手錶實機才能試的**（模擬器試不出來）：手錶真的收到 iPhone 交的權杖、鎖著的 iPhone 把吃藥提醒轉到手錶、錶面小圖示多久更新一次。
試法：iPhone 用 Xcode 裝好暖暖 → 手錶上的「Watch」App → 我的手錶 → 往下找到暖暖 → 安裝；打開 iPhone 的暖暖登入後，再打開手錶上的暖暖。

### 3. 設定審查員帳號（Vercel）

在 Vercel 專案 `55-health` → Settings → Environment Variables 新增（只要 Production）：

- `APP_REVIEW_EMAIL`：一個專門給審查員、**還沒註冊過暖暖**的 Email，例如您自己信箱加 `+review`。
  （用已經有帳號的信箱會登不進去——為了安全，這個功能只登入它自己建立的帳號。）
- `APP_REVIEW_CODE`：6～8 位數字，自己想一組。

為了防止有人猜碼，這個 Email 全站每小時最多試 10 次。審查員在登入畫面輸入這個 Email → 按「用 Email 收驗證碼登入」→ 輸入這組數字就能登入。
建議先用這個帳號登入一次，填好基本資料、記一兩餐，審查員看到的才不是空的。

### 4. 建立 Apple 金鑰（推播＋Apple 登入共用一把）

1. https://developer.apple.com/account/resources/authkeys/list → **＋** → 名稱打「暖暖」→
   - 勾 **Apple Push Notifications service (APNs)** → Configure 選 **Sandbox & Production**；
   - 也勾 **Sign in with Apple** → Configure → Primary App ID 選 `com.nuannuan.app`（要先做完步驟 2，App ID 才會出現）；
   - Continue → Register。
2. **Download** 下載 `AuthKey_XXXXXXXXXX.p8`（**只能下載一次**，請收好）。記下 **Key ID**（10 碼）。
3. 右上角帳號名稱旁，或 Membership 頁，記下 **Team ID**（10 碼）。
4. Vercel → `55-health` → Environment Variables（Production）新增：
   - `APNS_KEY_ID` = Key ID
   - `APNS_TEAM_ID` = Team ID
   - `APNS_PRIVATE_KEY` = 用文字編輯器打開 .p8，**整份內容**貼上（含 `-----BEGIN PRIVATE KEY-----` 那兩行）。
     之前照舊說明設成 `APNS_KEY_P8` 也可以，兩個名字都認。
5. **Redeploy**。沒設這三個，App 裡的「開啟通知」會說「通知功能還在準備中」，其他功能照常。
   Apple 登入沒有這三個也能登入，但刪除帳號時沒辦法請 Apple 撤銷授權（Apple 規定要撤銷），所以上架前一定要設。
   （如果推播和 Apple 登入想用不同的金鑰：Apple 登入那把另外設 `APPLE_SIGNIN_KEY_ID`、`APPLE_SIGNIN_PRIVATE_KEY`。）

### 4-2. LINE 頻道加上 iPhone App（LINE Developers）

1. https://developers.line.biz/console/ → 暖暖的 Provider → 現在網頁版在用的那個 **LINE Login** 頻道（Channel ID 跟 Vercel 的 `LINE_LOGIN_CHANNEL_ID` 一樣）。
2. **LINE Login** 分頁 → **App types** 勾 **Mobile app**（Web app 保持勾著）。
3. 同一頁的 **iOS bundle ID** 填 `com.nuannuan.app`；**iOS universal link** 空著。按 Update。
4. 不用改 Vercel。沒做這一步，App 裡按「用 LINE 登入」會在 LINE 那邊顯示錯誤。

### 4-3. 讓 Apple 的轉寄 Email 收得到信

長輩用 Apple 登入時如果選「隱藏我的電子郵件」，暖暖拿到的是 `xxxx@privaterelay.appleid.com`。要先向 Apple 登記寄件人，這些信（Email 驗證碼、健康報告）才轉得過去：

1. https://developer.apple.com/account/resources/services/configure → **Sign in with Apple for Email Communication** → Configure。
2. **Email Sources** → ＋ → Domains 填 `nuan55.com`，Email Addresses 填 `noreply@nuan55.com`；Supabase 寄驗證碼用的寄件地址如果不一樣（Supabase → Authentication → SMTP Settings 的 Sender email）也加上。
3. 照畫面提示確認 nuan55.com 的 SPF（Resend 的 DNS 設定通常已經有）。

### 5. 先用自己的 iPhone 試

一步一步、每項寫了「應該看到什麼」的版本：[iPhone-App實機測試步驟.md](./iPhone-App實機測試步驟.md)。

iPhone 接上 Mac → 上方裝置選您的 iPhone → 按 ▶️。第一次要在 iPhone 的「設定 → 一般 → VPN 與裝置管理」信任開發者，
並打開「設定 → 隱私權與安全性 → 開發者模式」。
試試：**用 LINE 登入**（手機有裝 LINE 的話會跳過去再回來）、**透過 Apple 登入**、Email 登入、拍餐點、用說的、看影片、**開啟通知（我的 → 提醒通知 → 通知這支手機）**、存到相簿、
**吃藥提醒**（我的 → 慢性病用藥加一個 2 分鐘後的時間 → 回到主畫面等通知 → 在通知上往左滑「檢視」→「✅ 已吃」）、**Apple Watch**（見 2-3）、
**連接 Apple 健康**（先在「健康」App 手動加幾筆血壓、體重，再到暖暖「健康紀錄」按連接；看紀錄有沒有標「來自 Apple 健康」、再按一次「現在同步」不會多出重複的；刪掉一筆匯入的再同步，它不會回來；有戴手錶睡覺的話，「最近 7 天」會出現睡了多久和安靜心跳）、
**手錶跌倒通知家人**（要兩個帳號：長輩的 iPhone＋Apple Watch，家人的手機開好通知。長輩在「家人共享」打開那位家人的「手錶記到跌倒、心跳異常時通知」→ 允許「健康」的四個項目；
手錶要先在 iPhone「Watch」App → 緊急 SOS → 打開「跌倒偵測」。不要真的摔：如果 iPhone「健康」App → 瀏覽 → 其他資料 → 跌倒次數 有「加入資料」，填 1 → 解鎖狀態下幾秒內家人應該收到「○○的手錶記錄到一次跌倒」，家人的「家人狀況」也會多一塊「⌚ 手錶最近的紀錄」；沒有這個按鈕就先確認「家人共享」開關和授權畫面正常，等實際記錄時再看）、
刪除帳號（用測試帳號；用 Apple 登入的帳號刪掉後，到 iPhone「設定 → Apple 帳號 → 登入與安全性 → 透過 Apple 登入」看暖暖是否已經不在清單裡）。
用 Xcode 直接裝的版本走 Apple 的測試推播環境，伺服器會自動認出來，不用另外設定。

### 6. 在 App Store Connect 建立 App

（Xcode 專案已經打開 **HealthKit** 能力（`App.entitlements`）。如果 Xcode 說描述檔不含 HealthKit：Signing & Capabilities → 確認有 HealthKit 這一格，
自動簽署會幫您更新 App ID。developer.apple.com 的 Identifiers → `com.nuannuan.app` 也要看到 HealthKit 打勾。）

https://appstoreconnect.apple.com → 我的 App → ＋ → 新增 App：

- 平台 iOS；名稱「暖暖 55+」（「暖暖」可能已被用走）
- 主要語言：繁體中文
- 套裝識別碼：`com.nuannuan.app`
- SKU：隨便，例如 `nuannuan001`
- 使用者存取權限：完整存取權

### 7. 打包上傳

Xcode 上方裝置選 **Any iOS Device (arm64)** → 選單 **Product → Archive** →
跑完會開 Organizer → **Distribute App** → **App Store Connect** → **Upload**。

每次上傳前把版本號加一：TARGETS App → General → **Build**（1、2、3…）；給大家的新版本再改 **Version**（1.0 → 1.1）。

### 8. TestFlight

上傳後 10～30 分鐘出現在 App Store Connect 的 **TestFlight**。
「內部測試」可以直接加自己；給郭教授和長輩試用要用「外部測試」（第一次要經過簡單審查，約一天）。
**在 TestFlight 版再試一次通知**（TestFlight 走正式推播環境，跟步驟 5 不一樣）。

### 9. 填上架資料（App Store Connect → 您的 App）

可以直接複製貼上的名稱、副標題、描述、關鍵字、截圖清單、年齡分級：[App-Store上架資料.md](./App-Store上架資料.md)。

- **截圖**：6.9 吋 iPhone（1320×2868），至少 3 張。可以用 Xcode 模擬器 iPhone 17 Pro Max 開 App，按 ⌘S 存圖。
- **描述、關鍵字、宣傳文字**（繁體中文）。
- **支援網址**：https://nuan55.com
- **隱私權政策網址**：https://nuan55.com/privacy
- **類別**：健康與健身（第二類別可選生活風格）。
- **年齡分級**：照問卷回答（沒有暴力、賭博等，通常是 4+）。
- **App 隱私**（要照實填；都選「與使用者身分連結」、「不用於追蹤」、用途選「App 功能」）：
  - 聯絡資訊：電子郵件地址、姓名（Email 驗證碼、LINE／Apple 登入時取得）
  - 健康與健身：**健康**（血壓、血糖、體重、用藥、慢性病）和**健身**（每天步數，從 Apple 健康）——兩個都勾。睡眠、安靜心率也算在「健康」裡。
    Apple 健康的資料也是填在這裡，同樣「與使用者身分連結」、「不用於追蹤」、用途只選「App 功能」。
    手錶記到的跌倒、心跳比較快／慢、心律不規則（第三階段）也屬於「健康」，已經勾了就好，不用多勾別的；同樣只選「App 功能」。
  - 使用者內容：照片或影片、音訊資料（錄音、語音留言）、其他使用者內容（故事、對話）
  - 識別碼：使用者 ID
  - 使用資料：產品互動（功能點擊統計）
  - 診斷：當機資料（若有開錯誤回報）
  - 購買項目：**不用勾**（iPhone App 裡沒有購買）
- **價格**：免費；**銷售地區**先選台灣。
- **App 審查資訊**：
  - 登入資訊：填步驟 3 的 Email；密碼欄填那組驗證碼。
  - 備註（可以直接貼）：
    > 登入方式：在登入畫面輸入上面的 Email，按「用 Email 收驗證碼登入」，再輸入上面的 6 位數字（審查專用固定驗證碼）。也可以用「透過 Apple 登入」或「用 LINE 登入」。
    > 這是給 55 歲以上長輩用的生活健康 App：拍照記錄飲食、記錄血壓血糖、用藥提醒、問 AI 助理「暖暖」、做出遊回憶影片、家人共享。
    > 原生功能：Apple 推播通知（每日報平安、回診與生日提醒，在「我的 → 提醒通知」開啟）、相機拍照辨識、麥克風語音輸入、把做好的影片直接存進「照片」、
    > 連接 Apple 健康（首頁「健康平安」→「血壓血糖」最上面，只讀取血壓、血糖、體重、步數、睡眠時間、安靜心率，存成長輩自己的健康紀錄，不寫入「健康」、不用於廣告、不提供給第三方）。
    > 手錶健康事件通知家人（預設關閉，長輩在「我的 → 家人共享」為每位家人自己打開）：只讀取 Apple Watch 記錄的跌倒、高／低心率、心律不規則通知的種類和時間，推播給長輩同意的家人，用 HealthKit 背景傳送；文字中性、不做診斷，並說明這不是緊急求救服務。
    > App 只提供生活紀錄與說明，不做醫療診斷。刪除帳號在「我的」頁面最下面。
- **出口合規**：已在 Info.plist 設定「沒有使用非豁免加密」，不會再問。

### 10. 送審

選好剛上傳的版本 → **新增以供審查** → **提交**。通常 1～3 天。被退件時 Apple 會寫是哪一條，改好再送；看不懂可以把退件訊息貼給 Claude。

## 五、之後可以再做（這次沒做）

- **網頁版的 Apple 登入**：現在只有 iPhone App 有。在 iPhone 用 Apple 登入、又選了隱藏 Email 的人，到電腦或 Android 只能用 Email 驗證碼
  （寄到 Apple 轉寄地址，要先做步驟 4-3；地址可以在 App 的「我的」看到）。要做網頁版得在 Apple Developer 建 Services ID、登記網域和回傳網址。
- **Google 登入放回 iPhone App**：要接 Google 的原生 SDK（Google 不准在 App 內嵌畫面登入）。
- **App 內購買**：見「二」第 1 點。
- **Android 的原生推播**：Android App 現在還是用網頁推播（Android 的 WebView 也收不到），要接 Firebase。
