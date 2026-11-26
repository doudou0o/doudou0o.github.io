import { getCollection } from 'astro:content';
export async function GET() {
  return Response.json(
    (await getCollection('posts')).map((p) => ({
      id: p.id,
      title: p.data.title,
      date: p.data.date,
      url: p.data.url,
      tags: p.data.tags,
      category: p.data.category,
      type: p.data.type,
      text: p.data.plain,
    })),
  );
}
