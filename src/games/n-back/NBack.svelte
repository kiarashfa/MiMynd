<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { requestPersistence } from '../../data/persist.ts';
  import {
    listResults,
    recordResult,
    type NBackResult,
    type StoredResult,
  } from '../../data/results.ts';
  import { readSettings } from '../../data/settings.ts';
  import type { InputMethod, Pace } from '../../engine/math/scoring.ts';
  import {
    CELLS,
    effectiveLevel,
    generateRound,
    QUICK_SCORED_TRIALS,
    SCORED_TRIALS,
    scoreRound,
    trialTiming,
    type NBackRound,
    type NBackScore,
  } from '../../engine/nback.ts';
  import { newSeed } from '../../engine/rng.ts';
  import { useT, type MessageKey } from '../../i18n/index.ts';
  import { bestFor, levelFor } from './history.ts';

  interface Props {
    /** `plan`: one round inside the daily plan, then `onDone`. `quick` makes the round shorter. */
    mode?: 'free' | 'plan';
    quick?: boolean;
    onDone?: () => void;
  }
  let { mode = 'free', quick = false, onDone }: Props = $props();

  const t = useT();
  const locale = document.documentElement.lang || 'en';
  const percent = new Intl.NumberFormat(locale, { style: 'percent' });
  const PLACES: MessageKey[] = [
    'nback.cell.0',
    'nback.cell.1',
    'nback.cell.2',
    'nback.cell.3',
    'nback.cell.4',
    'nback.cell.5',
    'nback.cell.6',
    'nback.cell.7',
    'nback.cell.8',
  ];

  type Phase = 'intro' | 'countdown' | 'running' | 'paused' | 'done';
  let phase = $state<Phase>('intro');
  let pace = $state<Pace>('standard');
  let history = $state<StoredResult<NBackResult>[]>([]);
  const level = $derived(levelFor(history));
  const best = $derived(bestFor(history, pace));

  let round = $state<NBackRound | null>(null);
  let trial = $state(0);
  let lit = $state(-1);
  let pressed = $state(false);
  let countdown = $state(3);
  let announce = $state('');
  let score = $state<NBackScore | null>(null);
  let isBest = $state(false);
  let next = $state(1);
  let responses = new Set<number>();
  let touches = 0;
  let keys = 0;
  let pauses = 0;
  let seed = '';
  let timers: ReturnType<typeof setTimeout>[] = [];

  let stage: HTMLElement | undefined = $state();
  let resultHeading: HTMLElement | undefined = $state();
  let pauseHeading: HTMLElement | undefined = $state();

  const scored = $derived(quick ? QUICK_SCORED_TRIALS : SCORED_TRIALS);
  const example = $derived(exampleFor(level));

  onMount(() => {
    void listResults('n-back').then((r) => (history = r));
    void readSettings().then((s) => (pace = s.pace));
    const onVisibility = () => {
      if (document.hidden && phase === 'running') void pause();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      clearTimers();
    };
  });

  $effect(() => {
    const on = phase === 'countdown' || phase === 'running' || phase === 'paused';
    if (on) document.body.dataset['focus'] = '';
    else delete document.body.dataset['focus'];
    return () => {
      delete document.body.dataset['focus'];
    };
  });

  /** A short sequence for the tutorial: n + 2 squares, the last one a match. */
  function exampleFor(n: number): number[] {
    const cells = [0, 4, 8, 2, 6, 1].slice(0, n + 1);
    cells.push(cells[cells.length - n] as number);
    return cells;
  }

  function clearTimers() {
    for (const id of timers) clearTimeout(id);
    timers = [];
  }

  function start() {
    seed = newSeed();
    round = generateRound(level, seed, scored);
    trial = 0;
    lit = -1;
    responses = new Set();
    touches = keys = pauses = 0;
    score = null;
    countdown = 3;
    phase = 'countdown';
    const step = () => {
      countdown -= 1;
      if (countdown > 0) timers.push(setTimeout(step, 1000));
      else void begin();
    };
    timers.push(setTimeout(step, 1000));
  }

  async function begin() {
    phase = 'running';
    await tick();
    stage?.focus();
    show();
  }

  function show() {
    if (!round || phase !== 'running') return;
    const timing = trialTiming(pace);
    const cell = round.cells[trial] as number;
    pressed = false;
    lit = cell;
    announce = t(PLACES[cell] as MessageKey);
    timers.push(setTimeout(() => (lit = -1), timing.show));
    timers.push(
      setTimeout(() => {
        if (!round) return;
        if (trial + 1 >= round.cells.length) void finish();
        else {
          trial += 1;
          show();
        }
      }, timing.trial),
    );
  }

  function match(input: InputMethod) {
    if (phase !== 'running' || !round || trial < round.level || responses.has(trial)) return;
    responses.add(trial);
    pressed = true;
    if (input === 'touch') touches += 1;
    else keys += 1;
  }

  async function pause() {
    if (phase !== 'running') return;
    clearTimers();
    lit = -1;
    pauses += 1;
    phase = 'paused';
    await tick();
    pauseHeading?.focus();
  }

  async function resume() {
    if (phase !== 'paused' || !round) return;
    phase = 'running';
    await tick();
    stage?.focus();
    // The interrupted trial starts again, keeping any answer already given for it.
    show();
    if (responses.has(trial)) pressed = true;
  }

  function stop() {
    clearTimers();
    phase = 'intro';
  }

  async function finish() {
    clearTimers();
    if (!round) return;
    const s = scoreRound(round, responses);
    const previousBest = best;
    score = s;
    const value = effectiveLevel(round.level, s.accuracy);
    isBest = previousBest !== undefined && value > previousBest;
    phase = 'done';
    const result: NBackResult = {
      g: 'n-back',
      c: { n: round.level, t: round.cells.length - round.level, s: seed },
      m: {
        h: s.hits,
        mi: s.misses,
        fa: s.falseAlarms,
        acc: Math.round(s.accuracy * 1000) / 1000,
        d: Math.round(s.dPrime * 100) / 100,
      },
      im: touches > keys ? 'touch' : 'keyboard',
      pace,
      ok: true,
    };
    const earlier = history;
    try {
      const event = await recordResult(result);
      history = [...earlier, { id: event.id, ts: event.ts, day: event.day, r: result }];
      void requestPersistence();
    } catch {
      history = [...earlier, { id: '', ts: Date.now(), day: '', r: result }];
    }
    next = levelFor(history);
    announce = t('nback.result.spoken', {
      n: round.level,
      percent: percent.format(s.accuracy),
    });
    await tick();
    resultHeading?.focus();
  }

  function onKey(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (phase === 'paused' && event.key === 'Escape') {
      event.preventDefault();
      void resume();
      return;
    }
    if (phase !== 'running') return;
    if (event.key === 'Escape') {
      event.preventDefault();
      void pause();
    } else if (event.key === ' ' || event.key === 'Enter' || event.key.toLowerCase() === 'm') {
      if ((event.target as HTMLElement | null)?.closest('button')) return;
      event.preventDefault();
      match('keyboard');
    }
  }
