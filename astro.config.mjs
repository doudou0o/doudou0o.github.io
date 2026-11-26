import { defineConfig } from 'astro/config';
import site from './site.config.mjs';
export default defineConfig({
  site: site.url,
  output: 'static',
  publicDir: './.generated/public',
  build: { format: 'directory' },
  trailingSlash: 'ignore',
});
