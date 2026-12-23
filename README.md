# LunarBox 新年糖果盒

新年和親友一起玩的網頁，用繁體中文和港澳用語。首頁是一個紅色糖果盒，每一格打開一樣東西：

- **麻將記帳**：點要收錢的人，填金額，最後列出誰轉多少給誰。
- **魚蝦蟹**、**賭大小**：每人自填本金、輪流做莊、籌碼和上限可以自訂。
- **行大運**：由香港行到澳門的買地桌遊，40 格，有起樓、拍賣、交易、全城大事。

網頁只記數，不處理真錢。

> 目前進度：第 1 步完成，是一部裝置的試玩版，其他玩家由程式模擬。第 2 步是真正的多人房間。詳見 [docs/ROADMAP.md](docs/ROADMAP.md)。

## 馬上打開

不用安裝，也不用編譯。直接打開 `index.html`，或者在這個資料夾執行：

```sh
python3 -m http.server 8000
# 打開 http://localhost:8000
```

## 文件

| 想知道什麼 | 看哪個檔案 |
| --- | --- |
| 接手的 AI 或工程師，**由這裡開始** | [AGENTS.md](AGENTS.md) |
| 產品目標、已確認的要求、每個遊戲的規則 | [docs/SPEC.md](docs/SPEC.md) |
| 檔案結構、資料格式、程式怎樣運作 | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| 計劃、未決定的事、第 2 步的設計 | [docs/ROADMAP.md](docs/ROADMAP.md) |
| 做過什麼、改過什麼 | [docs/CHANGELOG.md](docs/CHANGELOG.md) |
| 檢查清單和已知限制 | [docs/REVIEW.md](docs/REVIEW.md) |
| 不懂程式也可以改的內容，以及怎樣直接 commit | [docs/EDITING.md](docs/EDITING.md) |
