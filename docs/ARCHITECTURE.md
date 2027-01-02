# 程式結構

這頁只有共用的部分。各遊戲的程式見 `docs/games/`（目錄在 [SPEC.md](SPEC.md)），介面語言、動畫、表情和離線見 [INTERFACE.md](INTERFACE.md)。

## 檔案

| 檔案 | 內容 |
| --- | --- |
| `index.html` | `<main id="app">`（先有招牌，畫面畫好就換走），按次序載入下面的檔案 |
| `js/preview.js` | 在編輯頁的預覽 iframe 內用暫存記憶代替 `localStorage`，見 [EDITOR.md](EDITOR.md) |
| `data/places.js` | 行大運 40 格的名稱、價錢、顏色區 |
| `data/cards.js` | 求籤、利是、全城大事、道具、馬名 |
| `data/odds.js` | 骰寶賠率 |
| `data/money.js` | 行大運的本金、起點、舖位和交通租金。改完用 `node tools/balance.js` 模擬 2 至 4 人的對局 |
| `data/eggs.js` | 彩蛋的祝福範本 |
| `data/words.js` | 誰是臥底的詞語，伺服器也讀這個檔案 |
| `js/pay-rules.js` | 魚蝦蟹和骰寶賠付、`worst` 莊家最壞情況，手機和伺服器共用 |
| `js/core.js` | `settle` 最少轉帳，並用 `data/odds.js` 建立賠付計算 |
| `js/art.js`、`js/icons.js` | 全部 SVG 插圖 |
| `js/zodiac.js` | 十二生肖的圖案。`zpic(編號)` 取圖，旁邊一定要寫生肖的字。五隻沿用 `js/avatar.js` 的動物 |
| `js/state.js` | 狀態 `S`、預設值 `FRESH()`、亂數 `R()`、跳脫 `E()` |
| `data/lang.js`、`js/lang.js` | 粵語和國語的對照表、切換介面語言，見 `docs/INTERFACE.md` |
| `js/avatar.js`、`js/sound.js`、`js/intro.js`、`js/music.js` | 頭像、音效、開場介紹和語音、背景音樂和聲音設定 |
| `js/dice.js` | 立體骰子，用 SVG 投影畫出；`faceOn()` 把停定的骰子轉到正面，接上平面骰面 |
| `js/table.js` | 魚蝦蟹和賭大小的賭枱、擲骰大畫面 |
| `js/board-rules.js` | 行大運的規則和模擬對手 |
| `js/board-view.js` | 行大運的地圖、彈出卡 |
| `js/egg-rules.js` | 彩蛋規則：藏、找到、補位、誰可以看到什麼。純計算，手機和伺服器共用 |
| `js/eggs.js` | 彩蛋畫面：藏、預覽、打開、煙花、完場揭曉 |
| `js/pages.js` | 首頁、加入、麻將、結算、規則等畫面，表 `V` |
| `js/mj-rules.js` | 麻將座位、抽莊、場風、連莊和連胡的規則，純計算，手機和伺服器共用 |
| `js/mj.js` | 麻將座位、抽莊和風位的畫面 |
| `js/liar-rules.js` | 大話骰的規則：叫數、開、劈、跳過，純計算，手機和伺服器共用 |
| `js/liar.js` | 大話骰的畫面、按鈕，和測試模式的電腦對手 |
| `js/spy-rules.js` | 誰是臥底的規則：派詞、輪流講、投票、勝負，純計算，手機和伺服器共用 |
| `js/spy.js` | 誰是臥底的畫面、按鈕，和測試模式的電腦對手 |
| `js/poker-rules.js` | 德州撲克的規則：牌型、下注、邊池、派彩，純計算，手機和伺服器共用 |
| `js/poker.js` | 德州撲克的畫面、按鈕、牌型大小表，和測試模式的電腦對手 |
| `js/due-rules.js`、`js/due.js` | 全晚總結算的計算（手機和伺服器共用），以及結算頁和提醒 |
| `js/luck-rules.js` | 今晚財神的計分，純計算，手機和伺服器共用 |
| `js/now.js` | 首頁「正在玩」的提示。靠 `tb.*.at`、`mjAt`、`lr.at`、`sp.at` 和棋局的 `ck.ch` 分辨是否仍有人玩 |
| `js/luck.js` | 今晚財神的排名頁、揭曉和圖 |
| `js/room-rules.js` | 房間規則，純計算，手機和伺服器共用 |
| `js/net.js` | 連線、離線等待、加入、分享，以及房間版的首頁、成員、麻將、結算 |
| `js/board-net.js` | 行大運真人連線：座位轉換、同步、系統代行、開局前 |
| `js/idle.js` | 輪到自己但一直沒有動作的提醒，各遊戲共用：每次更新倒數時叫 `idleHint(k, left, all, sel)`，用法寫在檔案開頭 |
| `js/clock-rules.js` | 回合計時的計算，手機和伺服器共用 |
| `js/board-clock.js` | 頂部的倒數、改時間、夠鐘代行 |
| `js/react-rules.js`、`js/react.js` | 即時表情：次數限制（手機和伺服器共用）、表情列和圖案 |
| `js/board-guide.js` | 詳細規則、每格說明、獎池來源 |
| `js/vendor/qrcode.js` | qrcode-generator 2.0.4，MIT 授權，原封不動 |
| `data/notice.js` | 使用須知 |
| `data/updates.js` | 首頁「最新內容」，版本號由項目數量自動計算，舊的不要刪 |
| `data/festival.js` | 年初一日期表、生肖、節日、搶埋單的文字和回禮 |
| `server/worker.js` | 房間伺服器 |
| `wrangler.jsonc`、`.assetsignore` | Cloudflare 設定，以及不上傳的檔案 |
| `js/actions.js` | 按鈕動作表 `A`、輸入處理、機械人回合、啟動 |
| `css/style.css` | 全部樣式 |
| `tests/` | Playwright 檢查，`tests/run.js` 是入口 |
| `audio/` | 背景音樂 `bgm.mp3`（首頁）和 `bgm-*.mp3`（各遊戲），和開場介紹的粵語音檔（檔名是遊戲名加頁數） |
| `tools/bgm.py` | 重新產生背景音樂。改旋律在檔案開頭 |
| `tools/voice.py` | 重錄粵語音檔：先合成幾次，再用語音辨識揀最準的一次 |
| `tools/bundle.py` | 合成單一 HTML |
| `js/motion.js`、`css/motion.css` | 動畫，見 `docs/INTERFACE.md` |
| `js/pwa.js`、`sw.js`、`manifest.webmanifest`、`icons/` | 加到主畫面、離線開啟、自動更新，見 `docs/INTERFACE.md` |
| `fonts/` | 自架字體（`wenkai-400-2.woff2`、`wenkai-700-2.woff2` 霞鶩文楷 1,741 字集及 `serif-num-1.woff2` 粗體襯線數字，SIL OFL 1.1）。換檔要改檔名（見 `_headers` 與 `css/style.css` 開頭） |
| `tools/version.js` | 上線前算出 `version.json`，不放進 repo |

