# 程式結構

## 檔案

| 檔案                                                        | 內容                                                                                           |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `index.html`                                                | `<main id="app">`（先有招牌，畫面畫好就換走），按次序載入下面的檔案                                               |
| `data/places.js`                                            | 行大運 40 格的名稱、價錢、顏色區                                                               |
| `data/cards.js`                                             | 求籤、利是、全城大事、道具、馬名                                                               |
| `data/odds.js`                                              | 骰寶賠率                                                                                       |
| `data/money.js`                                             | 行大運的本金、起點、舖位和交通租金。改完用 `node tools/balance.js` 模擬 2 至 4 人的對局        |
| `data/eggs.js`                                              | 彩蛋的祝福範本                                                                                 |
| `data/words.js`                                             | 誰是臥底的詞語，伺服器也讀這個檔案                                                             |
| `js/pay-rules.js`                                           | 魚蝦蟹和骰寶賠付、`worst` 莊家最壞情況，手機和伺服器共用                                       |
| `js/core.js`                                                | `settle` 最少轉帳，並用 `data/odds.js` 建立賠付計算                                            |
| `js/art.js`、`js/icons.js`                                  | 全部 SVG 插圖                                                                                  |
| `js/zodiac.js`                                              | 十二生肖的圖案。`zpic(編號)` 取圖，旁邊一定要寫生肖的字。五隻沿用 `js/avatar.js` 的動物        |
| `js/state.js`                                               | 狀態 `S`、預設值 `FRESH()`、亂數 `R()`、跳脫 `E()`                                             |
| `data/lang.js`、`js/lang.js`                                | 粵語和國語的對照表、切換介面語言，見下面                                                       |
| `js/avatar.js`、`js/sound.js`、`js/intro.js`、`js/music.js` | 頭像、音效、開場介紹和語音、背景音樂和聲音設定                                                 |
| `js/dice.js`                                                | 立體骰子，用 SVG 投影畫出；`faceOn()` 把停定的骰子轉到正面，接上平面骰面                       |
| `js/table.js`                                               | 魚蝦蟹和賭大小的賭枱、擲骰大畫面                                                               |
| `js/board-rules.js`                                         | 行大運的規則和模擬對手                                                                         |
| `js/board-view.js`                                          | 行大運的地圖、彈出卡                                                                           |
| `js/egg-rules.js`                                           | 彩蛋規則：藏、找到、補位、誰可以看到什麼。純計算，手機和伺服器共用                             |
| `js/eggs.js`                                                | 彩蛋畫面：藏、預覽、打開、煙花、完場揭曉                                                       |
| `js/pages.js`                                               | 首頁、加入、麻將、結算、規則等畫面，表 `V`                                                     |
| `js/mj-rules.js`                                            | 麻將座位、抽莊、場風、連莊和連胡的規則，純計算，手機和伺服器共用                               |
| `js/mj.js`                                                  | 麻將座位、抽莊和風位的畫面                                                                     |
| `js/liar-rules.js`                                          | 大話骰的規則：叫數、開、劈、跳過，純計算，手機和伺服器共用                                     |
| `js/liar.js`                                                | 大話骰的畫面、按鈕，和測試模式的電腦對手                                                       |
| `js/spy-rules.js`                                           | 誰是臥底的規則：派詞、輪流講、投票、勝負，純計算，手機和伺服器共用                             |
| `js/spy.js`                                                 | 誰是臥底的畫面、按鈕，和測試模式的電腦對手                                                     |
| `js/poker-rules.js` | 德州撲克的規則：牌型、下注、邊池、派彩，純計算，手機和伺服器共用 |
| `js/poker.js` | 德州撲克的畫面、按鈕、牌型大小表，和測試模式的電腦對手 |
| `js/due-rules.js`、`js/due.js`                              | 全晚總結算的計算（手機和伺服器共用），以及結算頁和提醒                                         |
| `js/luck-rules.js`                                          | 今晚財神的計分，純計算，手機和伺服器共用                                                       |
| `js/now.js`                                                 | 首頁「正在玩」的提示。靠 `tb.*.at`、`mjAt`、`lr.at`、`sp.at` 和棋局的 `ck.ch` 分辨是否仍有人玩 |
| `js/luck.js`                                                | 今晚財神的排名頁、揭曉和圖                                                                     |
| `js/room-rules.js`                                          | 房間規則，純計算，手機和伺服器共用                                                             |
| `js/net.js`                                                 | 連線、離線等待、加入、分享，以及房間版的首頁、成員、麻將、結算                                 |
| `js/board-net.js`                                           | 行大運真人連線：座位轉換、同步、系統代行、開局前                                               |
| `js/idle.js` | 輪到自己但一直沒有動作的提醒，各遊戲共用：每次更新倒數時叫 `idleHint(k, left, all, sel)`，用法寫在檔案開頭 |
| `js/clock-rules.js`                                         | 回合計時的計算，手機和伺服器共用                                                               |
| `js/board-clock.js`                                         | 頂部的倒數、改時間、夠鐘代行                                                                   |
| `js/react-rules.js`、`js/react.js`                          | 即時表情：次數限制（手機和伺服器共用）、表情列和圖案                                           |
| `js/board-guide.js`                                         | 詳細規則、每格說明、獎池來源                                                                   |
| `js/vendor/qrcode.js`                                       | qrcode-generator 2.0.4，MIT 授權，原封不動                                                     |
| `data/notice.js`                                            | 使用須知                                                                                       |
| `data/festival.js`                                          | 年初一日期表、生肖、節日、搶埋單的文字和回禮                                                   |
| `server/worker.js`                                          | 房間伺服器                                                                                     |
| `wrangler.jsonc`、`.assetsignore`                           | Cloudflare 設定，以及不上傳的檔案                                                              |
| `js/actions.js`                                             | 按鈕動作表 `A`、輸入處理、機械人回合、啟動                                                     |
| `css/style.css`                                             | 全部樣式                                                                                       |
| `tests/`                                                    | Playwright 檢查，`tests/run.js` 是入口                                                         |
| `audio/`                                                    | 背景音樂 `bgm.mp3`（首頁）和 `bgm-*.mp3`（各遊戲），和開場介紹的粵語音檔（檔名是遊戲名加頁數） |
| `tools/bgm.py`                                              | 重新產生背景音樂。改旋律在檔案開頭                                                             |
| `tools/voice.py`                                            | 重錄粵語音檔：先合成幾次，再用語音辨識揀最準的一次                                             |
| `tools/bundle.py`                                           | 合成單一 HTML                                                                                  |

