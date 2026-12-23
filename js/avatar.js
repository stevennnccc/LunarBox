// 頭像
// 頭像：八個港澳小物、八隻動物、六個魚蝦蟹圖案、兩個賀年圖案、一隻長頸恐龍。只可以加在最後，因為房間記住的是編號
const eye = (y, a = 11, b = 21, r = 1.7) =>
  `<circle cx="${a}" cy="${y}" r="${r}" fill="#2b1a1a"/><circle cx="${b}" cy="${y}" r="${r}" fill="#2b1a1a"/>`;
const ANI = [
  [
    '羊',
    `<path d="M6 13q-5 1-5 6 5 1 7-3Zm20 0q5 1 5 6-5 1-7-3Z" fill="#e8b9a0"/><circle cx="9" cy="10" r="5" fill="#fff" stroke="#d9cdbd"/><circle cx="16" cy="7" r="5.500" fill="#fff" stroke="#d9cdbd"/><circle cx="23" cy="10" r="5" fill="#fff" stroke="#d9cdbd"/><path d="M8 13q8-4 16 0 1 9-3 14-5 4-10 0-4-5-3-14Z" fill="#f3cdb6"/>${eye(17, 12, 20)}<path d="M14 23q2 2 4 0" stroke="#8a4a3a" stroke-width="1.500" fill="none"/>`,
  ],
  [
    '貓',
    `<path d="M4 4l8 5h8l8-5-1 15q-3 9-11 9T5 19Z" fill="#f0a03c"/><path d="M6.500 8l3.500 3-3 3Zm19 0L22 11l3 3Z" fill="#ffd9c2"/><path d="M13 9l1 4m2-4v4m3-4-1 4" stroke="#c4721a" stroke-width="1.600"/>${eye(17)}<path d="m14.500 20 1.500 1.500 1.500-1.500Z" fill="#c9302b"/><path d="M13 24q1.500 1 3-1 1.500 2 3 1M2 19l6 1m-6 4 6-2m22-3-6 1m6 4-6-2" stroke="#7a3f10" stroke-width="1" fill="none"/>`,
  ],
  [
    '狗',
    `<path d="M7 7q9-6 18 0l1 13q-3 8-10 8T6 20Z" fill="#d9a066"/><path d="M8 6Q0 6 1 19q4 3 7-2Zm16 0q8 0 7 13-4 3-7-2Z" fill="#8a5428"/><ellipse cx="16" cy="22" rx="6" ry="5" fill="#fff3e0"/>${eye(15)}<ellipse cx="16" cy="19.500" rx="2.400" ry="1.700" fill="#2b1a1a"/><path d="M14 24h4v2q-2 2.500-4 0Z" fill="#e0526a"/>`,
  ],
  [
    '兔',
    `<path d="M11 13Q5 1 10 0q5 1 4 12Zm10 0q6-12 1-13-5 1-4 12Z" fill="#fff" stroke="#d9c4c4"/><path d="M11 10Q8 3 10 2q3 2 2 8Zm10 0q3-7 1-8-3 2-2 8Z" fill="#ffb3c0"/><ellipse cx="16" cy="20" rx="10" ry="9.500" fill="#fff" stroke="#d9c4c4"/>${eye(19)}<circle cx="9" cy="23" r="2" fill="#ffc9d2"/><circle cx="23" cy="23" r="2" fill="#ffc9d2"/><path d="m14.500 22 1.500 1.500 1.500-1.500Z" fill="#e0526a"/><path d="M14.500 25h3v2.500h-3Z" fill="#fff" stroke="#c9a9a9" stroke-width=".7"/>`,
  ],
  [
    '熊貓',
    `<circle cx="6.500" cy="7" r="4.500" fill="#22252c"/><circle cx="25.500" cy="7" r="4.500" fill="#22252c"/><ellipse cx="16" cy="17.500" rx="12.500" ry="11.500" fill="#fff" stroke="#cfcfd6"/><ellipse cx="10.500" cy="17" rx="3.500" ry="4.300" transform="rotate(25 10.500 17)" fill="#22252c"/><ellipse cx="21.500" cy="17" rx="3.500" ry="4.300" transform="rotate(-25 21.500 17)" fill="#22252c"/><circle cx="11" cy="16.500" r="1.300" fill="#fff"/><circle cx="21" cy="16.500" r="1.300" fill="#fff"/><ellipse cx="16" cy="21.500" rx="2" ry="1.400" fill="#22252c"/><path d="M13.500 24.500q2.500 2 5 0" stroke="#22252c" stroke-width="1.300" fill="none"/>`,
  ],
  [
    '老虎',
    `<circle cx="6.500" cy="7.500" r="4.500" fill="#f29a2e"/><circle cx="25.500" cy="7.500" r="4.500" fill="#f29a2e"/><ellipse cx="16" cy="17" rx="12.500" ry="12" fill="#f29a2e"/><path d="M12 7h8m-7 3h6m-3-4v7M3.500 16l5 1m-4 4 5-1m19-4-5 1m4 4-5-1" stroke="#2b1a1a" stroke-width="1.800"/><ellipse cx="16" cy="23" rx="6" ry="4.500" fill="#fff3e0"/>${eye(17)}<path d="m14 20.500 2 2 2-2Z" fill="#c9302b"/>`,
  ],
  [
    '豬',
    `<path d="M5 4l8 4-6 6Zm22 0-8 4 6 6Z" fill="#e8798f"/><ellipse cx="16" cy="17.500" rx="12.500" ry="11.500" fill="#ffb0bf"/><ellipse cx="16" cy="21" rx="5.500" ry="4" fill="#e8798f"/><circle cx="14" cy="21" r="1.200" fill="#8a2f45"/><circle cx="18" cy="21" r="1.200" fill="#8a2f45"/>${eye(14.5, 10, 22)}`,
  ],
  [
    '青蛙',
    `<circle cx="8.500" cy="9" r="5.500" fill="#56a845"/><circle cx="23.500" cy="9" r="5.500" fill="#56a845"/><ellipse cx="16" cy="19" rx="13" ry="10" fill="#56a845"/><circle cx="8.500" cy="8.500" r="3.400" fill="#fff"/><circle cx="23.500" cy="8.500" r="3.400" fill="#fff"/>${eye(8.5, 9, 23)}<path d="M8 20q8 6 16 0" stroke="#24571c" stroke-width="1.800" fill="none" stroke-linecap="round"/><circle cx="6.500" cy="19" r="1.800" fill="#f2a0a0"/><circle cx="25.500" cy="19" r="1.800" fill="#f2a0a0"/>`,
  ],
];
const DINO = `<path d="M1 25q4 1 7-4 2-4 6-4h6q3 0 3-4V8q0-5 4-5 4 0 4 3 0 2-3 2-1 0-1 2v7q0 6-3 8v5h-4v-4h-5v4h-4v-5q-2 0-3-1-2 3-5 3Z" fill="#5cb85a" stroke="#2f7a3a" stroke-width="1" stroke-linejoin="round"/><path d="M11 23q4 2 9 0" stroke="#bfe8a8" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="13" cy="19.500" r="1.200" fill="#3f9448"/><circle cx="17" cy="19" r="1.400" fill="#3f9448"/><circle cx="20.600" cy="20" r="1" fill="#3f9448"/><circle cx="24.800" cy="11" r=".9" fill="#3f9448"/><circle cx="27" cy="5.200" r="1.100" fill="#2b1a1a"/><path d="M28.500 7.200q1 .2 1.700-.4" stroke="#24571c" stroke-width=".8" fill="none" stroke-linecap="round"/>`;
const AVN = [...TK.map((x) => x[0]), ...ANI.map((x) => x[0]), ...FACE, '利是', '風車', '恐龍'];
const avp = (k) =>
  k < 8 ? sv(TK[k][1]) : k < 16 ? sv(ANI[k - 8][1]) : k < 22 ? ic(k - 16) : k === 24 ? sv(DINO) : sv(IC[AVN[k]] || IC.利是);
const freeAv = () => {
  for (let k = 0; k < AVN.length; k++) if (!S.av.includes(k)) return k;
  return 0;
};
const avPick = (w, now) =>
  `<div class="avs" role="group" aria-label="選頭像">${AVN.map((n, k) => {
    const o = S.av.findIndex((x, j) => x === k && j !== w);
    return `<button data-a="face" data-i="${k}" data-w="${w}" aria-pressed="${now === k}" aria-label="${n}${o >= 0 ? `，${E(S.names[o])}已選` : ''}" ${o >= 0 ? 'disabled' : ''}>${avp(k)}<small>${o >= 0 ? E(S.names[o]) : n}</small></button>`;
  }).join('')}</div>`;
const stamp = (t) => {
  if (!t) return '';
  const d = new Date(t),
    p = (x) => String(x).padStart(2, '0');
  return `${d.getMonth() + 1}月${d.getDate()}日 ${p(d.getHours())}:${p(d.getMinutes())}`;
};
