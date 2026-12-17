// Navigation. Paths are relative to the site base. Only pages that exist are listed.
import type { MessageKey } from '../i18n/index.ts';

export type IconName = 'today' | 'practice' | 'progress' | 'you';

export interface NavItem {
  key: MessageKey;
  path: string;
  icon: IconName;
}

export const mainNav: NavItem[] = [
  { key: 'nav.today', path: '', icon: 'today' },
  { key: 'nav.practice', path: 'practice/', icon: 'practice' },
  { key: 'nav.progress', path: 'progress/', icon: 'progress' },
  { key: 'nav.you', path: 'user/', icon: 'you' },
];

export const moreNav: { key: MessageKey; path: string }[] = [
  { key: 'nav.learn', path: 'learn/' },
  { key: 'nav.about', path: 'about/' },
];
