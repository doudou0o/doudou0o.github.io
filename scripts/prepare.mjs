import fs from 'node:fs/promises';
import path from 'node:path';
import matter from 'gray-matter';
import { loadPosts, exists } from '../src/lib/content.mjs';
import { gallery } from '../src/lib/gallery.mjs';
const out = '.generated/public';
await fs.rm('.generated', { recursive: true, force: true });
await fs.mkdir(out, { recursive: true });
await fs.cp('public', out, { recursive: true });
const posts = await loadPosts();
async function unpublished(file) {
  if (!(await exists(file))) return false;
  const source = await fs.readFile(file, 'utf8');
  const data = file.endsWith('.json') ? JSON.parse(source) : matter(source).data;
  return data.draft === true || data.published === false;
}
async function publishAsset(source) {
  const name = path.basename(source);
  if (name.startsWith('.') || ['meta.json', 'private', 'diary', 'local'].includes(name))
    return false;
  const stat = await fs.lstat(source);
  // Do not let an attachment link escape the explicitly published directory.
  if (stat.isSymbolicLink()) return false;
  if (stat.isDirectory()) {
    return (
      !(await unpublished(path.join(source, 'meta.json'))) && !(await unpublished(source + '.md'))
    );
  }
  return !source.endsWith('.md') || !(await unpublished(source));
}
for (const p of (await gallery()).items) {
  if (p.src.startsWith('/images/gallery/')) {
    const dest = path.join(out, p.src);
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.copyFile('content/photos/assets/' + path.basename(p.src), dest);
  }
}
for (const p of posts) {
  if (!(await exists(p.sourceDir))) continue;
  const dest = path.join(out, p.assetBase);
  await fs.mkdir(dest, { recursive: true });
  await fs.cp(p.sourceDir, dest, {
    recursive: true,
    filter: publishAsset,
  });
}
await fs.mkdir(`${out}/assets`, { recursive: true });
await fs.cp('node_modules/katex/dist', `${out}/assets/katex`, { recursive: true });
await fs.copyFile(
  'node_modules/highlight.js/styles/github-dark-dimmed.min.css',
  `${out}/assets/code.css`,
);
console.log(`Prepared assets for ${posts.length} public entries; drafts and local diary excluded.`);
