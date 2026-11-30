// ────────────────────────────────────────────────
// 點到才載入的畫面：載入器
// ・同一個畫面同時被要兩次（閒置時預先抓＋使用者剛好點下去）只抓一次
// ・抓到就留著，之後打開不用再等
// ・抓失敗（網路斷、剛好改版舊檔不見）不留著，下次再要會重抓
// ────────────────────────────────────────────────

export interface OnceLoader<T> {
  /** 已經抓到的；還沒有就是 null */
  peek: () => T | null;
  load: () => Promise<T>;
}

export function onceLoader<T>(fetcher: () => Promise<T>): OnceLoader<T> {
  let value: T | null = null;
  let pending: Promise<T> | null = null;
  return {
    peek: () => value,
    load: () => {
      if (value !== null) return Promise.resolve(value);
      if (!pending) {
        pending = fetcher().then(
          (v) => { value = v; pending = null; return v; },
          (e) => { pending = null; throw e; },
        );
      }
      return pending;
    },
  };
}

/** 一個一個來，前一個好了（或失敗）才抓下一個，不跟使用者正在做的事搶網路 */
export async function preloadInOrder(loaders: Array<() => Promise<unknown>>, gapMs = 0, wait: (ms: number) => Promise<void> = sleep): Promise<void> {
  for (const load of loaders) {
    try { await load(); } catch { /* 預先抓失敗沒關係，真的打開時會再抓 */ }
    if (gapMs > 0) await wait(gapMs);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
