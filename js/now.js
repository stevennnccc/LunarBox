// 進房後的首頁：現在哪個遊戲正在玩，一按就過去。沒有人在玩的不顯示
// 每個遊戲回傳 [網址, 正在玩的人, 說明, 最後有動作的時間]，沒有開始就回傳空
const NOWQUIET = 10 * 60000, // 這麼久沒有動作就當作停了
  NOWMJ = 2 * 3600000; // 麻雀打完一局才記一次，所以等耐一點
const nowGames = () => {
  const { room } = NET,
    { tb, mj, mp, lr, sp, pk } = room,
    st = room.bd?.st,
    ct = CK && st && CK.g === st.gid ? CK.ch : 0,
    // 時間由伺服器寫，每部手機的時鐘未必準
    here = Date.now() + (NET.skew || 0),
    seats = tb ? Object.keys(tb.buy).map(Number) : [],
    table = (g) => tb?.[g].at && here - tb[g].at < NOWQUIET && [g, seats, `第 ${tb[g].n} 局，${seats.length} 人入座`];
  return [
    st &&
      st.ph !== 'over' && [
        'board',
        RoomRules.seated(st),
        `第 ${+st.round} 輪，${RoomRules.seated(st).length} 人在玩`,
        !!ct && Date.now() - ct > NOWQUIET,
      ],
    lr && lr.ph !== 'idle' && here - lr.at < NOWQUIET && ['liar', lr.in, `第 ${lr.n} 鋪，${lr.in.length} 人在玩`],
    sp && sp.ph !== 'idle' && here - sp.at < NOWQUIET && ['spy', sp.in, `第 ${sp.n} 局第 ${sp.r} 輪，${sp.in.length} 人在玩`],
    pk && pk.ph !== 'idle' && here - pk.at < NOWQUIET && ['poker', pk.in, `第 ${pk.n} 鋪，${pk.in.length} 人在玩`],
    mp &&
      (mp.ph === 'play' || mp.ph === 'claim') &&
      here - (mp.at || 0) < NOWQUIET && [
        'mahjong',
        mp.p.filter((id) => id > 0),
        `${WIND[mp.wind || 0]}圈第 ${mp.round || 1} 局，${mp.p.length} 人在打`,
      ],
    table('fish'),
    table('dice'),
    mj?.on && here - Math.max(room.mjAt || 0, room.tx.at(-1)?.at || 0) < NOWMJ && ['mahjong', mj.p, `${WIND[mj.r]}圈，4 人在打`],
  ].filter(Boolean);
};
const nowBar = () =>
  `<div id="now" role="status">${nowGames()
    .map(([g, ids, sub, stop]) => {
      const mine = ids.includes(NET.me),
        quiet = stop || !ids.some((id) => NET.online.includes(id));
      // 停了的一盤，只提醒有份玩的人
      if (quiet && !mine) return '';
      return `<a class="nowg ${quiet ? 'quiet' : ''}" href="#${g}"><i></i><span><b>${NAME[g]}${quiet ? '未玩完' : '進行中'}</b><small>${sub}</small></span><em>${mine ? '返回遊戲' : g === 'board' ? '去觀戰' : '去看看'}</em></a>`;
    })
    .join('')}</div>`;
// 行大運每走一步都有更新，只換這一格，不重畫首頁
const nowPaint = () => {
  const e = document.getElementById('now');
  if (!e || !inRoom()) return;
  const h = nowBar();
  if (e.outerHTML !== h) e.outerHTML = h;
};
