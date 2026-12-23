# 程式結構

## 檔案

| 檔案 | 內容 |
| --- | --- |
| `index.html` | 只有一個 `<main id="app">`，按次序載入下面的檔案 |
| `data/places.js` | 行大運 40 格的名稱、價錢、顏色區 |
| `data/cards.js` | 求籤、利是、全城大事、道具、馬名 |
| `data/odds.js` | 骰寶賠率 |
| `data/eggs.js` | 預設彩蛋 |
| `js/core.js` | 純計算：`settle` 最少轉帳、`dicePay`、`fishPay`、`worst` 莊家最壞情況 |
| `js/art.js`、`js/icons.js` | 全部 SVG 插圖 |
| `js/state.js` | 狀態 `S`、預設值 `FRESH()`、亂數 `R()`、跳脫 `E()` |
| `js/avatar.js`、`js/sound.js`、`js/intro.js` | 頭像、音效、開場介紹和語音 |
| `js/dice.js` | 立體骰子，用 SVG 投影畫出 |
| `js/table.js` | 魚蝦蟹和賭大小的賭枱、擲骰大畫面 |
| `js/board-rules.js` | 行大運的規則和模擬對手 |
| `js/board-view.js` | 行大運的地圖、彈出卡、彩蛋 |
| `js/pages.js` | 首頁、加入、麻將、結算、規則等畫面，表 `V` |
| `js/actions.js` | 按鈕動作表 `A`、輸入處理、機械人回合、啟動 |
| `css/style.css` | 全部樣式 |
| `tests/` | Playwright 檢查，`tests/run.js` 是入口 |
| `tools/bundle.py` | 合成單一 HTML |

檔案是傳統 `<script>`，共用同一個全域範圍，**次序很重要**：`data` 先，`pages.js` 要在 `board-view.js` 之後，`actions.js` 最後。

## 運作方式

1. 網址的 hash 是頁面，例如 `#mahjong`。`cur()` 讀出目前頁面。
2. `draw()` 用 `V[頁面]()` 產生整頁 HTML，放進 `#app`，再呼叫 `keep()` 存檔、`cue()` 播音效、`bots()` 安排模擬對手。
3. 按鈕寫 `data-a="動作"`，點擊時執行 `A[動作](dataset)`，然後重畫。動作回傳真值就不重畫。
4. 玩家輸入的文字放進 HTML 前一定要經過 `E()`。

## 狀態 `S`

存在 `localStorage['lunarbox-proto-1']`。主要欄位：

- `names[]`、`av[]`：名字和頭像編號，次序就是玩家編號，0 是自己。
- `tx[]`：麻將紀錄 `{f:[付錢的人], t:收錢的人, v:金額, at:時間}`。
- `buy[]`、`chips[]`、`bank`、`den[]`、`cap`：本金、現有籌碼、莊家、面額、上限。
- `fish`、`dice`：下注 `b`、對手下注 `o`、結果 `r`。
- `eggs[]`：彩蛋 `{n:地點, w:祝福}`。
- `seen{}`、`say`、`voice`、`mute`：看過的介紹、自動讀、聲音、靜音。
- `board`：行大運。`ph` 是階段，例如 `pick`、`roll`、`buy`、`land`、`auc`、`news`、`cas`、`race`、`over`；`pos[]` 位置；`cash[]` 現金；`own{格:[主人, 樓層 0–4, 按揭]}`；`turn`、`round`、`max`；`fx` 今輪大事。

改了格式要寫轉換，在 `actions.js` 的 `start()`。`board.v` 不是 3 就會重開一局。

## 第 2 步要注意

- 規則函數直接讀寫全域 `S`，未和畫面完全分開。做多人版時，要把 `core.js` 和 `board-rules.js` 改成「輸入狀態和動作，輸出新狀態」。
- 骰子結果要由一個可信的地方產生，不可以由每部手機自己決定。
- 模擬對手的部分（`bots`、`others`、拍賣和交易的 AI）要換成真人。
