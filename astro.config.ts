import { defineConfig, envField } from 'astro/config';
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
  // Cloud save ids. Read at build time from the environment (a local .env, or the repository
  // variables in the deploy workflow). Both are public by design: they appear in the page.
  env: {
    schema: {
      GOOGLE_CLIENT_ID: envField.string({
        context: 'client',
        access: 'public',
        optional: true,
        default: '',
      }),
      DROPBOX_APP_KEY: envField.string({
        context: 'client',
        access: 'public',
        optional: true,
        default: '',
      }),
    },
  },
  // Content Security Policy as a <meta> tag (GitHub Pages cannot send headers). Astro adds the
  // hashes of the page's own scripts and styles. Beyond this site, only the cloud save hosts (for
  // what cloud save needs), TMDB's image server (photos for famous faces) and Google Analytics
  // (loaded only after the visitor accepts it in the cookie bar) are allowed.
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data: blob: https://image.tmdb.org https://*.google-analytics.com https://*.googletagmanager.com",
        "font-src 'self'",
        "connect-src 'self' https://accounts.google.com https://www.googleapis.com https://api.dropboxapi.com https://content.dropboxapi.com https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com",
        'frame-src https://accounts.google.com',
        "worker-src 'self'",
        "manifest-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
      scriptDirective: {
        resources: ["'self'", 'https://accounts.google.com', 'https://www.googletagmanager.com'],
      },
      // Style attributes (CSS custom properties set on elements) are allowed; style elements are
      // hashed.
      styleDirective: { resources: ["'self'", { resource: "'unsafe-inline'", kind: 'attribute' }] },
    },
  },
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
