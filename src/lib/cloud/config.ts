// Cloud save settings of this app. The cloud code itself is shared (types.ts, engine.ts, ...).
// Keep this file small: pages that only show the status import it. Never rename the file or the
// keys: visitors who connected a cloud already have saves and settings under these names.

import { DROPBOX_APP_KEY, GOOGLE_CLIENT_ID } from 'astro:env/client';
import type { CloudConfig } from './types.ts';

export const cloudConfig: CloudConfig = {
  fileName: 'mimynd-save.json',
  keys: { cloud: 'mimynd:cloud', changed: 'mimynd:changed', pkce: 'mimynd:dropbox-pkce' },
  events: { cloud: 'mimynd:cloud', changed: 'mimynd:changed' },
  googleClientId: GOOGLE_CLIENT_ID ?? '',
  dropboxAppKey: DROPBOX_APP_KEY ?? '',
  // Must match a redirect URI registered with the Dropbox app exactly: the You page.
  redirectUri: () =>
    new URL(`${import.meta.env.BASE_URL.replace(/\/?$/, '/')}user/`, location.origin).href,
};
