# 暖暖 iPhone App：上架 App Store 步驟

App 是外殼：打開就載入 https://nuan55.com，網站更新 App 就跟著更新，**不用每次重新送審**。
只有改到 `ios/` 裡的東西（圖示、權限說明、原生程式）才要重新打包送審。

## 已經做好的（程式裡）

- `ios/` 專案：Bundle ID `com.nuannuan.app`、名稱「暖暖」、只支援 iPhone、只能直式。
- 相機、麥克風、相簿的中文用途說明（`ios/App/App/Info.plist`）。
- App 圖示（橘子）和啟動畫面。
- 沒網路時的提示頁（`mobile-shell/offline.html`）。
- iOS 27 一定要的 Scene 啟動方式（`SceneDelegate.swift`；少了它 App 一打開就被系統關掉）。
- 在 iPhone App 裡自動藏起來（網頁版、Android 不變）：
  - 付款頁、升級按鈕、「升級後就能…」的字 → App Store 3.1.1 不准用 App 內購買以外的方式賣數位內容。
  - 兌換碼 → 3.1.1 也不准用兌換碼開通功能。
  - LINE、Google 登入 → 有第三方登入就得同時提供「用 Apple 登入」（4.8）；Google 也不准在 App 內嵌瀏覽器登入。
- 「我的 → 刪除帳號」（網頁版也有）→ 5.1.1(v) 規定 App 裡要能自己刪帳號。
- 審查員專用登入（環境變數 `APP_REVIEW_EMAIL`、`APP_REVIEW_CODE`）。
- 手機通知（Apple 原生推播）：報平安、吃藥、回診、家人留言等通知會跳在 iPhone 上，戴 Apple Watch 的話手機鎖著時手錶也會收到。
  要先做下面的「1-1. iPhone 通知金鑰」。

## 您要做的

### 1. 設定審查員帳號（Vercel）

在 Vercel 專案 `55-health` → Settings → Environment Variables 新增（只要 Production）：

- `APP_REVIEW_EMAIL`：一個專門給審查員、**還沒註冊過暖暖**的 Email，例如您自己信箱加 `+review`。
  （用已經有帳號的信箱會登不進去——為了安全，這個功能只登入它自己建立的帳號。）
- `APP_REVIEW_CODE`：6～8 位數字，自己想一組。

加完要 **Redeploy** 才會生效。為了防止有人猜碼，這個 Email 全站每小時最多試 10 次，打錯太多次要等一下。審查員在登入畫面輸入這個 Email → 按「用 Email 收驗證碼登入」→ 輸入這組數字就能登入。
建議先用這個帳號登入一次，填好基本資料、記一兩餐，審查員看到的才不是空的。

### 1-1. iPhone 通知金鑰（Apple 原生推播）

1. 到 https://developer.apple.com/account → **Certificates, Identifiers & Profiles** → 左邊 **Keys** → **＋**。
2. Key Name 隨便取（例如「暖暖推播」），勾 **Apple Push Notifications service (APNs)** → 右邊 **Configure** →
   Environment 選 **Sandbox & Production** → Save → Continue → **Register**。
3. 按 **Download** 下載 `AuthKey_XXXXXXXXXX.p8`。**這個檔只能下載一次**，請收好（不要放進 GitHub）。
   同一頁會寫 **Key ID**（10 個英數字）。
4. 右上角帳號 → **Membership details** 找 **Team ID**（10 個英數字）。
5. Vercel 專案 `55-health` → Settings → Environment Variables 新增（只要 Production，勾 Sensitive）：
   - `APNS_KEY_ID`：第 3 步的 Key ID
   - `APNS_TEAM_ID`：第 4 步的 Team ID
   - `APNS_KEY_P8`：用「文字編輯」打開 .p8 檔，**整份**貼上（包含 `-----BEGIN PRIVATE KEY-----` 和 `-----END PRIVATE KEY-----` 兩行）
6. 加完要 **Redeploy** 才會生效。

舊版 App（還沒有通知功能的）不會受影響；新版 App 裝上去之後，到「我的 → 提醒通知 → 手機即時通知」打開，
按「允許」，幾秒內應該收到一則「🔔 通知開好了」。收不到請告訴我。

### 2. 打開 Xcode 專案

```bash
cd ~/Desktop/55
npm install
npx cap sync ios
open ios/App/App.xcodeproj
```

（`npx cap sync ios` 會產生 Xcode 需要的設定檔，每次拉新程式後都跑一次。）

### 3. 簽署

Xcode 左邊點最上面的 **App** → 中間選 TARGETS 的 **App** → **Signing & Capabilities**：

