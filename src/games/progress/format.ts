// How a result reads in lists: its label (game, format, level) and its figure (time, score).
// Shared by Progress (personal bests, recent activity) and the Practice tiles.

import { langOf, type InLanguage } from '../../data/language.ts';
import type { GameResult } from '../../data/results.ts';
import { LANGUAGE_NAMES } from '../../i18n/config.ts';
import { clock, type MessageKey, num, type Params, pageLocale } from '../../i18n/index.ts';

type T = (key: MessageKey, params?: Params) => string;

export function resultFormat(t: T, locale: string) {
  const whole = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const tenths = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const percent = new Intl.NumberFormat(locale, { style: 'percent' });
  const dot = t('app.dot');
  const relaxed = (r: GameResult) =>
    'pace' in r && r.pace === 'relaxed' ? `${dot}${t('progress.relaxed')}` : '';
  /** Results in another language than the page say which one. */
  const language = (x: InLanguage) =>
    langOf(x) === pageLocale() ? '' : `${dot}${LANGUAGE_NAMES[langOf(x)]}`;
  /** The span direction a personal-best key is about, if any. */
  const keyDirection = (key?: string) =>
    key?.match(/^spatial-span:([fb]):/)?.[1] as 'f' | 'b' | undefined;

  function resultLabel(r: GameResult, key?: string): string {
    switch (r.g) {
      case 'speed-math': {
        const format = t(r.c.f === 'sheet' ? 'speed.format.sheet' : 'speed.format.cards');
        const input = t(r.im === 'touch' ? 'progress.input.touch' : 'progress.input.keyboard');
        return `${t('game.speedMath')}${dot}${format}${dot}${num(r.c.n)}${dot}${input}${relaxed(r)}`;
      }
      case 'read-aloud':
        return `${t('game.readAloud')}${dot}${t(`read.length.${r.c.len}` as MessageKey)}${language(r.c)}`;
      case 'n-back':
        return `${t('game.nBack')}${relaxed(r)}`;
      case 'spatial-span': {
        const d = keyDirection(key);
        return `${t('game.spatialSpan')}${d ? `${dot}${t(d === 'f' ? 'span.forward' : 'span.backward')}` : ''}${relaxed(r)}`;
      }
      case 'word-list':
        return `${t('game.wordList')}${dot}${t('words.size', { count: r.c.n })}${language(r.c)}${relaxed(r)}`;
      case 'name-face':
        return r.c.m === 'recall'
          ? `${t('game.nameFace')}${dot}${t('nf.famous.tier', { n: r.c.tr ?? 1 })}${language(r.c)}${relaxed(r)}`
          : `${t('game.nameFace')}${dot}${t('nf.pairs', { count: r.c.n })}${language(r.c)}${relaxed(r)}`;
      case 'picture-recall':
        return `${t('game.pictureRecall')}${dot}${t('pics.levelName', { n: r.c.l, count: r.m.k })}${relaxed(r)}`;
      case 'go-no-go':
        return `${t('game.goNoGo')}${dot}${t(r.im === 'touch' ? 'progress.input.touch' : 'progress.input.keyboard')}${relaxed(r)}`;
      case 'trail-making': {
        const p = key?.match(/^trail-making:([ab]):/)?.[1];
        return `${t('game.trailMaking')}${p ? `${dot}${t(p === 'a' ? 'trail.partA' : 'trail.partB')}` : ''}${relaxed(r)}`;
      }
      case 'visual-search':
        return `${t('game.visualSearch')}${dot}${t('nback.level')} ${num(r.c.l)}${relaxed(r)}`;
      case 'rule-switch':
        return `${t('game.ruleSwitch')}${dot}${t(`rs.with.${r.c.w}` as MessageKey)}${dot}${t('nback.level')} ${num(r.c.l)}${relaxed(r)}`;
    }
  }

  function resultFigure(r: GameResult, key?: string): string {
    switch (r.g) {
      case 'speed-math':
        return clock(r.m.ms);
      case 'read-aloud':
        return t('read.wpm.short', { wpm: whole.format(r.m.wpm) });
      case 'n-back':
        return t('nback.figure', { n: r.c.n, percent: percent.format(r.m.acc) });
      case 'spatial-span': {
        const d = keyDirection(key);
        if (d) return t('span.blocks', { count: r.m[d] ?? 0 });
        return [
          r.m.f ? `${t('span.forward')} ${num(r.m.f)}` : '',
          r.m.b ? `${t('span.backward')} ${num(r.m.b)}` : '',
        ]
          .filter(Boolean)
          .join(dot);
      }
      case 'word-list':
      case 'name-face':
        return t('words.score', { n: r.m.f, total: r.c.n });
      case 'picture-recall':
        return t('words.score', { n: Math.max(0, r.m.h - r.m.fa), total: r.m.k });
      case 'go-no-go':
        return t('gng.ms', { ms: whole.format(r.m.rt) });
      case 'trail-making': {
        const p = key?.match(/^trail-making:([ab]):/)?.[1] as 'a' | 'b' | undefined;
        if (p) return clock(r.m[p] ?? 0);
        return [r.m.a, r.m.b]
          .filter((v): v is number => !!v)
          .map(clock)
          .join(dot);
      }
      case 'rule-switch':
        return t('gng.ms', { ms: whole.format(r.m.ms) });
      case 'visual-search':
        return t('search.seconds', { s: tenths.format(r.m.ms / 1000) });
    }
  }

  return { resultLabel, resultFigure, language };
}
