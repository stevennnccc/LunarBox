# 給接手的 AI

你不需要之前的對話紀錄。先讀這頁，之後只讀跟這次工作有關的，不用全部讀：

| 要做什麼 | 讀 |
| --- | --- |
| 改某一個遊戲、總結算或今晚財神 | `docs/games/` 內那一頁，要求和程式都在裡面 |
| 改首頁、房間、共通的東西，或者加新遊戲 | `docs/SPEC.md`、`docs/ARCHITECTURE.md` |
| 改介面文字、動畫、表情、離線和更新 | `docs/INTERFACE.md` |
| 改編輯頁或者 `data/` 的格式 | `docs/EDITOR.md` |
| 看進度和未決定的事 | `docs/ROADMAP.md` |
| 上線、檢查 | `docs/DEPLOY.md`、`docs/REVIEW.md` |

`docs/CHANGELOG.md` 和 `docs/CHANGELOG-OLD.md` 很長，不要整份讀，想知道以前為什麼這樣做才用 `grep` 找。

## 一分鐘了解

- 這是一個純靜態網頁：HTML、CSS、原生 JavaScript，沒有框架，也沒有編譯步驟（上線時只會自動產生一個版本檔 `version.json`）。`index.html` 按次序載入 `data/*.js` 和 `js/*.js`。
- 第 1 步（單機試玩版）完成。第 2 至 4 步（多人房間、麻雀開枱、魚蝦蟹、賭大小、行大運）、大話骰、誰是臥底和德州撲克已上線，未用真手機試。`main` 每次更新會自動部署，所以推上去之前要先跑測試。
- 房間伺服器是 `server/worker.js`，用 Cloudflare Workers 和 Durable Objects。沒有伺服器時，網頁會自動變成測試模式（對手是電腦）。真人房間內不可以出現電腦玩家。
- 親友主要用 WeChat 掃 QR code 打開，人都在港澳。每個新功能都要想到 WeChat 內置瀏覽器：沒有 `navigator.share`、剪貼簿或語音時，要有替代方法。
- 專案主人不看程式碼，用 Windows 電腦試玩，用繁體中文溝通。

## 工作規則

1. **每次做完一件事，就在 `docs/CHANGELOG.md` 最上面加一條**：日期、改了什麼、為什麼、怎樣檢查過。這是專案主人的要求。寫短一點，每條約五至八行。`CHANGELOG.md` 超過約 200 行，就把最舊的日期原文搬到 `CHANGELOG-OLD.md` 最上面。
2. **玩家會留意到的改動，同時在 `data/updates.js` 最上面加一項**，首頁的「最新內容」會顯示，版本號也會自動加一。寫給親友看：口語粵語，只寫可以怎樣玩，不要寫技術名詞、真名或房號。只改文件、測試或看不出的東西就不用加。一次上線加一項，不要刪舊的。
3. 要求和規則有改動時，同一次 commit 更新 `docs/games/` 那一頁，共通的更新 `docs/SPEC.md`。同一件事只寫在一個地方。「已確認」的要求不要自行改變，有疑問先問專案主人。
4. 改完要跑測試，見下面。沒有試過的東西要寫明沒有試過。
5. **不要把親友的資料放進 repo**：真名、住處、工作、截圖、對話都不可以，commit 訊息也一樣。私人內容放在 `private/`（已在 `.gitignore`）。這個 repo 之後可能會公開，舊 commit 也會一併公開。
6. 不處理真錢，不接支付。只記數和計算結算。
7. 不要放密碼、API key 或 token。
8. 只用原創或自己畫的圖。不要用 Monopoly 的名稱、版面、卡片文字或圖案，也不要用品牌標誌。
9. Commit 訊息用英文，寫清楚改了什麼。文件和介面仍然用繁體中文。
10. **功能或較大的改動開新分支並開 PR，測試確認沒問題後可以 merge 到 `main`**；很小的文件或文字修正可以直接改 `main`（`main` 會自動部署；非 `main` 分支的 `Workers Builds` 預覽檢查預期會失敗，詳見 `docs/DEPLOY.md`）。

## 介面要求（專案主人多次強調）

- 每樣東西都要明顯、直覺，一眼看懂。不要只靠顏色，要同時寫名字。
- 標示、棋子和樓房不可以蓋住舖名。
- 樓要畫在所屬的格子內，並寫明層數。
- 骰子向上那面就是結果，畫面不可以有黑邊或破口。
- 文字要清晰。地圖不要用 3D 傾斜（`rotateX`、`perspective`），瀏覽器會先畫小圖再放大，文字會糊。
- 手機和電腦都要好用。電腦版面由 1000 px 起分左右兩欄。
- 動畫只放在 `css/motion.css` 和 `js/motion.js`，一定要跟從「減少動態效果」，也不可以蓋住名字和按鈕。
- 用港澳用語，例如「舖位」「起樓」「派利是」。介面文字用書面中文，語音稿用口語廣東話。
- 介面可以轉國語：新加或改了粵語文字，要在 `data/lang.js` 加國語對照，`npm test -- lang` 會列出漏掉的。

## 跑起來和測試

```sh
npm install && npx playwright install chromium
npm run dev                      # 有房間功能的試玩，http://localhost:8787
npm test                         # 全部檢查，約一分鐘
npm test -- games:table people   # 只跑其中幾項
npm run bundle                   # 合成一個 dist/index.html
npm run format                   # 排版
```

測試會自己開一個本機網站，截圖和紀錄放在 `tests/out/`。測試要用 http 開，不要用 `file://`：Chromium 用 `file://` 快速重新整理時，會偶然讀不到剛寫入的 localStorage。

測試會先設定 `localStorage['lunarbox-nointro']='1'`，否則開場介紹會擋住按鈕。

## 專案主人會自己改內容

他用 `edit.html` 直接 commit `data/`、`css/style.css` 的顏色和 README 的使用須知到 `main`。開始工作前先 `git pull`，不要用舊版本蓋過他改的文字、價錢和顏色。`data/*.js` 要保持純資料，原因見 `docs/EDITOR.md`。
