import { describe, it, expect, vi } from "vitest";
import { blockedPeers } from "./content-safety";
import { POST } from "@/app/api/content-safety/route";
const { user, work, author, comment, insert, lookup, access } = vi.hoisted(() => ({
  user: "550e8400-e29b-41d4-a716-446655440000", work: "550e8400-e29b-41d4-a716-446655440001",
  author: "550e8400-e29b-41d4-a716-446655440002", comment: "550e8400-e29b-41d4-a716-446655440003",
  insert: vi.fn(), lookup: vi.fn(), access: vi.fn(),
}));
const query = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), is: vi.fn().mockReturnThis(), maybeSingle: lookup, insert };
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServer: async () => ({ auth: { getUser: async () => ({ data: { user: { id: user } } }) } }),
  createSupabaseAdmin: () => ({ from: () => query }),
}));
vi.mock("@/lib/video-comments-server", () => ({ loadVideoAccess: access }));
vi.mock("@/lib/life-stories-server", () => ({ loadStoryAccess: access }));
const send = (body: object) => POST(new Request("https://example.com", {method:"POST", body:JSON.stringify(body)}));
describe("家人互動安全", () => {
  it("雙向封鎖，查詢失敗不得顯示已封鎖內容", async () => {
    const range = vi.fn().mockResolvedValueOnce({ data: [{blocker:user,blocked:"a"},{blocker:"b",blocked:user}] }).mockResolvedValueOnce({error:true});
    const client = {from:vi.fn().mockReturnThis(),select:vi.fn().mockReturnThis(),or:vi.fn().mockReturnThis(),order:vi.fn().mockReturnThis(),range};
    expect(await blockedPeers(client as never,user)).toEqual(new Set(["a","b"]));
    await expect(blockedPeers(client as never,user)).rejects.toThrow();
  });
  it("拒絕無權存取、指定他人及自己檢舉自己", async () => {
    const input = {kind:"video",id:work,action:"report"};
    access.mockResolvedValueOnce(null).mockResolvedValueOnce({video:{user_id:user}});
    expect((await send(input)).status).toBe(404);
    expect((await send({...input,subject:author})).status).toBe(400);
    expect((await send(input)).status).toBe(400);
    expect(insert).not.toHaveBeenCalled();
  });
  it("只封鎖指定故事底下實際的留言者，重複送出也成功", async () => {
    access.mockResolvedValueOnce({story:{user_id:user}});
    lookup.mockResolvedValueOnce({data:{author_id:author}});
    insert.mockResolvedValueOnce({error:{code:"23505"}});
    expect((await send({kind:"story",id:work,comment,action:"block"})).status).toBe(200);
    expect(query.eq).toHaveBeenCalledWith("story_id",work);
    expect(insert).toHaveBeenCalledWith({blocker:user,blocked:author});
  });
  it("檢舉只寫入識別碼，資料庫失敗不回報成功", async () => {
    access.mockResolvedValueOnce({video:{user_id:author}});
    insert.mockResolvedValueOnce({error:{code:"500"}});
    expect((await send({kind:"video",id:work,action:"report"})).status).toBe(503);
    expect(insert).toHaveBeenCalledWith({reporter:user,subject:author,kind:"video",work_id:work,target_id:work});
  });
});
