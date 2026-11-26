import fs from 'node:fs/promises';
import path from 'node:path';
import { categories, categoryTypes, slugSchema } from '../src/lib/content.mjs';
const args = process.argv.slice(2);
const option = (name) =>
  args
    .find((a) => a.startsWith(`--${name}=`))
    ?.split('=')
    .slice(1)
    .join('=');
const title = args
  .filter((a) => !a.startsWith('--'))
  .join(' ')
  .trim();
if (!title)
  throw Error(
    '用法：npm run new -- "标题" [--slug=固定地址] [--category=tech|life] [--type=article|video|reading|game] [--html=fragment|full]',
  );
const slug =
  option('slug') ||
  title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');
slugSchema.parse(slug);
const category = option('category') || 'tech',
  type = option('type') || 'article';
if (!categories[category] || !categoryTypes[category].includes(type))
  throw Error('分类与类型不匹配');
const date = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(new Date());
const html = option('html');
const data = { id: slug, title, date, slug, category, type, tags: [], draft: true };
if (html) {
  if (!['fragment', 'full'].includes(html)) throw Error('--html 只支持 fragment 或 full');
  const dir = path.join('content/html', slug);
  await fs.mkdir(dir);
  await fs.writeFile(path.join(dir, 'meta.json'), JSON.stringify(data, null, 2) + '\n');
  const heading = title.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
  await fs.writeFile(
    path.join(dir, 'index.html'),
    html === 'full'
      ? `<!doctype html>\n<html lang="zh-CN"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${heading}</title><body><a href="/">返回博客</a><h1>${heading}</h1></body></html>\n`
      : `<h2>${heading}</h2>\n<p>在这里开始写作。</p>\n`,
  );
  console.log(`已创建 HTML 草稿：${dir}`);
} else {
  const file = `content/posts/${date}-${slug}.md`;
  await fs.writeFile(
    file,
    `---\n${Object.entries(data)
      .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
      .join('\n')}\n---\n\n在这里开始写作。\n`,
    { flag: 'wx' },
  );
  console.log(`已创建 Markdown 草稿：${file}`);
}
