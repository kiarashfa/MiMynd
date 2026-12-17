<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { requestPersistence } from '../../data/persist.ts';
  import {
    listResults,
    recordResult,
    type SearchResult,
    type StoredResult,
  } from '../../data/results.ts';
  import { readSettings } from '../../data/settings.ts';
  import { moveOnBoard } from '../../lib/board-keys.ts';
  import type { Pace } from '../../engine/math/scoring.ts';
  import { newSeed } from '../../engine/rng.ts';
  import {
    LEVEL_SIZES,
    makeTrials,
    QUICK_TRIALS,
    scoreSearch,
    suggestedLevel,
    TRIALS,
    type Gap,
    type SearchLevel,
    type SearchScore,
    type SearchTrial,
  } from '../../engine/search.ts';
  import { useT, type MessageKey } from '../../i18n/index.ts';

  interface Props {
    /** `plan`: one round inside the daily plan, then `onDone`. `quick` makes the round shorter. */
    mode?: 'free' | 'plan';
    quick?: boolean;
    onDone?: () => void;
  }
  let { mode = 'free', quick = false, onDone }: Props = $props();

  const t = useT();
  const locale = document.documentElement.lang || 'en';
  const seconds = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const percent = new Intl.NumberFormat(locale, { style: 'percent' });
  const ROTATE: Record<Gap, number> = { up: 0, right: 90, down: 180, left: 270 };

  type Phase = 'intro' | 'countdown' | 'running' | 'done';
  let phase = $state<Phase>('intro');
  let pace = $state<Pace>('standard');
  let history = $state<StoredResult<SearchResult>[]>([]);
  let level = $state<SearchLevel>(1);
  let trials = $state<SearchTrial[]>([]);
  let index = $state(0);
  let wrong = $state<number | null>(null);
  let found = $state(false);
  let countdown = $state(3);
  let score = $state<SearchScore | null>(null);
  let isBest = $state(false);
  let announce = $state('');
  let times: number[] = [];
  let wrongs: number[] = [];
  let shownAt = 0;
  let touches = 0;
  let keys = 0;
  let seed = '';
  let timers: ReturnType<typeof setTimeout>[] = [];
  let heading: HTMLElement | undefined = $state();
  let board: HTMLElement | undefined = $state();

  const suggested = $derived(
    suggestedLevel(history.map((h) => ({ level: h.r.c.l, firstTry: h.r.m.ft }))),
  );
  const trial = $derived(trials[index]);

  onMount(() => {
    void listResults('visual-search').then((r) => (history = r));
    void readSettings().then((s) => (pace = s.pace));
    return () => {
      for (const id of timers) clearTimeout(id);
    };
  });

  $effect(() => {
    const on = phase === 'countdown' || phase === 'running';
    if (on) document.body.dataset['focus'] = '';
    else delete document.body.dataset['focus'];
    return () => {
      delete document.body.dataset['focus'];
    };
  });

  function bestAt(l: number) {
    const values = history.filter((h) => h.r.ok && h.r.c.l === l && h.r.pace === pace);
    return values.length ? Math.min(...values.map((h) => h.r.m.ms)) : undefined;
  }

  function start() {
    seed = newSeed();
    level = quick ? 1 : suggested;
    trials = makeTrials(level, seed, quick ? QUICK_TRIALS : TRIALS);
    index = 0;
    times = [];
    wrongs = [];
    touches = keys = 0;
    score = null;
    countdown = 3;
    phase = 'countdown';
    const step = () => {
      countdown -= 1;
      if (countdown > 0) timers.push(setTimeout(step, 1000));
      else void show();
    };
    timers.push(setTimeout(step, 1000));
  }

  async function show() {
    phase = 'running';
    found = false;
    wrongs[index] = 0;
    announce = t('search.board', { n: index + 1, total: trials.length });
    await tick();
    shownAt = performance.now();
    board?.focus();
  }

  function tap(i: number, event: MouseEvent) {
    if (phase !== 'running' || !trial || found) return;
    if (event.detail === 0) keys += 1;
    else touches += 1;
    if (i !== trial.target) {
      wrongs[index] = (wrongs[index] ?? 0) + 1;
      wrong = i;
      announce = t('search.wrong');
      timers.push(setTimeout(() => (wrong = null), 400));
      return;
    }
    times.push(Math.round(performance.now() - shownAt));
    found = true;
    announce = t('search.found');
    timers.push(
      setTimeout(
        () => {
          if (index + 1 < trials.length) {
            index += 1;
            void show();
          } else void finish();
        },
        pace === 'relaxed' ? 700 : 400,
      ),
    );
  }

  async function finish() {
    const s = scoreSearch(times, wrongs);
    const before = bestAt(level);
    score = s;
    isBest = before !== undefined && s.medianMs < before;
    const result: SearchResult = {
      g: 'visual-search',
      c: { l: level, n: trials.length, s: seed },
      m: { ms: s.medianMs, ft: Math.round(s.firstTry * 1000) / 1000, w: s.wrong },
      im: touches > keys ? 'touch' : 'keyboard',
      pace,
      ok: true,
    };
    phase = 'done';
    try {
      const event = await recordResult(result);
      history = [...history, { id: event.id, ts: event.ts, day: event.day, r: result }];
      void requestPersistence();
    } catch {
      // The result still shows; it is only not saved.
    }
    await tick();
    heading?.focus();
  }

  function stop() {
    for (const id of timers) clearTimeout(id);
    phase = 'intro';
  }
</script>