檔案是傳統 `<script>`，共用同一個全域範圍，**次序很重要**：`data` 先，`pages.js` 要在 `board-view.js` 之後，`net.js` 要在 `pages.js` 之後，`actions.js` 最後。

| `js/motion.js`、`css/motion.css` | 動畫，見下面 |
| `js/pwa.js`、`sw.js`、`manifest.webmanifest`、`icons/` | 加到主畫面、離線開啟、自動更新，見下面 |
| `fonts/` | 花字，只有用得着的字。加新字要重新產生並改檔名，見 `css/style.css` 開頭 |
| `tools/version.js` | 上線前算出 `version.json`，不放進 repo |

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

| 手機送出               | 意思                                             |
| ---------------------- | ------------------------------------------------ |
| `{t:'hello', key}`     | 每次連線先送。`key` 是裝置密鑰，伺服器只存雜湊值 |
| `{t:'join', name, av}` | 加入做新的人                                     |
| `{t:'claim', who}`     | 認回名單上離線的人                               |
| `{t:'op', op}`         | 一個動作，見下面                                 |
| `{t:'fx', k}`          | 即時表情，`k` 是款式編號                         |

| 伺服器送出                          | 意思                                                            |
| ----------------------------------- | --------------------------------------------------------------- |
| `{t:'room', me, on, room}`          | 整個房間的最新狀態。`me` 是自己的編號，`on` 是在線的人          |
| `{t:'guest', on, people}`           | 未加入，只看到名單（在線的人不寫名字），看不到帳目              |
| `{t:'ok', id}`、`{t:'no', id, msg}` | 動作成功或失敗                                                  |
| `{t:'fx', k, by}`                   | 有人按了表情。只轉發，不存檔，按得太密就不理                    |
| `{t:'gone'}`、`{t:'full'}`          | 房間不存在或已過期、連線太多。`{t:'slow'}` 是未加入而試錯太多次 |

**動作**（`js/room-rules.js` 的 `apply`）：`tx` 記帳、`del` 刪指定紀錄、`restore` 復原某次刪除、`edit` 改名或頭像、`add` 代人加入、`rm` 移除（只接受 `boss()`）、`lr` 大話骰（見下面）、`sp` 誰是臥底（見下面）、`mj` 麻將座位和風位（`a` 是 `sit`、`up`、`opt`、`start`、`end`、`undo`、`fix`、`join`、`split`；`h` 是手機以為的第幾次改動，不符就不理，但 `sit`、`up`、`opt` 不看 `h`，因為幾個人會同時選位；記帳、刪除和復原之後，伺服器用 `MjRules.paid`／`sync` 由帳目重新計出那一局，所以手機不用另外送贏家；手機送出時附 `ago`（幾毫秒之前按的），離線補回的帳才會有正確時間；`start` 只有伺服器會抽。格式見 `js/mj-rules.js` 開頭）。賭枱：`buyin` 入座或加本金、`bank` 選莊、`rule` 面額和上限、`try` 試搖或直接開枱（`skip`）、`bet` 送出今局整份注、`roll` 開骰、`close` 收檔。

