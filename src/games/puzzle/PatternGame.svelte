<script lang="ts">
  import type { DailyPuzzle } from '../../engine/puzzle/daily.ts';
  import { makePattern } from '../../engine/puzzle/pattern.ts';
  import { useT, type MessageKey } from '../../i18n/index.ts';

  interface Props {
    puzzle: DailyPuzzle;
    onSolved: () => void;
    onMistake: () => void;
    reveal: boolean;
  }
  let { puzzle, onSolved, onMistake, reveal }: Props = $props();

  const t = useT();
  // svelte-ignore state_referenced_locally
  const seqs = makePattern(puzzle.seed, puzzle.hard);
  let answers = $state<string[]>(seqs.map(() => ''));
  let right = $state<boolean[]>(seqs.map(() => false));
  let wrong = $state<boolean[]>(seqs.map(() => false));
  let rules = $state<boolean[]>(seqs.map(() => false));
  let done = $state(false);

  function check(event: SubmitEvent) {
    event.preventDefault();
    if (done || reveal) return;
    let missed = false;
    right = seqs.map((s, i) => right[i] || Number(answers[i]?.trim()) === s.next);
    wrong = seqs.map((s, i) => {
      const a = answers[i]?.trim() ?? '';
      const bad = a !== '' && !right[i];
      if (bad) missed = true;
      return bad;
    });
    if (missed) onMistake();
    if (right.every(Boolean)) {
      done = true;
      onSolved();
    }
  }

  /** A hint: names the rule of the first sequence not solved yet. */
  export function hint(): string {
    const i = right.findIndex((r) => !r);
    if (i < 0) return '';
    rules = rules.map((r, k) => r || k === i);
    return t(`puzzle.pattern.rule.${seqs[i]?.rule}` as MessageKey);
  }
</script>

<form class="space-y-4" onsubmit={check}>
  <p class="text-muted">{t('puzzle.pattern.how')}</p>
  {#each seqs as s, i (i)}
    <div class="card px-5 py-4">
      <label for="pt-{i}" class="block text-[1.625rem] font-extrabold tabular-nums">
        <span class="sr-only">{t('puzzle.pattern.label', { n: i + 1 })}</span>
        {s.shown.join(', ')},
        {#if reveal || right[i]}
          <span class="text-accent" data-answer={i}>{s.next}</span>
        {:else}
          <span class="text-muted" aria-hidden="true">?</span>
        {/if}
      </label>
      {#if !reveal && !right[i]}
        <input
          id="pt-{i}"
          bind:value={answers[i]}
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
  {#if !reveal && !done}
    <button type="submit" class="btn-primary w-full">{t('puzzle.check')}</button>
  {/if}
</form>
