import fs from 'node:fs/promises';
import path from 'node:path';
import { loadPosts, loadLegacyPages, exists } from '../src/lib/content.mjs';
// Astro handles all HTML generation; only relocate old .html URLs for GitHub Pages.
for (const p of [...(await loadPosts()), ...(await loadLegacyPages())])
  if (p.url.endsWith('.html')) {
    const target = path.join('dist', decodeURIComponent(p.url));
    const generated = target.slice(0, -5) + '/index.html';
    if (!(await exists(generated))) throw Error(`缺少兼容页面：${p.url}`);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.rename(generated, target);
  }
await fs.writeFile('dist/.nojekyll', '');
