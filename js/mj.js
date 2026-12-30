// 麻將：座位、抽莊、場風、連莊和連胡的畫面。規則在 js/mj-rules.js，記帳在 js/pages.js
const WIND = ['東', '南', '西', '北'],
  SEAT = ['你', '下家', '對家', '上家'],
  SIDE = ['', '右手邊', '對面', '左手邊'];
// 只屬於這部手機：at 正在看哪個畫面（'' 平時、seat 座位、fix 更改），sel 想移動的人（人員編號），own 重新抽莊，err 未能做到的原因
const MJ = { at: '', sel: null, own: 0, err: '' };
const wtile = (w, c = '') => `<b class="wtl ${c}">${WIND[w]}</b>`;
const mjSec = (h) => `<section class="card mjw">${MJ.err ? `<p class="hint win" role="alert">${E(MJ.err)}</p>` : ''}${h}</section>`;
// 畫面用 0 號是自己的編號；房間用人員編號。單人試玩兩者一樣
const mjIds = () => S.mjid || S.names.map((_, i) => i);
// 這一頁主要用來記帳，所以平時只有一小行，按了才展開（MJ.at 是 open、seat 或 fix）
const mjModeSw = () => {
  const p = S.mjm === 'play';
  return `<div class="mjp-sw" role="tablist" aria-label="麻雀模式"><button role="tab" aria-selected="${!p}" data-a="mjm" data-i="book">記帳開枱</button><button role="tab" aria-selected="${p}" data-a="mjm" data-i="play">直接打牌</button></div>`;
};
// 切換「記帳開枱」與「直接打牌」。切換列放在 .mjw 和 .led 外面，維持原本記帳介面間距
const mjBookView = V.mahjong;
V.mahjong = () => (S.mjm === 'play' ? mjPlayView() : mjBookView().replace('</header>', '</header>' + mjModeSw()));
const mjCard = () => {
  const M = S.mj || MjRules.fresh();
  if (MJ.at === 'fix' && M.on) return mjFix(M);
  if (MJ.at === 'seat' || (MJ.at && !M.on)) return mjTable(M);
  if (MJ.at === 'open') return mjPlay(M);
  return mjStrip(M);
};
// 連莊和連胡
const mjLuck = (M) => [
  ...(MjRules.optOf(M, 'stay') && M.k ? [zh`${E(S.names[M.p[M.d]])}連莊 ${M.k} 次`] : []),
  ...(MjRules.optOf(M, 'hu') ? M.win || [] : []).filter((x) => x[1] > 1).map(([x, n]) => zh`${E(S.names[x])}連胡 ${n} 次`),
];
const mjBills = (M) => (M.cur?.h === M.h ? MjRules.live(M.cur, S.tx) : []);
// 上一局怎樣完
const mjLast = (M) => {
  const L = mjBills(M);
  if (!M.last?.ws) return '';
  if (!M.last.ws.length) return '流局';
  return zh`${M.last.ws.map((x) => E(S.names[x] || '')).join('、')}${L.some((x) => x.z) || new Set(L.flatMap((x) => x.f)).size > 2 ? '自摸' : '贏'}`;
};
// 這一場打了多久
const mjCount = (M) => `第 ${(M.q || 0) + 1} 圈・共打了 ${M.n || 0} 局`;
// 分開記的自摸和一炮多響：可以合併，合併錯了也可以分開
const mjJoin = (M) =>
  MjRules.twin(M, S.tx)
    ? '<button data-a="mjjoin" class="mjf">跟上一局是同一局</button>'
    : mjBills(M).length > 1
      ? '<button data-a="mjsplit" class="mjf">最後一筆是另一局</button>'
      : '';
