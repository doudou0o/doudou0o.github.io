import { getCollection } from 'astro:content';
import { feed } from '../lib/feeds.mjs';
export async function GET() {
  const posts = (await getCollection('posts'))
    .map((p) => p.data)
    .sort((a, b) => b.date.localeCompare(a.date));
  return new Response(feed(posts), {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
}
