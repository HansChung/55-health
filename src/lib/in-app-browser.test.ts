import { describe, expect, it } from "vitest";
import { inAppBrowser, lineExternalUrl } from "./in-app-browser";

describe("inAppBrowser", () => {
  it("finds the in-app browsers Google refuses", () => {
    expect(inAppBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.19.0")).toBe("line");
    expect(inAppBrowser("Mozilla/5.0 (Linux; Android 14; K; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36 Line/14.19.0/IAB")).toBe("line");
    expect(inAppBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/490.0]")).toBe("facebook");
    expect(inAppBrowser("Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36")).toBe("webview");
  });

  it("leaves normal browsers alone", () => {
    expect(inAppBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1")).toBeNull();
    expect(inAppBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1")).toBeNull();
    expect(inAppBrowser("Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36")).toBeNull();
    expect(inAppBrowser(null)).toBeNull();
  });
});

describe("lineExternalUrl", () => {
  it("adds openExternalBrowser and keeps the rest", () => {
    expect(lineExternalUrl("https://nuan55.com/?open=ask")).toBe("https://nuan55.com/?open=ask&openExternalBrowser=1");
    expect(lineExternalUrl("https://nuan55.com/?openExternalBrowser=1")).toBe("https://nuan55.com/?openExternalBrowser=1");
  });
});