**離開** `leave`：自己按「離開房間」，規則和 `rm` 一樣，由 `js/net.js` 的 `bye()` 送出，未連線就記在 `lunarbox-bye`，之後補送。名單第一位（開房的人）離開後一定保留 `out:1`，所以回來仍然是第一位。

**移除** `rm`：有任何紀錄提到的人不會刪掉，只在 `room.people` 標記 `out:1`，所以舊帳和座位的編號仍然有效；沒有紀錄的人直接刪除。`members(room)` 是仍在房間的人，人數上限、頭像和選人都用它。用原名 `join` 會取消 `out`，接回同一編號。`boss()` 是名單上第一位在線的人，即開房的人，他離線就由下一位代理。伺服器同時刪去他的裝置密鑰，他的手機收到 `guest` 就回到加入頁。行大運記在 `bd.st.quit`（人員編號），由伺服器收回舖位並加一個版本；`seated(st)` 是仍然在玩的人，手機用 `bdGone(座位)` 跳過他。

**清空** `reset`：只接受名單第一位。清走 `tx`、`tb`、棋局、彩蛋和其他人，`wipe` 加一，讓被清走的手機知道原因；`next` 和 `bd.rev` 不會重設，所以舊動作不會算到新的人身上。

**賭枱** `room.tb`：`buy`、`chips` 按人員編號記錄；`fish`、`dice` 各有局數 `n`、今局的注 `b`、上一局結果 `last{n,r,w,b,bank}`。`bet` 和 `roll` 要帶局數，局數不對就不算，所以重複按或重送不會多扣錢。兩個遊戲的風險一起計，莊家一定賠得起。`roll` 只有伺服器會擲骰（`ctx.dice`），手機的預先計算會跳過它。

**試搖**：`open` 記住哪個莊家已開枱，和現任莊家不同就不接受 `bet`，所以換莊後會自動重新關枱。`demo{i,n,by,r}` 是最近一次試搖，`i` 每次加一，手機見到新的 `i` 就播放。試搖和真正開骰是兩次獨立的擲骰，真正的結果到 `roll` 才產生，所以試搖不會洩漏下一局。

**賠率**：伺服器把 `data/odds.js` 當文字讀入（`wrangler.jsonc` 的 `rules`），用 `edit/source.js` 解析，所以改賠率只需要改一個檔案。

**不漏帳、不重複**：每個動作有隨機編號。手機先把動作存進 `localStorage['lunarbox-op:房號:編號']`，收到 `ok` 才刪除。重新連線時全部重送，伺服器記住最近 1,000 個編號，重複的不會再算。畫面用同一份規則，把未送出的動作先算進去，並標明「等待送出」。

**畫面怎樣接上**：舊畫面用「第幾個人」，房間用固定的人員編號。`net.js` 的 `withRoom()` 會在產生畫面時，暫時把房間資料換成舊格式，0 號永遠是自己，完成後換回。`page()` 選擇房間版或單機版，`action()` 選擇按鈕動作。

**刪除**：用 alarm，最後一次改動後 14 日清走。

## 大話骰（`js/liar-rules.js`、`js/liar.js`）

