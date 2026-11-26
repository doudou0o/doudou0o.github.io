import site from '../../site.config.mjs';
export function GET() {
  return new Response(
    `User-agent: *\nAllow: /\nDisallow: /diary/\nDisallow: /search/\nSitemap: ${site.url}/sitemap.xml\n`,
  );
}
