import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { parse } from 'node-html-parser';
import { loadPosts, walk, exists } from '../src/lib/content.mjs';
import { gallery } from '../src/lib/gallery.mjs';
const posts = await loadPosts();
const root = path.resolve('dist');
const errors = [];
for (const file of (await walk(root)).filter((f) => f.endsWith('.html'))) {
  const html = await fs.readFile(file, 'utf8');
  const relative = '/' + path.relative(root, file).split(path.sep).join('/');
  if (!html.toLowerCase().includes('<!doctype html>')) continue;
  assert(!/\{%|\{\{\s*abbrlink/.test(html), `未处理的 Hexo 标记：${relative}`);
  if (!relative.startsWith('/documents/')) {
    assert(/<html[^>]+lang="zh-CN"/.test(html), `缺少中文语言：${relative}`);
    assert(html.includes('name="viewport"'), `缺少 viewport：${relative}`);
  }
  const doc = parse(html);
  for (const el of doc.querySelectorAll('[href],[src],[poster]'))
    for (const attr of ['href', 'src', 'poster']) {
      const raw = el.getAttribute(attr);
      if (!raw || /^(?:[a-z]+:|\/\/|#)/i.test(raw)) continue;
      const url = new URL(raw, 'https://local' + relative);
      const target = path.join(root, decodeURIComponent(url.pathname));
      const existsFile = await exists(target);
      let valid = existsFile;
      if (valid && (await fs.stat(target)).isDirectory())
        valid = await exists(path.join(target, 'index.html'));
      if (!valid) errors.push(`${relative}: ${attr}=${raw}`);
    }
}
const index = JSON.parse(await fs.readFile('dist/search.json', 'utf8'));
assert.equal(index.length, posts.length);
assert.equal(new Set(index.map((p) => p.id)).size, posts.length);
assert(!JSON.stringify(index).includes('sourceFile'));
assert(!JSON.stringify(index).includes('/Users/'));
const rss = await fs.readFile('dist/feed.xml', 'utf8');
assert.equal((rss.match(/<item>/g) || []).length, posts.length);
const map = await fs.readFile('dist/sitemap.xml', 'utf8');
for (const p of posts) assert(map.includes(p.url.replace(/&/g, '&amp;')));
const routes = JSON.parse(await fs.readFile('content/legacy-routes.json', 'utf8'));
for (const route of routes)
  assert(await exists(path.join(root, decodeURIComponent(route))), `丢失旧地址：${route}`);
const anchors = JSON.parse(await fs.readFile('content/legacy-anchors.json', 'utf8'));
for (const [slug, ids] of Object.entries(anchors)) {
  const doc = parse(await fs.readFile(`dist/archives/${slug}.html`, 'utf8'));
  const present = new Set(doc.querySelectorAll('[id]').map((n) => n.id));
  for (const id of ids) assert(present.has(id), `丢失旧标题锚点：${slug}#${id}`);
}
const files = await walk(root);
assert(!files.some((f) => /\/(?:diary|private|local)\//.test(f)), '私人内容进入输出');
for (const photo of (await gallery()).items)
  assert(await exists(path.join(root, photo.src)), `缺少图库图片 ${photo.id}`);
for (const p of posts)
  for (const id of [p.cover, p.book?.cover].filter(Boolean))
    assert((await gallery()).find(id), `封面不是有效图库 ID：${id}`);
assert.equal((await fs.readFile('dist/CNAME', 'utf8')).trim(), 'doudou0o.com');
if (errors.length) {
  console.error([...new Set(errors)].join('\n'));
  process.exitCode = 1;
} else
  console.log(
    `PASS: ${posts.length} entries; ${routes.length} legacy URLs; heading anchors, assets, search, RSS, sitemap, gallery and diary exclusion.`,
  );
