// Advanced options: how one exercise is set up by hand. A change makes a practice round, which
// never counts toward records. Nothing is remembered: a start screen opens on automatic, and a
// change lasts only while the visitor stays on that exercise.

import { readSettings } from '../../data/settings.ts';
import { useT } from '../../i18n/index.ts';

export type CustomValue = string | number | string[];

export interface CustomOption {
  key: string;
  label: string;
  choices: { value: string | number; label: string }[];
  /** What automatic gives right now, preselected in the sheet. */
  auto: CustomValue;
  /** More than one choice may be ticked; at least one. */
  many?: boolean;
  /** A line under the choices. */
  note?: string;
  /** Choices that are not possible at the moment. */
  blocked?: (string | number)[];
  /** How a changed value reads in the summary. */
  say?: (value: CustomValue) => string;
}

const same = (a: CustomValue, b: CustomValue) =>
  Array.isArray(a) && Array.isArray(b)
    ? a.length === b.length && a.every((v) => b.includes(v))
    : a === b;

/** `inPlan`: the daily plan always stays automatic. */
export function createCustom(inPlan: () => boolean, options: () => CustomOption[]) {
  let enabled = $state(false);
  let chosen = $state<Record<string, CustomValue>>({});
  void readSettings().then((s) => (enabled = s.advanced === 'on'));

  const shown = () => enabled && !inPlan();
  /** The choices that differ from automatic and are still possible. */
  const overrides = () => {
    const out: { option: CustomOption; value: CustomValue }[] = [];
    if (!shown()) return out;
    for (const option of options()) {
      const value = chosen[option.key];
      if (value === undefined || same(value, option.auto)) continue;
      const values = Array.isArray(value) ? value : [value];
      const possible = values.every(
        (v) => option.choices.some((c) => c.value === v) && !option.blocked?.includes(v),
      );
      if (possible) out.push({ option, value });
    }
    return out;
  };
  const label = (option: CustomOption, value: CustomValue) =>
    (Array.isArray(value) ? value : [value])
      .map((v) => option.choices.find((c) => c.value === v)?.label ?? String(v))
      .join(' ');

  return {
    get shown() {
      return shown();
    },
    get options() {
      return options();
    },
    get changed() {
      return overrides().length > 0;
    },
    /** The changed choices in words, for the start and result screens. */
    get summary() {
      return overrides()
        .map(({ option, value }) => option.say?.(value) ?? label(option, value))
        .join(useT()('app.comma'));
    },
    /** A hand-set value, or undefined while automatic. */
    value<T extends CustomValue>(key: string): T | undefined {
      return overrides().find((o) => o.option.key === key)?.value as T | undefined;
    },
    /** What the sheet shows as selected. */
    current(option: CustomOption): CustomValue {
      return overrides().find((o) => o.option.key === option.key)?.value ?? option.auto;
    },
    pick(option: CustomOption, value: string | number) {
      if (!option.many) {
        chosen[option.key] = value;
        return;
      }
      const now = this.current(option) as (string | number)[];
      const next = now.includes(value) ? now.filter((v) => v !== value) : [...now, value];
      // Unticking the last one is not allowed.
      if (next.length) chosen[option.key] = next as string[];
    },
    /** What was ticked, possible or not: for options that depend on one another. */
    raw<T extends CustomValue>(key: string): T | undefined {
      return chosen[key] as T | undefined;
    },
    reset() {
      chosen = {};
    },
  };
}

export type Custom = ReturnType<typeof createCustom>;