- `room.lr` 是大家都看得到的：入座次序、輪到誰、全部叫法、每人輸了幾次，格式見 `js/liar-rules.js` 開頭。
- **未開盅的骰絕不可以放進 `room`**，因為 `room` 會整個廣播。伺服器放在 `doc.liar = {n, h: {人: 五粒}}`，每個 `room` 訊息只附上收件人自己的 `hand = {n, d}`。開盅時才把全部骰放進 `room.lr.last.h`。`tests/rooms-liar.js` 會檢查每部手機收到的全部訊息。
- 動作是 `{k:'lr', a}`，`a` 是 `sit`、`up`、`go`、`call`（附 `q` 數目、`f` 點數、`z` 齋）、`open`、`cut`（劈）、`late`（夠鐘代行）、`zero`、`ok`（信）、`wait`（改等候秒數，附 `w`）、`limit`（改回合秒數，附 `s`）。每個動作附 `t`（手機以為的步數），不符就退回，所以幾個人同時按只算第一個，斷線後重送也不會算錯。
- 叫完的等候：`lr.w` 是秒數，`lr.ok` 是說了「信」的人，`LiarRules.undecided()` 回傳還要等誰（不計叫的人、下一位和離線的人）。伺服器用 `lr.at` 計時，沒有另外的計時器：時間未到就退回下一位的 `call`。`ok` 和 `wait` 不加 `t`，因為幾個人會同時按。手機由收到那一刻起自己倒數，不用對時。
- 回合倒數：伺服器沒有計時器，由手機報 `late`，伺服器用 `LiarRules.due()` 核對，未到就不理。手機用 `NET.skew` 換算伺服器時間。秒數由 `liTick` 直接改文字，外圈用 CSS，不會重畫。
- 圍枱的位置在 `js/liar.js` 的 `LSEAT`，大小用 `.lfe` 的 `--c --v --h --d` 調。重畫時動畫用負數延遲接着播，所以重畫不會由頭來過。等候條只用 CSS 縮短，不會每秒重畫。
- 叫數讀音在 `audio/calls/`：`12.mp3` 是「十二個一」至「十二個六」，每 2 秒一格，整句錄，`0.mp3` 是齋、開、劈，由 `tools/voice.py calls` 產生。`liSpeak` 只下載接着用得着的幾個數目。上一句未讀完，下一句會等它。
- 玩大話骰時，背景音樂一直保持細聲（`js/music.js` 的 `duck`），不會每叫一次就忽大忽小。
- 搖骰、開盅、跳過只有伺服器會做（`c.rnd`、`c.sec`）；手機只預先計算入座和叫數。
- 測試模式存在 `S.liar = {lr, sec}`，規則一樣。電腦對手 `liBot()` 只看自己的五粒。
- 糖果盒的格數是 `js/icons.js` 的 `CELLS`。加一格要改它、在 `BOX` 加一項，並在 `css/motion.css` 加一段延遲。

## 誰是臥底（`js/spy-rules.js`、`js/spy.js`）

- 描述用口講，手機只負責派詞、提示輪到誰、投票和點票。`room.sp` 是大家都看得到的，格式見 `js/spy-rules.js` 開頭。
- **詞語、誰是臥底、未公布的票絕不可以放進 `room`。** 伺服器放在 `doc.spy`，每個 `room` 訊息只附上收件人自己的 `card = {n, w: 自己的詞, v: 自己投了誰}`。投票期間 `room.sp.did` 只寫誰投了。出局時才公布那個人的身份，分了勝負才公布兩個詞。`tests/rooms-spy.js` 會檢查每部手機收到的全部訊息。
- 手機不知道自己是不是臥底，畫面也不可以提示。
- 動作是 `{k:'sp', a}`，`a` 是 `sit`、`up`、`go`（派詞）、`said`（講完）、`skip`、`vote`（附 `who`）、`close`（不等了，點票）、`on`（去下一輪）、`zero`。每個動作附 `t`，不符就退回。投票不會改 `t`，所以幾個人可以同時投。
- 派詞、點票、轉階段只有伺服器會做。伺服器啟動時讀 `data/words.js`，所以改詞庫要重新部署才生效（commit 到 `main` 會自動部署）。`doc.spy.used` 記住用過的詞，全部用完才重複。
- 詞語在畫面上要包在 `data-raw` 內，國語介面才不會換字：換了字，兩邊看到的詞就可能不同。
- 測試模式存在 `S.spy = {sp, sec, said}`，人的編號由 1 起。電腦用 `SYBOT` 的形容句，投票只看自己的詞和大家講過的話。

## 德州撲克（`js/poker-rules.js`、`js/poker.js`）

- `room.pk` 是大家都看得到的，格式見 `js/poker-rules.js` 開頭。牌是 0 至 51：`c >> 2` 是點數（0 是 2，12 是 A），`c & 3` 是花色。
- **底牌、牌堆和未開的公共牌絕不可以放進 `room`。** 伺服器放在 `doc.poker = {n, h: {人: 兩張}, d: 牌堆}`，每個 `room` 訊息只附上收件人自己的 `hole = {n, d}`。比牌時才把未棄牌的人的底牌放進 `room.pk.last.h`。`tests/rooms-poker.js` 會檢查每部手機收到的全部訊息。
- 動作是 `{k:'pk', a}`，`a` 是 `sit`（附 `v` 本金，沒有 `v` 就用原來的籌碼）、`up`、`rest`（附 `on`）、`blind`（附 `v` 小盲）、`limit`（附 `s`）、`close`（收枱）、`go`（派牌）、`fold`、`call`（過牌或跟注）、`raise`（附 `v`，加注之後這一輪的總數）、`late`（夠鐘代行）。行動要附 `t`，不符就退回。
- 錢：`buy` 是總共帶入，`chips` 是手上，`put` 是這一鋪已放入底池。`PokerRules.nets()` 是 `chips + put - buy`，總和永遠是零。離開的人仍留在 `buy` 和 `chips`。
- 派牌和行動只有伺服器會做；手機只預先計算入座和設定。夠鐘的做法和大話骰一樣，由手機報、伺服器用 `PokerRules.due()` 核對。
- 測試模式存在 `S.poker = {pk, sec}`。電腦對手 `pkBot()` 隨機補完餘下的牌來估勝算，不會看別人的底牌。
- 枱的大小用 `.pkt` 的 `--h`（座位行高）、`--b`（公共牌行高）調，牌用 `.pcd` 的 `--w`。

