import fs from 'node:fs/promises';
import path from 'node:path';
import { loadPosts, exists } from '../src/lib/content.mjs';
import { gallery } from '../src/lib/gallery.mjs';
const out = '.generated/public';
await fs.rm('.generated', { recursive: true, force: true });
await fs.mkdir(out, { recursive: true });
await fs.cp('public', out, { recursive: true });
const posts = await loadPosts();
for (const p of (await gallery()).items) {
  if (p.src.startsWith('/images/gallery/')) {
    const dest = path.join(out, p.src);
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.copyFile('content/photos/assets/' + path.basename(p.src), dest);
  }
}
for (const p of posts) {
  if (!(await exists(p.sourceDir))) continue;
  const dest = path.join(out, p.fullHTML ? `documents/${p.id}` : p.assetBase);
  await fs.mkdir(dest, { recursive: true });
  await fs.cp(p.sourceDir, dest, {
    recursive: true,
    filter: (s) => !['meta.json'].includes(path.basename(s)),
  });
}
await fs.mkdir(`${out}/assets`, { recursive: true });
await fs.cp('node_modules/katex/dist', `${out}/assets/katex`, { recursive: true });
await fs.copyFile(
  'node_modules/highlight.js/styles/github-dark-dimmed.min.css',
  `${out}/assets/code.css`,
);
console.log(`Prepared assets for ${posts.length} public entries; drafts and local diary excluded.`);
