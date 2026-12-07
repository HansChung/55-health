import { describe, expect, it } from "vitest";
import { USER_PREFIX_BUCKETS, isDeleteConfirmed, ownsPath, splitEntries } from "./account-deletion";

describe("isDeleteConfirmed", () => {
  it("要打「刪除」才算", () => {
    expect(isDeleteConfirmed("刪除")).toBe(true);
    expect(isDeleteConfirmed(" 刪除 ")).toBe(true);
    expect(isDeleteConfirmed("删除")).toBe(false);
    expect(isDeleteConfirmed("")).toBe(false);
    expect(isDeleteConfirmed(undefined)).toBe(false);
  });
});

describe("splitEntries", () => {
  it("id 是 null 的是資料夾，其他是檔案；怪名字跳過", () => {
    const r = splitEntries("u1", [
      { name: "v1", id: null },
      { name: "a.jpg", id: "x" },
      { name: "..", id: null },
      { name: "a/b", id: "y" },
      { name: "", id: "z" },
    ]);
    expect(r.folders).toEqual(["u1/v1"]);
    expect(r.files).toEqual(["u1/a.jpg"]);
  });
});

describe("ownsPath", () => {
  it("只刪自己資料夾裡的", () => {
    expect(ownsPath("u1", "u1/v1/video.mp4")).toBe(true);
    expect(ownsPath("u1", "u2/v1/video.mp4")).toBe(false);
    expect(ownsPath("u1", "u1x/a.jpg")).toBe(false);
    expect(ownsPath("u1", "u1/../u2/a.jpg")).toBe(false);
    expect(ownsPath("", "/a.jpg")).toBe(false);
  });
  it("公開的影片 bucket 一定在清單裡", () => {
    expect(USER_PREFIX_BUCKETS).toContain("travel-videos");
    expect(USER_PREFIX_BUCKETS).toContain("business-cards");
  });
});