## 行大運真人連線（`js/board-net.js`）

- 局勢在 `room.bd = {rev, by, st}`。`st` 就是 `S.board`，加上 `ids`（座位的人員編號，整盤不變）和 `z`（第一個座位，用來計算一輪）。
- 規則只有一份（`js/board-rules.js`），由輪到的手機計算。手機送 `{t:'bd', base, st}`，`base` 等於目前 `rev` 才接受，回覆 `bdok`，並向其他人廣播 `{t:'bd', bd}`。不相等就回覆 `bdno` 和最新局勢，手機換上最新局勢；鬥快的動作（搶埋單、出價）會再試一次。
- **擲骰由伺服器產生**：`turn()` 和 `game()` 在房間裡會先叫 `bdRoll()`，同步好自己的局勢，再送 `{t:'bdr', base}`。伺服器按局勢（`roll`、`cas`、`race`）用 `RoomRules.boardRoll()` 擲，記在 `doc.roll = {rev, v}`（不廣播），回覆 `{t:'bdr', base, v}`。同一個 `rev` 只擲一次；擲了之後，由這個 `rev` 送來的新局勢一定要用 `v`（`usedRoll()`），否則回覆 `bdno`，只有結束整盤除外。所以搶快、斷線和重新整理都不會重擲。
- 抽卡、道具、拍賣舖位、搶埋單金額、搶獎池仍由輪到的手機用 `R()` 抽。`decks` 只記住剩下哪些，不是次序。
- 伺服器不會重新計算行大運的規則，只檢查身份、名單、大小和骰子。這裡的錢是虛擬的，所以可以接受；涉及記帳的賭枱由伺服器計算。
- 每部手機用 `bdTurn()` 把座位轉成「0 號是自己」，所以規則和畫面的程式不用改。送出前轉回來。加新的欄位時，如果內容是座位編號或按座位排的陣列，要加進 `bdTurn()`。
- `S.names`、`S.av`、`S.board` 在棋盤頁會換成房間的，離開時換回（`bdSwap()`、`bdOff()`）。
- 擲骰先算好整個結果並送出，再播動畫（`turn()`、`walk()`、`play()`），所以動畫中途斷線不會停在一半。`mv` 記錄這次擲骰，其他手機見到新的 `mv.k` 就播同一段動畫。
- **計時**：伺服器在 `doc.ck` 記住這個回合用了多少時間（`ClockRules.step()`），每次傳局勢都附上 `time:{ck, now}`，手機用 `shift()` 換成自己的時鐘再倒數。伺服器沒有計時器，全部玩家離線就停。
- 夠鐘由在線的手機代行（`clockTick()`、`bdAuto()`），按座位錯開半秒，版本號保證只會代行一次。代行的訊息有 `auto:1`，如果那人在線而時間未到，伺服器會退回。
- 大家看完才繼續：`st.seen = { k, rd }`，`k` 是哪一步（`ClockRules.keyOf`），`rd[i]` 是 `ids[i]` 看完沒有。`k` 不是現在這一步就當沒有。每部手機由 `seeTick` 自動回報，伺服器用 `ClockRules.unseen` 拒絕提早跳過。只有 `seen` 變了的局勢不會重畫。
- 時限是 `st.sec`（0 是不限時），`st.more` 變了就加時，`st.hold` 是暫停。拍賣、搶埋單等不計回合時間，各有自己的時限，見 `SHARED`、`LAST`。
- `st.at = {k, p, c}` 是最近一次停格：編號、人員、格號。伺服器見到 `k` 變大，就用 `EggRules.step()` 找彩蛋，找到就寫入 `st.egg`。

**彩蛋的私隱**：伺服器的 `doc.eggs = {pool, hunt}` 不放在 `room` 裡，所以不會廣播。`pool` 是為下一盤藏的，`hunt` 是這一盤的。每個 `room`、`bd`、`bdok` 訊息附上 `eggs`，按收件人計算：`mine` 自己藏的、`n` 每人藏了幾個、`open` 已揭開的（完場是全部）、`all` 這一盤總數。手機送 `{t:'egg', egg}` 新增或修改，`{t:'egg', drop:編號}` 刪除，要在線才可以。

