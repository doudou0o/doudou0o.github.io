import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { loadPosts, plainText, normalizeDate } from '../src/lib/content.mjs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { makeRoutes } from '../src/lib/routes.mjs';
async function fixture(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'blog-content-'));
  await fs.mkdir(path.join(root, 'content/posts'), { recursive: true });
  await fs.mkdir(path.join(root, 'content/html'), { recursive: true });
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  return root;
}
test('草稿、未发布内容和 HTML 附件不进入公开内容模型', async (t) => {
  const root = await fixture(t);
  await fs.writeFile(
    path.join(root, 'content/posts/public.md'),
    '---\ntitle: Public\ndate: 2026-11-27\nslug: public\n---\n公开内容',
  );
  await fs.writeFile(path.join(root, 'content/posts/draft.md'), '---\ndraft: true\n---\n私人内容');
  await fs.writeFile(
    path.join(root, 'content/posts/unpublished.md'),
    '---\npublished: false\n---\n不公开内容',
  );
  await fs.mkdir(path.join(root, 'content/html/hidden'));
  await fs.writeFile(
    path.join(root, 'content/html/hidden/meta.json'),
    JSON.stringify({ draft: true }),
  );
  const posts = await loadPosts(root);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].url, '/posts/public/');
});
test('HTML 完整页与片段可索引，排除脚本和导航', async (t) => {
  const root = await fixture(t);
  for (const [id, html] of [
    [
      'full',
      '<!doctype html><html><nav>导航秘密</nav><h1>完整页</h1><script>privateToken</script><p>正文</p></html>',
    ],
    ['fragment', '<h2>片段标题</h2><img src="./image.png"><p>片段正文</p>'],
  ]) {
    const dir = path.join(root, 'content/html', id);
    await fs.mkdir(dir);
    await fs.writeFile(
      path.join(dir, 'meta.json'),
      JSON.stringify({ id, title: id, date: '2026-11-27' }),
    );
    await fs.writeFile(path.join(dir, 'index.html'), html);
  }
  const posts = await loadPosts(root);
  assert.equal(posts.length, 2);
  const full = posts.find((p) => p.id === 'full');
  assert(full.fullHTML);
  assert.equal(full.documentUrl, '/documents/full/index.html');
  assert(!full.plain.includes('privateToken'));
  assert(!full.plain.includes('导航秘密'));
  const fragment = posts.find((p) => p.id === 'fragment');
  assert.equal(fragment.toc.length, 1);
  assert(fragment.html.includes('/media/posts/fragment/image.png'));
});
test('Markdown 和 HTML 附件目录不作为文章入口扫描', async (t) => {
  const root = await fixture(t);
  await fs.writeFile(
    path.join(root, 'content/posts/public.md'),
    '---\ntitle: Public\ndate: 2026-11-27\n---\n公开内容',
  );
  await fs.mkdir(path.join(root, 'content/posts/public'));
  await fs.writeFile(path.join(root, 'content/posts/public/README.md'), '# 可下载说明');
  const dir = path.join(root, 'content/html/page');
  await fs.mkdir(path.join(dir, 'bundle'), { recursive: true });
  await fs.writeFile(
    path.join(dir, 'meta.json'),
    JSON.stringify({ title: 'Page', date: '2026-11-27' }),
  );
  await fs.writeFile(path.join(dir, 'index.html'), '<p>内容</p>');
  await fs.writeFile(path.join(dir, 'bundle/meta.json'), '{}');
  assert.deepEqual((await loadPosts(root)).map((p) => p.id).sort(), ['page', 'public']);
});
test('未创建内容目录时仍可构建空内容集合', async (t) => {
  const root = await fixture(t);
  await fs.rm(path.join(root, 'content'), { recursive: true });
  assert.deepEqual(await loadPosts(root), []);
});
test('完整 HTML 视频和字幕地址指向实际发布目录', async (t) => {
  const root = await fixture(t);
  const dir = path.join(root, 'content/html/video');
  await fs.mkdir(dir);
  await fs.writeFile(
    path.join(dir, 'meta.json'),
    JSON.stringify({
      id: 'video',
      title: 'Video',
      date: '2026-11-27',
      type: 'video',
      video: './clip.mp4',
      captions: './captions.vtt',
    }),
  );
  await fs.writeFile(path.join(dir, 'index.html'), '<!doctype html><html><p>视频</p></html>');
  const [post] = await loadPosts(root);
  assert.equal(post.video, '/documents/video/clip.mp4');
  assert.equal(post.captions, '/documents/video/captions.vtt');
});
test('重复稳定 ID、非法日期和不匹配的内容类型会阻断发布', async (t) => {
  const root = await fixture(t);
  const file = path.join(root, 'content/posts/a.md');
  await fs.writeFile(file, '---\ntitle: A\ndate: 2026-11-27\nid: same\n---\n');
  await fs.writeFile(
    path.join(root, 'content/posts/b.md'),
    '---\ntitle: B\ndate: 2026-11-27\nid: same\n---\n',
  );
  await assert.rejects(loadPosts(root), /重复内容 ID/);
  await fs.rm(path.join(root, 'content/posts/b.md'));
  await fs.writeFile(file, '---\ntitle: A\ndate: 2026-11-27\ncategory: tech\ntype: reading\n---\n');
  await assert.rejects(loadPosts(root), /不支持/);
  assert.throws(() => normalizeDate('2026-02-30'));
});
test('标签、类型、分页保留可分享地址且不会重复', async () => {
  const posts = await loadPosts();
  const routes = makeRoutes(posts, [], 8);
  const paths = routes.map((r) => r.params.path);
  assert.equal(paths.length, new Set(paths).size);
  assert(paths.includes('articles/tech/video'));
  assert(!paths.includes('articles/tech/reading'));
  assert(paths.includes('articles/life/reading'));
  assert(paths.includes('articles/page/2'));
  for (const p of posts) assert(routes.some((r) => r.props.url === p.url));
});
test('搜索正文不包含样式、脚本、导航', () =>
  assert.equal(
    plainText('<style>secret</style><script>secret</script><nav>menu</nav><p>可搜索文字</p>'),
    '可搜索文字',
  ));
