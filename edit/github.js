// 由編輯頁直接讀寫 GitHub。權杖只存在使用者的瀏覽器，絕不寫進 repo
export const REPO = 'stevennnccc/LunarBox',
  BRANCH = 'main';
const API = `https://api.github.com/repos/${REPO}/`,
  KEY = 'lunarbox-edit-token';
export const TOKEN_KEY = KEY;

// 預先填好名稱、期限和權限的開權杖頁
export const TOKEN_URL =
  'https://github.com/settings/personal-access-tokens/new?' +
  new URLSearchParams({
    name: 'LunarBox editor',
    description: 'Commit game content from edit.html',
    target_name: REPO.split('/')[0],
    expires_in: '90',
    contents: 'write',
  });

export const token = {
  get: () => localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || '',
  set(v, remember) {
    this.clear();
    (remember ? localStorage : sessionStorage).setItem(KEY, v);
  },
  clear() {
    localStorage.removeItem(KEY);
    sessionStorage.removeItem(KEY);
  },
};

export class GitHubError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function call(path, { method = 'GET', body, auth = token.get() } = {}) {
  let r;
  try {
    r = await fetch(API + path, {
      method,
      cache: 'no-store',
      headers: { accept: 'application/vnd.github+json', ...(auth ? { authorization: `Bearer ${auth}` } : {}) },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new GitHubError(0, '連不上 GitHub，請檢查網絡');
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new GitHubError(r.status, j.message || `HTTP ${r.status}`);
  return j;
}

// 讀 main 最新版本：{ sha, text: { 路徑: 原文 } }
export async function latest(paths) {
  const ref = await call(`git/ref/heads/${BRANCH}`),
    sha = ref.object.sha,
    text = {};
  await Promise.all(
    paths.map(async (p) => {
      const r = await fetch(`https://raw.githubusercontent.com/${REPO}/${sha}/${p}`).catch(() => null);
      if (!r?.ok) throw new GitHubError(r?.status || 0, `讀不到 ${p}`);
      text[p] = await r.text();
    }),
  );
  return { sha, text };
}

// 試寫一小段沒有人用到的內容，由 GitHub 確認權杖真的可以寫入這個 repo（不會產生 commit）
export const checkToken = (auth) =>
  call('git/blobs', { method: 'POST', auth, body: { content: 'LunarBox editor check', encoding: 'utf-8' } });

// 一次過 commit 多個檔案。parent 之後有人推了新版本時，GitHub 會拒絕（422），不會蓋過別人的修改
export async function commit(parent, files, message) {
  const base = await call(`git/commits/${parent}`),
    tree = await call('git/trees', {
      method: 'POST',
      body: {
        base_tree: base.tree.sha,
        tree: Object.entries(files).map(([path, content]) => ({ path, mode: '100644', type: 'blob', content })),
      },
    }),
    c = await call('git/commits', { method: 'POST', body: { message, tree: tree.sha, parents: [parent] } });
  await call(`git/refs/heads/${BRANCH}`, { method: 'PATCH', body: { sha: c.sha, force: false } });
  return { sha: c.sha, url: `https://github.com/${REPO}/commit/${c.sha}` };
}