- 勾 **Automatically manage signing**
- **Team** 選您的開發者帳號（第一次要先在 Xcode → Settings → Accounts 登入 Apple ID）

Bundle Identifier 應該是 `com.nuannuan.app`。Xcode 會自動到 Apple Developer 網站登記。

同一頁下面應該看得到 **Push Notifications**（程式裡已經加好 `App.entitlements`）。如果沒有：按左上 **＋ Capability** →
選 **Push Notifications**。

### 4. 先用自己的 iPhone 試

iPhone 接上 Mac → 上方裝置選您的 iPhone → 按 ▶️。第一次要在 iPhone 的「設定 → 一般 → VPN 與裝置管理」信任開發者，
並打開「設定 → 隱私權與安全性 → 開發者模式」。
試試：登入、拍餐點、用說的、看影片、存到相簿、刪除帳號（用測試帳號）。
通知：我的 → 提醒通知 → 打開「手機即時通知」→ 允許 → 應該收到「🔔 通知開好了」；鎖上手機再試一次家人留言之類的通知，
戴著 Apple Watch 的話手錶會震動。（Xcode 直接裝的版本走 Apple 的測試通道，伺服器會自動試，不用另外設定。）

### 5. 在 App Store Connect 建立 App

https://appstoreconnect.apple.com → 我的 App → ＋ → 新增 App：

- 平台 iOS；名稱「暖暖 55+」（「暖暖」可能已被用走）
- 主要語言：繁體中文
- 套裝識別碼：`com.nuannuan.app`
- SKU：隨便，例如 `nuannuan001`
- 使用者存取權限：完整存取權

### 6. 打包上傳

Xcode 上方裝置選 **Any iOS Device (arm64)** → 選單 **Product → Archive** →
跑完會開 Organizer → **Distribute App** → **App Store Connect** → **Upload**。

每次上傳前把版本號加一：TARGETS App → General → **Build**（1、2、3…）；給大家的新版本再改 **Version**（1.0 → 1.1）。

### 7. TestFlight

上傳後 10～30 分鐘出現在 App Store Connect 的 **TestFlight**。
「內部測試」可以直接加自己；給郭教授和長輩試用要用「外部測試」（第一次要經過簡單審查，約一天）。

### 8. 填上架資料（App Store Connect → 您的 App）

- **截圖**：6.9 吋 iPhone（1320×2868），至少 3 張。可以用 Xcode 模擬器 iPhone 17 Pro Max 開 App，按 ⌘S 存圖。
- **描述、關鍵字、宣傳文字**（繁體中文）。
- **支援網址**：https://nuan55.com
- **隱私權政策網址**：https://nuan55.com/privacy
- **類別**：健康與健身（第二類別可選生活風格）。
- **年齡分級**：照問卷回答（沒有暴力、賭博等，通常是 4+）。
- **App 隱私**（很重要，要照實填）：會收集 Email、姓名、健康資料（血壓、血糖、體重、用藥）、照片、聲音、使用紀錄；
  用途是 App 功能；都跟使用者身分連結；**不用於追蹤**。
- **價格**：免費；**銷售地區**先選台灣。
- **App 審查資訊**：
  - 登入資訊：填步驟 1 的 Email；密碼欄填那組驗證碼。
  - 備註（可以直接貼）：
    > 登入方式：在登入畫面輸入上面的 Email，按「用 Email 收驗證碼登入」，再輸入上面的 6 位數字（審查專用固定驗證碼）。
    > 這是給 55 歲以上長輩用的生活健康 App：拍照記錄飲食、記錄血壓血糖、用藥提醒、問 AI 助理「暖暖」、做出遊回憶影片、家人共享。
    > App 只提供生活紀錄與說明，不做醫療診斷。刪除帳號在「我的」頁面最下面。
- **出口合規**：已在 Info.plist 設定「沒有使用非豁免加密」，不會再問。

### 9. 送審

選好剛上傳的版本 → **新增以供審查** → **提交**。通常 1～3 天。被退件時 Apple 會寫是哪一條，改好再送。

## 之後可以再做（這次沒做）

- **iPhone 通知**：網頁推播在 iPhone App 裡不能用（報平安、天氣、回診提醒都收不到），要接 Apple 推播（APNs）。
  這也是審查員可能說「跟網站沒差別」（4.2）時最好的補強。
- **用 Apple 登入**：加了才能把 LINE／Google 登入放回 iPhone App。
- **App 內購買**：想在 iPhone App 裡賣專業版，要用 Apple 的 App 內購買（抽 15～30%）。