function mjStrip(M) {
  if (!M.on) {
    const n = M.p.filter((x) => x !== null).length;
    return mjSec(
      `<div class="row"><b class="x">${n ? `${n} 人已選座位` : '座位、抽莊和風位'}</b><button data-a="mjat" data-i="seat">${n && !M.p.includes(0) ? '選座位' : n === 4 ? '抽莊' : n ? '看座位' : '開始'}</button></div>`,
    );
  }
  const me = M.p.indexOf(0),
    luck = mjLuck(M),
    last = mjLast(M);
  return mjSec(
    `<div class="row mjl"><button class="x" data-a="mjat" data-i="open" aria-expanded="false" aria-label="座位和風位，按一下展開">${M.opt.round ? `<b>${WIND[M.r]}圈</b>` : ''}${M.opt.seat && me >= 0 ? `<b>你${WIND[MjRules.windOf(M, me)]}位</b>` : ''}<span>${zh`${E(S.names[M.p[M.d]])}做莊`}</span><i aria-hidden="true">▾</i></button>${MjRules.optOf(M, 'auto') ? `<button data-a="mjend" data-i="-1" aria-label="流局（${M.opt.keep ? '莊家繼續做' : '下一位做莊'}）">流局</button>` : '<button data-a="mjat" data-i="open">打完</button>'}</div>${
      S.to < 0
        ? `<p class="mjm" role="status"><span>${mjCount(M)}</span>${last ? zh`<span>上一局${last}</span>` : ''}${luck.map((x) => `<b>${x}</b>`).join('')}</p>`
        : ''
    }${S.to < 0 ? mjJoin(M) : ''}`,
  );
}
// 座位圖：自己在下面，右手邊是下家，跟真的枱一樣。未坐低的人，就用第一個坐低的人做標準
function mjTable(M) {
  const ids = mjIds(),
    me = M.p.indexOf(0),
    ref =
      me >= 0
        ? me
        : Math.max(
            0,
            M.p.findIndex((x) => x !== null),
          ),
    sel = MJ.sel === null ? -1 : ids.indexOf(MJ.sel),
    left = S.names.map((_, i) => i).filter((i) => !M.p.includes(i) && !S.out?.[i]),
    open = M.p.filter((x) => x === null).length,
    none = open === 4,
    off = inRoom() && NET.st !== 'on',
    slot = (k) => {
      const i = (ref + k) % 4,
        x = M.p[i];
      if (x === null)
        return `<button class="sl${k} emp" data-a="mjsit" data-i="${i}"><b>空位</b><small>${none ? '點這裡坐低' : k ? zh`${me >= 0 ? '你' : E(S.names[M.p[ref]])}的${SIDE[k]}` : ''}</small></button>`;
      return `<button class="sl${k}" data-a="mjsit" data-i="${i}" aria-pressed="${x === sel}">${av(x)}<b>${E(S.names[x])}</b><small>${me >= 0 ? SEAT[k] : ''}${M.on ? `　${WIND[MjRules.windOf(M, i)]}${i === M.d ? ' 莊' : ''}` : ''}</small></button>`;
    },
    tip =
      sel >= 0
        ? zh`點${sel ? E(S.names[sel]) : '你'}要坐的位。${M.p.includes(sel) ? '有人的位就會對調。' : '有人的位就會代替他。'}`
        : me < 0 && open
          ? '你坐哪裡？點一個空位。'
          : open
            ? '等其他人在自己的手機選位。沒有手機的人，點他的名字，再點空位。'
            : '想換位，點一個人，再點他要坐的位。';
  return mjSec(`<h2>${M.on ? '換位' : '大家坐哪裡？'}</h2><p role="status">${tip}</p>
<div class="mjb">${[0, 1, 2, 3].map(slot).join('')}<div class="mid">${M.on ? `${WIND[M.r]}圈` : open ? `還差 ${open} 人` : '坐齊了'}</div></div>
${left.length ? `<h3>${open ? '未坐低' : '不在這一枱'}</h3><div class="row wrap">${left.map((i) => `<button data-a="mjsel" data-i="${ids[i]}" aria-pressed="${i === sel}">${av(i)}${i ? E(S.names[i]) : '你'}</button>`).join('')}</div>` : ''}
${sel >= 0 && !M.on && M.p.includes(sel) ? '<button data-a="mjup" class="mjf">離開座位</button>' : ''}
${left.length < open ? '<p class="mjt">人數不夠四個。有人沒有手機，可以在<a href="#players">房間成員</a>按「加一位」。</p>' : ''}
${
  M.on && !MJ.own
    ? `<p class="mjt">風位跟座位走：換位之後，坐在莊位的人就是莊家。記帳不受影響。</p><button class="go" data-a="mjat" data-i="">完成</button><button data-a="mjown" data-i="1" class="mjf">重新抽莊</button>`
    : `<div class="mjg"><button class="go" data-a="mjdraw" data-i="bank" ${open || off ? 'disabled' : ''}>${off ? '連線後才可以抽' : '抽誰做莊'}</button>
<button data-a="mjdraw" data-i="seat" class="mjf" ${open || off ? 'disabled' : ''}>抽風位，連座位一起抽</button></div>
${open ? '' : `<h3>不用抽，由誰做莊？</h3><div class="g4">${M.p.map((x, i) => `<button data-a="mjdraw" data-i="pick" data-w="${i}">${E(S.names[x])}</button>`).join('')}</div>`}
${M.on ? '<p class="mjt">重新抽會由東圈第 1 局開始，連莊和連胡由零計。</p>' : ''}<button data-a="mjat" data-i="" class="mjf">${M.on ? '取消' : '收起'}</button>`
}`);
}
function mjPlay(M) {
  const me = M.p.indexOf(0),
    from = me < 0 ? M.d : me,
    O = M.opt,
    mine = me < 0 ? -1 : MjRules.windOf(M, me),
    done = M.lap > 0 && M.r === 0 && M.d === M.s && !M.k,
    luck = mjLuck(M),
    bills = mjBills(M).length,
    last = mjLast(M),
    auto = MjRules.optOf(M, 'auto'),
    tai = [O.round ? M.r : -1, O.seat ? mine : -1].filter((x) => x >= 0),
    tiles = `${O.round ? `<div>${wtile(M.r)}<span><small>場風</small><b>${WIND[M.r]}圈</b><small>第 ${(M.q || 0) + 1} 圈</small></span></div>` : ''}${O.seat && mine >= 0 ? `<div>${wtile(mine)}<span><small>你的風位</small><b>${WIND[mine]}位</b><small>${mine ? '閒家' : '你做莊'}</small></span></div>` : ''}`;
  return mjSec(`${tiles ? `<div class="mjn">${tiles}</div>` : ''}${
    mine >= 0 && tai.length
      ? `<p class="mjt">對你有番的風：${tai.length > 1 && tai[0] === tai[1] ? `${WIND[mine]}（場風和風位都是，計兩次）` : [O.round ? `${WIND[M.r]}（場風）` : '', O.seat ? `${WIND[mine]}（風位）` : ''].filter(Boolean).join('、')}</p>`
      : ''
  }<p class="mjt">這一場：${mjCount(M)}</p>${luck.length ? `<div class="mjk" role="status">${luck.map((x) => `<b>${x}</b>`).join('')}</div>` : ''}${done ? '<p class="mjt" role="status"><b>打完四圈了。可以繼續打，或者換位、重新抽莊。</b></p>' : ''}
${auto ? '' : '<h3>打完一局，點贏的人</h3>'}<div class="mjs">${[0, 1, 2, 3]
    .map((k) => {
      const i = (from + k) % 4,
        x = M.p[i],
        w = MjRules.windOf(M, i),
        n = O.seat ? WIND[w] : '';
      const tag = auto ? 'div' : 'button';
      return `<${tag} ${auto ? '' : `data-a="mjend" data-i="${i}"`} class="${w ? '' : 'dlr'}">${me < 0 ? '' : `<small>${SEAT[k]}</small>`}${av(x)}<span>${E(S.names[x])}</span><b>${w ? n || '閒' : `${n} 莊`}</b>${auto ? '' : '<i>贏</i>'}</${tag}>`;
    })
    .join('')}</div>
${auto ? '<p class="mjt">打完照常記帳，誰收錢就算誰贏。</p>' : ''}<button data-a="mjend" data-i="-1" class="mjf">流局<small>（${O.keep ? '莊家繼續做' : '下一位做莊'}）</small></button>
${last ? zh`<p class="mjt">上一局${last}，現在${E(S.names[M.p[M.d]])}做莊。${bills ? '計錯可以按「上一步」，不會刪帳。' : ''}</p>` : ''}${mjJoin(M)}
<div class="g3 mjo"><button data-a="mjundo" ${M.was.length ? '' : 'disabled'}>上一步</button><button data-a="mjat" data-i="seat">換位</button><button data-a="mjat" data-i="fix">更改</button></div><button class="go mjf" data-a="mjat" data-i="">收起</button>`);
}
// 每種打法要記的東西不同，所以逐項開關。改了全枱一樣
const MJO = [
  ['auto', '由記帳判斷誰贏', '誰收到錢就算誰贏，不用自己點'],
  ['round', '場風', '東圈、南圈、西圈、北圈'],
  ['seat', '風位', '自己是東、南、西還是北'],
  ['stay', '連莊提醒', '莊家連續做了幾次'],
  ['hu', '連胡提醒', '同一個人連續贏了幾局，流局就由頭計'],
];
const mjFix = (M) => {
  const sw = (k, a, b) =>
    `<button class="mjq" role="switch" aria-checked="${!!MjRules.optOf(M, k)}" data-a="mjopt" data-i="${k}"><span><b>${a}</b><small>${b}</small></span><i>${MjRules.optOf(M, k) ? '開' : '關'}</i></button>`;
  return mjSec(`<h2>更改</h2><p class="sm">全枱的手機會一起改。</p>
<h3>誰做莊</h3><div class="g4">${M.p.map((x, i) => `<button data-a="mjto" data-w="d" data-i="${i}" aria-pressed="${M.d === i}">${E(S.names[x])}</button>`).join('')}</div>
<h3>場風</h3><div class="g4">${WIND.map((w, i) => `<button data-a="mjto" data-w="r" data-i="${i}" aria-pressed="${M.r === i}">${w}</button>`).join('')}</div>
<h3>連莊次數</h3><div class="g3 mjy"><button data-a="mjto" data-w="c" data-i="${M.k - 1}" aria-label="減一次" ${M.k ? '' : 'disabled'}>−</button><b>${M.k} 次</b><button data-a="mjto" data-w="c" data-i="${M.k + 1}" aria-label="加一次">＋</button></div>
${MjRules.optOf(M, 'auto') ? `<h3>有一局沒有記帳？點贏的人</h3><div class="g4">${M.p.map((x, i) => `<button data-a="mjend" data-i="${i}">${E(S.names[x])}</button>`).join('')}</div>` : ''}
<h3>要記住什麼</h3>${MJO.map((o) => sw(...o)).join('')}
<h3>流局之後</h3><div class="g2">${[
    [1, '莊家繼續做'],
    [0, '下一位做莊'],
  ]
    .map(([v, t]) => `<button data-a="mjkeep" data-i="${v}" aria-pressed="${!!M.opt.keep === !!v}">${t}</button>`)
    .join('')}</div><button class="go mjf" data-a="mjat" data-i="">完成</button>`);
};