</script>

<svelte:window onkeydown={onKey} />

{#snippet board(cells: number, on: number, size: 'big' | 'small')}
  <div class={['board', size]} aria-hidden="true">
    {#each Array.from({ length: cells }, (_, i) => i) as i (i)}
      <span class={['cell', i === on && 'on']}></span>
    {/each}
  </div>
{/snippet}

<div class="mx-auto w-full max-w-xl">
  <p class="sr-only" aria-live="polite">{announce}</p>

  {#if phase === 'intro'}
    <section aria-labelledby="nb-intro" class="space-y-6">
      <h2 id="nb-intro" class="sr-only">{t('game.nBack')}</h2>
      <p class="text-lg text-muted">{t('nback.intro', { count: level })}</p>
      <div class="card px-5 py-5">
        <p class="text-sm font-bold text-muted">{t('nback.example', { n: level })}</p>
        <ol class="mt-3 flex flex-wrap items-end gap-3">
          {#each example as cell, i (i)}
            <li class="text-center">
              {@render board(CELLS, cell, 'small')}
              <span
                class={[
                  'mt-1 block text-xs font-bold',
                  i === example.length - 1 ? 'text-memory' : 'text-muted',
                ]}
                >{i === example.length - 1
                  ? t('nback.example.match')
                  : t('nback.example.step', { n: i + 1 })}</span
              >
            </li>
          {/each}
        </ol>
        <p class="sr-only">{t('nback.example.spoken', { count: level })}</p>
      </div>
      <ul class="card space-y-2 px-5 py-4 text-[0.9375rem]">
        <li>{t('nback.tip.keys')}</li>
        <li>{t('nback.tip.calm')}</li>
      </ul>
      <dl class="card divide-y divide-line px-5">
        <div class="flex justify-between gap-4 py-3">
          <dt class="text-muted">{t('nback.level')}</dt>
          <dd class="font-bold">{t('nback.levelName', { n: level })}</dd>
        </div>
        <div class="flex justify-between gap-4 py-3">
          <dt class="text-muted">{t('nback.best')}</dt>
          <dd class="font-bold tabular-nums">
            {best === undefined ? t('speed.none') : t('nback.bestValue', { value: best })}
          </dd>
        </div>
      </dl>
      <button type="button" class="btn-primary w-full text-lg" onclick={start}
        >{t('nback.start')}</button
      >
    </section>
  {:else if phase === 'countdown'}
    <section class="grid min-h-[22rem] place-items-center text-center" aria-live="assertive">
      <div>
        <p class="text-muted">{t('nback.ready', { n: round?.level ?? level })}</p>
        <p class="text-[5rem] leading-none font-extrabold tabular-nums">{countdown}</p>
      </div>
    </section>
  {:else if (phase === 'running' || phase === 'paused') && round}
    <section aria-label={t('game.nBack')} bind:this={stage} tabindex="-1" class="outline-none">
      <div class="flex items-baseline gap-3">
        <span class="font-bold">{t('nback.levelName', { n: round.level })}</span>
        <span class="text-muted tabular-nums"
          >{t('speed.progress', { n: trial + 1, total: round.cells.length })}</span
        >
        <button
          type="button"
          class="ms-auto min-h-12 rounded-[0.875rem] bg-surface-2 px-4 font-bold"
          onclick={phase === 'running' ? pause : resume}
        >
          {phase === 'running' ? t('speed.pause') : t('speed.resume')}
        </button>
      </div>
      <div class="mt-3 h-1 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
        <div
          class="h-full rounded-full bg-memory"
          style:width="{(trial / round.cells.length) * 100}%"
        ></div>
      </div>

      {#if phase === 'paused'}
        <div class="card mt-6 px-6 py-8 text-center">
          <h2 bind:this={pauseHeading} tabindex="-1" class="text-2xl font-extrabold outline-none">
            {t('speed.paused')}
          </h2>
          <p class="mt-2 text-muted">{t('nback.paused.body')}</p>
          <div class="mt-6 flex flex-col gap-3">
            <button type="button" class="btn-primary" onclick={resume}>{t('speed.resume')}</button>
            <button type="button" class="text-link min-h-12" onclick={stop}
              >{t('speed.stop')}</button
            >
          </div>
        </div>
      {:else}
        <div class="mt-6" data-lit={lit}>{@render board(CELLS, lit, 'big')}</div>
        <button
          type="button"
          class={['match mt-6 w-full', pressed && 'pressed']}
          disabled={trial < round.level}
          aria-pressed={pressed}
          onclick={(e) => match(e.detail === 0 ? 'keyboard' : 'touch')}
        >
          {pressed ? t('nback.noted') : t('nback.match')}
        </button>
        <p class="mt-3 text-center text-sm text-muted">
          {trial < round.level
            ? t('nback.warmup', { count: round.level - trial })
            : t('nback.hint', { count: round.level })}
        </p>
      {/if}
    </section>
  {:else if phase === 'done' && score && round}
    <section aria-labelledby="nb-result" class="space-y-5">
      <div class="card px-6 py-7 text-center">
        <p class="font-bold text-muted">{t('nback.levelName', { n: round.level })}</p>
        <h2
          id="nb-result"
          bind:this={resultHeading}
          tabindex="-1"
          class="mt-1 text-[3.5rem] leading-none font-extrabold tabular-nums outline-none"
        >
          <span class="sr-only">{t('nback.result')}: </span>{percent.format(score.accuracy)}
        </h2>
        <p class="mt-3 text-muted">
          {t('nback.detail', {
            hits: score.hits,
            targets: score.hits + score.misses,
            extra: score.falseAlarms,
          })}
        </p>
        {#if isBest}
          <p
            class="mt-4 inline-flex items-center gap-2 rounded-[0.875rem] bg-tint-memory px-4 py-2 font-bold text-memory"
          >
            {t('speed.newBest')}
          </p>
        {/if}
      </div>
      <p>
        {next > round.level
          ? t('nback.next.up', { n: next })
          : next < round.level
            ? t('nback.next.down', { n: next })
            : t('nback.next.same', { n: next })}
      </p>
      {#if mode === 'plan'}
        <button type="button" class="btn-primary w-full" onclick={() => onDone?.()}
          >{t('plan.continue')}</button
        >
      {:else}
        <div class="flex flex-col gap-3 sm:flex-row">
          <button type="button" class="btn-primary flex-1" onclick={start}
            >{t('nback.again')}</button
          >
          <button
            type="button"
            class="min-h-12 flex-1 rounded-[1.125rem] bg-surface-2 px-6 font-bold"
            onclick={stop}>{t('nback.back')}</button
          >
        </div>
      {/if}
    </section>
  {/if}
</div>

<style>
  .board {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    margin-inline: auto;
  }
  .board.big {
    width: min(100%, 20rem);
    gap: 0.625rem;
  }
  .board.small {
    width: 3.25rem;
    gap: 0.1875rem;
  }
  .cell {
    aspect-ratio: 1;
    border-radius: 0.875rem;
    background: var(--surface-2);
    box-shadow: inset 0 0 0 1px var(--line);
  }
  .small .cell {
    border-radius: 0.25rem;
  }
  /* Lit: the memory color plus a ring, so it never depends on color alone. */
  .cell.on {
    background: var(--memory);
    box-shadow:
      inset 0 0 0 4px var(--memory),
      inset 0 0 0 9px var(--ground);
  }
  .small .cell.on {
    box-shadow:
      inset 0 0 0 2px var(--memory),
      inset 0 0 0 4px var(--ground);
  }
  .match {
    min-height: 4rem;
    border-radius: 1.125rem;
    background: var(--accent);
    color: var(--on-accent);
    font-size: 1.25rem;
    font-weight: 800;
    touch-action: manipulation;
  }
  .match.pressed {
    background: var(--tint);
    color: var(--accent);
    box-shadow: inset 0 0 0 2px var(--accent);
  }
  .match:disabled {
    background: var(--surface-2);
    color: var(--muted);
  }
</style>
