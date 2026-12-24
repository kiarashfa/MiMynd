// The questions of Rule Switch in words, for the card and for screen readers.

import { isColorRule, type Card, type Rule } from '../../engine/ruleswitch.ts';
import { STROOP_COLORS } from '../../engine/stroop.ts';
import type { MessageKey, Params } from '../../i18n/index.ts';

type T = (key: MessageKey, params?: Params) => string;

/** The color at a position. Black ink cannot be seen on a dark card, so yellow takes its place. */
export const colorAt = (i: number, dark: boolean): string =>
  dark && STROOP_COLORS[i] === 'black' ? 'yellow' : (STROOP_COLORS[i] ?? 'black');

export function questionText(t: T, rule: Rule, card: Card, dark: boolean): string {
  const name = (i: number) => t(`rs.color.${colorAt(i, dark)}` as MessageKey);
  if (rule === 'bigger' || rule === 'smaller') return t(`rs.q.${rule}`, { n: card.limit ?? 0 });
  if (rule === 'ink' || rule === 'word') return t(`rs.q.${rule}`, { color: name(card.asked ?? 0) });
  return t(`rs.q.${rule}`);
}

/** The whole question with what stands on the card. */
export function spoken(t: T, rule: Rule, card: Card, opposite: boolean, dark: boolean): string {
  const name = (i: number) => t(`rs.color.${colorAt(i, dark)}` as MessageKey);
  const shown = isColorRule(rule)
    ? t('rs.say.word', { word: name(card.word ?? 0), ink: name(card.ink ?? 0) })
    : String(card.n);
  const question = questionText(t, rule, card, dark);
  return opposite ? t('rs.say.opposite', { question, shown }) : t('rs.say', { question, shown });
}
