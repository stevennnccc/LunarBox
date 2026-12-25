// 編輯頁：用假的 GitHub 測試登入、修改、預覽、commit、撞改和錯誤處理。不會連到真的 GitHub
const ROOT = process.env.ROOT || 'http://127.0.0.1:8123',
  fs = require('fs'),
  path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..'),
  FILES = [
    'data/places.js',
    'data/cards.js',
    'data/festival.js',
    'data/odds.js',
    'data/money.js',
    'data/final.js',
    'data/eggs.js',
    'data/notice.js',
    'data/words.js',
    'css/style.css',
    'README.md',
  ],
  disk = () => Object.fromEntries(FILES.map((f) => [f, fs.readFileSync(path.join(root, f), 'utf8')]));
const err = [];
const ok = (name, x, more = '') => {
  console.log(x ? '✓' : '✗', name, x ? '' : more);
  if (!x) err.push(name);
};

// 假的 GitHub：commits[] 是 main 的歷史
function hub() {
  const H = { commits: [{ files: disk(), msg: 'init' }], writes: 0, race: null, deny: 0 };
  const id = (n) => String(n).padStart(40, '0'),
    head = () => H.commits.length - 1;
  let tree = null,
    made = null;
  H.push = (f) => H.commits.push({ files: { ...H.commits.at(-1).files, ...f }, msg: 'other' });
  H.route = async (r) => {
    const q = r.request(),
      u = q.url(),
      send = (status, body) =>
        r.fulfill({ status, headers: { 'access-control-allow-origin': '*' }, ...(typeof body === 'string' ? { body } : { json: body }) });
    if (q.method() === 'OPTIONS')
      return r.fulfill({
        status: 204,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-headers': '*, authorization',
          'access-control-allow-methods': '*',
        },
      });
    const raw = /raw\.githubusercontent\.com\/[^/]+\/[^/]+\/(\d{40})\/(.+)$/.exec(u);
    if (raw) return send(200, H.commits[+raw[1]].files[raw[2]]);
    const p = u.split('/LunarBox/')[1],
      b = q.postDataJSON?.();
    if (p === 'git/ref/heads/main') return send(200, { object: { sha: id(head()) } });
    if (/^git\/commits\/\d+$/.test(p)) return send(200, { tree: { sha: 't' + p.slice(-3) } });
    if (q.headers().authorization !== 'Bearer github_pat_good') return send(401, { message: 'Bad credentials' });
    if (H.deny) return send(403, { message: 'Resource not accessible by personal access token' });
    if (p === 'git/blobs') return send(201, { sha: 'b' });
    if (p === 'git/trees') {
      tree = b.tree;
      return send(201, { sha: 'new' });
    }
    if (p === 'git/commits') {
      made = { parent: +b.parents[0], msg: b.message };
      return send(201, { sha: id(made.parent + 1) });
    }
    if (p === 'git/refs/heads/main') {
      if (H.race) {
        H.push(H.race);
        H.race = null;
      }
      if (made.parent !== head() || b.force) return send(422, { message: 'Update is not a fast forward' });
      H.push(Object.fromEntries(tree.map((x) => [x.path, x.content])));
      H.commits.at(-1).msg = made.msg;
      H.writes++;
      return send(200, {});
    }
    return send(404, { message: 'no ' + p });
  };
  H.now = () => H.commits.at(-1);
  return H;
}

