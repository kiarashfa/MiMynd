import { test } from 'node:test';
import { expect } from '@playwright/test';
import { switchCounts } from '../../src/engine/counts.ts';
import {
  colorKinds,
  holds,
  isColorRule,
  LEVELS,
  makeRound,
  MATERIALS,
  MAX_RUN,
  numberKinds,
  QUESTIONS,
  QUICK_QUESTIONS,
  scoreRound,
  suggestedLevel,
  type Rule,
  type Trial,
} from '../../src/engine/ruleswitch.ts';

const tally = (trials: readonly Trial[]) => {
  const n = new Map<Rule, number>();
  for (const t of trials) n.set(t.rule, (n.get(t.rule) ?? 0) + 1);
  return n;
};

/** What is wrong with a round, in words: thousands of rounds are checked, so nothing is asserted here. */
function flaws(trials: readonly Trial[], where: string): string[] {
  const out: string[] = [];
  trials.forEach((t, i) => {
    const flaw = (what: string) => out.push(`${where} q${i + 1}: ${what}`);
    // The button to press follows from the question and the mark.
    if (t.yes !== (holds(t.rule, t) !== t.opposite)) flaw('wrong button');
    if (t.change !== (i > 0 && trials[i - 1]?.rule !== t.rule)) flaw('change not marked');
    if (isColorRule(t.rule)) {
      const trap = t.rule === 'ink' ? t.word : t.ink;
      if (t.rule !== 'match' && !holds(t.rule, t) && t.word !== t.ink && t.asked !== trap)
        flaw('does not ask about the other part');
      return;
    }
    if (!t.n || t.n < 1 || t.n > 9) flaw(`number ${t.n}`);
    if (t.limit !== undefined && (t.limit === t.n || t.limit < 2 || t.limit > 8))
      flaw(`compared with ${t.limit}`);
  });
  return out;
}

test('every round is balanced: changes, answers, opposite questions and rules', () => {
  const bad: string[] = [];
  for (let s = 0; s < 60; s++)
    for (const material of MATERIALS)
      for (const level of LEVELS)
        for (const count of [QUESTIONS, QUICK_QUESTIONS]) {
          const where = `${material} ${level} ${count} s${s}`;
          const trials = makeRound(`s${s}`, { material, level, count });
          bad.push(...flaws(trials, where));
          const need = (ok: boolean, what: string) => ok || bad.push(`${where}: ${what}`);
          const share = [0, 0, 0.3, 0.5][level - 1] as number;
          need(trials.length === count, 'length');
          need(trials.filter((t) => t.change).length === count / 2, 'changes');
          need(trials.filter((t) => t.yes).length === count / 2, 'yes');
          need(trials.filter((t) => t.opposite).length === Math.round(count * share), 'opposite');
          need(!trials[0]?.opposite, 'starts opposite');
          for (let i = MAX_RUN; i < count; i++)
            need(
              !trials.slice(i - MAX_RUN, i + 1).every((t) => t.rule === trials[i]?.rule),
              'same rule too long',
            );
          const colors = trials.filter((t) => isColorRule(t.rule)).length;
          need(
            colors === (material === 'num' ? 0 : material === 'color' ? count : count / 2),
            'mix',
          );
          for (const half of [true, false]) {
            const sizes = [...tally(trials)].filter(([r]) => isColorRule(r) === half);
            const each = sizes.map(([, n]) => n);
            need(!each.length || Math.max(...each) - Math.min(...each) < 2, 'uneven rules');
          }
        }
  expect(bad).toEqual([]);
});

test('one new thing per level, and at least two rules at every level', () => {
  const rules = (material: 'num' | 'color', level: 1 | 2 | 3 | 4) =>
    [...tally(makeRound('x', { material, level })).keys()].sort();
  expect(rules('num', 1)).toEqual(['bigger', 'smaller']);
  expect(rules('num', 2)).toEqual(['bigger', 'even', 'odd', 'smaller']);
  expect(rules('color', 1)).toEqual(['ink', 'word']);
  expect(rules('color', 4)).toEqual(['ink', 'match', 'word']);
  expect(numberKinds(1)).toEqual(['size']);
  expect(colorKinds(3)).toEqual(['part', 'match']);
});

test('rounds set by hand: one kind of question, and every question opposite', () => {
  const bad: string[] = [];
  for (let s = 0; s < 40; s++) {
    const even = makeRound(`s${s}`, {
      material: 'num',
      level: 1,
      numbers: ['parity'],
      opposite: 100,
    });
    bad.push(...flaws(even, `parity s${s}`));
    expect(even.every((t) => t.opposite && (t.rule === 'even' || t.rule === 'odd'))).toBe(true);
    // Match alone is a single rule: it never changes.
    const match = makeRound(`s${s}`, {
      material: 'color',
      level: 2,
      colors: ['match'],
      opposite: 50,
    });
    bad.push(...flaws(match, `match s${s}`));
    expect(match.some((t) => t.change)).toBe(false);
    expect(match.filter((t) => t.opposite)).toHaveLength(16);
    const both = makeRound(`s${s}`, {
      material: 'both',
      level: 2,
      numbers: ['size'],
      colors: ['match'],
    });
    bad.push(...flaws(both, `both s${s}`));
  }
  expect(bad).toEqual([]);
});

test('the same seed gives the same round', () => {
  const options = { material: 'both', level: 4 } as const;
  expect(makeRound('same', options)).toEqual(makeRound('same', options));
  expect(makeRound('same', options)).not.toEqual(makeRound('other', options));
});

test('scoring: right answers only, split by whether the rule changed', () => {
  const trials = makeRound('score', { material: 'num', level: 2 });
  const answers = trials.map((t, i) => ({
    yes: i === 5 ? !t.yes : t.yes,
    ms: i === 0 ? 5000 : i === 5 ? 9000 : t.change ? 800 : 600,
  }));
  expect(scoreRound(trials, answers)).toEqual({
    accuracy: 31 / 32,
    changeMs: 800,
    sameMs: 600,
    allMs: 800,
  });
  const none = scoreRound(
    trials,
    trials.map((t) => ({ yes: !t.yes, ms: 500 })),
  );
  expect(none).toEqual({ accuracy: 0, allMs: 0 });
});

test('a round counts when it was not guessed and not rushed', () => {
  expect(switchCounts(0.9, 800)).toBe(true);
  expect(switchCounts(0.7, 800)).toBe(true);
  expect(switchCounts(0.5, 800)).toBe(false);
  expect(switchCounts(0.9, 150)).toBe(false);
  expect(switchCounts(0.9, undefined)).toBe(false);
});

test('two strong rounds go up a level, two weak ones that still count go down', () => {
  const at = (level: number, ...values: number[]) =>
    values.map((accuracy) => ({ level, accuracy }));
  expect(suggestedLevel([])).toBe(1);
  expect(suggestedLevel(at(1, 0.95))).toBe(1);
  expect(suggestedLevel(at(1, 0.95, 0.9))).toBe(2);
  expect(suggestedLevel([...at(1, 0.95, 0.9), ...at(2, 0.7, 0.7)])).toBe(1);
  expect(switchCounts(0.7, 900)).toBe(true);
});
