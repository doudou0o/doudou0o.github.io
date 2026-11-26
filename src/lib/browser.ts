import QRCode from 'qrcode';
const $ = (selector: string, root: ParentNode = document) =>
  root.querySelector(selector) as HTMLElement;
const all = (selector: string, root: ParentNode = document) =>
  Array.from(root.querySelectorAll(selector)) as HTMLElement[];
const themeButton = $('[data-theme-toggle]');
function syncTheme() {
  const night = document.documentElement.dataset.theme === 'night';
  themeButton?.setAttribute('aria-pressed', String(night));
  themeButton?.setAttribute('aria-label', night ? '切换暮色模式' : '切换夜间模式');
  all('.giscus-host iframe').forEach((frame) =>
    (frame as HTMLIFrameElement).contentWindow?.postMessage(
      { giscus: { setConfig: { theme: night ? 'dark' : 'transparent_dark' } } },
      'https://giscus.app',
    ),
  );
}
themeButton?.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'night' ? 'dusk' : 'night';
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem('blog-theme', next);
  } catch {}
  syncTheme();
});
syncTheme();
const triggers = new WeakMap<HTMLDialogElement, HTMLElement>();
function openDialog(id: string) {
  const d = $(id) as HTMLDialogElement;
  triggers.set(d, document.activeElement as HTMLElement);
  d.showModal();
}
all('dialog').forEach((el) => {
  const d = el as HTMLDialogElement;
  d.addEventListener('close', () => triggers.get(d)?.focus({ preventScroll: true }));
  d.addEventListener('click', (e) => {
    if (e.target === d) {
      const box = d.getBoundingClientRect();
      const m = e as MouseEvent;
      if (
        m.clientX < box.left ||
        m.clientX > box.right ||
        m.clientY < box.top ||
        m.clientY > box.bottom
      )
        d.close();
    }
  });
  all('[data-dialog-close]', d).forEach((b) => b.addEventListener('click', () => d.close()));
});
all('[data-search-open]').forEach((b) =>
  b.addEventListener('click', () => {
    openDialog('#search-dialog');
    $('#dialog-query').focus();
  }),
);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const d = document.querySelector<HTMLDialogElement>('dialog[open]');
    if (d) {
      e.preventDefault();
      d.close();
      return;
    }
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openDialog('#search-dialog');
    $('#dialog-query').focus();
  }
});
let indexPromise: Promise<any[]> | undefined;
function searchIndex() {
  return (indexPromise ??= fetch('/search.json')
    .then((r) => {
      if (!r.ok) throw Error();
      return r.json();
    })
    .catch((e) => {
      indexPromise = undefined;
      throw e;
    }));
}
function resultNode(post: any, query: string) {
  const link = document.createElement('a');
  link.className = 'search-result';
  link.href = post.url;
  const date = document.createElement('time');
  date.textContent = post.date;
  const title = document.createElement('strong');
  title.textContent = post.title;
  const text = document.createElement('p');
  const i = post.text.toLocaleLowerCase().indexOf(query.toLocaleLowerCase());
  text.textContent =
    (i > 25 ? '…' : '') + post.text.slice(Math.max(0, i - 25), Math.max(0, i - 25) + 140) + '…';
  link.append(date, title, text);
  return link;
}
function bindSearch(
  input: HTMLInputElement,
  status: HTMLElement,
  container: HTMLElement,
  form?: HTMLFormElement,
  share = false,
) {
  let token = 0,
    timer: ReturnType<typeof setTimeout>;
  const run = async () => {
    const seq = ++token;
    const query = input.value.trim();
    container.replaceChildren();
    if (share) {
      const u = new URL(location.href);
      query ? u.searchParams.set('q', query) : u.searchParams.delete('q');
      history.replaceState(null, '', u);
    }
    if (!query) {
      status.textContent = '输入关键词开始搜索。';
      return;
    }
    status.textContent = '正在搜索…';
    try {
      const index = await searchIndex();
      if (seq !== token) return;
      const terms = query.toLocaleLowerCase().split(/\s+/);
      const found = index
        .filter((p) =>
          terms.every((t) =>
            `${p.title} ${p.tags.join(' ')} ${p.text}`.toLocaleLowerCase().includes(t),
          ),
        )
        .sort(
          (a, b) =>
            Number(b.title.includes(query)) - Number(a.title.includes(query)) ||
            b.date.localeCompare(a.date),
        );
      status.textContent = found.length
        ? `找到 ${found.length} 篇文章`
        : '没有找到相关文章，换个关键词试试。';
      found.slice(0, 40).forEach((p) => container.append(resultNode(p, query)));
    } catch {
      if (seq === token) status.textContent = '暂时无法加载搜索内容，请稍后重试，或浏览文章归档。';
    }
  };
  input.addEventListener('input', () => {
    clearTimeout(timer);
    token++;
    timer = setTimeout(run, 180);
  });
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    clearTimeout(timer);
    run();
  });
  return run;
}
const dialogQuery = $('#dialog-query') as HTMLInputElement;
if (dialogQuery)
  bindSearch(dialogQuery, $('[data-search-status]'), $('[data-search-results]'), dialogQuery.form!);
