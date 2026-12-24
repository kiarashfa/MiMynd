<script lang="ts">
  import { play } from '../../lib/sound/play.ts';
  import type { DailyPuzzle } from '../../engine/puzzle/daily.ts';
  import { apply, combine, makeTarget, solveTarget, type Op } from '../../engine/puzzle/target.ts';
  import { num, useT } from '../../i18n/index.ts';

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
  const SYMBOL: Record<Op, string> = { '+': '+', '-': '−', x: '×' };
  const WORD: Record<Op, 'math.plus' | 'math.minus' | 'math.times'> = {
    '+': 'math.plus',
    '-': 'math.minus',
    x: 'math.times',
  };

  // svelte-ignore state_referenced_locally
  const p = makeTarget(puzzle.seed, puzzle.hard);
  let tiles = $state<number[]>([...p.numbers]);
  let history = $state<number[][]>([]);
  let first = $state<number | null>(null);
  let op = $state<Op | null>(null);
  let note = $state('');
  let done = $state(false);
  // svelte-ignore state_referenced_locally
  const left = resume as { tiles: number[]; history: number[][] } | undefined;
  // svelte-ignore state_referenced_locally
  if (left) {
    tiles = [...left.tiles];
    history = left.history.map((h) => [...h]);
  }
  const solution = solveTarget(p) ?? [];

  function pickTile(i: number) {
    if (done || reveal) return;
    if (first === null || op === null) {
      first = first === i ? null : i;
      play('board');
      return;
    }
    if (i === first) return;
    const a = tiles[first] as number;
    const b = tiles[i] as number;
    const next = combine(tiles, first, op, i);
    if (!next) {
      note = t('puzzle.target.notAllowed');
      play('wrong');
      onMistake();
      first = null;
      op = null;
      return;
    }
    history = [...history, tiles];
    tiles = next;
    play('board');
    note = `${a} ${SYMBOL[op]} ${b} = ${apply(a, op, b)}`;
    first = null;
    op = null;
    if (tiles.includes(p.target)) {
      done = true;
      onSolved();
    }
  }

  function undo() {
    const last = history.at(-1);
    if (!last) return;
    tiles = last;
    history = history.slice(0, -1);
    first = null;
    op = null;
    note = '';
  }

  function reset() {
    tiles = [...p.numbers];
    history = [];
    first = null;
    op = null;
    note = '';
  }

  export function snapshot() {
    return $state.snapshot({ tiles, history });
  }

  // Asking again about the same numbers gives the same step, so it is not another hint.
  let hintedAt = $state('');
  export function canHint(): boolean {
    return tiles.join() !== hintedAt;
  }

  /** A hint: the next step from the numbers as they are, or from the start after a dead end. */
  export function hint(): string {
    let way = solveTarget({ ...p, numbers: tiles });
    const stuck = !way;
    if (stuck) {
      reset();
      way = solution;
    }
    first = null;
    op = null;
    const s = way?.[0];
    if (!s) return '';
    hintedAt = tiles.join();
    const text = t('puzzle.target.hint', { a: s.a, op: SYMBOL[s.op], b: s.b, result: s.result });
    return stuck ? `${t('puzzle.target.restart')} ${text}` : text;
  }
  // Numbers in tidy rows as they combine: four as two by two, five as three and two, then 3, 2, 1.
  const numberCols = $derived(tiles.length === 4 ? 2 : Math.min(tiles.length, 3));
</script>

<div class="ex-board">
  <div class="card px-5 py-5 text-center">
    <p class="text-sm font-bold text-muted">{t('puzzle.target.goal')}</p>
    <p class="text-[3.25rem] leading-none font-extrabold tabular-nums" data-target={p.target}>
      {num(p.target)}
    </p>
  </div>
  {#if reveal}
    <ol class="card space-y-1 px-5 py-4 text-lg tabular-nums">
      {#each solution as s, i (i)}<li dir="ltr">
          {num(s.a)}
          {SYMBOL[s.op]}
          {num(s.b)} = {num(s.result)}
        </li>{/each}
    </ol>
  {:else}
    <div
      class="grid gap-2"
      style={`grid-template-columns: repeat(${numberCols}, minmax(0, 1fr))`}
      role="group"
      aria-label={t('puzzle.target.numbers')}
    >
      {#each tiles as n, i (`${i}:${n}:${tiles.length}`)}
        <button
          type="button"
          class={['tile', first === i && 'chosen', n === p.target && 'hit']}
          aria-pressed={first === i}
          data-tile={n}
          onclick={() => pickTile(i)}>{num(n)}</button
        >
      {/each}
    </div>
    <div class="grid grid-cols-3 gap-2" role="group" aria-label={t('puzzle.target.ops')}>
      {#each ['+', '-', 'x'] as const as o (o)}
        <button
          type="button"
          class={['op', op === o && 'chosen']}
          aria-pressed={op === o}
          aria-label={t(WORD[o])}
          disabled={first === null || done}
          onclick={() => (op = op === o ? null : o)}>{SYMBOL[o]}</button
        >
      {/each}
    </div>
    <p class="min-h-[1.5em] text-center text-lg font-bold tabular-nums" aria-live="polite">
      {note}
    </p>
    <div class="flex gap-3">
      <button type="button" class="btn-secondary flex-1" onclick={undo} disabled={!history.length}
        >{t('puzzle.undo')}</button
      >
      <button type="button" class="btn-secondary flex-1" onclick={reset}>{t('puzzle.reset')}</button
      >
    </div>
    <p class="text-sm text-muted">{t('puzzle.target.how')}</p>
  {/if}
</div>

<style>
  .tile,
  .op {
    min-height: 3.75rem;
    border-radius: 1rem;
    background: var(--surface-2);
    font-size: 1.625rem;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    touch-action: manipulation;
  }
  .op {
    min-height: 3.25rem;
    background: var(--surface);
    box-shadow: inset 0 0 0 1px var(--line);
  }
  .op:disabled {
    color: var(--muted);
  }
  .chosen {
    background: var(--tint);
    color: var(--accent);
    box-shadow: inset 0 0 0 3px var(--accent);
  }
  .hit {
    background: var(--accent);
    color: var(--on-accent);
  }
</style>
