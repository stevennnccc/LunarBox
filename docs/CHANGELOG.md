# 進度紀錄

最新的放最上面。每次做完一件事就加一條。更早的在 [CHANGELOG-OLD.md](CHANGELOG-OLD.md)。

## 2027-01-02

**修正鬼牌買馬規則：所買馬數為下限，無鬼胡多 2 隻馬（分支 `fix/ghost-horse-plus2`）**

- 原因：專案主人確認「買 4 隻時，應該是有鬼 4 隻、沒鬼 6 隻」，即所買馬數本身為下限，不是從買馬數減 2。
- 修正：`js/mj-play-rules.js` 將 `finishWin` 簡化為「有鬼胡開原本馬數（`totalHorses`）、無鬼胡多開 2 隻（`totalHorses + 2`）」，移除 `ghostHorseFloor`；`js/mj-play.js`、`data/updates.js`、`data/lang.js`、`docs/games/mahjong.md` 同步更新文案為「無鬼胡 +2 馬」並移除不再使用的「有鬼 -2／保底」字串。
- 檢查：通過 `npm run format`、`git diff --check`、`node --check`、鬼牌加馬邊界測試（`2/4/6/8` 隻、連莊、`0` 隻、關閉開關、無鬼、雞平）與 48 局模擬（`PLUS2_ALL_OK won: 48`）、Playwright `lang`、`rooms-lang`、`rooms-mahjong`、`mj-gaps` 全數通過。**未在真手機或 WeChat 內置瀏覽器實測。**

**所有人預設有聲與顯眼聲音開關、麻雀買馬擴充多款固定組合與自選（分支 `feat/sound-all-and-horse-modes`）**

- 原因：專案主人希望非房主玩家進房也能聽到背景音樂、聲音開關更明顯易找，並在麻雀買馬除 `1・5・9` 外提供更多選項。
- 聲音與介面：`js/music.js` 將 `bgmOn()` 預設改為所有玩家（房主、非房主成員及加入頁）皆開啟，`soundB()` 加上向量聲音／靜音圖示與醒目金底／暗紅邊框狀態（首頁 `.home-bar` 置頂顯示 `聲音：開／關`，各頁頂欄顯示 `聲音／靜音`，麻雀對戰頂欄新增 `mpsound` 按鈕並讓 `mpSpeak` 與全域 `S.say` 同步），`#snds` 彈窗頂部新增一鍵「全部靜音／全部開啟」與即時音量百分比。
- 麻雀買馬：`js/mj-play-rules.js` 新增 `fixed26`、`fixed37`、`fixed48`、`fixedOdd`、`fixedEven`、`custom`（`horseCustom`）及鬼牌模式預設啟用的「有鬼胡 -2 馬／無鬼胡 +2 馬」（`ghostHorseMod`，開局可開關，下限 2 隻——買 2 隻時有鬼 2 隻、無鬼 4 隻，多馬上限為剩餘牌牆）；`js/mj-play.js` 與 `css/style.css` 新增 8 個買馬模式按鈕、即時規則說明、鬼牌馬數開關、結算調整徽章與 `#mjphp` 自選中馬牌彈窗（常用組合、1–9 點數、字牌及即時已選摘要）。同步更新 `data/updates.js`、`data/lang.js`、`docs/SPEC.md`、`docs/games/mahjong.md`、`tests/music.js`。
- 檢查：通過 `npm run format`、`git diff --check`、`node --check`、CSS 括號平衡（3,078 對）與 `:root` 零差異、`data/lang.js` 1,209 鍵零重複、字集檢查（0 新增缺字，僅既有 `✕`）、48 局買馬與鬼牌 `-2／+2` 規則零和模擬（全數邊界與 46 局胡牌通過）、`verify_sound_horses.js`（首頁手機／電腦、聲音彈窗一鍵靜音、8 個買馬模式＋鬼牌馬數開關、`#mjphp` 自選中馬牌、`固定 2・6・南・發 · 無鬼 +2 馬` 開獎、`390×664` 真人房零遮擋 `feltBot: 373 <= dkTop: 377`／`dkBot: 594`／`scrollH: 664`）及 7 張截圖目視檢查、`npm run bundle`（`2.7M`）。Playwright 回歸測試 11／12 通過：`mj-gaps`、`gaps`、`pwa`、`desktop`、`align`、`lang`、`rooms-lang`、`rooms-mahjong`、`editor` 及單獨執行的 `music`、`phone`；`readable`（量測 16,996 段字）本次改動之聲音／首頁／麻雀項目皆 0 異常，僅回報 19 項既有淺色模式 `大話骰`／`德州撲克`／`賭大小` 收合面板對比警示（本次未改動該三款遊戲）。**未在真手機（iOS Safari／WeChat 內置瀏覽器）實測多機同時播放聲音與自動播放權限。**

**麻雀手機直屏零遮擋、胡牌防擠壓、固定 1・5・9 買馬與逐隻翻馬、字牌／八條精修（分支 `feat/mahjong-portrait-horses-tiles`）**

