<script lang="ts">
  import { play } from '../../lib/sound/play.ts';
  import type { DailyPuzzle } from '../../engine/puzzle/daily.ts';
  import { makePattern } from '../../engine/puzzle/pattern.ts';
  import { latinDigits, type MessageKey, num, useT } from '../../i18n/index.ts';

  interface Props {
    puzzle: DailyPuzzle;
    onSolved: () => void;
    onMistake: () => void;
    reveal: boolean;
    /** The state a half-done puzzle was left in. */
    resume?: unknown;
  }
  let { puzzle, onSolved, onMistake, reveal, resume }: Props = $props();

  const t = useT();
  // svelte-ignore state_referenced_locally
  const seqs = makePattern(puzzle.seed, puzzle.hard);
  let answers = $state<string[]>(seqs.map(() => ''));
  let right = $state<boolean[]>(seqs.map(() => false));
  let wrong = $state<boolean[]>(seqs.map(() => false));
  let rules = $state<boolean[]>(seqs.map(() => false));
  let done = $state(false);
  let empty = $state(false);
  // svelte-ignore state_referenced_locally
  const left = resume as { answers: string[]; right: boolean[]; rules: boolean[] } | undefined;
  // svelte-ignore state_referenced_locally
  if (left) {
    answers = [...left.answers];
    right = [...left.right];
    rules = [...left.rules];
  }

  function check(event: SubmitEvent) {
    event.preventDefault();
    if (done || reveal) return;
    empty = seqs.every((_, i) => right[i] || !answers[i]?.trim());
    if (empty) return;
    let missed = false;
    const solved = right.filter(Boolean).length;
    right = seqs.map(
      (s, i) => right[i] || Number(latinDigits(answers[i]?.trim() ?? '')) === s.next,
    );
    wrong = seqs.map((s, i) => {
      const a = answers[i]?.trim() ?? '';
      const bad = a !== '' && !right[i];
      if (bad) missed = true;
      return bad;
    });
    if (missed) onMistake();
    if (missed) play('wrong');
    else if (right.filter(Boolean).length > solved) play('right');
    if (right.every(Boolean)) {
      done = true;
      onSolved();
    }
  }

  export function snapshot() {
    return $state.snapshot({ answers, right, rules });
  }

  /** Another rule to name: a row that is not solved and not yet explained. */
  const unexplained = () => right.findIndex((r, i) => !r && !rules[i]);
  export function canHint(): boolean {
    return unexplained() >= 0;
  }

  /** A hint: shows the rule under the next row that needs one. */
  export function hint(): string {
    const i = unexplained();
    if (i < 0) return t('puzzle.pattern.noMore');
    rules = rules.map((r, k) => r || k === i);
    return t('puzzle.pattern.hinted', { n: i + 1 });
  }
</script>

<form class="ex-board" onsubmit={check}>
  <p class="text-muted">{t('puzzle.pattern.how')}</p>
  {#each seqs as s, i (i)}
    <div class="card px-5 py-4">
      <label for="pt-{i}" class="block text-[1.625rem] font-extrabold tabular-nums">
        <span class="sr-only">{t('puzzle.pattern.label', { n: i + 1 })}</span>
        <!-- A row of numbers runs from left to right in every language. -->
        <span dir="ltr" class="inline-block">
          {num(s.shown.join(', '))},
          {#if reveal || right[i]}
            <span class="text-accent" data-answer={i}>{num(s.next)}</span>
          {:else}
            <span class="text-muted" aria-hidden="true">?</span>
          {/if}
        </span>
      </label>
      {#if !reveal && !right[i]}
        <input
          id="pt-{i}"
          bind:value={answers[i]}
          oninput={(e) =>
            (answers[i] = num(latinDigits(e.currentTarget.value).replace(/[^\d-]/g, '')))}
          inputmode="numeric"
          autocomplete="off"
          aria-invalid={wrong[i]}
          class="mt-3 min-h-12 w-32 rounded-[1.125rem] border border-line bg-surface px-4 text-xl tabular-nums"
          placeholder="?"
        />
        {#if wrong[i]}<p class="mt-2 text-sm font-bold text-memory">
            {t('puzzle.pattern.notYet')}
          </p>{/if}
      {/if}
      {#if rules[i] || reveal}
        <p class="mt-2 text-sm text-muted">{t(`puzzle.pattern.rule.${s.rule}` as MessageKey)}</p>
      {/if}
    </div>
  {/each}
  {#if empty}<p class="text-sm font-bold text-memory" role="status">
      {t('puzzle.pattern.empty')}
    </p>{/if}
  {#if !reveal && !done}
    <button type="submit" class="btn-primary w-full">{t('puzzle.check')}</button>
  {/if}
</form>
