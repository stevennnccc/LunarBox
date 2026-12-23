// 行大運的主要金額。舖價在 places.js，終局倍數在 final.js，卡片金額在 cards.js
// 改完用 node tools/balance.js 模擬一次，看有沒有太多人破產或一面倒
// 開局本金、經過起點領多少。大地圖一圈較長，所以用 goBig，特大地圖用 goMax
const MONEY = { start: 2000, go: 200, goBig: 300, goMax: 400 };
// 租金是舖價的百分之幾：[空舖, 一層, 兩層, 三層, 大酒樓]
const RENT = [20, 50, 80, 115, 150];
// 交通的租金：同一個人有 [一, 兩, 三, 四] 條
const RIDE = [60, 120, 220, 350];
