<div align="center">

<img src="logo.png" width="150" alt="LunarBox 紅色利是封標誌" />

# LunarBox 新年糖果盒

**新年和親友一起玩：麻雀開枱、魚蝦蟹、賭大小、大話骰、誰是臥底、德州撲克，還有以澳門街坊地方為主的桌遊「行大運」。**

不用下載，打開網頁就玩。只記數，不收錢。

[玩法和規格](docs/SPEC.md) · [計劃](docs/ROADMAP.md) · [進度紀錄](docs/CHANGELOG.md) · [自己改內容](docs/EDITING.md)

</div>

![行大運的棋盤：四十格以澳門為主，每格寫着舖名、主人和樓層](docs/img/board.png)

## 四樣玩法

<table>
  <tr>
    <td width="25%"><img src="docs/img/home.png" alt="首頁糖果盒" /></td>
    <td width="25%"><img src="docs/img/mahjong.png" alt="麻雀開枱" /></td>
    <td width="25%"><img src="docs/img/settle.png" alt="結算：誰轉多少給誰" /></td>
    <td width="25%"><img src="docs/img/fish.png" alt="魚蝦蟹開骰" /></td>
  </tr>
  <tr>
    <td align="center"><b>糖果盒</b><br />選一格開始玩</td>
    <td align="center"><b>麻雀開枱</b><br />點人，填金額</td>
    <td align="center"><b>結算</b><br />用最少次數清帳</td>
    <td align="center"><b>魚蝦蟹</b><br />向上那面就是結果</td>
  </tr>
</table>

- 📱 **一起玩**：開房後用 WeChat 或相機掃 QR code 就加入，不用下載或註冊。
- 🀄 **麻雀開枱**：斷線時也可以照記，連線後自動補回。你要給誰錢，就點那個人，填金額。打完牌馬上看到誰轉多少給誰。也可以選座位、抽誰做莊，並記住場風、風位、連莊和連胡。
- 🧾 **全晚總結算**：麻雀、魚蝦蟹和賭大小加起來，逐筆標記已付。未結清時首頁會提醒，不怕忘記。
- 🤥 **大話骰**：骰子只有自己的手機看得到，輪流叫數，不信就開，也可以劈。
- 🕵️ **誰是臥底**：每人的手機收到一個詞語，臥底那個有少少不同。輪流用口形容，再投票找他出來。
- 🃏 **德州撲克**：底牌只有自己的手機看得到，每人自填本金，寫明自己有什麼牌型和要跟多少。
- 🦀 **魚蝦蟹**：每人自填本金，輪流做莊，籌碼面額和每局上限都可以改。
- 🎲 **賭大小**：大小單雙、三軍、對子、圍骰、長牌、總和，賠率跟澳門的骰寶規章。
- 🏮 **行大運**：40 格港澳地圖，可以買舖、起樓、拍賣、交易、賭馬。每輪還有八號風球、黃金周、煙花匯演等全城大事。

每個遊戲都有圖文介紹，可以用廣東話讀出來。

## 進度

| 步驟 | 內容                     | 狀態                    |
| :--: | ------------------------ | ----------------------- |
|  1   | 規則和單機試玩版         | ✅ 完成                 |
|  2   | 真正的多人房間和麻雀開枱 | 🔨 已上線，等待真機測試 |
|  3   | 魚蝦蟹和賭大小多人版     | ⏳                      |
|  4   | 行大運多人版             | ⏳                      |

> 麻雀開枱、魚蝦蟹、賭大小、大話骰、誰是臥底、德州撲克和行大運都是真人連線，每人用自己的手機。電腦對手只在首頁的「跟電腦試玩」出現。未用真手機試。

## 在自己的電腦打開

需要 Node.js 22.19 或以上：

```sh
git clone https://github.com/stevennnccc/LunarBox.git
cd LunarBox
npm install
npm run dev
```

然後打開畫面顯示的網址，通常是 <http://localhost:8787>。只想看單機版，可以用 `python3 -m http.server 8000`，不用安裝任何東西。

想放上網，看 [docs/DEPLOY.md](docs/DEPLOY.md)。

## 想一起做？

- **AI 或工程師**：先讀 [AGENTS.md](AGENTS.md)，再看[程式結構](docs/ARCHITECTURE.md)和[檢查清單](docs/REVIEW.md)。
- **想改地名、價錢或卡片文字**：看[自己改內容](docs/EDITING.md)，在瀏覽器就可以改。

原生 HTML、CSS 和 JavaScript，沒有框架。房間用 Cloudflare Workers 和 Durable Objects。圖案、音效和背景音樂都由程式畫出和合成。

## 使用須知和免責聲明

- 非商業：LunarBox 是給親友聚會私下娛樂用的非商業作品。
- 只記數：網頁只幫忙記數，不收款、不轉帳、不抽成，也不提供任何投注服務。
- 自行核對：帳目由玩家自己輸入，結算只供參考。請大家互相核對，怎樣付款由你們自己決定和負責。
- 未成年人：請不要參與涉及金錢的玩法。玩之前，請先了解並遵守所在地的法律。
- 原創作品：「行大運」是原創作品，與 Monopoly（大富翁）及其權利人無關。地圖上的地名和交通只作背景，不代表有關機構、商戶或品牌的參與或認可。
- 私隱：開房後，名字、頭像和帳目會存在網上伺服器，知道房號的人可以加入房間。請用暱稱，不要填真實資料。最後一次改動後 14 日會自動刪除。
- 免責：作品按現況提供，不保證沒有錯誤，也不保證隨時可以使用。

這是一般說明，未經律師審閱，不是法律意見。

QR code 由 [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator)（MIT 授權）產生。粵語介紹是電腦合成的聲音，不是真人錄音：用 [hk-cantonese-cc0-qwen3-tts](https://huggingface.co/jmtl/hk-cantonese-cc0-qwen3-tts)（改自 [Qwen3-TTS](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base)，兩者都是 Apache-2.0，聲線資料來自 Mozilla Common Voice，CC0）。背景音樂為本專案原創，由程式合成。
