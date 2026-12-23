<div align="center">

<img src="logo.png" width="150" alt="LunarBox 紅色利是封標誌" />

# LunarBox 新年糖果盒

**新年和親友一起玩：麻將記帳、魚蝦蟹、賭大小，還有由香港行到澳門的「行大運」。**

不用下載，打開網頁就玩。只記數，不收錢。

[玩法和規格](docs/SPEC.md) · [計劃](docs/ROADMAP.md) · [進度紀錄](docs/CHANGELOG.md) · [自己改內容](docs/EDITING.md)

</div>

![行大運的棋盤：四十格由香港到澳門，每格寫着舖名、主人和樓層](docs/img/board.png)

## 四樣玩法

<table>
  <tr>
    <td width="25%"><img src="docs/img/home.png" alt="首頁糖果盒" /></td>
    <td width="25%"><img src="docs/img/mahjong.png" alt="麻將記帳" /></td>
    <td width="25%"><img src="docs/img/settle.png" alt="結算：誰轉多少給誰" /></td>
    <td width="25%"><img src="docs/img/fish.png" alt="魚蝦蟹開骰" /></td>
  </tr>
  <tr>
    <td align="center"><b>糖果盒</b><br />選一格開始玩</td>
    <td align="center"><b>麻將記帳</b><br />點人，填金額</td>
    <td align="center"><b>結算</b><br />用最少次數清帳</td>
    <td align="center"><b>魚蝦蟹</b><br />向上那面就是結果</td>
  </tr>
</table>

- 🀄 **麻將記帳**：你要給誰錢，就點那個人，填金額。打完牌馬上看到誰轉多少給誰。
- 🦀 **魚蝦蟹**：每人自填本金，輪流做莊，籌碼面額和每局上限都可以改。
- 🎲 **賭大小**：大小單雙、三軍、對子、圍骰、長牌、總和，賠率跟澳門的骰寶規章。
- 🏮 **行大運**：40 格港澳地圖，可以買舖、起樓、拍賣、交易、賭馬。每輪還有八號風球、黃金周、煙花匯演等全城大事。

每個遊戲都有圖文介紹，可以用廣東話讀出來。

## 進度

| 步驟 | 內容 | 狀態 |
| :-: | --- | --- |
| 1 | 規則和單機試玩版 | ✅ 完成 |
| 2 | 真正的多人房間和麻將記帳 | 🔨 製作中 |
| 3 | 魚蝦蟹和賭大小多人版 | ⏳ |
| 4 | 行大運多人版 | ⏳ |

> 現在是試玩版，其他玩家由程式模擬，未連接真實房間。

## 在自己的電腦打開

不用安裝，也不用編譯：

```sh
git clone https://github.com/stevennnccc/LunarBox.git
cd LunarBox
python3 -m http.server 8000
```

然後打開 <http://localhost:8000>。

## 想一起做？

- **AI 或工程師**：先讀 [AGENTS.md](AGENTS.md)，再看[程式結構](docs/ARCHITECTURE.md)和[檢查清單](docs/REVIEW.md)。
- **想改地名、價錢或卡片文字**：看[自己改內容](docs/EDITING.md)，在瀏覽器就可以改。

原生 HTML、CSS 和 JavaScript，沒有框架。圖案和音效都由程式畫出和合成。

## 說明

這是親友聚會用的非商業作品，不涉及真錢交易。「行大運」的名稱、版面、圖案和文字都是原創。
