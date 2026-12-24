<script lang="ts">
  import { play } from '../../lib/sound/play.ts';
  import type { DailyPuzzle } from '../../engine/puzzle/daily.ts';
  import { boxOf, conflicts, makeSudoku, solved, type Size } from '../../engine/puzzle/sudoku.ts';
  import { latinDigits, num, useT } from '../../i18n/index.ts';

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
  const size: Size = puzzle.kind === 'sudoku6' ? 6 : 4;
  // svelte-ignore state_referenced_locally
  const s = makeSudoku(puzzle.seed, size);
  let grid = $state<number[]>([...s.puzzle]);
  let selected = $state<number>(s.puzzle.indexOf(0));
  let done = $state(false);
  // svelte-ignore state_referenced_locally
  if (resume) grid = [...(resume as number[])];
  const clash = $derived(conflicts(size, grid));
  const shown = $derived(reveal ? s.solution : grid);
  let cells: HTMLButtonElement[] = $state([]);

  function put(v: number) {
    if (done || reveal || selected < 0 || s.puzzle[selected]) return;
    const next = [...grid];
    next[selected] = v;
    grid = next;
    const clashes = v !== 0 && conflicts(size, next).has(selected);
    if (clashes) onMistake();
    play(clashes ? 'wrong' : 'tap');
    if (solved(s, grid)) {
      done = true;
      onSolved();
    }
  }

  function onKey(event: KeyboardEvent, cell: number) {
    const n = Number(latinDigits(event.key));
    if (n >= 1 && n <= size) {
      event.preventDefault();
      selected = cell;
      put(n);
      return;
    }
    if (event.key === 'Backspace' || event.key === 'Delete' || latinDigits(event.key) === '0') {
      event.preventDefault();
      put(0);
      return;
    }
    const moves: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -size,
      ArrowDown: size,
    };
    const move = moves[event.key];
    if (move === undefined) return;
    event.preventDefault();
    const target = cell + move;
    const sameRow = Math.floor(target / size) === Math.floor(cell / size);
    if (target < 0 || target >= size * size || (Math.abs(move) === 1 && !sameRow)) return;
    selected = target;
    cells[target]?.focus();
  }

  // Number keys work wherever focus is; the cell handler takes the keys pressed on a cell.
  function onWindowKey(event: KeyboardEvent) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const n = Number(latinDigits(event.key));
    if (n >= 1 && n <= size) put(n);
    else if (event.key === 'Backspace' || event.key === 'Delete') put(0);
  }

  export function snapshot() {
    return $state.snapshot(grid);
  }

  /** A hint: fills one empty or wrong cell with its answer. */
  export function hint(): string {
    const cell = grid.findIndex((v, i) => v !== s.solution[i]);
    if (cell < 0) return '';
    selected = cell;
    put(s.solution[cell] as number);
    return t('puzzle.sudoku.hint', { row: Math.floor(cell / size) + 1, col: (cell % size) + 1 });
  }

  const edge = (cell: number) => {
    const right = cell % size < size - 1 && boxOf(size, cell) !== boxOf(size, cell + 1);
    const below = cell + size < size * size && boxOf(size, cell) !== boxOf(size, cell + size);
    return [right && 'edge-r', below && 'edge-b'];
  };
</script>

<svelte:window onkeydown={onWindowKey} />

<div class="ex-board">
  <p class="text-muted">{t('puzzle.sudoku.how', { n: size })}</p>
  <div
    class="grid gap-1"
    dir="ltr"
    style:grid-template-columns="repeat({size}, minmax(0, 1fr))"
    role="group"
    aria-label={t('puzzle.sudoku.grid')}
  >
    {#each shown as v, i (i)}
      <button
        type="button"
        bind:this={cells[i]}
        class={[
          'cell',
          ...edge(i),
          s.puzzle[i] ? 'given' : '',
          selected === i && !reveal && 'chosen',
          clash.has(i) && !reveal && 'clash',
        ]}
        tabindex={selected === i ? 0 : -1}
        data-cell={i}
        aria-label={t('puzzle.sudoku.cell', {
          row: Math.floor(i / size) + 1,
          col: (i % size) + 1,
          value: v ? String(v) : t('puzzle.sudoku.empty'),
        })}
        onclick={() => (selected = i)}
        onkeydown={(e) => onKey(e, i)}
        >{v ? num(v) : ''}{#if clash.has(i) && !reveal}<span class="sr-only"
            >{t('app.comma')}{t('puzzle.sudoku.clash')}</span
          >{/if}</button
      >
    {/each}
  </div>
  {#if !reveal}
    <div
      class="grid gap-2"
      dir="ltr"
      style:grid-template-columns="repeat({size + 1}, minmax(0, 1fr))"
      role="group"
      aria-label={t('speed.keypad')}
    >
      {#each Array.from({ length: size }, (_, k) => k + 1) as n (n)}
        <button type="button" class="key" onclick={() => put(n)}>{num(n)}</button>
      {/each}
      <button type="button" class="key fn" aria-label={t('speed.delete')} onclick={() => put(0)}
        >⌫</button
      >
    </div>
  {/if}
</div>

<style>
  .cell {
    position: relative;
    aspect-ratio: 1;
    border-radius: 0.5rem;
    background: var(--surface);
    box-shadow: inset 0 0 0 1px var(--line);
    font-size: 1.5rem;
    font-weight: 700;
    color: var(--accent);
  }
  .cell.given {
    background: var(--surface-2);
    color: var(--ink);
    font-weight: 800;
  }
  /* Thick lines between boxes, as borders so every cell keeps the same size. */
  .cell.edge-r {
    border-inline-end: 3px solid var(--muted);
  }
  .cell.edge-b {
    border-block-end: 3px solid var(--muted);
  }
  .cell.chosen {
    box-shadow: inset 0 0 0 3px var(--accent);
  }
  /* A clash: the memory color and a dotted underline, so it does not rely on color alone. */
  .cell.clash {
    color: var(--memory);
    text-decoration: underline dotted;
    text-underline-offset: 0.2em;
  }
  .key {
    min-height: 3.25rem;
    border-radius: 1rem;
    background: var(--surface-2);
    font-size: 1.375rem;
    font-weight: 700;
    touch-action: manipulation;
  }
  .key.fn {
    background: transparent;
    box-shadow: inset 0 0 0 1px var(--line);
    color: var(--muted);
  }
</style>