- 別人送來的文字會先經過 `clean()`，去掉 HTML 符號。

## 行大運的地圖和提示

- `js/board-cam.js`：鏡頭、手勢和行走。`zoom` 是現在的看法，`pref` 是玩家自己選的，`cam0` 是玩家拖到的位置。改鏡頭只用 `camHome()`、`camReset()`，不要在別人行動時改 `zoom`，否則畫面會突然跳。
- 手勢的監聽放在 `document`，由 `#app` 接管手指（`setPointerCapture`），因為 `draw()` 會換走整張地圖。`.cam.free` 時才擋住瀏覽器捲動。
- `js/board-money.js`：規則用 `inc()` 把收錢的事記在 `B.inc`（有遞增編號 `n`，`i`、`j` 是座位），每部手機自己記住顯示到第幾件。
- 大地圖：多出的格在 `data/places.js` 的 `MORE`，編號由 40 起。`mapSet(big)` 會改 `C` 的長度，所以 `C[c]` 照用。編號不等於走路的次序，前進、後退一定要用 `stepOf(c, n)`，比較先後用 `AT[c]`，不可以寫 `(c + n) % N`。局面用 `S.board.big` 記住是哪張地圖（0 標準、1 大、2 特大）。
- 特大地圖：再多出的格在 `EXTRA`，編號由 48 起。電腦上打橫：`mapTurn()` 設定 `wideMap`，`edge()` 把整圈轉一個角，寬和高一律用 `mapW()`、`mapH()`，不可以寫死 1020。手機上地圖比畫面高，`camSee()` 在行完後捲到停下的格。地圖格數改了，要同時改 `EggRules.SIZES`（伺服器讀不到 `data/places.js`），`tests/bigmap.js` 會檢查。
- 格子版面規則寫在 `js/board-view.js` 的 `place()` 前面和 `css/style.css` 的「格子版面規則」。改了格子內容，要跑 `npm test -- phone`。
- `tests/contrast.js`：量度文字和底色的對比度，可以在其他測試用。
- `js/board-item.js`：道具的說明、用之前的確認和用完的提示。規則用 `itLog()` 記在 `B.its`，做法和 `B.inc` 一樣。加道具一律用 `itGet()`。`B.bby` 是放掘路牌的人。
- 彈出的通知一律用 `noteAdd()` 加入（`js/board-item.js`），會排隊、避開骰子和按鈕，有視窗打開時不顯示。不要自己把通知放上畫面。地圖的移動在 `.pan`，縮放在 `#wd`。
- 加新道具：在 `IT` 最後加一行（編號會存在棋局內，不可以改次序），再加 `js/board-item.js` 的 `IAUTO`、`ISHORT`、`IKIND`、`itText()`，和 `js/board-rules.js` 的效果、`itNo()`（用不到的原因）、`botItem()`（電腦對手和 `tools/balance.js` 共用）。對人用的要先問 `warded()`。
- 道具的狀態：`B.fast`、`B.twice` 只影響這次擲骰；`B.slow[座位]` 是塞車；`B.shut[格]` 是圍板還剩幾多個回合；`B.goods` 是花市今次擺的款；`B.tea` 令計時知道奶茶那次是新的擲骰。新加按座位排的陣列，要放進 `js/board-net.js` 的 `ROT`。
- `js/board-throw.js`：按住蓄力，賭枱也共用，按鈕加 class `thw` 就可以。賭枱的力度放在 `last.pw` 和 `demo.pw`。力度 `pw` 放在 `mv`，所以其他手機播同一段動畫。
- 求籤和利是的效果：說明在 `data/cards.js` 開頭，規則在 `cardDo()`（錢和道具）和 `cardGo()`（要去另一格）。涉及其他人、要揀或要抽的，`cardLog()` 比較抽卡前後，用道具的提示告訴全部手機。加新效果，要同時加 `js/board-guide.js` 的 `cardAmt()` 和 `edit/edit.js` 的 `EFF`。
- `B.hot` 是熱門打卡位的三格，`B.trap` 是蕉皮 `{c 格, i 放的人}`。終局獎池用 `showOrder()` 排名、`potCut()` 計每人分多少，比例在 `FINAL` 的 `share`。
- 生肖的數值在 `ZV`，說明在 `data/festival.js`。改完用 `node tools/balance.js zoo 4000 15,25 2,4,6 [big 或 max]` 看每個生肖的勝率、獎池大小和搶完換第一的比率。
- `js/board-guide.js`：規則的文字。金額一律讀 `MONEY`、`RENT`、`RIDE`、`RULE`、`FINAL`、`C`，不要寫死；加了新的格類型，要在 `ABOUT` 加說明（`tests/guide.js` 會檢查）。
- 獎池：`pay()` 沒有收款人就放入獎池，第四個參數是原因，記在 `B.potL`，寫在規則的「獎池」。
- 對話框用 `sheet(h, name, 1)`，別人行動時就不會被關上。
- 規則的排版：清單用 `rl()`，長句用 `ph()` 按標點換行，數字用 `tags()`。終局：`data/final.js` 的 `FINAL` 由 100 起編號（`FN`），所以 `NEWS` 可以在最後加新的；舊局的編號由 `newsId()` 轉換，讀大事一律用 `NW()` 和 `evt()`。`fin()` 回傳現在的租金、起點和起樓上限。`B.bn` 是今回合起了幾層，`B.sale` 是看完大事後要拍賣的格。`short` 是 0 的終局大事在短終局不會出現。
- 逆轉：`lagging()` 是現時總資產排在後面的一半人；`B.low` 是「撐小店」那一輪開始時的名單（每個座位 0 或 1），轉座位時要跟着轉。改了大事、卡或終局的金額，用 `node tools/balance.js 1000 <輪數> 4 [big]` 看：中途領先者贏要比平均（25%）高但不超過四成，中途尾名贏 15 輪接近兩成，尾三輪領先者贏約六成或以下，有人破產的比率不可以增加。

