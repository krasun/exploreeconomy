// @ts-check
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  site: 'https://ExploreEconomy.com',
  // Keep the fixed zoom and currency controls tappable in narrow local previews.
  devToolbar: { enabled: false },
  // URLs without a trailing slash: /israel, not /israel/
  trailingSlash: 'never',
  build: { format: 'file' },
});