const pageQuery = $('#page-query') as HTMLInputElement;
if (pageQuery) {
  pageQuery.value = new URL(location.href).searchParams.get('q') || '';
  bindSearch(pageQuery, $('[data-page-status]'), $('[data-page-results]'), pageQuery.form!, true)();
}
all('.prose pre').forEach((pre) => {
  const code = pre.querySelector('code');
  if (!code) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'copy-code';
  button.textContent = '复制';
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code.textContent || '');
      button.textContent = '已复制';
    } catch {
      button.textContent = '复制失败，请手动选择';
    }
    setTimeout(() => (button.textContent = '复制'), 2000);
  });
  pre.append(button);
});
function showPhoto(src: string, caption: string, alt = caption) {
  const d = $('#photo-dialog');
  const img = $('img', d) as HTMLImageElement;
  img.src = src;
  img.alt = alt;
  $('figcaption', d).textContent = caption;
  openDialog('#photo-dialog');
}
all('[data-photo]').forEach((b) =>
  b.addEventListener('click', () =>
    showPhoto(b.dataset.photo!, b.dataset.caption || '', b.querySelector('img')?.alt),
  ),
);
all('.prose img').forEach((img) => {
  if (img.closest('a')) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'inline-image-button';
  button.setAttribute('aria-label', `放大图片：${(img as HTMLImageElement).alt || '文章插图'}`);
  img.replaceWith(button);
  button.append(img);
  button.addEventListener('click', () =>
    showPhoto((img as HTMLImageElement).src, (img as HTMLImageElement).alt),
  );
});
all('[data-share-open]').forEach((b) =>
  b.addEventListener('click', async () => {
    openDialog('#share-dialog');
    try {
      await QRCode.toCanvas(
        $('#share-qr') as HTMLCanvasElement,
        document.querySelector<HTMLLinkElement>('link[rel=canonical]')?.href || location.href,
        { width: 224, margin: 2, color: { dark: '#152b3eff', light: '#ffffffff' } },
      );
    } catch {
      $('[data-copy-status]').textContent = '二维码生成失败，可以复制文章链接。';
    }
  }),
);
all('[data-donate-open]').forEach((b) =>
  b.addEventListener('click', () => openDialog('#donate-dialog')),
);
all('[data-copy-link]').forEach((b) =>
  b.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(
        document.querySelector<HTMLLinkElement>('link[rel=canonical]')?.href || location.href,
      );
      $('[data-copy-status]').textContent = '链接已复制';
    } catch {
      $('[data-copy-status]').textContent = '复制失败，请从地址栏复制链接。';
    }
  }),
);
const headings = all('.prose [id]').filter((h) => /^H[1-3]$/.test(h.tagName));
if (headings.length && 'IntersectionObserver' in window) {
  const visible = new Set<string>();
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) =>
        e.isIntersecting ? visible.add(e.target.id) : visible.delete(e.target.id),
      );
      const first = headings.find((h) => visible.has(h.id));
      if (!first) return;
      all('.toc a').forEach((a) => {
        const active = decodeURIComponent((a as HTMLAnchorElement).hash.slice(1)) === first.id;
        a.classList.toggle('active', active);
        if (active) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
    },
    { rootMargin: '-10% 0px -65% 0px' },
  );
  headings.forEach((h) => observer.observe(h));
}
function initGiscus(host: HTMLElement) {
  const script = document.createElement('script');
  script.src = 'https://giscus.app/client.js';
  script.async = true;
  script.crossOrigin = 'anonymous';
  const config = {
    repo: host.dataset.repo,
    'repo-id': host.dataset.repoId,
    category: host.dataset.category,
    'category-id': host.dataset.categoryId,
    mapping: 'specific',
    term: host.dataset.term,
    strict: '1',
    'reactions-enabled': '1',
    'emit-metadata': '0',
    'input-position': 'top',
    theme: document.documentElement.dataset.theme === 'night' ? 'dark' : 'transparent_dark',
    lang: 'zh-CN',
    loading: 'lazy',
  };
  Object.entries(config).forEach(([key, value]) => script.setAttribute('data-' + key, value!));
  host.replaceChildren(script);
}
all('[data-giscus]').forEach((host) => {
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        observer.disconnect();
        initGiscus(host);
      }
    },
    { rootMargin: '200px' },
  );
  observer.observe(host);
});
all('[data-views-id]').forEach(async (el) => {
  if (!el.dataset.viewsEndpoint) return;
  try {
    const u = new URL(el.dataset.viewsEndpoint);
    if (u.protocol !== 'https:') return;
    if (!['doudou0o.com', 'www.doudou0o.com'].includes(location.hostname)) return;
    u.searchParams.set('id', el.dataset.viewsId!);
    const key = 'viewed:' + el.dataset.viewsId;
    let viewed = false;
    try {
      viewed = !!sessionStorage.getItem(key);
    } catch {}
    const response = await fetch(u, {
      method: viewed ? 'GET' : 'POST',
      credentials: 'omit',
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) throw Error();
    const data = await response.json();
    if (!Number.isSafeInteger(data.count) || data.count < 0) throw Error();
    el.textContent = `${data.count} 次浏览`;
    el.hidden = false;
    try {
      sessionStorage.setItem(key, '1');
    } catch {}
  } catch {
    el.hidden = true;
  }
});
const filters = all('[data-photo-filter]');
if (filters.length) {
  const apply = () => {
    const category = new URL(location.href).searchParams.get('category') || 'all';
    let count = 0;
    all('[data-photo-category]').forEach((el) => {
      el.hidden = category !== 'all' && el.dataset.photoCategory !== category;
      if (!el.hidden) count++;
    });
    filters.forEach((a) => {
      if (a.dataset.photoFilter === category) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    $('[data-photo-empty]').hidden = count > 0;
  };
  filters.forEach((a) =>
    a.addEventListener('click', (e) => {
      e.preventDefault();
      history.pushState(null, '', (a as HTMLAnchorElement).href);
      apply();
    }),
  );
  addEventListener('popstate', apply);
  apply();
}
