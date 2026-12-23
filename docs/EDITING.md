# 自己改內容

不用懂程式。最方便是用編輯頁，也可以直接在 GitHub 改檔案。

## 方法一：編輯頁

打開網站網址後面加 `/edit.html`，例如 `https://你的網址/edit.html`。建議用電腦的 Chrome 或 Edge，手機也可以。

1. 左邊改內容，右邊的遊戲即時更新。也可以直接點右邊的地圖、卡片或賠率，跳到要改的欄位。
2. 想試玩，按「試玩」。這裡不會影響真正的房間和存檔。
3. 按「檢查並 Commit」，看一次改了什麼，不想要的可以逐項還原，再按「Commit 到 GitHub」。

可以改：地名、舖價、圖案、顏色區、求籤、利是、全城大事、道具、馬名、樓層名稱、骰寶賠率、預設彩蛋、使用須知、整體顏色。求籤、利是、彩蛋和使用須知可以增加或刪除。

未 commit 的修改會暫存在這部裝置，關掉再開仍然在。

### 第一次 commit 前：連接 GitHub

1. 按編輯頁的「打開 GitHub 的權杖頁」，名稱、90 日期限和權限已經填好。
2. 在 **Repository access** 選 **Only select repositories**，再選 `LunarBox`。
3. 按 **Generate token**，複製 `github_pat_` 開頭的那串字，貼回編輯頁。

權杖等於這個 repo 的鑰匙：只存在你的瀏覽器，不要傳給別人，也不要貼到對話或檔案。想取消，在編輯頁按「中斷連接」，再到 [GitHub 的權杖列表](https://github.com/settings/personal-access-tokens)刪除。不想用權杖，可以選「自己貼到 GitHub」。

### 如果有人同時改了

編輯頁 commit 前會先讀 GitHub 最新版本。改的是不同地方，兩邊都會保留。改了同一項，會先問你用哪一個。

## 方法二：直接在 GitHub 改檔案

1. 打開 repo 頁面，按鍵盤的 `.`（句號），或者把網址的 `github.com` 改成 `github.dev`。
2. 在左邊打開要改的檔案，直接改。
3. 按左邊的分支圖示，寫一句改了什麼，按 Commit & Push。

只改一個檔案的話，也可以在 GitHub 打開檔案，按鉛筆圖示，改完按 Commit changes。

## 哪個檔案改什麼

| 想改 | 檔案 |
| --- | --- |
| 地名、舖價、顏色區 | `data/places.js` |
| 求籤、利是、全城大事、道具、馬名 | `data/cards.js` |
| 骰寶賠率 | `data/odds.js` |
| 生肖、節日、搶埋單的文字 | `data/festival.js` |
| 預設彩蛋 | `data/eggs.js` |
| 使用須知 | `data/notice.js`，README 也有同一份 |
| 開場介紹的文字和語音稿 | `js/intro.js` |

## 要小心

- 只改引號入面的字或數字。逗號、引號和括號要保留。
- 一定要剛好 40 格。
- 移動了格子的次序，也要改 `data/cards.js` 內 `go` 的數字（起點是 0）。
- 改了大三巴、旅遊塔、迪士尼、祐漢街市、三盞燈、官也街或路環市區的名稱，也要改 `data/cards.js` 的 `FIRE`、`FOOD` 和相關說明。
- `data/eggs.js` 會跟 repo 一起公開，不要寫親友的真實資料。想用私人版本，可以在遊戲開局前的「自訂彩蛋」填。
- 改壞了不用怕，GitHub 的 History 可以找回舊版本。
