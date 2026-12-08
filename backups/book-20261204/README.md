# 暖暖書本頁備份（第一部優化前，2026-12-04）

依郭經華教授的工單「先備份，再修改」。

## 備份了什麼
| 東西 | 在哪裡 | 怎麼還原 |
|---|---|---|
| 正式站程式（書本頁的內容、版型、QR 路徑都寫在程式裡：`src/lib/chapter-opening*.ts`、`src/lib/chapter-quick.ts`、`src/screens/chapter-opening-screen.tsx`） | git 標籤 `backup/book-before-part1-20261204`（commit `7c4538d`，當時 nuan55.com 的正式版本） | 只還原書本頁：`git checkout backup/book-before-part1-20261204 -- src/lib/chapter-opening.ts src/lib/chapter-opening-ch*.ts src/lib/chapter-quick.ts src/screens/chapter-opening-screen.tsx` 後開 PR 部署；整站回到當時：在 Vercel 把 production 指回該 commit 的部署（Instant Rollback） |
| 後台改過的章節內容（`chapter_content`：目前只有 11 章換過影片網址） | `chapter_content.json` | `restore.sql`（只覆寫這 11 列；之後新增的列不會被刪） |
| 全部章節的顯示設定（`app_settings` key `book`） | `chapter_content.json` 的 `app_settings_book` | `restore.sql` |

資料庫裡沒有其他書本內容；章節文字、案例、按鈕都在程式裡，所以 git 標籤就是內容的備份。
