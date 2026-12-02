// @ts-check
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  site: 'https://ExploreEconomy.com',
  // URLs without a trailing slash: /israel, not /israel/
  trailingSlash: 'never',
  build: { format: 'file' },
});
