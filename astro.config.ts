import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import csp from './src/integrations/csp';

export default defineConfig({
  site: "https://cameronbell.dev",
  // The stylesheet is small enough that one fewer request beats caching it.
  build: { inlineStylesheets: 'always' },
  integrations: [mdx(), sitemap(), csp()],
  markdown: {
    shikiConfig: {
      themes: {
        light: 'github-light',
        dark: 'github-dark',
      },
      defaultColor: false,
      wrap: false,
    },
  },
});
