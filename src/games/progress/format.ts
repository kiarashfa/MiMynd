// How a result reads in lists: its label (game, format, level) and its figure (time, score).
// Shared by Progress (personal bests, recent activity) and the Practice tiles.

import type { GameResult } from '../../data/results.ts';
import { formatClock } from '../../engine/math/scoring.ts';
import type { MessageKey, Params } from '../../i18n/index.ts';

type T = (key: MessageKey, params?: Params) => string;

export function resultFormat(t: T, locale: string) {
  const whole = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const percent = new Intl.NumberFormat(locale, { style: 'percent' });
  const relaxed = (r: GameResult) =>
    'pace' in r && r.pace === 'relaxed' ? ` · ${t('progress.relaxed')}` : '';
  /** The span direction a personal-best key is about, if any. */
  const keyDirection = (key?: string) =>
    key?.match(/^spatial-span:([fb]):/)?.[1] as 'f' | 'b' | undefined;

  function resultLabel(r: GameResult, key?: string): string {
    switch (r.g) {
      case 'speed-math': {
        const format = t(r.c.f === 'sheet' ? 'speed.format.sheet' : 'speed.format.cards');
        const input = t(r.im === 'touch' ? 'progress.input.touch' : 'progress.input.keyboard');
        return `${t('game.speedMath')} · ${format} · ${r.c.n} · ${input}${relaxed(r)}`;
      }
      case 'read-aloud':
        return `${t('game.readAloud')} · ${t(`read.length.${r.c.len}` as MessageKey)}`;
      case 'n-back':
        return `${t('game.nBack')}${relaxed(r)}`;
      case 'spatial-span': {
        const d = keyDirection(key);
        return `${t('game.spatialSpan')}${d ? ` · ${t(d === 'f' ? 'span.forward' : 'span.backward')}` : ''}${relaxed(r)}`;
      }
      case 'word-list':
        return `${t('game.wordList')} · ${t('words.size', { count: r.c.n })}${relaxed(r)}`;
      case 'name-face':
        return r.c.m === 'recall'
          ? `${t('game.nameFace')} · ${t('nf.famous.tier', { n: r.c.tr ?? 1 })}${relaxed(r)}`
          : `${t('game.nameFace')} · ${t('nf.pairs', { count: r.c.n })}${relaxed(r)}`;
      case 'picture-recall':
        return `${t('game.pictureRecall')} · ${t('pics.levelName', { n: r.c.l, count: r.m.k })}${relaxed(r)}`;
      case 'go-no-go':
        return `${t('game.goNoGo')} · ${t(r.im === 'touch' ? 'progress.input.touch' : 'progress.input.keyboard')}${relaxed(r)}`;
      case 'trail-making': {
        const p = key?.match(/^trail-making:([ab]):/)?.[1];
        return `${t('game.trailMaking')}${p ? ` · ${t(p === 'a' ? 'trail.partA' : 'trail.partB')}` : ''}${relaxed(r)}`;
      }
      case 'visual-search':
        return `${t('game.visualSearch')} · ${t('nback.level')} ${r.c.l}${relaxed(r)}`;
      case 'rule-switch':
        return `${t('game.ruleSwitch')} · ${t(`rs.with.${r.c.w}` as MessageKey)} · ${t('nback.level')} ${r.c.l}${relaxed(r)}`;
    }
  }

  function resultFigure(r: GameResult, key?: string): string {
    switch (r.g) {
      case 'speed-math':
        return formatClock(r.m.ms);
      case 'read-aloud':
        return t('read.wpm.short', { wpm: whole.format(r.m.wpm) });
      case 'n-back':
        return t('nback.figure', { n: r.c.n, percent: percent.format(r.m.acc) });
      case 'spatial-span': {
        const d = keyDirection(key);
        if (d) return t('span.blocks', { count: r.m[d] ?? 0 });
        return [
          r.m.f ? `${t('span.forward')} ${r.m.f}` : '',
          r.m.b ? `${t('span.backward')} ${r.m.b}` : '',
        ]
          .filter(Boolean)
          .join(' · ');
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
        if (p) return formatClock(r.m[p] ?? 0);
        return [r.m.a, r.m.b]
          .filter((v): v is number => !!v)
          .map(formatClock)
          .join(' · ');
      }
      case 'rule-switch':
        return t('gng.ms', { ms: whole.format(r.m.ms) });
      case 'visual-search':
        return t('search.seconds', { s: (r.m.ms / 1000).toFixed(1) });
    }
  }

  return { resultLabel, resultFigure };
}
