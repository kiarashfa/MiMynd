<script lang="ts">
  import { onMount } from 'svelte';
  import type { DailyPuzzle } from '../../engine/puzzle/daily.ts';
  import { GRID, makePath, SHOWS } from '../../engine/puzzle/path.ts';
  import { useT } from '../../i18n/index.ts';

  interface Props {
    puzzle: DailyPuzzle;
    onSolved: () => void;
    onMistake: () => void;
    reveal: boolean;
  }
  let { puzzle, onSolved, onMistake, reveal }: Props = $props();

  const t = useT();
  // svelte-ignore state_referenced_locally
  const route = makePath(puzzle.seed).cells;
  const STEP_MS = 650;
  let lit = $state(-1);
  let showing = $state(false);
  let shows = $state(0);
  let traced = $state<number[]>([]);
  let miss = $state(-1);
  let done = $state(false);
  let timers: ReturnType<typeof setTimeout>[] = [];

  onMount(() => {
    play();
    return () => timers.forEach(clearTimeout);
  });

  function play() {
    if (shows >= SHOWS) return;
    shows += 1;
    showing = true;
    traced = [];
    route.forEach((cell, i) => {
      timers.push(setTimeout(() => (lit = cell), 400 + i * STEP_MS));
    });
    timers.push(
      setTimeout(
        () => {
          lit = -1;
          showing = false;
        },
        400 + route.length * STEP_MS,
      ),
    );
  }

  function tap(cell: number) {
    if (showing || done || reveal) return;
    if (route[traced.length] === cell) {
      traced = [...traced, cell];
      if (traced.length === route.length) {
        done = true;
        onSolved();
      }
      return;
    }
    if (traced.includes(cell)) return;
    miss = cell;
    onMistake();
    timers.push(setTimeout(() => (miss = -1), 400));
    traced = [];
  }

  /** A hint: shows the route once more, while shows are left. */
  export function hint(): string {
    if (shows >= SHOWS) return t('puzzle.path.noMore');
    play();
    return t('puzzle.path.again');
  }
</script>

<div class="space-y-4">
  <p class="text-muted" aria-live="polite">
    {showing ? t('puzzle.path.watch') : done ? '' : t('puzzle.path.trace', { n: route.length })}
  </p>
  <div
    class="board"
    style:grid-template-columns="repeat({GRID}, minmax(0, 1fr))"
    role="group"
    aria-label={t('puzzle.path.grid')}
    data-showing={showing ? '' : undefined}
  >
    {#each Array.from({ length: GRID * GRID }, (_, i) => i) as cell (cell)}
      {@const step = traced.indexOf(cell)}
      {@const answer = reveal ? route.indexOf(cell) : -1}
      <button
        type="button"
        class={[
          'cell',
          lit === cell && 'lit',
          step >= 0 && 'traced',
          answer >= 0 && 'traced',
          miss === cell && 'miss',
        ]}
        data-cell={cell}
        data-lit={lit === cell ? '' : undefined}
        aria-label={t('puzzle.path.cell', {
          row: Math.floor(cell / GRID) + 1,
          col: (cell % GRID) + 1,
        })}
        aria-disabled={showing}
        onclick={() => tap(cell)}
        >{#if step >= 0}{step + 1}{:else if answer >= 0}{answer + 1}{/if}</button
      >
    {/each}
  </div>
  <p class="text-center text-sm text-muted tabular-nums">
    {t('puzzle.path.shows', { n: shows, total: SHOWS })}
  </p>
</div>

<style>
  .board {
    display: grid;
    gap: 0.375rem;
    width: min(100%, 22rem);
    margin-inline: auto;
  }
  .cell {
    aspect-ratio: 1;
    border-radius: 0.75rem;
    background: var(--surface-2);
    box-shadow: inset 0 0 0 1px var(--line);
    font-weight: 800;
    touch-action: manipulation;
  }
  /* Lit by the route: the memory color plus a ring; traced: accent with its step number. */
  .cell.lit {
    background: var(--memory);
    box-shadow:
      inset 0 0 0 4px var(--memory),
      inset 0 0 0 8px var(--ground);
  }
  .cell.traced {
    background: var(--accent);
    color: var(--on-accent);
  }
  .cell.miss {
    box-shadow: inset 0 0 0 4px var(--memory);
  }
</style>