// 送出一個動作。房間交給伺服器，試玩就在這部手機計
const mjNow = () => (inRoom() ? look().mj : S.mj) || MjRules.fresh();
const mjMe = () => (inRoom() ? NET.me : 0);
function mjSend(o) {
  MJ.err = '';
  const op = { k: 'mj', h: mjNow().h, ...o };
  if (inRoom()) return send(op);
  op.id = newId();
  const was = S.mj?.draw?.id,
    go = (op) => (S.mj = MjRules.step(S.mj, op, (i) => i in S.names, R, Date.now(), S.tx).mj || S.mj);
  go(op);
  // 試玩：自己坐低之後，電腦坐滿其餘的空位
  if (op.a === 'sit')
    S.names.forEach((_, who) => {
      const i = S.mj.p.indexOf(null);
      if (i >= 0 && !S.mj.p.includes(who)) go({ a: 'sit', who, i, at: null });
    });
  if (S.mj?.draw && S.mj.draw.id !== was) mjShow(S.mj.draw, S.names, S.av, 0);
}
const MJA = {
  mjat(d) {
    Object.assign(MJ, { at: d.i, sel: null, own: 0 });
  },
  mjown() {
    MJ.own = 1;
  },
  mjsel(d) {
    MJ.sel = MJ.sel === +d.i ? null : +d.i;
  },
  mjsit(d) {
    MJ.err = '';
    const M = mjNow(),
      i = +d.i,
      at = M.p[i],
      me = mjMe();
    if (MJ.sel === null && at !== null) return void (MJ.sel = at);
    const who = MJ.sel ?? (M.p.includes(me) ? null : me);
    MJ.sel = null;
    if (who === null || who === at) return;
    mjSend({ a: 'sit', who, i, at });
  },
  mjup() {
    mjSend({ a: 'up', who: MJ.sel });
    MJ.sel = null;
  },
  mjdraw(d) {
    mjSend({ a: 'start', how: d.i, d: d.w === undefined ? undefined : +d.w });
    Object.assign(MJ, { at: '', sel: null, own: 0 });
  },
  mjend(d) {
    mjSend({ a: 'end', w: +d.i });
  },
  mjjoin() {
    mjSend({ a: 'join' });
  },
  mjsplit() {
    mjSend({ a: 'split' });
  },
  mjundo() {
    mjSend({ a: 'undo' });
  },
  mjto(d) {
    const { r, d: b } = mjNow();
    mjSend({ a: 'fix', r, d: b, [d.w]: +d.i });
  },
  mjopt(d) {
    mjSend({ a: 'opt', o: d.i, v: MjRules.optOf(mjNow(), d.i) ? 0 : 1 });
  },
  mjkeep(d) {
    mjSend({ a: 'opt', o: 'keep', v: +d.i });
  },
};
Object.assign(RA, MJA);

