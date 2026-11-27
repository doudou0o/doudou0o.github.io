import fs from 'node:fs/promises';
import { z } from 'zod';
const photo = z.object({
  id: z.string().regex(/^[\w-]+$/),
  src: z.string().startsWith('/images/'),
  alt: z.string().min(1),
  caption: z.string(),
  category: z.string(),
  origin: z.enum(['photo', 'illustration']),
  focus: z.tuple([z.number().min(0).max(100), z.number().min(0).max(100)]).default([50, 50]),
  draft: z.boolean().optional(),
});
const schema = z.object({
  hero: z.string().nullable(),
  home: z.array(z.string()),
  about: z.string().nullable().default(null),
  items: z.array(photo),
});
export async function gallery() {
  const data = schema.parse(JSON.parse(await fs.readFile('content/photos/gallery.json', 'utf8')));
  const ids = new Set();
  for (const p of data.items) {
    if (ids.has(p.id)) throw Error('重复照片 ID：' + p.id);
    ids.add(p.id);
  }
  const items = data.items.filter((p) => !p.draft);
  const find = (id) => items.find((p) => p.id === id);
  for (const id of [data.hero, data.about, ...data.home].filter(Boolean)) {
    if (!find(id)) throw Error('照片选择必须引用公开图库条目：' + id);
  }
  return {
    ...data,
    items,
    heroPhoto: find(data.hero),
    aboutPhoto: find(data.about),
    homePhotos: data.home.map(find).filter(Boolean),
    find,
  };
}
