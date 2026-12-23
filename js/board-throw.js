// 大力或細力擲骰：按住「擲骰」「開骰」「試搖」蓄力，放手擲出；快速點一下就普通擲
// 行大運和賭枱共用，按鈕加 class「thw」就可以。力度只改變動畫和聲音。點數另外用亂數決定，跟力度沒有關係
const TAP = 220, // 按多久才算蓄力，毫秒
  FULL = 1300; // 按多久到最大力
const forceName = (p) => (p < 34 ? '細力' : p < 75 ? '中力' : '大力');
let force = -1; // 剛放手的力度，擲出時用一次
const takeForce = () => {
  const p = force;
  force = -1;
  return p;
};
{
  let id = null,
    t0 = 0,
    tick = 0,
    said = '',
    act = '', // 按住的是哪個掣，重畫之後仍然認得
    done = 0; // 剛剛放手擲出的時間
  const btn = () => document.querySelector(`.thw[data-a="${act}"]`),
    now = () => Math.min(100, Math.max(0, ((performance.now() - t0 - TAP) / (FULL - TAP)) * 100)),
    held = () => performance.now() - t0 > TAP;
  const show = () => {
    const b = btn();
    if (id === null || !b || b.disabled) return stop();
    if (held()) {
      const p = now(),
        n = forceName(p);
      b.classList.add('hold');
      b.classList.toggle('max', p >= 75);
      b.style.setProperty('--p', p + '%');
      if (n !== said) {
        said = n;
        b.querySelector('span').innerHTML = `${n}！<small>${act === 'broll' ? '放手擲出' : '放手搖骰'}</small>`;
        snd('chip');
      }
    }
    tick = requestAnimationFrame(show);
  };
  const stop = () => {
    cancelAnimationFrame(tick);
    id = null;
    const b = btn();
    if (said && b) {
      // 取消了：回復原來的字
      b.classList.remove('hold', 'max');
      b.style.removeProperty('--p');
      b.querySelector('span').innerHTML = b.dataset.t || '擲骰';
    }
    said = '';
  };
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest?.('.thw');
    if (!b || b.disabled || (e.pointerType === 'mouse' && e.button)) return;
    b.dataset.t = b.querySelector('span').innerHTML;
    id = e.pointerId;
    act = b.dataset.a;
    t0 = performance.now();
    force = -1;
    show();
  });
  document.addEventListener('pointerup', (e) => {
    if (e.pointerId !== id) return;
    const go = held(),
      p = Math.round(now()),
      on = document.elementFromPoint(e.clientX, e.clientY)?.closest('.thw');
    stop();
    if (go) done = performance.now();
    // 長按之後，有些手機不會再送出 click，所以在這裡直接擲，之後的 click 由下面擋住
    if (!go || on?.dataset.a !== act || on.disabled) return;
    force = p;
    if (!action(act)(on.dataset)) draw();
    force = -1;
  });
  document.addEventListener('pointercancel', (e) => e.pointerId === id && stop());
  document.addEventListener(
    'click',
    (e) => {
      if (performance.now() - done < 500 && e.target.closest?.('.thw')) e.stopPropagation();
    },
    true,
  );
  // 長按不要彈出瀏覽器選單
  document.addEventListener('contextmenu', (e) => e.target.closest?.('.thw') && e.preventDefault());
}
