# 編輯頁的程式

改 `edit.html`、`edit/` 或者 `data/` 的格式之前才需要讀。使用方法見 [EDITING.md](EDITING.md)。

`edit.html` 是給專案主人改內容的頁面，跟遊戲同一個網站，用 ES module。

| 檔案              | 內容                                                                     |
| ----------------- | ------------------------------------------------------------------------ |
| `edit/source.js`  | 讀寫 `data/*.js` 和 `:root` 顏色，只換改過的值，保留註解和排版；三方合併 |
| `edit/github.js`  | GitHub API：讀 `main` 最新版本、一次 commit 多個檔案                     |
| `edit/preview.js` | 控制右邊的 iframe：放入修改、切換畫面、找出點了什麼                      |
| `edit/edit.js`    | 欄位、修改清單、草稿、commit 流程、登入                                  |
| `edit/theme.js`   | 編輯頁的深色模式，在畫面出現之前套用。`edit/edit.css` 的兩段深色要一樣   |
| `_headers`        | Cloudflare 為 `/edit` 加的標頭，不讓其他網站嵌入                         |
| `js/preview.js`   | 遊戲那邊：在編輯頁的 iframe 內用暫存記憶代替 `localStorage`              |

- `data/*.js` 一定要是純資料：`const 名稱 = 陣列或物件;`，不可以有函數或運算，否則編輯頁讀不到。
- 遊戲的資料是 `const`，不在 `window` 上，所以 `edit/preview.js` 在 iframe 內用 `eval` 取得。改了那些名稱（`C`、`LOTS`、`newBoard`、`zoom` 等），要同時改 `edit/preview.js`。網站不可以設定會擋 `eval` 或同網站 iframe 的 CSP。
- 加新的資料檔：在 `edit/edit.js` 的 `FILES`、`FORM`、`TABS` 和 `edit/preview.js` 的 `NAMES` 加上。
- 登入：打開時用權杖在 repo 試寫一個沒有人用到的 blob，GitHub 接受才載入欄位和預覽。這個畫面只擋住入口，**真正把關的是 GitHub 的寫入權限**。網站本身沒有任何可以改內容的 API，以後也不要加。
- 只收 fine-grained 權杖（`github_pat_`），權限只需要這個 repo 的 Contents 讀寫，90 日到期。
- `edit.html` 的 CSP 只准執行自己網站的程式和連去 GitHub。加外部資源前要先改那裡。
- 權杖只存在使用者的瀏覽器（`lunarbox-edit-token`）。遊戲在同一個網站，所以玩家輸入的文字一定要經過 `E()`，否則別人的惡意文字可能讀到權杖。