{#snippet ring(gap: Gap, size: string)}
  <svg viewBox="0 0 40 40" style:width={size} style:rotate="{ROTATE[gap]}deg" aria-hidden="true">
    <path d="M 16 5.54 A 15 15 0 1 0 24 5.54" />
  </svg>
{/snippet}

<div class="mx-auto w-full max-w-xl">
  <p class="sr-only" aria-live="polite">{announce}</p>

  {#if phase === 'intro'}
    <section aria-labelledby="vs-intro" class="space-y-6">
      <h2 id="vs-intro" class="sr-only">{t('game.visualSearch')}</h2>
      <p class="text-lg text-muted">{t('search.intro')}</p>
      <div class="card flex items-center gap-5 px-5 py-5">
        <span class="gapring target">{@render ring('up', '4rem')}</span>
        <p class="font-bold">{t('search.target')}</p>
      </div>
      <div class="card flex items-center gap-3 px-5 py-4" aria-hidden="true">
        {#each ['right', 'down', 'left'] as const as g (g)}
          <span class="gapring">{@render ring(g, '2.5rem')}</span>
        {/each}
        <p class="ms-2 text-muted">{t('search.others')}</p>
      </div>
      <ul class="card space-y-2 px-5 py-4 text-[0.9375rem]">
        <li>{t('search.tip.fast')}</li>
        <li>{t('trail.tip.keys')}</li>
      </ul>
      <dl class="card divide-y divide-line px-5">
        <div class="flex justify-between gap-4 py-3">
          <dt class="text-muted">{t('nback.level')}</dt>
          <dd class="font-bold">
            {t('search.levelName', {
              n: quick ? 1 : suggested,
              from: LEVEL_SIZES[quick ? 1 : suggested][0],
              to: LEVEL_SIZES[quick ? 1 : suggested][1],
            })}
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
        <p class="text-muted">{t('search.target')}</p>
        <span class="gapring target mx-auto my-3 block w-fit">{@render ring('up', '3rem')}</span>
        <p class="text-[4rem] leading-none font-extrabold tabular-nums">{countdown}</p>
      </div>
    </section>
  {:else if phase === 'running' && trial}
    <section aria-label={t('game.visualSearch')}>
      <div class="flex items-center gap-3">
        <span class="gapring target" aria-hidden="true">{@render ring('up', '2rem')}</span>
        <span class="text-muted tabular-nums"
          >{t('speed.progress', { n: index + 1, total: trials.length })}</span
        >
        <button
          type="button"
          class="ms-auto min-h-12 rounded-[0.875rem] bg-surface-2 px-4 font-bold"
          onclick={stop}>{t('speed.stop')}</button
        >
      </div>
      {#key index}
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
        <div
          bind:this={board}
          class="board mt-4"
          role="group"
          aria-label={t('search.boardLabel')}
          tabindex="-1"
          onkeydown={(e) => moveOnBoard(e, board)}
        >
          {#each trial.rings as r, i (i)}
            <button
              type="button"
              class={['gapring spot', found && i === trial.target && 'hit', wrong === i && 'miss']}
              style:left="{r.x}%"
              style:top="{r.y}%"
              data-x={r.x}
              data-y={r.y}
              data-target={i === trial.target ? '' : undefined}
              aria-label={t(`search.ring.${r.gap}` as MessageKey)}
              onclick={(e) => tap(i, e)}
            >
              {@render ring(r.gap, '100%')}
            </button>
          {/each}
        </div>
      {/key}
    </section>
  {:else if phase === 'done' && score}
    <section aria-labelledby="vs-result" class="space-y-5">
      <div class="card px-6 py-7 text-center">
        <p class="font-bold text-muted">{t('search.result.time')}</p>
        <h2
          id="vs-result"
          bind:this={heading}
          tabindex="-1"
          class="mt-1 text-[3.5rem] leading-none font-extrabold tabular-nums outline-none"
        >
          {t('search.seconds', { s: seconds.format(score.medianMs / 1000) })}
        </h2>
        <p class="mt-3 text-muted">
          {t('search.detail', { percent: percent.format(score.firstTry) })}
        </p>
        {#if isBest}
          <p
            class="mt-4 inline-flex items-center gap-2 rounded-[0.875rem] bg-tint-memory px-4 py-2 font-bold text-memory"
          >
            {t('speed.newBest')}
          </p>
        {/if}
      </div>
      <p>{suggested > level ? t('search.grow', { n: suggested }) : t('search.keep')}</p>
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
  .gapring {
    display: inline-grid;
    place-items: center;
    color: var(--ink);
  }
  .gapring :global(svg) {
    display: block;
    aspect-ratio: 1;
  }
  .gapring :global(path) {
    fill: none;
    stroke: currentColor;
    stroke-width: 4.5;
    stroke-linecap: round;
  }
  .gapring.target {
    color: var(--accent);
  }
  .board {
    position: relative;
    width: min(100%, 26rem);
    aspect-ratio: 5 / 6;
    margin-inline: auto;
    border-radius: 1.5rem;
    background: var(--surface);
  }
  .spot {
    position: absolute;
    width: 14%;
    min-width: 3rem;
    aspect-ratio: 1;
    padding: 0.375rem;
    translate: -50% -50%;
    border-radius: 50%;
    touch-action: manipulation;
  }
  /* Found: a filled accent disc behind the ring; wrong: a memory-colored outline. */
  .spot.hit {
    background: var(--tint);
    color: var(--accent);
    box-shadow: inset 0 0 0 3px var(--accent);
  }
  .spot.miss {
    box-shadow: inset 0 0 0 3px var(--memory);
  }
</style>
