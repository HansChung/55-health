export const metadata = {
  title: "隱私權政策 · 暖暖",
  description: "暖暖 App 隱私權政策",
};

export default function PrivacyPage() {
  const updated = "2026 年 12 月 19 日";

  return (
    <div style={{
      minHeight: "100vh", background: "#FAF5EC",
      padding: "60px 24px", fontFamily: "Noto Sans TC, system-ui, sans-serif",
      color: "#3D2E20",
    }}>
      <div style={{ maxWidth: 720, margin: "0 auto" }}>
        <h1 style={{ fontSize: 36, fontWeight: 800, margin: "0 0 8px", letterSpacing: "-1px" }}>
          隱私權政策
        </h1>
        <p style={{ color: "#6B5848", fontSize: 14, margin: "0 0 32px" }}>
          最後更新：{updated}
        </p>

        <Section title="1. 收集的資訊">
          <p>暖暖（以下簡稱「本服務」）為了提供飲食追蹤、AI 健康建議等功能，會收集以下資訊：</p>
          <ul>
            <li><strong>帳號資訊</strong>：透過 Google OAuth 登入時取得您的 email、姓名、頭像。</li>
            <li id="line-login">
              <strong>LINE 登入</strong>：使用「用 LINE 登入」或在「我的」連結 LINE 時，經您在 LINE 畫面上同意後，取得您的
              LINE 使用者識別碼、顯示名稱、大頭貼；若您同意提供，另取得<strong>您在 LINE 登錄的 Email</strong>。Email 只用於：建立與辨識您的
              暖暖帳號、讓您也能用 Email 驗證碼登入、寄送您訂閱的健康報告與安全通知。我們不會用這個 Email 寄送廣告，也不會提供給第三方。
              未取得 Email 的帳號只能用 LINE 登入，也不會收到電子郵件。已有其他登入方式的帳號可在「我的 → 登入方式」解除連結；
              您也可以依第 4 節要求刪除帳號資料。
            </li>
            <li id="apple-login">
              <strong>Apple 登入</strong>（iPhone App）：使用「透過 Apple 登入」或在「我的」連結 Apple ID 時，經您在 Apple 畫面上同意後，
              取得您的 Apple 使用者識別碼、您選擇提供的姓名（只有第一次登入時提供），以及 Email——您可以選擇「隱藏我的電子郵件」，
              這時我們只會拿到 Apple 的轉寄地址。Email 的用途與上面 LINE 登入相同，不會用來寄廣告。
              我們另外保存 Apple 給的授權代碼，只用於在您刪除帳號或解除連結時，請 Apple 撤銷暖暖的登入授權。
            </li>
            <li><strong>健康資料</strong>：您自行輸入的年齡、性別、慢性病、目標卡路里，以及血壓、血糖、體重、用藥與回診紀錄等。</li>
            <li><strong>飲食記錄</strong>：您拍攝的食物照片、辨識結果、用餐時間。</li>
            <li><strong>運動記錄</strong>：您手動記錄的運動類型與時間。</li>
            <li id="apple-health">
              <strong>Apple 健康（HealthKit，iPhone App）</strong>：您在「血壓血糖」（健康紀錄）頁按「連接 Apple 健康」並在 iPhone 的授權畫面允許後，
              暖暖會<strong>讀取</strong>您選擇分享的血壓、血糖、體重，以及每天的步數、睡眠時間和安靜心率（最多往回 30 天，之後每次打開 App 讀新的），
              存成您的健康紀錄，標示「來自 Apple 健康」。睡眠只存每晚睡了多久，不存幾點睡、幾點醒；在暖暖刪掉的匯入紀錄，只留它在「健康」的編號，讓它不會再被帶回來。暖暖<strong>只讀不寫</strong>，不會更改或刪除「健康」App 裡的任何資料。
              這些資料和您手動輸入的健康紀錄一樣，只用於在暖暖裡顯示趨勢、每週報告，以及您授權的家人查看與異常提醒；
              <strong>不會用於廣告或行銷、不會販售，也不會提供給任何第三方</strong>——只有寄給您授權家人的提醒與報告會經由第 3 節的
              Email 和推播服務送出；Apple 健康的資料不會送給 AI 模型。從 Apple 健康匯入的舊紀錄不會觸發家人的異常提醒，只有 48 小時內量的才會。
              您可以隨時在同一頁按「取消連接」（可選擇一併刪除已匯入的紀錄），或到 iPhone 的「設定 → App → 健康 → 資料權限與裝置 → 暖暖」關掉讀取權限（較舊的 iOS 是「設定 → 健康 → 資料取用權限與裝置」）。
            </li>
            <li><strong>AI 對話內容</strong>：您與「暖暖」AI 助理的語音/文字對話。</li>
            <li><strong>研學團報名與集章</strong>：報名時填寫的參加者姓名、聯絡電話、人數與備註（家人代為報名時亦同），以及各站掃碼蓋章的時間。這些資料會提供給該活動的主辦單位，用於聯絡與行程安排。</li>
            <li><strong>照片與錄音</strong>：您選擇放進故事集、出遊回憶影片或留言的照片、錄音。</li>
            <li><strong>通知用的裝置代碼</strong>：您允許通知後，瀏覽器或 iPhone 會給一組代碼，我們只用它把提醒（報平安、回診、生日、天氣等）送到您的裝置；登出、關閉通知或刪除帳號時就刪掉。</li>
            <li id="widget">
              <strong>主畫面小工具、Siri（iPhone App）</strong>：登入 iPhone App 後，App 會向我們要一組只給這支 iPhone 用的「裝置權杖」，
              存在 iPhone 的鑰匙圈（只在這支手機，不會同步到 iCloud）。小工具和 Siri 只能用它讀今天報平安了沒、還沒吃的藥和今天／明天的回診，
              以及幫您報平安、把藥記成「已吃」，不能看或改其他資料。我們的伺服器只存它的雜湊值（看不出原本的權杖）。
              90 天沒用就自動失效；登出、換人登入、或在「我的 → 已連結的裝置」按取消就立刻作廢。
              請注意：放在主畫面的小工具會顯示藥名，拿到您手機的人都看得到；鎖定畫面的小工具只顯示「還有幾次藥」，不顯示藥名。
            </li>
            <li id="watch">
              <strong>Apple Watch、吃藥提醒（iPhone App）</strong>：如果您的 iPhone 配對了 Apple Watch 並裝了暖暖，iPhone 會再要一組只給這支手錶用的裝置權杖，
              直接交給手錶（不經過別的伺服器），存在手錶的鑰匙圈。手錶能做的事和小工具一樣：看今天報平安了沒、還沒吃的藥、今天／明天的回診，
              以及報平安、把藥記成「已吃」。登出、換人登入，或在「我的 → 已連結的裝置」取消手錶，手錶上的權杖就作廢並刪除。
              錶面上的小圖示只顯示「報平安了沒、還有幾次藥」，不顯示藥名。
              吃藥提醒是 iPhone 依您的用藥清單自己排的通知（不經過我們的伺服器發送），會顯示藥名；iPhone 鎖著時，提醒也會出現在手錶上。
            </li>
            <li id="watch-events">
              <strong>手錶記到跌倒、心跳異常時通知家人（iPhone App，要您自己打開）</strong>：預設不開。您在「我的 → 家人共享」為某位家人打開
              「手錶記到跌倒、心跳異常時通知」（或連接 Apple 健康後的提示裡按「好，通知家人」），並在 iPhone 的「健康」授權畫面允許後，
              iPhone 上的暖暖會從「健康」App <strong>讀取</strong> Apple Watch 記錄的跌倒、心跳過快／過慢、心律不規則通知，
              把<strong>種類、時間（心跳事件另含手錶設定的門檻）</strong>送到我們的伺服器，並推播給您打開的、而且「健康警示」也開著的家人；這些家人在「家人狀況」也看得到最近 14 天的紀錄。
              不會讀心跳數值的紀錄、不寫入「健康」、不送給 AI 模型、不用於廣告，也不提供給其他第三方；紀錄保存 90 天後刪除。
              只有 iPhone 讀取，手錶本身不送資料。iPhone 鎖著時「健康」的資料讀不到，要等解鎖後才送得出去，所以<strong>這不是緊急求救服務</strong>，
              真的緊急請打 119。隨時可以在「家人共享」關掉，或取消連接 Apple 健康、在 iPhone 的「健康」設定關掉這幾項權限。
            </li>
            <li><strong>使用記錄</strong>：登入時間、功能使用頻率等匿名統計資料。</li>
          </ul>
        </Section>

        <Section title="2. 資訊使用方式">
          <p>我們僅在以下用途使用您的資訊：</p>
          <ul>
            <li>提供飲食辨識、營養計算、健康建議等核心功能。</li>
            <li>讓您經授權的家人查看您的健康狀況（需您主動邀請並設定權限）。</li>
            <li>研學團報名資料僅提供給該活動的主辦單位聯絡與安排行程；本服務不代收活動費用。</li>
            <li>改善服務品質與 AI 模型表現（採用匿名化資料）。</li>
          </ul>
          <p>檢舉時會記錄檢舉人、被檢舉人、作品或留言的編號與時間，供管理員處理。封鎖會保存雙方帳號編號，隱藏彼此的家人影片、故事和留言，不會關閉健康共享。若要取消健康共享，請到「我的」的「家人共享」移除家人。公開連結仍可供持有連結的人觀看。</p>
          <p><strong>我們不會將您的個人資料販售給第三方，亦不會用於廣告投放。</strong></p>
        </Section>

        <Section title="3. 第三方服務">
          <p>本服務使用以下第三方供應商處理資料：</p>
          <p id="ai-consent">
            <strong>AI 功能要您同意才會啟用</strong>：第一次使用任何 AI 功能前，App 會先說明會傳送哪些資料、交給哪些 AI 服務，
            您按「同意，開始使用」之後才會送出；沒有同意就不會把您的資料傳給下列 AI 服務。之後可以隨時到「我的 → 使用設定 → AI 功能的資料」取消同意。
          </p>
          <ul>
            <li><strong>Supabase</strong>：資料庫與認證服務（資料儲存於亞洲區域）。</li>
            <li><strong>LY Corporation（LINE）</strong>：LINE 登入（僅在您選擇用 LINE 登入或連結時，由 LINE 驗證您的身分）。</li>
            <li><strong>Apple</strong>：Apple 登入（僅在您選擇用 Apple 登入或連結時，由 Apple 驗證您的身分；刪除帳號時請 Apple 撤銷授權）。</li>
            <li><strong>邁笙 AI 影音創作平台（lk888）／Google Gemini</strong>：食物與藥袋照片 AI 辨識、「拍照問暖暖」的景物解說、每日飲食建議（照片、您輸入的問題與地點，以及稱呼、年齡、慢性病與當日飲食摘要，會經由該平台傳送給 Gemini 模型處理；「拍照問暖暖」的照片不會存到本服務）。</li>
            <li><strong>邁笙 AI 影音創作平台（lk888）／Google Gemini</strong>：「問暖暖」打字對話與「跟暖暖聊聊」語音對話（您輸入的文字或說話的錄音，以及稱呼、年齡、慢性病，會經由該平台傳送給 Gemini 模型理解並回答；錄音在伺服器轉檔送出後就刪除，不會保存；回答由您手機內建的語音念出來）。</li>
            <li><strong>邁笙 AI 影音創作平台（lk888）／MiniMax、豆包、Google Gemini</strong>：出遊回憶影片（您選擇的照片會經由該平台傳送給 MiniMax 海螺模型生成影片；若選擇口白，預設口白文字會傳送給豆包配音模型（含備援），照片也可能用於 AI 撰寫口白；完成的影片與口白音檔存放在本服務的儲存空間）；多張照片遊記影片：照片會經由該平台傳送給 Gemini 模型協助撰寫每張的一句話（若您按「AI 幫我寫」），口白文字傳送給配音模型，影片本身在本服務的伺服器上製作。</li>
            <li><strong>邁笙 AI 影音創作平台（lk888）／MiniMax 海螺語音</strong>：專業版「我的聲音」（您勾選同意後錄的一段聲音，會經由該平台傳送給 MiniMax 複製成配音用的聲音，原始錄音不保存）；之後用這個聲音念遊記口白或「我的故事集」的故事時，要念的文字會傳送給該平台合成，做好的錄音存放在本服務的儲存空間，並標示為 AI 合成。</li>
            <li><strong>邁笙 AI 影音創作平台（lk888）／Suno</strong>：製作遊記 MV 時處理歌詞和音樂風格，產生歌曲。</li>
            <li><strong>Vercel</strong>：網站託管。</li>
            <li><strong>Apple 推播服務（APNs）、瀏覽器的推播服務</strong>：把通知送到您的 iPhone 或瀏覽器（只傳送通知的標題與內容）。</li>
            <li><strong>Resend</strong>：電子郵件寄送（如使用 Email 登入）。</li>
            <li><strong>Stripe</strong>：訂閱付款處理（如訂閱付費方案）。</li>
          </ul>
        </Section>

        <Section title="4. 資料保留與刪除">
          <p>
            您可以隨時登入後在「我的 → 編輯個人資料」中查看或修改您的資料。
            要刪除帳號與所有資料，可以在「我的」頁面最下面按「刪除帳號」，會立即刪除（付費訂閱會一併取消，用 Apple 登入過的帳號也會一併請 Apple 撤銷授權）；
            也可以寄信至 <a href="mailto:sunboy1120@gmail.com">sunboy1120@gmail.com</a>，我們會在 7 天內完成刪除。
          </p>
        </Section>

        <Section title="5. Cookies 與本地儲存">
          <p>
            本服務使用 cookies 維持您的登入狀態，並使用瀏覽器本地儲存（localStorage）
            保存您的偏好設定（如字級大小）。這些資料不會被傳送至第三方。
          </p>
        </Section>

        <Section title="6. 兒童隱私">
          <p>
            本服務不針對 13 歲以下兒童設計，亦不會故意收集兒童的個人資料。
            如您發現有兒童使用本服務並提供資料，請聯絡我們，我們會立即刪除。
          </p>
        </Section>

        <Section title="7. 政策變更">
          <p>
            本政策如有變更，我們會在此頁面公告，並透過 Email 或 App 內通知告知您。
            繼續使用本服務即代表您同意變更後的政策。
          </p>
        </Section>

        <Section title="8. 聯絡方式">
          <p>
            如有任何隱私相關問題，請寄信至 <a href="mailto:sunboy1120@gmail.com">sunboy1120@gmail.com</a>，
            我們會在 3 個工作日內回覆。
          </p>
        </Section>

        <div style={{ marginTop: 48, padding: "24px 0", borderTop: "1px solid #ECDFC8", textAlign: "center" }}>
          <a href="/" style={{ color: "#C95E36", textDecoration: "none", fontWeight: 600 }}>
            ← 返回暖暖
          </a>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ marginBottom: 32, fontSize: 16, lineHeight: 1.7 }}>
      <h2 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 12px", color: "#3D2E20" }}>
        {title}
      </h2>
      <div style={{ color: "#3D2E20" }}>{children}</div>
    </section>
  );
}
