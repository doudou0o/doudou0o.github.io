import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const run = promisify(execFile);
const names = ['smoke-full-html', 'smoke-fragment', 'smoke-video', 'smoke-reading', 'smoke-hidden'];
const dirs = names.map((n) => path.join('content/html', n));
const created = [];
let browser;
try {
  for (const [i, dir] of dirs.entries()) {
    await fs.mkdir(dir);
    created.push(dir);
    const id = names[i],
      draft = i === 4,
      type = i === 0 || i === 2 ? 'video' : i === 3 ? 'reading' : 'article',
      category = i >= 2 ? 'life' : 'tech';
    const meta = {
      id,
      title: id,
      date: '2026-11-27',
      type,
      category,
      draft,
      ...(i === 0 || i === 2 ? { video: './clip.mp4', captions: './captions.vtt' } : {}),
      ...(i === 3
        ? { book: { title: '测试书籍', author: '测试作者', cover: 'seaside-illustration' } }
        : {}),
    };
    await fs.writeFile(path.join(dir, 'meta.json'), JSON.stringify(meta));
    const full =
      '<!doctype html><html lang="zh-CN"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>完整 HTML 测试</title><body><h1>完整 HTML</h1><button id="counter">0</button><script src="./app.js"></script></body></html>';
    await fs.writeFile(
      path.join(dir, 'index.html'),
      i === 0 ? full : '<h2>内容标题</h2><p>测试正文，不是作者发布内容。</p>',
    );
    await fs.writeFile(
      path.join(dir, 'app.js'),
      "document.querySelector('#counter').onclick=e=>e.target.textContent=String(Number(e.target.textContent)+1)",
    );
    if (i === 0 || i === 2) {
      await run('/opt/homebrew/bin/ffmpeg', [
        '-hide_banner',
        '-loglevel',
        'error',
        '-f',
        'lavfi',
        '-i',
        'color=c=navy:s=320x180:d=1',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        path.join(dir, 'clip.mp4'),
      ]);
      await fs.writeFile(
        path.join(dir, 'captions.vtt'),
        'WEBVTT\n\n00:00.000 --> 00:00.900\n测试字幕\n',
      );
    }
  }
  await run('npm', ['run', 'build'], { env: process.env, maxBuffer: 4e6 });
  browser = await chromium.launch({
    headless: true,
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  });
  const page = await browser.newPage();
  const base = process.env.BLOG_PREVIEW_URL || 'http://127.0.0.1:4880';
  await page.goto(base + '/posts/smoke-full-html/');
  const frame = page.frameLocator('iframe[title="smoke-full-html"]');
  await frame.locator('#counter').click();
  assert.equal(await frame.locator('#counter').textContent(), '1');
  await page.locator('video').evaluate((v) => v.load());
  await page.waitForFunction(() => document.querySelector('video').readyState >= 2);
  assert.equal(
    await page.locator('video source').getAttribute('src'),
    '/documents/smoke-full-html/clip.mp4',
  );
  assert.equal(
    await page.locator('track').getAttribute('src'),
    '/documents/smoke-full-html/captions.vtt',
  );
  await page.locator('video').evaluate((v) => {
    v.textTracks[0].mode = 'hidden';
  });
  await page.waitForFunction(() => document.querySelector('track').readyState === 2);
  assert.equal(await page.locator('track').evaluate((t) => t.track.cues[0].text), '测试字幕');
  await page.goto(base + '/posts/smoke-fragment/');
  assert.equal(await page.locator('.prose h2').first().textContent(), '内容标题');
  assert(await page.locator('.toc a').count());
  await page.goto(base + '/posts/smoke-video/');
  await page.locator('video').evaluate((v) => v.load());
  await page.waitForFunction(() => document.querySelector('video').readyState >= 2);
  assert.equal(
    await page.locator('track').getAttribute('src'),
    '/media/posts/smoke-video/captions.vtt',
  );
  await page.locator('video').evaluate((v) => {
    v.textTracks[0].mode = 'hidden';
  });
  await page.waitForFunction(() => document.querySelector('track').readyState === 2);
  await page.goto(base + '/posts/smoke-reading/');
  assert((await page.locator('.book-details').textContent()).includes('测试书籍'));
  assert(await page.locator('.book-details img').count());
  const index = JSON.parse(await fs.readFile('dist/search.json', 'utf8'));
  assert(!index.some((p) => p.id === 'smoke-hidden'));
  await assert.rejects(fs.access('dist/media/posts/smoke-hidden/app.js'));
  console.log(
    'PASS: complete HTML script and adjacent assets, HTML fragment + TOC, playable video + loaded captions in both formats, reading-note book details, draft exclusion.',
  );
} finally {
  if (browser) await browser.close();
  for (const dir of created) await fs.rm(dir, { recursive: true, force: true });
  // Restore public output even after a failed smoke test. No fixture enters a final commit or deploy.
  await run('npm', ['run', 'build'], { env: process.env, maxBuffer: 4e6 });
}
