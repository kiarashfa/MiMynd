// Navigation. Paths are relative to the site base. Only pages that exist are listed.
import type { MessageKey } from '../i18n/index.ts';
import type { IconName } from '../lib/icons.ts';

export interface NavItem {
  key: MessageKey;
  path: string;
  icon: IconName;
}

/** The tabs in the top bar (tablet and desktop). Profile and settings sit behind the avatar. */
export const mainNav: NavItem[] = [
  { key: 'nav.today', path: '', icon: 'today' },
  { key: 'nav.practice', path: 'practice/', icon: 'practice' },
  { key: 'nav.progress', path: 'progress/', icon: 'progress' },
  { key: 'nav.learn', path: 'learn/', icon: 'learn' },
];

/** The bottom tabs on a phone. Learn and About live in the You page and the avatar sheet there. */
export const phoneNav: NavItem[] = [
  { key: 'nav.today', path: '', icon: 'today' },
  { key: 'nav.practice', path: 'practice/', icon: 'practice' },
  { key: 'nav.progress', path: 'progress/', icon: 'progress' },
  { key: 'nav.you', path: 'user/', icon: 'you' },
];

/** The footer on desktop. */
export const moreNav: { key: MessageKey; path: string }[] = [
  { key: 'nav.learn', path: 'learn/' },
  { key: 'nav.about', path: 'about/' },
];
