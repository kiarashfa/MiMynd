// The first day of the week: the setting, or the visitor's language when it is automatic.

import type { Settings } from '../data/settings.ts';
import { localeWeekStart, type Weekday } from '../engine/sessions.ts';

export function weekStartFrom(setting: Settings['weekStart'], locale: string): Weekday {
  return setting === 'auto' ? localeWeekStart(locale) : (Number(setting) as Weekday);
}
