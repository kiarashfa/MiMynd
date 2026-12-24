import site from './site.config.ts';
import { defineE2E } from './standards/config.ts';

// Chrome always. Safari's engine, at computer and iPhone size, when asked for:
//   E2E_BROWSERS=webkit,mobile-webkit npm run test:e2e
// (needs `npx playwright install webkit` once). It stands in for a real iPhone and Mac.
const config = defineE2E(site, {
  engines: ['webkit', 'mobile-webkit'],
  // Generous, because a laptop on battery or a busy runner can take three times as long.
  timeout: 60_000,
});

export default {
  ...config,
  projects: config.projects?.map((project) =>
    project.name?.includes('webkit')
      ? {
          ...project,
          // In WebKit the site's service worker stands between the page and the stubs of the cloud
          // services and of the source modules. offline.spec.ts turns it on again.
          use: { ...project.use, serviceWorkers: 'block' as const },
        }
      : project,
  ),
};
