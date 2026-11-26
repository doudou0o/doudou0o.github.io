import { getCollection } from 'astro:content';
import site from '../../site.config.mjs';
import { esc } from '../lib/content.mjs';
import { makeRoutes } from '../lib/routes.mjs';
export async function GET() {
  const posts = (await getCollection('posts')).map((p) => ({ id: p.id, ...p.data }));
  const urls = [
    '/',
    '/about/',
    '/photos/',
    '/guestbook/',
    ...makeRoutes(posts, [], site.pageSize).map((r) => r.props.url),
  ];
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((url) => `<url><loc>${esc(site.url + url)}</loc></url>`).join('')}</urlset>`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
}