(async () => {
  const b = await chromium.launch();
  const open = async (H, size = { width: 1440, height: 860 }, signed = true) => {
    const c = await b.newContext({ viewport: size, permissions: ['clipboard-read', 'clipboard-write'] }),
      p = await c.newPage();
    p.on('pageerror', (x) => err.push(x.message));
    p.on('console', (m) => /Content Security Policy/.test(m.text()) && err.push(m.text()));
    await c.route(/^https:\/\/(api\.github\.com|raw\.githubusercontent\.com)\//, H.route);
    await p.goto(ROOT + '/edit.html');
    if (!signed) return p;
    await p.fill('#tok', 'github_pat_good');
    await p.click('#ok');
    await p.waitForFunction(() => document.querySelector('#form .item svg'));
    // 等地圖的縮放動畫完成，否則點到的位置會移動
    await p.waitForTimeout(700);
    return p;
  };
  const game = (p) => p.frames().find((f) => f.url().includes('preview=1')),
    names = (p) => p.locator('.diff b').allTextContents();
  const box = (p, t) => p.waitForFunction((t) => document.getElementById('box').textContent.includes(t), t);

  // 0. 登入：沒有寫入權限的人進不了
  {
    const H = hub(),
      p = await open(H, undefined, false),
      out = () =>
        p.evaluate(
          () =>
            !document.querySelector('#form').firstChild &&
            !document.querySelector('#game').getAttribute('src') &&
            ['#review', '#logout', '#form', '#game'].every((q) => !document.querySelector(q).checkVisibility()) &&
            document.querySelector('#login').checkVisibility(),
        ),
      try1 = async (t, want) => {
        await p.fill('#tok', t);
        await p.click('#ok');
        await p.waitForFunction((w) => document.getElementById('why').textContent.includes(w), want);
        ok(`進不了：${want}`, (await out()) && (await p.evaluate(() => !localStorage['lunarbox-edit-token'])));
      };
    await p.waitForSelector('#login:not([hidden])');
    ok('未登入只看到登入畫面', await out());
    await p.screenshot({ path: 'e_login.png' });
    const bg = () => p.evaluate(() => getComputedStyle(document.body).backgroundColor),
      light = await bg();
    await p.emulateMedia({ colorScheme: 'dark' });
    ok('深色跟裝置', (await bg()) !== light);
    await p.screenshot({ path: 'e_login_dark.png' });
    await p.click('#theme');
    await p.emulateMedia({ colorScheme: 'light' });
    ok('深色：開', (await bg()) !== light && (await p.textContent('#theme')) === '深色：開');
    await p.reload();
    ok('重新載入仍是深色', (await bg()) !== light);
    await p.waitForSelector('#login:not([hidden])');
    await try1('ghp_abcdef', '不像第 1 步');
    await try1('github_pat_bad', '權杖無效');
    H.deny = 1;
    await try1('github_pat_good', '不可以寫入');
    H.deny = 0;
    await p.uncheck('#mem');
    await p.fill('#tok', 'github_pat_good');
    await p.keyboard.press('Enter');
    await p.waitForSelector('#form .item svg');
    const shown = () => game(p).evaluate(() => document.documentElement.dataset.theme);
    await p.waitForTimeout(700);
    ok('預覽跟着深色', (await shown()) === 'dark');
    await p.screenshot({ path: 'e_dark.png' });
    await p.click('[data-tab=theme]');
    ok('顏色分頁可以看淺色', (await shown()) === 'light');
    await p.click('[data-tab=map]');
    await p.click('#theme');
    ok('深色：關', (await bg()) === light && (await shown()) === 'light');
    ok(
      '不記住：權杖只放在這個分頁',
      await p.evaluate(() => !localStorage['lunarbox-edit-token'] && !!sessionStorage['lunarbox-edit-token']),
    );
    await p.fill('[data-p="C.1.0"]', '測試街');
    await p.click('#logout');
    await p.waitForSelector('#login:not([hidden])');
    ok(
      '登出會清除權杖',
      (await out()) && (await p.evaluate(() => !localStorage['lunarbox-edit-token'] && !sessionStorage['lunarbox-edit-token'])),
    );
    // 記住了的權杖後來失效
    await p.evaluate(() => localStorage.setItem('lunarbox-edit-token', 'github_pat_old'));
    await p.reload();
    await p.waitForSelector('#login:not([hidden])');
    ok('記住了的權杖失效，要重新登入', (await out()) && (await p.evaluate(() => !localStorage['lunarbox-edit-token'])));
    await p.fill('#tok', 'github_pat_good');
    await p.click('#ok');
    await p.waitForSelector('#form .item svg');
    ok('登出後修改仍在', (await p.inputValue('[data-p="C.1.0"]')) === '測試街');
    // 修改途中失效：回到登入畫面，修改不會消失
    await p.evaluate(() => localStorage.setItem('lunarbox-edit-token', 'github_pat_old'));
    await p.click('#review');
    await p.click('#send');
    await p.waitForSelector('#login', { state: 'visible' });
    ok('修改途中權杖失效', !H.writes && (await p.textContent('#why')).includes('仍然保留'));
    await p.fill('#tok', 'github_pat_good');
    await p.click('#ok');
    await p.waitForSelector('#review', { state: 'visible' });
    ok('重新登入後可以繼續', (await p.inputValue('[data-p="C.1.0"]')) === '測試街' && !(await p.locator('#review').isDisabled()));
    // 第二個分頁登出
    const q = await p.context().newPage();
    await q.goto(ROOT + '/edit.html');
    await q.click('#logout');
    await p.waitForSelector('#login', { state: 'visible' });
    ok('在另一個分頁登出，這裡也登出', await p.evaluate(() => !localStorage['lunarbox-edit-token']));
    await p.context().close();
  }

  // 1. 點地圖、改名、改價、預覽、commit
  {
    const H = hub(),
      was = disk(),
      p = await open(H),
      g = game(p);
    // 地名會改，所以不寫死：選一間在三倍租金名單內的舖
    const [c, other] = await g.evaluate(() => [
        C.findIndex((x) => x[0] === FIRE[0]),
        C.filter((x) => x[1] === 'p' && x[0] !== FIRE[0])[0][0],
      ]),
      F = `[data-p="C.${c}.0"]`,
      PR = `[data-p="C.${c}.2"]`;
    ok('沒有改動時不能 commit', await p.locator('#review').isDisabled());
    await g
      .locator('[data-a=cell][data-i="' + c + '"]')
      .first()
      .click({ position: { x: 20, y: 20 }, force: true });
    ok('點地圖跳到那一格', (await p.evaluate(() => document.activeElement.dataset.p)) === `C.${c}.0`);
    await p.fill(F, '測試街');
    await p.fill(PR, '300');
    ok('預覽即時顯示新名稱和價錢', /測試街.*300 元/s.test(await g.locator('.deed').textContent()));
    ok('三倍租金名單跟著改名', await g.evaluate(() => FIRE[0] === '測試街'));
    await p.fill(PR, '301');
    ok('不合規則的價錢不套用', (await g.evaluate((c) => C[c][2], c)) === 300);
    await p.fill(F, other);
    ok('同名不套用', (await g.evaluate((c) => C[c][0], c)) === '測試街');
    await p.click('[data-tab=LOTS]');
    ok('填錯後離開會換回有效值', (await g.evaluate((c) => C[c][0], c)) === '測試街');
    await p.fill('[data-amt="LOTS.0"]', '450');
    ok('預覽顯示卡片', (await g.locator('.crd').textContent()).includes('+450'));
    await p.selectOption('[data-eff="LOTS.1"]', 'go');
    await p.selectOption('[data-go="LOTS.1"]', '11');
    await p.click('[data-do=add]');
    await p.keyboard.type('大吉籤');
    await p.fill('[data-p^="LOTS."][data-p$=".1"] >> nth=-1', `<b>"it's"&`);
    await p.click('[data-tab=money]');
    await p.fill('[data-p="RENT.2"]', '90');
    ok('租金即時改變', await g.evaluate(() => baseRent(1, 2) === R10(C[1][2] * 0.9)));
    await p.fill('[data-p="FINAL.0.5.rent"]', '1.8');
    ok(
      '終局倍數和說明一起改',
      await g.evaluate(() => FINAL[0][5].rent === 1.8 && /×1\.8/.test(FINAL[0][1]) && finTags(FINAL[0]).includes('×1.8')),
    );
    ok('預覽顯示終局大事', (await g.locator('.crd').textContent()).includes('×1.8'));
    await p.fill('[data-p="FINAL.0.5.rent"]', '9');
    ok('倍數太大不套用', await g.evaluate(() => FINAL[0][5].rent === 1.8));
    await p.screenshot({ path: 'e_money.png' });
    await p.click('[data-tab=odds]');
    await p.fill('[data-p="SUM.4"]', '55');
    ok('總和 4 和 17 一起改', await g.evaluate(() => SUM[4] === 55 && SUM[17] === 55));
    await p.click('[data-tab=theme]');
    await p.fill('[data-p="THEME.red1"]', '#102030');
    ok('深色模式的顏色即時顯示', (await g.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(16, 32, 48)');
    await p.click('[data-tab=notice]');
    await p.fill('[data-p="NOTICE.0"]', '測試須知。');
    ok('真正的存檔沒有被碰到', await p.evaluate(() => !localStorage.getItem('lunarbox-proto-1') && !localStorage.getItem('lunarbox-net')));
    // 重新載入後草稿仍在
    await p.reload();
    await p.waitForFunction(() => /（\d+）/.test(document.getElementById('review').textContent));
    ok('重新載入後修改仍在', (await p.inputValue(F)) === '測試街');
    await p.click('#review');
    await p.screenshot({ path: 'e_review.png' });
    await p.click('#send');
    await box(p, '已 Commit');
    const f = H.now().files,
      n = Object.keys(f).filter((k) => f[k] !== was[k]);
    ok(
      '只更新改過的檔案',
      n.join() === 'data/places.js,data/cards.js,data/odds.js,data/money.js,data/final.js,data/notice.js,css/style.css,README.md',
      n.join(),
    );
    const lines = (k) => {
      const a = was[k].split('\n'),
        z = new Set(a);
      return f[k].split('\n').filter((x) => !z.has(x));
    };
    ok(
      '地圖檔只改一行',
      lines('data/places.js').length === 1 && f['data/places.js'].split('\n').length === was['data/places.js'].split('\n').length,
    );
    ok('顏色檔兩處深色都改了', f['css/style.css'].split('#102030').length === 3 && lines('css/style.css').length <= 2);
    ok('賠率檔保留註解', f['data/odds.js'].includes('// 指定兩個點數都出現'));
    ok('README 同步須知', f['README.md'].includes('- 測試須知。'));
    ok('特別符號變全形', f['data/cards.js'].includes("＜b＞”it\\'s”＆"), lines('data/cards.js').join('\n'));
    ok('commit 訊息是英文', /^content: update [\x20-\x7e]+$/.test(H.now().msg), H.now().msg);
    // 新內容在遊戲裡跑得動
    const q = await p.context().newPage();
    q.on('pageerror', (x) => err.push('new data: ' + x.message));
    await q.route(/\/(data|css)\/[\w.]+$/, (r) => {
      const k = new URL(r.request().url()).pathname.slice(1);
      return f[k]
        ? r.fulfill({ body: f[k], contentType: k.endsWith('css') ? 'text/css' : 'text/javascript; charset=utf-8' })
        : r.continue();
    });
    await q.goto(ROOT + '/index.html#board');
    ok('遊戲讀得到 commit 後的檔案', await q.evaluate((c) => C[c][0] === '測試街' && LOTS.at(-1)[0] === '大吉籤', c));
    ok('commit 後沒有剩下修改', await p.locator('#review').isDisabled());
    await p.context().close();
  }

  // 2. 其他人同時推了新版本
  {
    const H = hub(),
      p = await open(H),
      src = H.now().files['data/places.js'],
      price = (t, n, v) => t.replace(new RegExp(`(\\['${n}', 'p', )\\d+`), `$1${v}`),
      [a, z] = await game(p).evaluate(() => {
        const L = C.map((x, i) => [x[0], i]).filter((x) => C[x[1]][1] === 'p');
        return [L[0], L[1]];
      });
    await p.fill(`[data-p="C.${a[1]}.2"]`, '500');
    H.push({ 'data/places.js': price(src, z[0], 640) });
    H.race = { 'README.md': H.now().files['README.md'] + '\n' };
    await p.click('#review');
    await p.click('#send');
    await box(p, '已 Commit');
    const t = H.now().files['data/places.js'];
    ok('別人改了其他格：兩邊都保留', t === price(price(src, z[0], 640), a[0], 500));
    ok('推送時撞到新版本會自動重試，不蓋過別人', H.now().files['README.md'].endsWith('\n\n') && H.writes === 1);
    await p.click('#box [data-x]');
    await p.fill(`[data-p="C.${a[1]}.2"]`, '520');
    H.push({ 'data/places.js': price(t, a[0], 700) });
    await p.click('#review');
    await p.click('#send');
    await box(p, '有人在 GitHub 改了同一項');
    ok('同一項撞改：先問，不直接 commit', H.writes === 1 && /700.*520/.test(await p.locator('.diff').textContent()));
    await p.screenshot({ path: 'e_clash.png' });
    H.deny = 1;
    await p.click('#send');
    await box(p, '不可以寫入');
    ok('權限不足時修改仍在', !(await p.locator('#review').isDisabled()));
    H.deny = 0;
    await p.click('#send');
    await box(p, '已 Commit');
    ok('確認後用自己的版本', H.now().files['data/places.js'] === price(t, a[0], 520));
    await p.context().close();
  }

  // 3. 還原、復原、不用權杖的方法、點選各種畫面
  {
    const H = hub(),
      p = await open(H),
      g = game(p);
    const fire = await g.evaluate(() => C.findIndex((x) => x[0] === FIRE[0])),
      src = await g.evaluate(() => JSON.stringify([C, FIRE, NEWS, EVT]));
    await p.fill(`[data-p="C.${fire}.0"]`, '新名');
    await p.click('#review');
    await p.locator('.diff li', { hasText: '名稱' }).locator('button').click();
    ok(
      '還原地名，名單和文字一起還原',
      (await g.evaluate(() => JSON.stringify([C, FIRE, NEWS, EVT]))) === src && !(await p.locator('#box').evaluate((d) => d.open)),
    );
    await p.click('#undo');
    ok('復原', (await g.evaluate((i) => C[i][0], fire)) === '新名');
    await p.click('#undo');
    ok('全部復原後，狀態寫明沒有修改', (await p.textContent('#state')) === '沒有未 commit 的修改');
    for (const [tab, sel, want] of [
      ['LAIS', '.crd', 'LAIS.0.1'],
      ['news', '[data-a=ev]', 'NEWS.0.0'],
      ['fest', '.fday', 'FDAY.d1.w'],
      ['fest', '[data-a=zoo][data-i="3"]', 'ZOO.3.1'],
      ['more', '[data-a=shop][data-i="1"]', 'IT.1.0'],
      ['odds', '[data-a=put][data-i="s15"]', 'SUM.6'],
      ['egg', '.egw', 'EGG0.0.w'],
      ['words', '.sy2 .spy', 'WORDS.0.1'],
      ['notice', '#notice li:nth-child(3)', 'NOTICE.2'],
    ]) {
      await p.click(`[data-tab=${tab}]`);
      await g.locator(sel).first().dispatchEvent('click');
      const at = await p.evaluate(() => document.activeElement.dataset.p);
      ok('點選預覽：' + want, at === want, at);
    }
    await p.click('[data-tab=map]');
    await p.click('[data-mode=play]');
    await g.locator('[data-a=trade]').click();
    ok('試玩模式可以按遊戲按鈕', await g.locator('[data-a=deal]').count());
    await p.click('[data-size=desk]');
    await p.waitForTimeout(200);
    await p.screenshot({ path: 'e_desk.png' });
    await p.context().close();
  }

  // 4. 節日：文字、大掃除、搶埋單、增加和刪除
  {
    const H = hub(),
      was = disk(),
      p = await open(H),
      g = game(p);
    await p.click('[data-tab=fest]');
    await p.fill('[data-p="FDAY.d2.w"]', '測試開年');
    ok('預覽顯示節日', (await g.locator('.fday').textContent()).includes('測試開年'));
    await p.fill('[data-p="ZOO.7.2"]', '測試能力');
    ok('預覽顯示生肖', (await g.locator('.zt').first().textContent()).includes('測試能力'));
    await p.screenshot({ path: 'e_fest.png' });
    const fine = +(await p.inputValue('[data-amt=NOBROOM]')) + 11;
    await p.fill('[data-amt=NOBROOM]', String(fine));
    ok('預覽顯示年初一的大掃除', (await g.locator('.crd').textContent()).includes(String(fine)));
    await p.fill('[data-p="BILLSAY.1"]', '測試埋單');
    ok('預覽顯示搶埋單的話', (await g.locator('.crd').textContent()).includes('測試埋單'));
    await p.fill('[data-amt="GIFT.0"]', '210');
    ok('預覽顯示回禮', (await g.locator('.gf').textContent()).includes('+210'));
    await p.screenshot({ path: 'e_gift.png' });
    const n = await g.evaluate(() => GIFT.length);
    await p.click('[data-do=add][data-i=GIFT]');
    await p.selectOption(`[data-eff="GIFT.${n}"]`, 'item');
    await p.locator(`[data-p="GIFT.${n}.0"]`).focus();
    await p.click(`[data-do=del][data-i="GIFT.${n}"]`);
    ok('刪除正在預覽的最後一份回禮', (await g.evaluate(() => GIFT.length)) === n && (await g.locator('.gf').count()) === 1);
    // 改「大掃除」的金額，不可以弄丟年初一的記號
    await p.click('[data-tab=LAIS]');
    const i = await g.evaluate(() => LAIS.findIndex((x) => x[2].broom)),
      last = await g.evaluate(() => LAIS.length);
    await p.fill(`[data-amt="LAIS.${i}"]`, '190');
    ok('大掃除保留年初一的記號', await g.evaluate((i) => LAIS[i][2].broom === 1 && LAIS[i][2].m === 190, i));
    ok('大掃除不能刪除', !(await p.locator(`[data-do=del][data-i="LAIS.${i}"]`).count()));
    await p.click('[data-do=add]');
    await p.click(`[data-do=del][data-i="LAIS.${last}"]`);
    ok('刪除正在預覽的最後一張利是', (await g.evaluate(() => LAIS.length)) === last && (await g.locator('.crd').count()) === 1);
    await p.click('#review');
    const L = await names(p);
    ok('修改清單有名稱', L.length === 7 && L.every((x) => /[\u4e00-\u9fff]/.test(x)), L.join('｜'));
    await p.click('#send');
    await box(p, '已 Commit');
    const f = H.now().files,
      d = f['data/festival.js'].split('\n'),
      o = was['data/festival.js'].split('\n');
    ok(
      '節日檔只改五行，註解和日期不變',
      d.length === o.length && d.filter((x, i) => x !== o[i]).length === 5,
      d.filter((x, i) => x !== o[i]).join('\n'),
    );
    ok('commit 訊息寫明節日', H.now().msg === 'content: update cards, festival', H.now().msg);
    await p.context().close();
  }

  // 誰是臥底的詞語：修改、不可以一樣、增加和刪除
  {
    const H = hub(),
      was = disk()['data/words.js'],
      p = await open(H),
      g = game(p);
    await p.click('[data-tab=words]');
    await p.fill('[data-p="WORDS.1.1"]', '測試包');
    ok('預覽顯示詞語', (await g.locator('.sy2').textContent()).includes('測試包'));
    await p.screenshot({ path: 'e_words.png' });
    await p.fill('[data-p="WORDS.1.1"]', await p.inputValue('[data-p="WORDS.1.0"]'));
    ok('兩個詞不可以一樣', (await g.evaluate(() => WORDS[1][1])) === '測試包');
    await p.fill('[data-p="WORDS.1.1"]', '測試包');
    const n = await g.evaluate(() => WORDS.length);
    await p.click('[data-do=add][data-i=WORDS]');
    await p.fill(`[data-p="WORDS.${n}.0"]`, '新一');
    await p.fill(`[data-p="WORDS.${n}.1"]`, '新二');
    await p.click('[data-do=del][data-i="WORDS.0"]');
    await p.click('#review');
    ok('清單寫明是詞語', (await names(p)).join().includes('誰是臥底的詞語'), (await names(p)).join());
    await p.click('#send');
    await box(p, '已 Commit');
    const f = H.now().files['data/words.js'];
    ok('詞語檔可以再讀', f.includes("['新一', '新二']") && f.includes('測試包') && f.split('\n')[0] === was.split('\n')[0]);
    ok('commit 訊息寫明詞語', H.now().msg === 'content: update undercover words', H.now().msg);
    await p.context().close();
  }

  // 5. 手機：修改和預覽輪流顯示，沒有橫向捲動
  {
    const p = await open(hub(), { width: 390, height: 844 });
    await p.screenshot({ path: 'e_m1.png' });
    ok('手機沒有橫向捲動', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.click('[data-pane=game]');
    await p.waitForTimeout(300);
    await p.screenshot({ path: 'e_m2.png' });
    await game(p).locator('[data-a=cell][data-i="1"]').first().dispatchEvent('click');
    ok('手機點地圖會轉到修改', await p.locator('[data-p="C.1.0"]').isVisible());
    await p.context().close();
  }
  console.log('errs', err);
  await b.close();
  process.exit(err.length ? 1 : 0);
})();