檔案是傳統 `<script>`，共用同一個全域範圍，**次序很重要**：`data` 先，`pages.js` 要在 `board-view.js` 之後，`net.js` 要在 `pages.js` 之後，`actions.js` 最後。

## 運作方式

1. 網址的 hash 是頁面，例如 `#mahjong`。`cur()` 讀出目前頁面。
2. `draw()` 用 `V[頁面]()` 產生整頁 HTML，放進 `#app`，再呼叫 `keep()` 存檔、`cue()` 播音效、`bots()` 安排模擬對手。
3. 按鈕寫 `data-a="動作"`，點擊時執行 `A[動作](dataset)`，然後重畫。動作回傳真值就不重畫。
4. 玩家輸入的文字放進 HTML 前一定要經過 `E()`。

## 狀態 `S`

存在 `localStorage['lunarbox-proto-1']`。主要欄位：

- `names[]`、`av[]`：名字和頭像編號，次序就是玩家編號，0 是自己。
- `tx[]`：麻將紀錄 `{f:[付錢的人], t:收錢的人, v:金額, at:時間}`。自摸有 `z:1`，各人金額不同時 `vs:[…]` 跟 `f` 的次序對應，`v` 不用。刪除時間是 `xa`。
- `buy[]`、`chips[]`、`bank`、`den[]`、`cap`：本金、現有籌碼、莊家、面額、上限。
- `fish`、`dice`：下注 `b`、對手下注 `o`、結果 `r`。
- `eggs[]`：自己藏的彩蛋 `{id, by, c:格號, a:圖案, w:祝福, e:驚喜, f:誰找到}`。開局時複製到 `board.eggs` 再補位。剛找到、未按「多謝」的放在 `board.egg`，蓋在原本的卡上面，不改變 `ph`。
- `seen{}`、`say`、`mute`、`bgm`：看過的介紹、自動讀、音效靜音、背景音樂（`null` 是未選，由 `bgmOn()` 決定）。
- `board`：行大運。`ph` 是階段，例如 `pick`、`roll`、`buy`、`land`、`auc`、`news`、`cas`、`race`、`over`；`pos[]` 位置；`cash[]` 現金；`own{格:[主人, 樓層 0–4, 按揭]}`；`turn`、`round`、`max`；`fx` 今輪大事。

改了格式要寫轉換，在 `actions.js` 的 `start()`。`board.v` 不是 3 就會重開一局。

## 房間

每個房間是一個 Durable Object，名稱就是房號。伺服器是帳目的唯一標準。