## 全晚總結算（`js/due-rules.js`、`js/due.js`）

- 未付 = 每個遊戲現在的淨輸贏 + `room.due.adj`。標記已付只改 `adj.p`，不改遊戲的帳；全部付清時，每個遊戲的 `adj` 設為現在輸贏的負數，所以之後由零計起，遊戲不用做任何事。
- 加新的計錢遊戲：在 `SRC` 加一項 `{ k, n, opt, net(room), at(room) }`。`net` 回傳 `{人員編號: 淨輸贏}`，總和一定要是零，包括已離開的人。頁面、提醒和配對會自動加上。
- 遊戲清走自己的紀錄或籌碼（例如 `close`）**之前**，一定要叫 `DueRules.carry(room, k)`，否則未付的錢會消失。結清時不用理。
- 麻雀「開新的一場」是 `del` 加 `all: 1`：清走的帳標 `xc`，`restore` 時會扣回，不會計兩次。
- 動作 `due`：`a` 是 `pay`（`L` 一筆 `[付錢, 收錢, 數目]`）、`all`（`L` 全部）、`undo`（`p` 是那一筆的 `id`）、`skip`（`g` 遊戲、`v`）。`L` 要和伺服器現在的 `plan()` 一樣，兩部手機同時按只計一次。
- `plan`（餘下誰付誰）存在 `room.due`，和現在的數目對得上才用，否則重新計。清空房間會刪除 `room.due`。
- 測試模式用 `soloDue()` 由 `S` 砌出格式一樣的資料，已付的存在 `S.due`。

## 今晚財神（`js/luck-rules.js`、`js/luck.js`）

- 紀錄在 `room.lk`：`fish`、`dice` 是每人累計輸贏（在 `roll` 記），`buy` 是已收檔的本金（在 `close` 記），`bd` 是每盤行大運的總資產，`show` 是最近一次揭曉。分數不存，每次由 `games()`、`total()` 計出來。
- 行大運完場時，手機在 `bdOut()` 附上 `st.fw`（每個座位的總資產）。伺服器見到階段變成 `over` 就記一次，並在 `bd`、`bdok` 附上 `lk`。總資產由手機計算，和行大運其他數目一樣，伺服器只檢查格式。
- 動作：`crown` 揭曉、`luck0` 由零開始（只接受 `boss()`）。清空房間要一併刪除 `room.lk`。
- 圖用 canvas 畫，再轉成 `data:` 圖片，因為 WeChat 內置瀏覽器不能下載，也未必認得 `blob:`。不可以加入房號、網址、銀碼或麻將。
- 測試模式用同一套計分：`lkRoom()` 在房間裡是 `NET.room`，否則由 `S.lk`（只存在這部手機）或者 `DEMO()` 砌出格式一樣的資料。圖在 `!inRoom()` 時一定要有測試標示。
- 加新的遊戲：在 `games()` 加一項，再在 `LGAME` 加名稱。

## 即時表情