- 原因：專案主人真機試玩後回報手機直屏開局底欄擋住牌桌、胡牌展示列換行壓到「鬼」／「自摸」角標、輪到自己及單排剛摸的牌不夠明顯、東比南小、八條造型怪異，並希望買馬可選固定 1・5・9 及支援逐隻開馬／直接全開。
- 修正與新功能：手機直屏（≤999 px）對戰隱藏頁首／模式切換／已連線狀態列（保留斷線警告）並把操作區改回文件流置於牌桌正下方（`390×664` 真人房免捲動零遮擋），對家座位橫向壓縮；強化「輪到你」／「可鳴牌」金邊脈衝、「摸到 牌名」膠囊提示、`wasMyTurn` 叮噹聲／輕震與全版面綠色「摸」角標（避開鬼牌角標）。`.mjp-winhand` 手機版將副露與手牌分行留白，無副露 14 隻縮至 `clamp(16.5px, 4.85vw, 23px)` 保持單排不疊標記。`js/mj-tiles.js` 將六張字牌（東／南／西／北／中／發）統一以 `0.0272` 等比縮放（`東`/`南` 同高 `25.4`），並以共用 `stk` 旋轉重畫連貫竹節 M/W 八條。`js/mj-play-rules.js` 新增 `horseMode: 'fixed159'`（萬筒條 1・5・9 及東／紅中）；`js/mj-play.js`、`js/sound.js`、`css/motion.css` 新增預設蓋牌的互動翻馬（逐隻點開／開下一隻／直接全開、等待／中馬／未中音效、純 2D 晃動翻牌動畫與「待開馬」防爆雷遮擋）。已同步更新 `data/updates.js`、`data/lang.js`、`docs/games/mahjong.md`。
- 檢查：通過 `npm run format`、`node --check`、`edit/source.js` 主題解析與 `:root` 零差異、20 局 `fixed159` 零和規則模擬、`verify_mj_v6.js`（全站 1,474 個非 ASCII 字 0 缺字、35 張 SVG 0 `<text>`、`東`/`南` 同高 `25.4`、`390×664` 真人房直屏 `scrollH: 664` 且 `feltBot <= dkTop`／`dkBot <= 614`、手機 `360×640`/`320×568`／橫屏 `844×390` 零遮擋、觸控滑動／上拖／防連點、胡牌單排與逐隻翻馬、電腦 `1900×935`/`1280×800`/`1024×768` 對齊零溢出）、7 張截圖目視檢查、全部 12 項 Playwright 回歸測試（`phone` 並行負載後單獨重跑通過）與 `npm run bundle`。**未在真手機（iOS Safari／WeChat 內置瀏覽器）或 Windows 實機瀏覽器實測字體顯示、觸控滑動、翻馬動畫與音效。**

**麻雀電腦版對稱牌桌與單排攤牌、純向量牌面與全站圓體字集重建（分支 `feat/mahjong-mobile-landscape-ergonomics`）**

- 原因：專案主人反映電腦版麻雀「直接打牌」偏小、牌河／副露／攤牌未對齊、字體夾雜系統字，並要求依 `.agents/skills/lunarbox-ui/SKILL.md` 檢查全站 UI。
- 介面、向量牌面與全站字體：電腦版（≥1000 px）改為雙欄開局設定、對稱 3×3 牌桌（左右兩家採對稱 2 列 `1fr/1fr`）與統一置中 6 列牌河、手牌與副露同排（`.mjp-rack`）、4 欄實況紀錄與 6 欄回看彈窗、翡翠底胡牌展示列及單排放大「查看各家攤牌」（`.rvt`），統一稱呼「你」、清理 `.num` 僅包數字，並補上較矮螢幕（≤830 px 高）的緊湊垂直間距；`js/mj-tiles.js` 將萬子與東南西北中發全部改為純 SVG `<path>` 向量外框（0 個 `<text>`）；以官方 SIL OFL `LXGW WenKai TC` `v1.530` 重建 `fonts/wenkai-400-2.woff2`（484.1 KB）與 `fonts/wenkai-700-2.woff2`（499.8 KB，各 1,741 字，移除舊版 `*-1.woff2`），補齊 `LB Serif` 中文後備字體並移除 `edit/edit.js` 的負向後行斷言以兼容 iOS 15.4+。已同步更新 `index.html`、`edit/edit.css`、`docs/ARCHITECTURE.md`、`docs/games/mahjong.md`、`data/updates.js` 與 `data/lang.js`。
- 檢查：通過 `npm run format`、`node --check`、`edit/source.js` 主題解析與 `:root` 零差異、`verify_mj_v5.js`（全站 1,474 個非 ASCII 字零缺字、35 張 SVG 牌面 0 `<text>`、開局／結算／6 種電腦解析度含 `1280×800` 與 `1024×768` 免捲動且 `leftRightYDelta: 0`、`topBotXDelta: 0`、`badNum: 0`）、`verify_mj_v4.js`、5 張最終截圖目視檢查、全部 12 項 Playwright 回歸測試（`phone` 並行負載後單獨重跑通過）與 `npm run bundle`（`2.7M`）。**未在 Windows 實機瀏覽器、真手機、WeChat 內置瀏覽器或 iOS Safari 實測字體顯示、觸控滑動與橫豎屏旋轉。**

**依 Neon 獨立複查補齊減少動態、`vh` 備援、重複 `music.sync()` 與 `lunarbox-ui` Skill（分支 `fix/neon-review-polish`）**

- 修正：`css/style.css` 的 `@media (prefers-reduced-motion: reduce)` 補上 `#bd` 與 `.pc.pw:not(.go2)`（原本 `.pc` 優先度低於後方的 `.pw:not(.go2)`，導致減少動態時棋子仍會滑動）；`css/style.css`（`body`、`#solo`、`.dockb`、`.rxon .pg-board .dockb`）與 `edit/edit.css`（`body`、`dialog`、`.diff`）的 `dvh`／`svh` 補上前置 `vh` 備援；`js/actions.js` 移除重複呼叫的 `music.sync()`。
- 文件：更新 `.agents/skills/lunarbox-ui/SKILL.md`，對齊 `docs/INTERFACE.md` 與 `AGENTS.md`（豁免棋盤／骰子／彩蛋動畫位置、補 `320 px` 斷點、`Workers Builds` 非 `main` 分支預期失敗、`edit/source.js` `:root` 色碼解析限制、`#sbar`、`.qrs img`／`.thw` WeChat 保護、iOS 15.4+ 底線與工作流程細節）。
- 檢查：通過 `node --check js/actions.js` 與兩份 CSS 括號平衡檢查；未動 `data/updates.js`（無玩家可見玩法變更）。**未於本機執行 Playwright 回歸測試，亦未在真手機或 WeChat 內置瀏覽器測試。**

**修正舊機 `Object.hasOwn`、行大運鏡頭 `viewEnd()`、補齊 `.thr` 減少動態與移除無效 CSS（分支 `fix/compat-dead-css-motion`）**

- 原因：依 CSS／前端相容性掃描結果，清理實際會影響舊手機或表情列遮擋的幾項問題與完全未使用的舊規則。
- 修正：`edit/theme.js` 改用 `Object.prototype.hasOwnProperty.call()` 取代 `Object.hasOwn()`（避免舊 iPhone 開啟編輯頁報錯）；`js/board-cam.js` 捲動鏡頭計算 `.dockb` 上方空間改用 `viewEnd()` 扣掉 `#rx` 表情列高度；`css/style.css` 移除未使用的 `.mjp-seat .lring-w` 與 `@keyframes hr`，並在 `prefers-reduced-motion: reduce` 補上 `.thr`。
- 未動：`css/style.css` 內其餘舊動畫與重複選擇器保留待本機 Playwright 驗證後再整理，避免沒有截圖回歸檢查時影響層疊順序。
- 檢查：通過 `node --check`（`edit/theme.js`、`js/board-cam.js`）、CSS 括號平衡與主題變數不變檢查，確認無誤改 `data/lang.js` 或 `data/updates.js`。**未於本機執行 Playwright 回歸測試，亦未在真手機或 WeChat 內置瀏覽器測試。**

