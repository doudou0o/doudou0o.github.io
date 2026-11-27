import { chromium } from 'playwright-core';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const base = process.env.BLOG_PREVIEW_URL || 'http://127.0.0.1:4880';
await fs.mkdir('reports', { recursive: true });
const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
});
const errors = [],
  requests = [],
  checks = [];
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1100 },
    colorScheme: 'light',
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.url().startsWith(base) && r.status() >= 400) requests.push(`${r.status()} ${r.url()}`);
  });
  const routes = [
    '/',
    '/articles/',
    '/articles/tech/',
    '/articles/tech/video/',
    '/articles/life/reading/',
    '/photos/',
    '/about/',
    '/guestbook/',
    '/archives/a66e40a.html',
    '/tags/',
    '/series/',
    '/leetcode/',
    '/datamining/',
  ];
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const route of routes) {
      await page.goto(base + route, { waitUntil: 'networkidle' });
      assert.equal((await page.locator('h1').count()) > 0, true, route + ' missing h1');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      assert(!overflow, `${width}px ${route} horizontal overflow`);
      checks.push({ width, route, overflow });
    }
  }
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.screenshot({ path: 'reports/home-desktop.png', fullPage: true });
  await page.locator('[data-search-open]').click();
  await page.locator('#dialog-query').fill('Python');
  await page.waitForFunction(() =>
    document.querySelector('[data-search-status]')?.textContent?.includes('找到'),
  );
  assert((await page.locator('[data-search-results] .search-result').count()) > 0);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('#search-dialog').open);
  assert.equal(
    await page.locator('[data-search-open]').evaluate((b) => b === document.activeElement),
    true,
  );
  assert.equal(await page.locator('html').getAttribute('data-background'), '08-ink-lakeshore');
  for (const id of ['10-film-river', '11-sandy-sunset', '14-seaside-terrace', '08-ink-lakeshore']) {
    await page.locator('[data-background-next]').click();
    await page.waitForFunction(
      (expected) => document.documentElement.dataset.background === expected,
      id,
    );
    assert.equal(
      await page
        .locator('[data-background-next]')
        .evaluate((button) => button === document.activeElement),
      true,
    );
    const flipped = ['11-sandy-sunset', '14-seaside-terrace'].includes(id);
    assert.equal(
      await page.locator('.backdrop').evaluate((el) => getComputedStyle(el).transform),
      flipped ? 'matrix(-1, 0, 0, 1, 0, 0)' : 'matrix(1, 0, 0, 1, 0, 0)',
    );
    assert.equal(
      await page.locator('main').evaluate((el) => getComputedStyle(el).transform),
      'none',
    );
    assert.equal(
      await page
        .locator('.backdrop')
        .evaluate((el) => getComputedStyle(el, '::after').backgroundColor),
      'rgba(0, 0, 0, 0.1)',
    );
    await page.reload({ waitUntil: 'networkidle' });
    assert.equal(await page.locator('html').getAttribute('data-background'), id);
    await page.screenshot({ path: `reports/background-${id}.png` });
  }
  await page.locator('[data-background-next]').click();
  await page.waitForFunction(() => document.documentElement.dataset.background === '10-film-river');
  await page.goto(base + '/about/', { waitUntil: 'networkidle' });
  assert.equal(await page.locator('html').getAttribute('data-background'), '10-film-river');
  assert.equal(await page.locator('.about-photo img').count(), 1);
  const quote =
    'Never forget what you are, for surely the world will not. Make it your strength. Then it can never be your weakness. Armor yourself in it, and it will never be used to hurt you.';
  assert.equal(
    (await page.locator('.about-quote').textContent()).replace(/\s+/g, ' ').trim(),
    quote,
  );
  assert.equal(
    await page
      .locator('.site-header nav a')
      .first()
      .textContent()
      .then((s) => s.trim()),
    '主页',
  );
  await page.screenshot({ path: 'reports/about-updated.png', fullPage: true });
  await page.evaluate(() => localStorage.removeItem('blog-background-v1'));
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.locator('.hero-photo button').click();
  assert(await page.locator('#photo-dialog').evaluate((d) => d.open));
  await page.keyboard.press('Escape');
  await page.goto(base + '/archives/a66e40a.html', { waitUntil: 'networkidle' });
  assert((await page.locator('.katex').count()) > 0);
  assert((await page.locator('.toc a').count()) > 0);
  await page.screenshot({ path: 'reports/reading-desktop.png', fullPage: true });
  await page.locator('[data-share-open]').click();
  assert(await page.locator('#share-dialog').evaluate((d) => d.open));
  await page.waitForFunction(() => document.querySelector('#share-qr').width === 224);
  await page.keyboard.press('Escape');
  await page.locator('[data-donate-open]').click();
  assert(await page.locator('#donate-dialog').evaluate((d) => d.open));
  assert.equal(await page.locator('#donate-dialog img').count(), 2);
  await page.keyboard.press('Escape');
  await page.goto(base + '/archives/6358f960.html', { waitUntil: 'networkidle' });
  if (await page.locator('.copy-code').count()) {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.locator('.copy-code').first().click();
    await page.waitForFunction(
      () => document.querySelector('.copy-code')?.textContent === '已复制',
    );
  }
  await page.goto(base + '/articles/tech/', { waitUntil: 'networkidle' });
  const fill = await page
    .locator('.post-list')
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  assert.equal(fill, 'rgba(255, 255, 255, 0.055)');
  assert.equal(await page.locator('.category-nav [aria-current]').textContent(), '技术');
  assert.equal(await page.locator('.type-nav a').count(), 3);
  await page.screenshot({ path: 'reports/articles-desktop.png', fullPage: true });
  await page.goto(base + '/articles/life/reading/', { waitUntil: 'networkidle' });
  assert.equal(await page.locator('.type-nav [aria-current]').textContent(), '读书笔记');
  assert(await page.locator('.empty-state').count());
  await page.goto(base + '/search/?q=机器学习', { waitUntil: 'networkidle' });
  await page.waitForFunction(() =>
    document.querySelector('[data-page-status]')?.textContent?.includes('找到'),
  );
  assert((await page.locator('[data-page-results] .search-result').count()) > 0);
  await page.goto(base + '/photos/?category=风景', { waitUntil: 'networkidle' });
  assert.equal(await page.locator('.photo-wall .photo').count(), 9);
  assert.equal(await page.locator('.photo-filters [aria-current]').textContent(), '风景');
  await page.screenshot({ path: 'reports/photos-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.screenshot({ path: 'reports/home-mobile.png', fullPage: true });
  await page.goto(base + '/guestbook/', { waitUntil: 'networkidle' });
  await page.screenshot({ path: 'reports/guestbook-mobile.png', fullPage: true });
  const nojs = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const p = await nojs.newPage();
  await p.goto(base + '/articles/tech/video/');
  assert.equal(await p.locator('.type-nav [aria-current]').textContent(), '视频');
  await p.goto(base + '/archives/a66e40a.html');
  assert(await p.locator('.prose').textContent());
  await nojs.close();
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
  await fs.writeFile(
    'reports/browser-checks.json',
    JSON.stringify(
      {
        checks,
        interactions: [
          'search and direct query',
          'dialog Escape and focus restoration',
          'four backgrounds, 10% shade, isolated flips, refresh and cross-page persistence',
          'single About photo and exact original quote',
          'subtle article list surface and expanded gallery',
          'photo lightbox',
          'KaTeX and TOC',
          'share QR',
          'donation images',
          'copy code',
          'category/type selection',
          'photo query',
          'no-JS navigation',
        ],
        errors,
        requests,
      },
      null,
      2,
    ),
  );
  console.log(
    `PASS: ${checks.length} responsive page checks; backgrounds, search, dialogs, gallery, About, types, no-JS; no local request failures or browser errors.`,
  );
} finally {
  await browser.close();
}
