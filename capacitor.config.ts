import type { CapacitorConfig } from "@capacitor/cli";

// App 是外殼：打開就載入正式站（網頁一更新，App 跟著更新，不用重新送審）。
// 本機測試可用 CAP_SERVER_URL=http://localhost:3000 npx cap sync ios 指到開發伺服器。
const serverUrl = process.env.CAP_SERVER_URL || "https://nuan55.com";
const cleartext = serverUrl.startsWith("http://");

const config: CapacitorConfig = {
  appId: "com.nuannuan.app",
  appName: "暖暖",
  // 外殼只放「連不上網路」的頁面，真正的畫面都來自 serverUrl
  webDir: "mobile-shell",
  server: {
    url: serverUrl,
    cleartext,
    androidScheme: "https",
    errorPath: "offline.html",
  },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    // App 開著的時候收到通知也要跳出來（iOS 預設不顯示）
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
  },
  ios: {
    // 網站用這段字認出「在 iPhone App 裡」（src/lib/native-app.ts），把付款、兌換碼、LINE／Google 登入藏起來
    appendUserAgent: "NuanNuanApp-iOS",
    // 網頁自己用 env(safe-area-inset-*) 讓開瀏海和底部橫條
    contentInset: "never",
    backgroundColor: "#FFF3DF",
  },
};

export default config;
