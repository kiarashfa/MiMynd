import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import svelte from '@astrojs/svelte';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import { AstroPWAIntegration } from '@vite-pwa/astro';

// The Pages path lives here and only here. Code reads it from import.meta.env.BASE_URL.
export default defineConfig({
  site: 'https://kiarashfa.github.io',
  base: '/MiMynd',
  trailingSlash: 'always',
  integrations: [
    sitemap(),
    svelte(),
    mdx(),
    // The service worker only; the web manifest is public/site.webmanifest.
    AstroPWAIntegration({
      strategies: 'buildSW',
      filename: 'sw.js',
      manifest: false,
      injectRegister: false,
      buildSW: {
        swSrc: 'src/sw.ts',
        globPatterns: ['**/*.{html,js,css,svg,png,ico,webp,woff2,webmanifest,json}'],
        // GitHub Pages serves 404.html itself; it has no address of its own to cache.
        globIgnores: ['404.html'],
      },
    }),
  ],
  i18n: {
    locales: ['en'],
    defaultLocale: 'en',
    routing: { prefixDefaultLocale: false },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
