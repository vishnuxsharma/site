import { defineConfig } from 'astro/config';

// Free GitHub Pages address: https://vishnuxsharma.github.io/site/
// If a custom domain is added later, set `site` to it and remove `base`.
export default defineConfig({
  site: 'https://vishnuxsharma.github.io',
  base: '/site',
  trailingSlash: 'ignore',
});
