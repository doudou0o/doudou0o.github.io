import fs from 'node:fs/promises';
import path from 'node:path';
import matter from 'gray-matter';
import MarkdownIt from 'markdown-it';
import texmath from 'markdown-it-texmath';
import katex from 'katex';
import hljs from 'highlight.js';
import { parse } from 'node-html-parser';
import { z } from 'zod';
export const categories = { tech: '技术', life: '日常' };
export const types = { article: '文章', video: '视频', reading: '读书笔记', game: '游戏' };
export const categoryTypes = {
  all: Object.keys(types),
  tech: ['article', 'video'],
  life: Object.keys(types),
};
export const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export const slugSchema = z.string().regex(/^[\p{L}\p{N}_-]+$/u);
const metadata = z
  .object({
    title: z.string().min(1),
    date: z.union([z.string(), z.date()]),
    id: slugSchema.optional(),
    slug: slugSchema.optional(),
    abbrlink: z.union([z.string(), z.number()]).optional(),
    category: z.enum(['tech', 'life']).optional(),
    type: z.enum(['article', 'video', 'reading', 'game']).default('article'),
    tags: z.union([z.string(), z.array(z.string())]).nullish(),
    description: z.string().nullish(),
    draft: z.boolean().optional(),
    published: z.boolean().optional(),
    updated: z.union([z.string(), z.date()]).optional(),
    series: z.string().optional(),
    cover: z.string().optional(),
    video: z.string().optional(),
    captions: z.string().optional(),
    book: z
      .object({ title: z.string(), author: z.string().optional(), cover: z.string().optional() })
      .optional(),
  })
  .passthrough();