**連線**：`POST /api/rooms` 開房，內容可以帶 `{code}` 自選房號，已有人用回 409，試太多次回 429（`missed()`，按來源計）。隨機房號四位數，自選和連線接受四位或六位。`GET /api/rooms/房號/ws` 是 WebSocket。只接受同一網站的請求。

| 手機送出 | 意思 |
| --- | --- |
| `{t:'hello', key}` | 每次連線先送。`key` 是裝置密鑰，伺服器只存雜湊值 |
| `{t:'join', name, av}` | 加入做新的人 |
| `{t:'claim', who}` | 認回名單上離線的人 |
| `{t:'op', op}` | 一個動作，見下面 |
| `{t:'fx', k}` | 即時表情，`k` 是款式編號 |

| 伺服器送出 | 意思 |
| --- | --- |
| `{t:'room', me, on, room}` | 整個房間的最新狀態。`me` 是自己的編號，`on` 是在線的人 |
| `{t:'guest', on, people}` | 未加入，只看到名單（在線的人不寫名字），看不到帳目 |
| `{t:'ok', id}`、`{t:'no', id, msg}` | 動作成功或失敗 |
| `{t:'fx', k, by}` | 有人按了表情。只轉發，不存檔，按得太密就不理 |
| `{t:'gone'}`、`{t:'full'}` | 房間不存在或已過期、連線太多。`{t:'slow'}` 是未加入而試錯太多次 |

**動作**（`js/room-rules.js` 的 `apply`）：`tx` 記帳、`del` 刪指定紀錄、`restore` 復原某次刪除、`edit` 改名或頭像、`add` 代人加入、`rm` 移除（只接受 `boss()`）、`lr` 大話骰、`sp` 誰是臥底、`pk` 德州撲克（見 `docs/games/`）、`mj` 麻將座位和風位（`a` 是 `sit`、`up`、`opt`、`start`、`end`、`undo`、`fix`、`join`、`split`；`h` 是手機以為的第幾次改動，不符就不理，但 `sit`、`up`、`opt` 不看 `h`，因為幾個人會同時選位；記帳、刪除和復原之後，伺服器用 `MjRules.paid`／`sync` 由帳目重新計出那一局，所以手機不用另外送贏家；手機送出時附 `ago`（幾毫秒之前按的），離線補回的帳才會有正確時間；`start` 只有伺服器會抽。格式見 `js/mj-rules.js` 開頭）。賭枱：`buyin` 入座或加本金、`bank` 選莊、`rule` 面額和上限、`try` 試搖或直接開枱（`skip`）、`bet` 送出今局整份注、`roll` 開骰、`close` 收檔。

**離開** `leave`：自己按「離開房間」，規則和 `rm` 一樣，由 `js/net.js` 的 `bye()` 送出，未連線就記在 `lunarbox-bye`，之後補送。名單第一位（開房的人）離開後一定保留 `out:1`，所以回來仍然是第一位。

**移除** `rm`：有任何紀錄提到的人不會刪掉，只在 `room.people` 標記 `out:1`，所以舊帳和座位的編號仍然有效；沒有紀錄的人直接刪除。`members(room)` 是仍在房間的人，人數上限、頭像和選人都用它。用原名 `join` 會取消 `out`，接回同一編號。`boss()` 是名單上第一位在線的人，即開房的人，他離線就由下一位代理。伺服器同時刪去他的裝置密鑰，他的手機收到 `guest` 就回到加入頁。行大運記在 `bd.st.quit`（人員編號），由伺服器收回舖位並加一個版本；`seated(st)` 是仍然在玩的人，手機用 `bdGone(座位)` 跳過他。

**清空** `reset`：只接受名單第一位。清走 `tx`、`tb`、棋局、彩蛋和其他人，`wipe` 加一，讓被清走的手機知道原因；`next` 和 `bd.rev` 不會重設，所以舊動作不會算到新的人身上。

**不漏帳、不重複**：每個動作有隨機編號。手機先把動作存進 `localStorage['lunarbox-op:房號:編號']`，收到 `ok` 才刪除。重新連線時全部重送，伺服器記住最近 1,000 個編號，重複的不會再算。畫面用同一份規則，把未送出的動作先算進去，並標明「等待送出」。

**畫面怎樣接上**：舊畫面用「第幾個人」，房間用固定的人員編號。`net.js` 的 `withRoom()` 會在產生畫面時，暫時把房間資料換成舊格式，0 號永遠是自己，完成後換回。`page()` 選擇房間版或單機版，`action()` 選擇按鈕動作。

**刪除**：用 alarm，最後一次改動後 14 日清走。

## 編輯頁

`data/*.js` 一定要是純資料：`const 名稱 = 陣列或物件;`，不可以有函數或運算，否則編輯頁讀不到。其他見 [EDITOR.md](EDITOR.md)。