- `#rx` 在 `#app` 外面，`draw()` 不會換走它，所以動畫不會重來。`rx.sync()` 在每次重畫後決定顯示與否。
- 手機：固定在最底，`html.rxon` 的 `--rx` 是它的高度。新加黏在底部的東西，`bottom` 要加上 `var(--rx)`；計算可用的畫面底部用 `viewEnd()`，不要用 `innerHeight`。
- 電腦：`rxSlot()` 在標題下面留空位 `.rxs`，`#rx` 對準它。
- 加一款表情：加在 `RX` 最後（次序就是編號），並改 `js/react-rules.js` 的 `KINDS`。

## 介面語言

- 程式和資料只寫粵語。選「國語」時，`js/lang.js` 用 `MutationObserver` 在重畫之後、顯示之前，按 `data/lang.js` 換掉文字和 `aria-label`、`placeholder`、`title`。`S`、房間和棋局的資料不變，所以同一間房可以混用兩種語言。
- **加新的粵語文字**：照常寫，再在 `data/lang.js` 加「粵語: '國語'」。句子中間有 `${…}` 或標籤，就分成前後兩段。`npm test -- lang` 會讀出 `js/` 和 `data/` 的全部文字，列出漏掉的。`data/updates.js` 新的一項也要加。
- 一至兩個字的對照，前後有其他中文字就不換（「你」和名稱除外）。玩家的名字、自己寫的祝福、格子和道具名稱不換。
- 沒有對照的資料（例如在編輯頁改過的卡片）整句顯示原文。
- 不經畫面的文字，例如放進輸入欄的範本，要自己用 `Lang.t()`。開場介紹的國語版用每頁第三項，不用對照表。

## 動畫

`js/motion.js` 用 `MutationObserver` 留意 `draw()` 換掉 `#app` 的內容，再比較前後畫面。`draw()` 和按鈕動作不用理會動畫。

- 換了頁：`#app` 加 `data-go="in"` 或 `"back"`。
- 同一頁：新出現的東西加 `m-in`、`m-pop` 或 `m-row`，數字變了加 `m-num`，只是跳一下。不要在數字旁邊再彈出東西，會蓋住文字。要讓新的東西會動，在 `parts()` 或 `ZONE` 加一行。
- 其他檔案想在每次重畫後做事，用 `afterDraw.push(函數)`。
- 糖果盒開蓋：圖是 `js/icons.js` 的 `LID`，和 `BOX` 同一個 viewBox。`#lid` 在 `#app` 外面，`lid()` 決定播不播，`lidPlace()` 每格對準圓盤。用 `sessionStorage` 記住已播。改全長時，`OPEN` 和 `lid-off`、`lid-spin`、`lid-flip` 三款要一樣。款式記在 `localStorage`，不和上一次相同。設定了 `lunarbox-nointro` 就不播，所以其他測試不會見到。
- 行大運棋盤、骰子和彩蛋有自己的動畫，不在這裡。
- 擲骰、搖盅各有三款，由 `js/dice.js` 的 `castOf(種類, 第幾次)` 決定。「第幾次」要用全房間一樣、每次剛好加一的編號（行大運 `mv.k`、賭枱 `castNo()`、大話骰 `lr.n`），才會同款和不重複。新款式只可以改路線，時間要跟 `throwPlan`，聲音才對得上。

## 加到主畫面和更新

- **版本**：`wrangler.jsonc` 的 `build` 在上線前執行 `tools/version.js`，按遊戲檔案內容寫出 `version.json`。只改文件或編輯頁，版本不變。`npm test` 的網站沒有這個檔案時，更新和離線功能不會啟動。
- **版本號和最新內容**：內容在 `data/updates.js`，版本號是 `1.` 加上項目數量。更新時間是 `version.json` 的 `at`，即最後一次改遊戲檔案的 commit 時間。`js/pwa.js` 在首頁底部加 `#ver`，以前玩過的人更新後第一次打開首頁會見到 `#wnew`，只提示一次。
- **檢查更新**：`js/pwa.js` 在回到畫面、換頁和每十分鐘比較一次版本，最多每分鐘一次。在 `CALM_PAGES` 就自動重新載入，其他頁只提示。這部分不靠 service worker，所以 iPhone 的 WeChat 也有。
- **離線**：`sw.js` 有網絡就一定用網站上的檔案；沒有網絡，或者五秒都打不開，才用留低的一套，而且整套用同一個版本。檔案清單由 `index.html` 讀出來，加新檔案不用改。
- `sw.js` 不處理 `/edit`、`edit/`、`?preview` 的 iframe 和 `/api/`。
- 要停用離線功能：把 `sw.js` 換成只在 `activate` 時刪除全部 cache 並 `registration.unregister()` 的版本。不要直接刪除檔案。

## 編輯頁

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
