import { categories, categoryTypes } from './content.mjs';
export function listUrl(category = 'all', type = 'all', page = 1) {
  const base =
    category === 'all' && type === 'all'
      ? '/articles/'
      : `/articles/${category}/${type === 'all' ? '' : type + '/'}`;
  return page === 1 ? base : `${base}page/${page}/`;
}
export function makeRoutes(posts, legacy, pageSize = 8) {
  const routes = [];
  const add = (url, props) =>
    routes.push({
      params: {
        path: decodeURIComponent(
          url
            .replace(/^\//, '')
            .replace(/\/$/, '')
            .replace(/\.html$/, ''),
        ),
      },
      props: { ...props, url },
    });
  for (const p of posts) add(p.url, { kind: 'article', post: p });
  for (const category of ['all', ...Object.keys(categories)])
    for (const type of ['all', ...categoryTypes[category]]) {
      const filtered = posts.filter(
        (p) =>
          (category === 'all' || p.category === category) && (type === 'all' || p.type === type),
      );
      const total = Math.max(1, Math.ceil(filtered.length / pageSize));
      for (let page = 1; page <= total; page++)
        add(listUrl(category, type, page), {
          kind: 'list',
          category,
          type,
          page,
          total,
          posts: filtered.slice((page - 1) * pageSize, page * pageSize),
          count: filtered.length,
        });
    }
  const archives = (url, items) => add(url, { kind: 'archives', posts: items, title: '时间归档' });
  archives('/archives/', posts);
  for (const year of new Set(posts.map((p) => p.date.slice(0, 4))))
    archives(
      `/archives/${year}/`,
      posts.filter((p) => p.date.startsWith(year)),
    );
  for (const month of new Set(posts.map((p) => p.date.slice(0, 7))))
    archives(
      `/archives/${month.replace('-', '/')}/`,
      posts.filter((p) => p.date.startsWith(month)),
    );
  for (let page = 2; page <= Math.ceil(posts.length / pageSize); page++) {
    archives(`/archives/page/${page}/`, posts.slice((page - 1) * pageSize, page * pageSize));
    archives(`/page/${page}/`, posts.slice((page - 1) * pageSize, page * pageSize));
  }
  add('/tags/', { kind: 'tags', title: '标签' });
  for (const tag of new Set(posts.flatMap((p) => p.tags)))
    add(`/tags/${encodeURIComponent(tag)}/`, {
      kind: 'archives',
      posts: posts.filter((p) => p.tags.includes(tag)),
      title: tag,
    });
  add('/series/', { kind: 'series', title: '专题' });
  for (const series of new Set(posts.map((p) => p.series).filter(Boolean)))
    add(`/series/${encodeURIComponent(series)}/`, {
      kind: 'archives',
      posts: posts.filter((p) => p.series === series).sort((a, b) => a.date.localeCompare(b.date)),
      title: series,
    });
  for (const p of legacy) add(p.url, { kind: 'legacy', legacy: p, title: p.title });
  const keys = new Set();
  for (const route of routes) {
    if (keys.has(route.params.path)) throw Error('路由冲突：' + route.params.path);
    keys.add(route.params.path);
  }
  return routes;
}