// 抽的大畫面：四隻牌逐隻翻開，東最後才開。關閉動畫的裝置直接顯示結果
function mjShow(D, names, avs, me) {
  document.querySelector('.thr')?.remove();
  const cm = calm(),
    gap = 650,
    end = cm ? 0 : 500 + gap * 4,
    east = D.w.indexOf(0),
    mine = D.p.indexOf(me),
    e = document.createElement('div');
  e.className = 'thr mjd';
  e.setAttribute('role', 'status');
  e.innerHTML = `<div class="tq">${D.how === 'seat' ? '抽風位' : '抽誰做莊'}</div><div class="mjr">${D.p
    .map(
      (id, i) =>
        `<div style="--d:${500 + (3 - D.w[i]) * gap}ms" class="${D.w[i] ? '' : 'dlr'}"><span class="fl">${wtile(D.w[i], 'big')}<i></i></span><span class="av" aria-hidden="true">${avp(avs[i])}</span><span>${E(names[i])}</span></div>`,
    )
    .join(
      '',
    )}</div><div class="mje" style="--d:${end}ms"><strong>${zh`${E(names[east])}做莊`}</strong>${mine < 0 ? '' : `<span>你是${WIND[D.w[mine]]}位</span>`}${D.how === 'seat' ? '<span>由東開始，逆時針坐：東、南、西、北</span>' : ''}<span class="tap">點一下繼續</span></div>`;
  document.body.append(e);
  const T = [];
  if (!cm) for (let i = 0; i < 4; i++) T.push(setTimeout(() => e.isConnected && snd('chip'), 500 + i * gap));
  T.push(setTimeout(() => e.isConnected && snd('lucky'), end));
  T.push(setTimeout(() => e.remove(), end + 8000));
  e.onclick = () => {
    T.forEach(clearTimeout);
    e.remove();
  };
}
// 房間裡有人改了：正在看麻將頁的手機會見到抽莊；有人連莊或連胡就響一響
const mjHear = (old, M) => {
  if (!M || cur() !== 'mahjong') return;
  if (M.draw && M.draw.id !== old?.draw?.id) {
    const who = M.draw.p.map((id) => RoomRules.person(NET.room, id));
    Object.assign(MJ, { at: '', sel: null, own: 0 });
    mjShow(
      M.draw,
      who.map((p) => p?.name || ''),
      who.map((p) => p?.av || 0),
      NET.me,
    );
  } else if (
    old &&
    ((M.opt.stay && M.k > old.k) || (M.opt.hu && (M.win || []).some(([x, n]) => n > 1 && n > (old.win?.find((y) => y[0] === x)?.[1] || 0))))
  )
    snd('result');
};