test('准备阶段实际隔离草稿附件，完整 HTML 保留相邻资源', async (t) => {
  const root = await fixture(t);
  await fs.mkdir(path.join(root, 'public'));
  await fs.mkdir(path.join(root, 'content/photos'));
  await fs.writeFile(
    path.join(root, 'content/photos/gallery.json'),
    JSON.stringify({ hero: null, home: [], items: [] }),
  );
  await fs.symlink(path.resolve('node_modules'), path.join(root, 'node_modules'), 'dir');
  await fs.writeFile(
    path.join(root, 'content/posts/public.md'),
    '---\ntitle: Public\ndate: 2026-11-27\n---\n公开内容',
  );
  const assets = path.join(root, 'content/posts/public');
  await fs.mkdir(assets);
  await fs.writeFile(path.join(assets, 'README.md'), '# 公开附件');
  await fs.writeFile(path.join(assets, 'notes.md'), '---\ndraft: true\n---\n草稿秘密');
  await fs.writeFile(path.join(assets, 'unpublished.md'), '---\npublished: false\n---\n未发布秘密');
  for (const name of ['notes', 'unpublished', 'private', 'diary', 'local', '.hidden']) {
    await fs.mkdir(path.join(assets, name));
    await fs.writeFile(path.join(assets, name, 'secret.txt'), '私有附件');
  }
  await fs.writeFile(path.join(assets, '.env'), 'SECRET=private');
  await fs.symlink(path.join(assets, 'notes.md'), path.join(assets, 'alias.txt'));
  for (const [id, draft] of [
    ['published', false],
    ['hidden', true],
  ]) {
    const dir = path.join(root, 'content/html', id);
    await fs.mkdir(dir);
    await fs.writeFile(
      path.join(dir, 'meta.json'),
      JSON.stringify({ id, title: id, date: '2026-11-27', draft }),
    );
    await fs.writeFile(
      path.join(dir, 'index.html'),
      '<!doctype html><html><h1>内容</h1><script src="./app.js"></script></html>',
    );
    await fs.writeFile(path.join(dir, 'app.js'), 'console.log("asset")');
    await fs.mkdir(path.join(dir, 'nested-draft'));
    await fs.writeFile(path.join(dir, 'nested-draft/meta.json'), JSON.stringify({ draft: true }));
    await fs.writeFile(path.join(dir, 'nested-draft/index.html'), '私有 HTML');
  }
  await promisify(execFile)(process.execPath, [path.resolve('scripts/prepare.mjs')], { cwd: root });
  await fs.access(path.join(root, '.generated/public/documents/published/app.js'));
  await fs.access(path.join(root, '.generated/public/media/posts/public/README.md'));
  for (const name of [
    'notes.md',
    'unpublished.md',
    'notes',
    'unpublished',
    'private',
    'diary',
    'local',
    '.hidden',
    '.env',
    'alias.txt',
  ])
    await assert.rejects(
      fs.access(path.join(root, '.generated/public/media/posts/public', name)),
      name,
    );
  await assert.rejects(
    fs.access(path.join(root, '.generated/public/documents/published/nested-draft')),
  );
  await assert.rejects(fs.access(path.join(root, '.generated/public/documents/hidden/index.html')));
  await assert.rejects(
    fs.access(path.join(root, '.generated/public/documents/published/meta.json')),
  );
});
