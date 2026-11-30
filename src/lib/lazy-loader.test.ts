import { describe, expect, it } from "vitest";
import { onceLoader, preloadInOrder } from "./lazy-loader";

describe("onceLoader", () => {
  it("同時要兩次只抓一次，抓到後留著", async () => {
    let calls = 0;
    const l = onceLoader(async () => { calls++; return "screen"; });
    expect(l.peek()).toBeNull();
    const [a, b] = await Promise.all([l.load(), l.load()]);
    expect(a).toBe("screen");
    expect(b).toBe("screen");
    expect(calls).toBe(1);
    expect(l.peek()).toBe("screen");
    await l.load();
    expect(calls).toBe(1);
  });

  it("失敗不留著，下次會重抓", async () => {
    let calls = 0;
    const l = onceLoader(async () => {
      calls++;
      if (calls === 1) throw new Error("ChunkLoadError");
      return "screen";
    });
    await expect(l.load()).rejects.toThrow("ChunkLoadError");
    expect(l.peek()).toBeNull();
    await expect(l.load()).resolves.toBe("screen");
    expect(calls).toBe(2);
  });
});

describe("preloadInOrder", () => {
  it("照順序一個一個抓，中間有失敗也繼續", async () => {
    const order: string[] = [];
    let running = 0;
    let maxRunning = 0;
    const make = (name: string, fail = false) => async () => {
      running++;
      maxRunning = Math.max(maxRunning, running);
      await Promise.resolve();
      order.push(name);
      running--;
      if (fail) throw new Error("x");
    };
    await preloadInOrder([make("a"), make("b", true), make("c")]);
    expect(order).toEqual(["a", "b", "c"]);
    expect(maxRunning).toBe(1);
  });

  it("每個中間停一下", async () => {
    const waits: number[] = [];
    await preloadInOrder([async () => {}, async () => {}], 300, async (ms) => { waits.push(ms); });
    expect(waits).toEqual([300, 300]);
  });
});