**新增專案專屬 `.agents/skills/lunarbox-ui/SKILL.md`（分支 `chore/add-lunarbox-ui-skill`）**

- 目的：將 `AGENTS.md`、`docs/INTERFACE.md`、`docs/REVIEW.md` 與過往修正經驗中的 UI 規範濃縮成專案級 AI Skill，避免通用 UI Skill 誤導入 React／Tailwind、`rotateX`／`perspective`、`light-dark()` 或 `Object.hasOwn`，或漏改 `data/lang.js`、`var(--rx)` 與 `css/motion.css`。
- 範圍：只新增 Skill 文件與本條紀錄；沒有改動遊戲程式、`css/style.css`、`data/updates.js` 或玩家可見內容。
- 檢查：透過 GitHub API 建立新分支與 PR，尚未於本機執行 Playwright 測試或真機檢查（純文件新增）。

## 2026-12-31

**麻雀「直接打牌」手機直屏大牌兩排、橫屏滿版與防誤觸操作升級（分支 `feat/mahjong-mobile-landscape-ergonomics`）**

- 原因：專案主人反映手機打牌容易誤觸且牌面太小；加上 WeChat／iOS Safari 鎖定直屏時網頁無法強制轉橫，因此同時提供直屏大牌兩排、橫屏滿版與滑動預覽／上拖出牌防誤觸。
- 介面與操作：`js/state.js` 新增 `S.mp2r`（預設 `true`），直屏（≤999 px）預設顯示兩排大牌（7 隻一排，新摸牌加綠框與「摸」角標）並附「兩排／單排」一鍵切換；手機橫屏（≤999 px 且高 ≤520 px）隱藏頁首雜項與已連線的 `.net.on` 狀態列（保留離線／錯誤提示），壓縮真人房 `#rx` 至 36 px（保留安全區與 44 px 圖示鈕）並改回單排大牌免捲動；`js/mj-play.js` 與 `css/motion.css` 新增手指滑動選牌放大預覽（`#mjp-peek`，顯示牌名、場上已見張數與聽牌）、向上拖拉出牌（≥52 px 才觸發，拉回取消、鬼牌鎖定阻擋）與 320 ms 同牌防連點保護。已同步更新 `docs/games/mahjong.md`、`data/updates.js`、`data/lang.js`。
- 檢查：通過 `prettier`、`git diff --check`、`node --check`、CSS 括號平衡與主題色 `:root` 不變、無新增 `Object.hasOwn`/`rotateX`/`perspective`；`verify_mj_v4.js` 全數通過（`390×844` 兩排 `45.2×60.3 px` 牌河留白 `+12 px`、`360×780` 留白 `+41 px`、`320×568` 留白 `+40 px`、橫屏 `844×390` 單機 `48.1×64.1 px`／真人房 `46.4×61.9 px` 於 36 px `#rx` 上方留白 `+12 px`、電腦 `1920×1080` 與 `1280×800` 無回歸，滑動預覽／上拖取消／鬼牌阻擋／防連點皆通過）與 4 張截圖目視檢查；全部 12 項 Playwright 回歸測試通過（`task-2332` 中 11 項通過、`phone` 單獨重跑通過，最後 CSS 修改後已重跑 `lang`/`mj-gaps`/`rooms-mahjong`/`align`/`phone`/`desktop` 6 項全數通過）。**未在真手機、WeChat 內置瀏覽器或 iOS Safari 實測觸控滑動選牌、上拖出牌與橫豎屏旋轉。**

## 2026-12-31

**麻雀「直接打牌」新增預錄報牌語音、鬼牌新規則、託管回看與大幅放大介面（分支 `feat/mahjong-voice-rules-scale`）**

- 規則（已確認）：`js/mj-play-rules.js` 與 `js/mj-play.js` 強制鬼牌**不可以打出**（手上有非鬼牌時拒出並顯示提示，逾時自動出牌與託管亦避開鬼牌；鬼牌牌面加鎖定框並與鄰牌拉開距離、不標「聽」），鬼牌模式**只可自摸或搶槓胡，不可食別人出銃**；開局設定加上規則提示。
- 預錄語音：擴充 `tools/voice.py` 新增 `mj` 精靈檔合成（以 `jmtl/hk-cantonese-cc0-qwen3-tts` `v0.0.6` 產生粵語 `audio/mj/{tiles,calls}.mp3` 與國語 `audio/cmn/mj/{tiles,calls}.mp3`，各 34 隻牌＋9 句叫牌、每格 2 秒）；將「槓」對應同音字（粵「鋼」、國「杠」）並補錄 `mjt7`/`mjc6` 後全部 86 格皆無異常標記。`mpSpeak` 改為優先播放預錄 MP3，載入失敗或離線單檔版退回系統語音或音效。
- 功能與介面：新增「託管」自動出牌／過牌／自摸、`fullLog`/`res.replay`（上限 140 條，暗槓維持 `t: -1` 保密）與「紀錄」／「上局回看」彈窗；`css/motion.css` 補上純 2D GPU 摸牌／出牌／副露動畫。電腦版（≥1000 px）放寬至 `1720px` 並改用水平座位卡與 10 列牌河，讓 `1920×1080`（手牌 `58×77px`）至 `1024×768` 免捲動即完整看見牌桌與手牌；手機版修正 `360×780` 牌河底欄重疊（間距 `+41px`）並放大牌面與字體。已同步更新 `docs/games/mahjong.md`、`data/updates.js`、`data/lang.js`。
- 檢查：通過 `prettier`、`git diff --check`、`node --check`、CSS 括號平衡與主題變數不變、無新增 `Object.hasOwn`/`rotateX`/`perspective`、36 局零和與鬼牌／暗槓規則模擬、`verify_mj_privacy_320.js`（8/8）、4 個 MP3 逐格長度／RMS／靜音稽核、全部 12 項 Playwright 回歸測試（`poker`/`phone` 並行競爭後單獨重跑通過，`mj-gaps`/`desktop`/`phone`/`rooms-mahjong`/`align` 已在最後 CSS 微調後重跑）、`verify_mj_v3.js`（7 種尺寸＋HTTP 200 音檔＋鬼牌鎖定＋託管＋紀錄）及 4 張最終截圖目視檢查。**合成語音仍待粵語／國語母語者試聽覆核，且未在真手機、WeChat 內置瀏覽器或 Windows 實機瀏覽器測試。**

