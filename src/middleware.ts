import { defineMiddleware } from 'astro:middleware';
import { loadPosts, loadLegacyPages } from './lib/content.mjs';
export const onRequest = defineMiddleware(async (context, next) => {
  if (context.url.pathname.endsWith('.html')) {
    const paths = [...(await loadPosts()), ...(await loadLegacyPages())].map((p) => p.url);
    if (paths.includes(context.url.pathname))
      return context.rewrite(context.url.pathname.slice(0, -5));
  }
  return next();
});