export async function exists(file) {
  try {
    await fs.access(file);
    return true;
  } catch {
    return false;
  }
}
export async function walk(dir) {
  if (!(await exists(dir))) return [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const all = await Promise.all(
    entries.map((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)])),
  );
  return all.flat();
}
export function plainText(html) {
  const root = parse(html);
  root
    .querySelectorAll('script,style,nav,header,footer,noscript,template')
    .forEach((e) => e.remove());
  return root.textContent.replace(/\s+/g, ' ').trim();
}
export function normalizeDate(value) {
  const date =
    value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    throw Error(`无效日期：${date}`);
  return date;
}
export function renderMarkdown(source, ids = []) {
  const toc = [];
  const md = new MarkdownIt({
    html: true,
    linkify: true,
    highlight: (code, lang) =>
      lang && hljs.getLanguage(lang) ? hljs.highlight(code, { language: lang }).value : esc(code),
  }).use(texmath, {
    engine: katex,
    delimiters: 'dollars',
    katexOptions: { throwOnError: false, strict: 'ignore', trust: false },
  });
  md.renderer.rules.heading_open = (tokens, i) => {
    const title = tokens[i + 1].content;
    const base =
      ids[toc.length] ||
      title
        .replace(/<[^>]*>/g, '')
        .replace(/[^\p{L}\p{N}_-]+/gu, '-')
        .replace(/^-|-$/g, '') ||
      'section';
    let id = base,
      n = 1;
    while (toc.some((t) => t.id === id)) id = `${base}-${n++}`;
    toc.push({ id, title, level: Number(tokens[i].tag.slice(1)) });
    return `<${tokens[i].tag} id="${esc(id)}">`;
  };
  return { html: md.render(source), toc };
}
export async function loadPosts(root = process.cwd()) {
  const anchors = JSON.parse(
    await fs.readFile(path.join(root, 'content/legacy-anchors.json'), 'utf8').catch(() => '{}'),
  );
  // Only designated entry files are articles; nested files belong to their assets.
  const postsDir = path.join(root, 'content/posts');
  const htmlDir = path.join(root, 'content/html');
  const postEntries = (await exists(postsDir))
    ? await fs.readdir(postsDir, { withFileTypes: true })
    : [];
  const htmlEntries = (await exists(htmlDir))
    ? await fs.readdir(htmlDir, { withFileTypes: true })
    : [];
  const files = postEntries
    .filter((e) => e.isFile() && e.name.endsWith('.md'))
    .map((e) => path.join(postsDir, e.name));
  const htmlFiles = [];
  for (const e of htmlEntries) {
    const file = path.join(htmlDir, e.name, 'meta.json');
    if (e.isDirectory() && (await exists(file))) htmlFiles.push(file);
  }
  const result = [],
    seen = new Set(),
    urls = new Set();
  for (const file of [...files, ...htmlFiles]) {
    const isHTML = file.endsWith('meta.json');
    const parsed = isHTML
      ? { data: JSON.parse(await fs.readFile(file, 'utf8')), content: '' }
      : matter(await fs.readFile(file, 'utf8'));
    if (parsed.data.draft === true || parsed.data.published === false) continue;
    if (isHTML)
      parsed.content = await fs.readFile(path.join(path.dirname(file), 'index.html'), 'utf8');
    const d = metadata.parse(parsed.data);
    const key = String(
      d.id ??
        d.abbrlink ??
        d.slug ??
        (isHTML ? path.basename(path.dirname(file)) : path.basename(file, '.md')),
    );
    slugSchema.parse(key);
    if (seen.has(key)) throw Error(`重复内容 ID：${key}`);
    seen.add(key);
    const category =
      d.category ?? (/魔兽|Test_Markdown|hello-world|Hexo/.test(file) ? 'life' : 'tech');
    if (!categoryTypes[category].includes(d.type))
      throw Error(`${d.title}：${categories[category]}不支持${types[d.type]}`);
    const slug = String(d.abbrlink ?? d.slug ?? key);
    slugSchema.parse(slug);
    const url = d.abbrlink
      ? `/archives/${encodeURIComponent(slug)}.html`
      : `/posts/${encodeURIComponent(slug)}/`;
    if (urls.has(url)) throw Error(`重复 URL：${url}`);
    urls.add(url);
    const fullHTML = isHTML && /<(?:!doctype|html)\b/i.test(parsed.content);
    const assetBase = fullHTML
      ? `/documents/${key}/`
      : d.abbrlink
        ? `/archives/${slug}/`
        : `/media/posts/${key}/`;
    let raw = parsed.content
      .replace(/^(#{1,6})[\u00a0\u3000]+/gm, '$1 ')
      .replace(/\.\/\{\{\s*abbrlink\s*\}\}\//g, assetBase)
      .replace(
        /\{%\s*img\s+(?:full-image\s+)?(\S+)(?:\s+\d+\s+\d+)?\s*%\}/g,
        (_, u) => `![插图](${u})`,
      );
    if (!isHTML) raw = raw.replace(/(\]\(|src=["'])\.\/(?!\{)([^)"']+)/g, `$1${assetBase}$2`);
    else if (!fullHTML) {
      const dom = parse(raw);
      for (const el of dom.querySelectorAll('[src],[href]'))
        for (const attr of ['src', 'href']) {
          const value = el.getAttribute(attr);
          if (value && !/^(?:[a-z]+:|\/|#)/i.test(value))
            el.setAttribute(attr, assetBase + value.replace(/^\.\//, ''));
        }
      raw = dom.toString();
    }
    const rendered = isHTML ? { html: raw, toc: [] } : renderMarkdown(raw, anchors[slug]);
    if (isHTML && !fullHTML) {
      const dom = parse(rendered.html);
      dom.querySelectorAll('h1,h2,h3').forEach((el, i) => {
        const id = el.id || `section-${i + 1}`;
        el.id = id;
        rendered.toc.push({ id, title: el.textContent, level: Number(el.tagName.slice(1)) });
      });
      rendered.html = dom.toString();
    }
    const plain = plainText(rendered.html);
    const excerpt =
      d.description ||
      plainText(isHTML ? rendered.html : renderMarkdown(raw.split('<!-- more -->')[0]).html).slice(
        0,
        160,
      );
    const sourceDir = isHTML ? path.dirname(file) : file.slice(0, -3);
    result.push({
      id: key,
      title: d.title,
      date: normalizeDate(d.date),
      updated: d.updated ? normalizeDate(d.updated) : null,
      url,
      category,
      type: d.type,
      tags: [...new Set(d.tags ? (Array.isArray(d.tags) ? d.tags : [d.tags]) : [])],
      excerpt,
      html: rendered.html,
      toc: rendered.toc,
      plain,
      minutes: Math.max(1, Math.ceil(plain.length / 450)),
      series: d.series ?? (/特征处理/.test(d.title) ? '特征处理' : null),
      cover: d.cover ?? null,
      video: d.video
        ? /^(?:https?:|\/)/.test(d.video)
          ? d.video
          : assetBase + d.video.replace(/^\.\//, '')
        : null,
      captions: d.captions
        ? /^(?:https?:|\/)/.test(d.captions)
          ? d.captions
          : assetBase + d.captions.replace(/^\.\//, '')
        : null,
      book: d.book ?? null,
      fullHTML,
      documentUrl: fullHTML ? `/documents/${key}/index.html` : null,
      assetBase,
      sourceDir,
      sourceFile: file,
    });
  }
  return result.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}
export async function loadLegacyPages(root = process.cwd()) {
  const result = [];
  for (const file of (await walk(path.join(root, 'content/pages'))).filter(
    (f) => f.endsWith('.md') && !f.split(path.sep).includes('diary'),
  )) {
    const { data, content } = matter(await fs.readFile(file, 'utf8'));
    const relative = path
      .relative(path.join(root, 'content/pages'), file)
      .replace(/\.md$/, '.html');
    const url = '/' + relative.replace(/index\.html$/, '');
    result.push({
      url,
      title: data.title || path.basename(file, '.md'),
      ...renderMarkdown(content),
    });
  }
  return result;
}
