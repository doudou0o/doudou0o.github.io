import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { loadPosts } from './lib/content.mjs';
const posts = defineCollection({
  loader: async () => loadPosts(),
  schema: z.object({
    title: z.string(),
    date: z.string(),
    url: z.string(),
    category: z.enum(['tech', 'life']),
    type: z.enum(['article', 'video', 'reading', 'game']),
    tags: z.array(z.string()),
    excerpt: z.string(),
    html: z.string(),
    plain: z.string(),
    minutes: z.number(),
    toc: z.array(z.object({ id: z.string(), title: z.string(), level: z.number() })),
    updated: z.string().nullable(),
    series: z.string().nullable(),
    cover: z.string().nullable(),
    video: z.string().nullable(),
    captions: z.string().nullable(),
    book: z.any().nullable(),
    fullHTML: z.boolean(),
    documentUrl: z.string().nullable(),
    assetBase: z.string(),
    sourceDir: z.string(),
    sourceFile: z.string(),
  }),
});
export const collections = { posts };