## 2026-12-31

**修正麻雀「直接打牌」電腦版跑版，新增報牌語音、出牌／叫牌焦點與胡牌大圖（分支 `fix/mahjong-ux-voice-desktop`）**

- 原因：專案主人實測反映電腦版介面跑掉、別人出牌與碰上槓不顯眼、胡牌看不出誰打了什麼，也沒有報牌語音。
- 修正：重排電腦版（≥1000 px）格線修正房內 213 px 空白，將手牌列固定在牌桌正下方並加上右側 290 px 實況欄；牌河保留固定高度與最新棄牌標亮／倒三角；新增公開事件 `ev`/`log`（暗槓固定 `t: -1` 保密）、中央叫牌大字橫幅、同款牌亮顯、出牌前「聽」提示點與剩餘張數、鳴牌倒數；胡牌頁改為「出銃者 → 大牌 → 贏家」橫幅、逐項番數、`胡／自摸` 大牌與折疊攤牌區。
- 音效與語音：`js/sound.js` 新增拍牌／叫牌／鳴牌提示／胡牌音效，`js/music.js` 補上麻雀配樂觸發，`js/mj-play.js` 新增可開關的 `speechSynthesis` 報牌（粵／國自動切換，無語音環境靜默退回音效）；放慢電腦節奏以便看清棄牌與叫牌。
- 檢查：驗證期間同步修正 `.mjp-wrap .av svg` 頭像比例置中、暗底分數對比、聽牌預覽列固定高度（防按鈕跳動）、胡牌標籤放大、自摸橫幅置中與電腦版垂直間距。通過 `prettier`、`git diff --check`、`node --check`、主題色 37/37 鍵不變、無新增 `Object.hasOwn`/`rotateX`/`perspective`、36 局零和與暗槓 `t: -1` 保密模擬；通過全部 12 項 Playwright 回歸測試（`lang`、`rooms-lang`、`rooms-mahjong`、`mj-gaps`、`rooms-poker`、`poker`、`editor`、`gaps`、`align`、`phone`、`desktop`、`pwa`）、`verify_mj_v2.js`（含語音 mock 與無語音環境靜默退回）、`320×568`＋雙手機真人房 WebSocket 隱私實測與 5 張截圖目視檢查。**未在真手機、WeChat 內置瀏覽器或 Windows 實機瀏覽器語音試聽，亦未用 `fontTools` 驗證字型檔字表（已避開已知缺字）。**

## 2026-12-30

**新增「麻雀開枱」直接打牌模式：雞平／鬼牌、3／4 人桌與買馬（分支 `feat/playable-mahjong`）**

- 原因：專案主人希望除「記帳開枱」外，也能直接在手機上開枱打廣東麻雀，支援雞平與鬼牌兩種玩法及真人房加電腦補位。
- 功能：新增 `js/mj-tiles.js`、`js/mj-play-rules.js`、`js/mj-play.js` 並串接 `js/mj.js`、`js/room-rules.js`、`js/due-rules.js`、`js/net.js`、`js/now.js`、`server/worker.js`；支援「雞平」（可上、簡易廣東番表與封頂）與「鬼牌」（可雞胡、不可上、不計番，可選白板／紅中／發財／無鬼／自選／翻鬼）、3／4 人桌、無風子、3 人去二至八萬、買馬與連莊加馬、自訂底注與馬錢、聽牌提示與兩步出牌；公開狀態 `room.mp` 與私密手牌 `doc.mjplay` 嚴格隔離。
- 例外與結算：按專案主人要求，真人房間在「直接打牌」可自選加電腦補位（有電腦非零輸贏的枱不會計入總結算）。已同步更新 `docs/games/mahjong.md`、`docs/SPEC.md`、`data/updates.js` 與 `data/lang.js`。
- 檢查與修正：驗證時修正 `cur` 初始化順序、`mjp-gh` 樣式名稱衝突（避免與全域 `.gh` 撞名）、結果卡徽章深色字對比、電腦版手牌不換行、取消重複「電腦」徽章，以及收緊手機「記帳開枱」外距以免切換列擠掉「記下」。已通過 `prettier`、`git diff --check`、`npm test -- lang rooms-lang rooms-mahjong mj-gaps rooms-poker poker editor gaps align phone desktop pwa`，以及雙手機加電腦真人房 WebSocket 隱私與回合實測（公開資料無手牌／牌牆，A 機看不到 B 機手牌）。**未用真手機或 WeChat 內置瀏覽器試。**

## 2026-12-29

**修正「全部舖位」背景變亮與德州撲克蓋牌黃框（分支 `fix/bg-shift-and-hide-outline`）**

- 原因：專案主人截圖回報兩項視覺問題：行大運切到「全部舖位」時背景會變亮；德州撲克蓋牌時底牌周圍會多出一個黃色方框。
- 背景亮度穩定：`css/style.css` 的 `body` 漸層原本用百分比高度（`58%` 放射光暈、`100%` 深色漸層），切到較長的「全部舖位」時光暈與漸層被拉長，上半部背景瞬間變亮。改為固定像素高度（光暈 `420px`、暗層到 `900px`），同時保留頂邊實色 `var(--red)` 與狀態列同色。
- 蓋牌黃框：`css/style.css` 加上 `.pmy .phd[aria-pressed='true'] { outline: 0; }`，移除 PR #90 新增 `aria-pressed` 後觸發的全域黃色方框（保留鍵盤 `:focus-visible` 外框）。
- 檢查：通過 `prettier`、`git diff --check`、切換分頁前後背景像素亮度比對（零偏移），以及 `poker`、`phone`、`gaps`、`align`、`desktop` 測試。**未用真手機或 WeChat 試。**

**精修全域動畫曲線與數字滾動、展開與按鈕微互動（分支 `feat/motion-easing-polish`）**

