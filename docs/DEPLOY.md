# 放上網

網站和房間伺服器放在同一個 Cloudflare Worker。連接 GitHub 後，每次 commit 到 `main` 都會自動更新網站。

## 第一次設定（在瀏覽器做）

1. 開一個免費的 [Cloudflare 帳號](https://dash.cloudflare.com/sign-up)。
2. 打開 [Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages)，按 **Create application**。
3. 選 **GitHub**，按提示登入，選 `LunarBox` 這個 repo。只給這一個 repo 的權限就可以。
4. 名稱一定要是 `lunarbox`，和 `wrangler.jsonc` 的 `name` 一樣，否則會失敗。
5. Build command 留空（版本由 `wrangler.jsonc` 的 `build` 自動產生）。Deploy command 用 `npx wrangler deploy`。按 **Save and Deploy**。
6. 完成後會有一個 `https://lunarbox.….workers.dev` 網址，這就是傳給親友的網站。

步驟按 [Cloudflare 官方說明](https://developers.cloudflare.com/workers/ci-cd/builds/)整理，畫面文字可能會改。2026-12-23 已照做一次成功。中文版畫面是「建立應用程式」→「從 Git 儲存庫」→「連接 GitHub」。

## PR 上的紅色 `Workers Builds`

`main` 以外的 branch，Cloudflare 會跑 `npx wrangler preview`，而 `wrangler.jsonc` 沒有 `previews`，所以估計一定會失敗。不影響 `main` 和正式網站。

- 不需要預覽：在 Cloudflare 的 `lunarbox` → **Settings** → **Build** → **Branch control** 關掉預覽。
- 需要預覽：在 `wrangler.jsonc` 加 `"previews": { "durable_objects": { "bindings": [{ "name": "ROOMS", "class_name": "Room" }] } }`。預覽有自己的房間資料，但網址會公開貼在 PR。

參考 [Cloudflare 的預覽設定](https://developers.cloudflare.com/workers/previews/configuration/)。

## 上線後要試

- [ ] 用 WeChat 掃首頁的 QR code，可以打開並加入
- [ ] 兩部手機互相看到對方記的帳
- [ ] 鎖屏一分鐘再打開，會自動重新連線
- [ ] 開飛航模式記一筆，關掉後會補回
- [ ] WeChat 內的音效、複製連結、右上角「…」分享
- [ ] iPhone 和 Android 都試
- [ ] 在 Safari 和 Chrome 加到主畫面，圖示和全螢幕正常，頂部不被瀏海遮住
- [ ] 更新網站後，已經打開的手機返回首頁會換上新版本

## 費用和限制

免費方案的 Durable Objects 每日有 100,000 次請求和 13,000 GB-s 運算時間，超出後當日的操作可能失敗。親友聚會應該遠遠用不完。以 [官方價目](https://developers.cloudflare.com/durable-objects/platform/pricing/) 為準。

## 用指令上線

```sh
npx wrangler login
npm run deploy
```

不上傳的檔案列在 `.assetsignore`。新增不想公開在網站的檔案時，記得加進去。
