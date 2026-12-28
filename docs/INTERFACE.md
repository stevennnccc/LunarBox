# 介面：語言、動畫、表情、離線和更新

改這幾樣之前才需要讀。

## 介面語言

- 程式和資料只寫粵語。選「國語」時，`js/lang.js` 用 `MutationObserver` 在重畫之後、顯示之前，按 `data/lang.js` 換掉文字和 `aria-label`、`placeholder`、`title`。`S`、房間和棋局的資料不變，所以同一間房可以混用兩種語言。
- **加新的粵語文字**：照常寫，再在 `data/lang.js` 加「粵語: '國語'」。句子中間有 `${…}` 或標籤，就分成前後兩段。`npm test -- lang` 會讀出 `js/` 和 `data/` 的全部文字，列出漏掉的。`data/updates.js` 新的一項也要加。
- 一至兩個字的對照，前後有其他中文字就不換（「你」和名稱除外）。玩家的名字、自己寫的祝福、格子和道具名稱不換。
- 沒有對照的資料（例如在編輯頁改過的卡片）整句顯示原文。
- 不經畫面的文字，例如放進輸入欄的範本，要自己用 `Lang.t()`。開場介紹的國語版文字用每頁第三項，不用對照表；介紹和大話骰叫數語音在國語介面會改播 `audio/cmn/`。

## 動畫

`js/motion.js` 用 `MutationObserver` 留意 `draw()` 換掉 `#app` 的內容，再比較前後畫面。`draw()` 和按鈕動作不用理會動畫。

- 換了頁：`#app` 加 `data-go="in"` 或 `"back"`。
- 同一頁：新出現的東西加 `m-in`、`m-pop` 或 `m-row`，數字變了加 `m-num`，只是跳一下。不要在數字旁邊再彈出東西，會蓋住文字。要讓新的東西會動，在 `parts()` 或 `ZONE` 加一行。
- 其他檔案想在每次重畫後做事，用 `afterDraw.push(函數)`。
- 糖果盒開蓋：圖是 `js/icons.js` 的 `LID`，和 `BOX` 同一個 viewBox。`#lid` 在 `#app` 外面，`lid()` 決定播不播，`lidPlace()` 每格對準圓盤。用 `sessionStorage` 記住已播。改全長時，`OPEN` 和 `lid-off`、`lid-spin`、`lid-flip` 三款要一樣。款式記在 `localStorage`，不和上一次相同。設定了 `lunarbox-nointro` 就不播，所以其他測試不會見到。
- 行大運棋盤、骰子和彩蛋有自己的動畫，不在這裡。
- 擲骰、搖盅各有三款，由 `js/dice.js` 的 `castOf(種類, 第幾次)` 決定。「第幾次」要用全房間一樣、每次剛好加一的編號（行大運 `mv.k`、賭枱 `castNo()`、大話骰 `lr.n`），才會同款和不重複。新款式只可以改路線，時間要跟 `throwPlan`，聲音才對得上。

## 即時表情

- `#rx` 在 `#app` 外面，`draw()` 不會換走它，所以動畫不會重來。`rx.sync()` 在每次重畫後決定顯示與否。
- 手機：固定在最底，`html.rxon` 的 `--rx` 是它的高度。新加黏在底部的東西，`bottom` 要加上 `var(--rx)`；計算可用的畫面底部用 `viewEnd()`，不要用 `innerHeight`。
- 電腦：`rxSlot()` 在標題下面留空位 `.rxs`，`#rx` 對準它。
- 加一款表情：加在 `RX` 最後（次序就是編號），並改 `js/react-rules.js` 的 `KINDS`。

## 加到主畫面和更新

- **版本**：`wrangler.jsonc` 的 `build` 在上線前執行 `tools/version.js`，按遊戲檔案內容寫出 `version.json`。只改文件或編輯頁，版本不變。`npm test` 的網站沒有這個檔案時，更新和離線功能不會啟動。
- **版本號和最新內容**：內容在 `data/updates.js`，版本號是 `1.` 加上項目數量。更新時間是 `version.json` 的 `at`，即最後一次改遊戲檔案的 commit 時間。`js/pwa.js` 在首頁底部加 `#ver`，以前玩過的人更新後第一次打開首頁會見到 `#wnew`，只提示一次。
- **檢查更新**：`js/pwa.js` 在回到畫面、換頁和每十分鐘比較一次版本，最多每分鐘一次。在 `CALM_PAGES` 就自動重新載入，其他頁只提示。這部分不靠 service worker，所以 iPhone 的 WeChat 也有。
- **離線**：`sw.js` 有網絡就一定用網站上的檔案；沒有網絡，或者五秒都打不開，才用留低的一套，而且整套用同一個版本。檔案清單由 `index.html` 讀出來，加新檔案不用改。
- `sw.js` 不處理 `/edit`、`edit/`、`?preview` 的 iframe 和 `/api/`。
- 要停用離線功能：把 `sw.js` 換成只在 `activate` 時刪除全部 cache 並 `registration.unregister()` 的版本。不要直接刪除檔案。