- 原因：專案主人提供 9 個開源動畫庫（affectUI、NumberFlow、Magic UI、Liquid Glass、dnd kit、Bézier Easing、Motion、React Bits、Animate UI）作為靈感；因本專案採純原生 JS 無框架／無建置且須兼顧 WeChat 與舊 iOS，挑出最適合的 5 項精神以原生 CSS＋JS 實作（僅改 `css/motion.css`、`js/motion.js`）。
- 動畫曲線（參考 Bézier Easing）：在 `css/motion.css` 集中定義 `--ease-out`、`--ease-spring`、`--ease-snappy`、`--ease-press`、`--ease-soft` 五組曲線，統一換頁、糖果盒、彈窗、按鈕與結算箭頭節奏。
- 數字滾動與微互動（參考 NumberFlow／Motion／Animate UI／Magic UI）：`js/motion.js` 讓金額／分數變動時加上方向性 `.up`／`.dn` 滾動（保持 `textContent` 與 `::after` 不變），`.dtabs` 選中頁籤與 `.gobar` 補上彈入／浮入；`<details.binfo>`／`<details.mset>` 展開順滑浮入；主要金按鈕 `button.go:not(.thw):not(:disabled)` 懸停／聚焦加淡金流光（避開蓄力掣）；複製房號／傳連結補上 `.m-copy` 微彈回饋。全部嚴守 `prefers-reduced-motion`。
- 略過項目：React 專屬（affectUI）、高耗能折射模糊（Liquid Glass React）、無卡牌拖曳需求（dnd kit）與重型背景／逐字標題（React Bits）。
- 檢查：通過 `prettier`、`node --check js/motion.js`、`git diff --check` 與 `pwa`、`phone`、`align`、`games:table`、`games:board`、`poker`、`liar`、`rooms-react`、`lid`、`intro`。**未用真手機或 WeChat 試。**

**修正手機房間按鈕換排、蓄力進度條不顯示與交易「拒絕」放左邊（分支 `fix/room-btns-powerbar-trade-order`）**

- 原因：專案主人用實機回報三項問題：房間卡下方按鈕文字變兩排、手機長按擲骰的大中小力進度條顯示不出來、交易視窗「拒絕」按鈕應默認在左邊。
- 房間按鈕：`js/net.js` 將房卡下方三個按鈕加上 `.rm-acts`，`css/style.css` 改為 `white-space: nowrap` 的手機 `2+1` 排法（`叫大家轉場`｜`成員和頭像`，`離開房間` 獨立淡化放第二列；電腦維持一排三掣），深色模式改用沉穩深紅金框，讓 `把連結傳給親友` 保持唯一金色主按鈕。
- 蓄力進度條：`js/board-throw.js` 改為直接寫入 `.pwr` 的 GPU `transform: scaleX()`（避免舊版 iOS Safari／WeChat 對圓角 `overflow:hidden` 內 CSS 變數 `width` 重繪失效），超過蓄力門檻才呼叫 `setPointerCapture` 以保留按鈕上滑動捲頁，放手容許 8px 邊緣誤差；`css/style.css` 維持 `touch-action: pan-y`、提升進度條對比度（橘紅漸層＋白色直邊前緣）並修正 `z-index`；`css/motion.css` 排除 `.thw.hold` 不再於長按時縮小變暗。
- 交易按鈕：`js/board-view.js` 與 `data/lang.js` 將交易視窗與提示改為「拒絕」在左、「成交」在右。
- 檢查：通過 `lang`、`rooms-host`、`rooms-board`、`rooms-react`、`games:table`、`games:board`、`phone`、`align`、`desktop` 與 `390×844`／`320×568` 截圖驗證。**未用真手機或 WeChat 試。**

**手機可玩性、數字對齊與觸控手感微調（分支 `feat/mobile-playability-pass`）**

- 原因：針對手機遊玩細節再做一輪體驗打磨，涵蓋斷句、下注計數、單手複製房號、數字寬度穩定與無障礙標示（#23–#26）。
- 行大運與房間首頁：`js/board-view.js` 替 `.ubar .toast` 訊息包上 `.ev-tx` 防止頂部事件欄斷句，手機收合 `details.binfo` 摘要直接顯示第 1 名與分數；`js/board-clock.js` 與 `js/pages.js` 倒數及麻雀快捷金額補上 `.num`；`js/net.js` 房間首頁新增一鍵「複製房號」（保留 WeChat 長按備援），並保護 `RA.share()` 的 `#cm` 寫入。
- 魚蝦蟹、賭大小與各派對遊戲：`js/table.js` 隱藏手機用不到的滑鼠右鍵提示、底欄加上已下注格數 `（N 格）`、`全圍` 補明賠率、路紙左側標「最近」及 `aria-label`；`js/due.js`、`js/poker.js`、`js/liar.js`、`js/spy.js`、`js/mj.js`、`js/luck.js` 補齊表格橫向捲動、`scope`、`aria-current`／`aria-pressed`／`aria-expanded`／`aria-label` 與 `.num`；`css/style.css` 與 `css/motion.css` 補齊排版對齊與輕震動畫（跟從減少動態效果）。
- 資料與字體檢查：`data/updates.js` 新增 `2026-12-29` 口語粵語項目，`data/lang.js` 補齊國語對照；實測 `fonts/wenkai-400-1.woff2` 與 `wenkai-700-1.woff2` 字集缺「微」（已改用有字形的「輕震」），其餘新字串字形齊全。
- 檢查：通過 `npx prettier --write data/lang.js data/updates.js`、`tests/lang.js`（由 `@verifier-2` 接手跑 `lang` + `pwa` 等完整驗證）。**未用真手機或 WeChat 試。**

## 2026-12-28

**低風險精簡重構（nanolize）與本機暫存清理（分支 `chore/safe-nanolize`）**

- 原因：專案主人用 swarm 盤點整個 repo 的精簡空間；實測確認 JS 並無死頂層函式，因此只做低風險、不改功能與註解的瘦身，不動 `data/updates.js`、音檔與 `edit.html` 契約。
- CSS（`-195 行 / -3,854 B`）：`css/style.css` 刪除 10 個未用 class 與 2 個死 `@keyframes`（`drop`、`pulse`），把 `--rx`／`--dk` 併回頂端 `:root`（維持 3 個主題色區塊順序給 `edit/source.js`），合併安全的重複規則與 `@media`；`css/motion.css` 的 8 個 `prefers-reduced-motion` 區塊併成 1 個。
- JS 與伺服器（`-27 行 / -4,090 B`）：新增共用對話框 `openPop(...)`（`js/state.js`）與 `roomWho()`（`js/net.js`）簡化 7 處視窗與多款遊戲查人寫法；清掉 5 個 inline SVG 檔的小數尾零；`server/worker.js` 抽出 `needMember`／`eachMember`；`js/actions.js` 移除未用的 `window.claude?.hot`；`js/board-*.js` 清除死區域變數與重複 `BA.hold()`，共用 `unsold()`、`ranks()`、`betOf()`、`whoName()`、`vibe()` 並合併 `ownFx()` 重複迴圈。
- 資料、文件與本機清理：刪除 `data/lang.js` 被覆蓋的重複 key `夠鐘`（保留執行中的 `'超時'`）；補齊 `docs/ARCHITECTURE.md` 缺的 `js/preview.js`、`data/updates.js` 與目前字體檔說明；清除本機未追蹤的 `tests/out/`（175 MB）與 4 張 `room-fail-*.png`（873 KB）。
- 檢查：通過 `git diff --check`、`edit/source.js` 主題解析比對、`npm run bundle`、`node tools/version.js`、`node tools/balance.js`、`openPop`／`roomWho` 煙霧測試與 25 套 Playwright 測試（其中 `spy`、`music`、`notes` 併發時超時／爆音，單獨重跑全過）。**未用真手機或 WeChat 試。**

**手機一屏化瘦身、視覺減噪、本機存檔自救與「叫大家轉場」（分支 `feat/mobile-ux-and-party-polish`）**

- 原因：專案主人反映手機整體玩起來偏亂、不好操作，並回報先前「清除快取」仍無法自救，詢問可優化與新增的功能後指示「全部做」。
- 自救與舊機相容：`js/eggs.js`、`js/pay-rules.js` 移除 `Object.hasOwn` 改用 `hasOwnProperty.call`；`js/actions.js` 的 `start()` 驗證 `S.names`/`S.av`/`S.board` 必要欄位並於 `draw()` 啟動出錯時自動重設壞存檔；`index.html` 啟動看門狗與 `#rules` 頁底新增「重設（本機）試玩存檔」（不影響房間與帳目）。
- 手機一屏化與深紅黑金固定底欄：全站 `.net.tst` 統一收成單行；魚蝦蟹／賭大小待機縮小骰盅；賭大小手機版新增 2×2 四格下注分類頁籤（含同列已下注紅點計數、320px～390px 皆不切字，電腦維持全開）；手機遊戲操作列 `.dock` 改為深紅黑金漆面固定底欄（真人房緊貼表情列上方，消除原本淡米白底與本金卡重疊感、收緊籌碼與改注列高度約 60px，並由 `js/react.js` 動態同步 `--dk` 預留底部捲動空間與行大運開局可視高度）；德州撲克與大話骰將盲注／計時收進 `<details.mset>` 並補足牌桌頂距；行大運手機版將底部長排名卡收進 `<details.binfo>`、`.dockb.my` 輪到自己時亮金框並縮短 `#myturn` 至 1.6 秒；遊戲內次要卡片減輕陰影，主要按鍵加輕微震動回饋。
- 聚會新功能：`server/worker.js` 與 `js/net.js` 新增即時轉發 `t: 'go'`（每人每 4 秒限一次，不寫入房間），房間首頁可點「叫大家轉場」選遊戲，房內其他手機頂部會跳出「一齊過去」橫幅。
- 檢查：通過 `lang`、`rooms-lang`、`pwa`、`games:table`、`games:board`、`poker`、`liar`、`spy`、`rooms-table`、`rooms-poker`、`rooms-react`、`align`、`phone`（含淺深色全畫面對比度掃描）、`gaps`、`editor`、320px／390px 頁籤零裁切驗證、WebKit 壞存檔自動修復與雙手機「叫大家轉場」實測，並檢視更新後手機截圖。**未用真手機或 WeChat 試。**

**修正離開行大運後 `anim` 未清零、試玩舊局未詢問與載入卡住保護（分支 `fix/solo-load-and-stale-board`）**

- 原因：專案主人傳來手機截圖停在「正在打開…」，並回報點「跟電腦試玩」進「行大運」會卡住，重開房間後再點試玩也沒反應。
- 修正：`js/table.js` 移除 `if (cup)` 限制讓 `e.fin = fin` 一律綁定，`js/board-rules.js` 的 `play()` 加上 `cur() !== 'board'` 提前結束，確保在行大運擲骰中途按返回時立即清零 `anim`；`js/net.js` 的 `soloOpen()` 改檢查 `dialog[open]` 避免殘留關閉視窗擋住試玩選單，並於進入行大運時呼叫 `oldCheck()`，讓玩家可選「開新一盤」而不被直接送回卡住的舊存檔。
- 載入保護：`sw.js` 的 `openFile()` 在即時連線載入頁面時不再回退舊版單一快取檔，避免新舊程式混搭；`js/actions.js` 將 `start()` 還原與遷移包進 `try/catch`；`index.html` 新增輕量啟動看門狗（capture 階段監聽 `<script>`／執行錯誤），若 10 秒後仍停在「正在打開…」或載入出錯，顯示「重新載入」與「清除快取並重載」（保留房間與成員資料）。
- 檢查：通過 `pwa`、`rooms-table`、`games:board`、`lang`、`rooms-lang` 與 WebKit 流程測試（進房 → 試玩行大運 → 擲骰中途返回首頁 `anim` 立即為 `0` → 重開試玩行大運顯示「繼續／開新一盤」；攔截 `js/actions.js` 時立即出現重載與清快取按鈕）。**未用真手機或 WeChat 試。**

**行大運色條對齊、「跟電腦試玩」選單排版與電腦回合防卡住（分支 `fix/board-band-and-solo-modal`）**

- 原因：專案主人傳來截圖指出石排灣旁的色塊怪異，並反映行大運跟電腦試玩時卡在「等阿明／電腦擲骰」不動。
- 街區色條：`css/style.css` 將 `.sq.lot` 與 `.sq.ow.lot` 的 `--band` 統一為 `20px`，替未售格 `.sq.lot::before` 加上與格框一致的 `1.5px solid #6b4a2c` 邊框，已售格保留 `1.5px solid #fffdf7` 外框與 `3px` 內白線，消除「黑沙／石排灣」「路氹城／官也街」等相鄰格的色條缺口。
- 試玩選單：`.snr` 加入 `box-shadow: none` 白名單去除雙層框線；精簡 `#solo` 間距並設 `max-height: 92dvh`，讓 7 個遊戲在手機上一次完整顯示，不再把「今晚財神」切半在「返回」按鈕下。
- 電腦回合防卡住：`js/board-rules.js` 將 `play()` 包進 `try/catch/finally`（`done()` 改為冪等），確保動畫或音效出意外不會讓 `anim` 永遠卡在 `1`；`bots()` 清空與觸發計時器時重置 `tm = 0`、隔離 `botPlan`/`botItem` 錯誤並於 `visibilitychange` 回頁時自動續跑；`js/board-clock.js` 在單機 `clockTick()` 補上看門狗（輪到電腦且 `!tm && !anim` 時自動補叫 `bots()`）。同時依規則將 `2026-12-25` 紀錄原文搬至 `CHANGELOG-OLD.md`。
- 檢查：本機壓測 150 盤單機行大運規則（`stucks []`、`throws []`）與 7 個試玩遊戲（國語模式）皆正常無報錯；通過 `games:board`、`rooms-table`、`board-clear`、`bigmap`、`align`、`phone`、`gaps`、`lang`、`rooms-lang`（`notes` 僅在並行／超時測試下觸發逾時）；已檢視淺／深色 `#solo` 與放大／全圖行大運截圖。**尚未重現專案主人手機當下為何卡在阿明回合，且未用真手機或 WeChat 試。**

**B＋A 混搭大改版（宣紙新春 × 宮廷黑金）與介面健檢修正（分支 `style/xuan-paper-wenkai`）**

- 原因：專案主人覺得上一版改動前後差別太小，看過三款風格對比圖後表示「B 配 A 不錯」，並回報介紹頁「七樣東西」與德州撲克「準備開局」沒對齊。
- 主題與字體：改用自架在 `fonts/` 的霞鶩文楷 `LXGW WenKai TC`（400／700）＋`Noto Serif TC` 900 粗體襯線數字（SIL OFL 1.1），移除舊圓體檔；淺色走方向 A（棗紅金波紋底、雙金線米色宣紙卡、漆紅金邊膠囊按鈕），深色走方向 B（酒紅絲絨底、黑紅金線禮盒卡、香檳金標題與按鈕），`#intro` 介紹視窗亦同步支援深淺雙色。
- 對齊與修正：`js/intro.js` 將七樣遊戲包進 `.ig7` 改為等寬等高 4＋3 置中網格；德州撲克 `.ptop` 補上 `width: 100%` 並讓 `.pst` 以 `inline-flex` 垂直置中；德州撲克 `pkTable()` 替右欄（`/3`）座位加上 `data-ps="r"`，讓 `.pks` 反向排列與 `.pch` 靠右對齊（頭像統一貼外側枱邊、籌碼與牌面向枱心，避免與大話骰 `data-side="r"` 規則衝突）；魚蝦蟹／賭大小「每人每局上限」與「下注限時 N 秒」改用 `span.nw` 與中點分隔；`body` 背景改以半透明漸層疊在實色 `var(--red)` 上以保留編輯頁即時預覽；緊湊調整 `header h1` 與 `<=380px` 頂部按鈕避免 320px 換行；調亮 `.on-red` 與 `.brand p` 為 `#fff0d1`、德州撲克 `.pmd small` 加半透明深綠底、`#evd` 設為 `92vh`。
- 檢查：通過 `intro`、`lid`、`pwa`、`editor`、`lang`、`rooms-lang`、`readable`（17,352 段字 `errs []`）、`liar`、`poker`、`rooms-poker`、`games:table`、`games:board`、`gaps`、`align`、`desktop`、`phone`、`mj-gaps`、`bets`、`bigmap`、`guide`、`festival`、`board-clear` 及 `tools/bundle.py`；已檢視淺／深色手機、電腦與 3／4 人撲克對稱截圖。**未用真手機或 WeChat 試。**

**修正「撲克」讀音（粵語與國語 `home2.mp3`）**

- 專案主人反映「撲克」唸錯。檢查 `audio/home2.mp3` 與 `audio/cmn/home2.mp3`：粵語把「撲」讀成 `put3`（「潑克」），國語讀成 `bǎ／piǎ`（「把克」）。
- 在 `tools/voice.py` 新增 `'撲': '朴'`（粵語 `pok3`）與 `CMN_SOUND` 的 `'撲': '噗'`（國語 `pū`），並用已驗證的分句音檔無二次編碼重新拼接 `audio/home2.mp3`（13.67 秒，尾端留白 0.16 秒）與 `audio/cmn/home2.mp3`（10.94 秒，尾端留白 0.14 秒）。
- 檢查：試聽確認兩版皆清楚讀出「德州撲克」（`pok3 hak1`／`pū kè`），`npm test -- intro` 通過。**尚未經真人試聽確認。**

**全面檢查並修正粵語語音，新增國語版語音（分支 `voice-audit-and-cmn`）**

- 原因：專案主人要求再檢查全部粵語語音、修正怪異處，並加上國語版。
- 粵語檢查：逐段檢查 35 段介紹與 238 句大話骰叫數（尾端留白、開頭爆音、停頓、音量、Whisper 與音檔試聽）。238 句叫數全數正常；介紹有 5 段需修正：`mahjong3`、`board1`（開頭爆音）、`spy2`、`spy3`（`卧` 讀成 `wo` 聲母）、`board6`（「搶獎池」讀成「長獎池」）。
- 粵語修正：`tools/voice.py` 的 `SOUND` 改 `'臥': '餓'`（粵語第 6 聲 `ngo6`），並將 `max_new_tokens` 調高至 `320`；重錄 `mahjong3`、`board1`、`spy2`、`spy3`（皆無開頭雜音、尾端留白 0.14–0.15 秒）；`board6` 以分句無二次編碼拼接修正「搶獎池」（尾端留白 0.14 秒）。備註：`board7` 的「你」帶香港常見懶音（`lei5`），暫保留原檔待專案主人試聽確認。
- 國語版：同一個 `hk-cantonese-cc0-qwen3-tts` v0.0.6 模型內建 `cmn` 語言，新增 `audio/cmn/*.mp3`（35 段介紹＋試聽）與 `audio/cmn/calls/*.mp3`（40 檔 238 句叫數），並修正國語多音／難字對照（`tools/voice.py` 的 `CMN_SOUND`：移除 `骰→色` 改讀 `shǎi`，並加入 `臥→卧`、`賠→陪`、`棄牌→氣牌`、`這一鋪→這一局`、`出銃→放槍`、`擲→扔`）。重錄並修正 9 句句中停頓偏長的國語叫數。
- 介面與文件：`js/intro.js`、`js/liar.js` 依介面語言自動改播 `audio/cmn/` 並分開快取；`data/lang.js`、`data/updates.js`、`docs/SPEC.md`、`docs/INTERFACE.md`、`README.md`、`tests/intro.js` 同步更新。
- 檢查：全部音檔已跑靜音／停頓檢查與試聽；`npm test -- intro lang liar` 全部通過，並確認切到國語介面時會載入 `audio/cmn/home1.mp3`、`home2.mp3`、`test.mp3` 及 `calls/*.mp3`（`music` 的 `m 快速來回` 在本機出現一次 0.044 跳變，未改音樂相關程式）。**全部粵語與國語合成音檔尚未經真人逐句核對，請專案主人試聽（尤其是 `board6`、`board7`、`spy2`、`spy3` 及國語口音）。真手機未試。**

**圓體字體、暖紅金配色與介面質感升級（分支 `polish/rounded-fonts-and-ui`）**

- 原因：專案主人覺得原本字體（Windows 落回微軟正黑體、花字 `WDXL Lubrifont TC` 偏細怪）和美工有點醜，選擇「圓潤喜慶風＋整體質感升級」。
- 字體：移除 `WDXL Lubrifont TC`，改為自架在 `fonts/` 的 `Nunito`（拉丁與等寬數字，33 KB）＋昭源圓體 `Chiron GoRound TC`（精簡全站 1,441 字集：`500` 340 KB、`700` 341 KB、`800` 15 KB，SIL OFL 1.1）。零外部請求，`_headers` 長期快取，`index.html` 預載並納入離線快取，同步更新 `tools/bundle.py`、`js/luck.js`、`edit/edit.css`。
- 視覺：調暖紅金背景光澤、米白紙感卡片與柔細多層陰影（保留深淺色與編輯頁顏色變數結構），金色主要按鈕改漸層高光厚邊，一般與頂部按鈕細緻化，糖果盒加柔和立體陰影。
- 修正：將 `css/motion.css` 與 `css/style.css` 的 `.pay svg` 改為 `.pay > div > svg`，修好結算頁頭像被裁切半邊的問題；調亮德州撲克 `.pmd small` 為白字通過對比檢查；大話骰 `.lnm` 與 `.lsc .x` 改用 `LB Round` 配系統拉丁字體避免寬英文字（如 `WWWWWW`）在 320px／402px 溢出。
- 檢查：通過 `gaps`、`lid`、`intro`、`desktop`、`align`、`pwa`、`lang`、`rooms-lang`、`editor`、`phone`、`readable`（17,228 段字）、`poker`、`liar`、`games:table`、`games:board`、`mj-gaps`、`bigmap`、`guide`、`bets`、`board-clear`、`festival` 及 `tools/bundle.py`，並逐張檢查深淺色手機與電腦截圖。**未用真手機或 WeChat 試。**

**德州撲克介面改版（分支 `poker-ui-redesign`）**

- 原因：專案主人反映德州撲克介面不太好用，希望更易玩、更清楚，並要求另開分支。
- 枱頂新增資訊列（第幾鋪、哪一輪及進度點、盲注），底池改為深綠金邊膠囊，公共牌按翻牌 3／轉牌 1／河牌 1 微調間距。
- 玩家動作改為分色標籤（棄牌、過牌、跟注、下注／加注、全下、盲注）；底牌和公共牌自動亮起組成牌型的金框（高牌不亮），手牌旁加注提醒需跟多少，點牌面也可蓋住／打開。
- 加注面板新增滑桿並與數字欄雙向連動；已放注時「全下」按鈕寫明「全下到 總數／再放 差額」，避免數字不一致；「下一鋪」在鎖定期間顯示倒數秒數；分數表標亮自己一行並顯示莊標記。
- 檢查：通過 `poker`、`poker-rules`、`rooms-poker`、`lang`、`rooms-lang`（320／360／402／1440 深淺色截圖均無重疊或超出）。真手機未試。

**記下新分支規則與粵語語音重錄流程**

- `AGENTS.md` 新增第 10 條工作規則：功能或較大的改動開新分支並開 PR，測試確認沒問題後可以 merge 到 `main`；很小的文件或文字修正可以直接改 `main`。
- 新增 `.agents/skills/lunarbox-voice/SKILL.md`，記下在 CPU 環境用 `jmtl/hk-cantonese-cc0-qwen3-tts` 重錄 `audio/*.mp3` 時的相依版本、多 seed 防截斷、靜音與音高檢查步驟。
- 檢查：只改文件與 AI 設定檔，沒有改遊戲檔案，未跑瀏覽器測試；已跑 `git diff --check` 確認格式正常。

**重錄德州撲克第 4 頁粵語介紹（`poker4.mp3`）**

- 專案主人反映「全下」讀音怪，而且最後斷掉。檢查舊檔：結尾停在 10.50 秒「最多贏每個人幾」，沒有「多」和尾端留白；「下」音高由 180 Hz 上揚到 233 Hz，偏像第 5 聲「吓」。
- 在 `tools/voice.py` 的 `SOUND` 加入 `'全下': '全夏'`（粵語第 6 聲 `haa6`），畫面和講稿不變。重錄 3 個版本（其中一個仍在結尾斷掉，表示是模型偶爾提早結束），選出 `全夏` 音高最平穩（172→160 Hz）且結尾完整的版本，剪去開頭前 0.65 秒雜音，經 `voice.save()` 輸出 `audio/poker4.mp3`（10.58 秒，尾端留白 0.15 秒）。
- 檢查：用音高量度、`silencedetect` 和試聽確認「全下」聲調平穩、整句讀完無切字；`npm test -- intro lang poker` 全部通過。**沒有真人核對過，請專案主人試聽。**
