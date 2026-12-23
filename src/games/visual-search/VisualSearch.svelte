<script lang="ts">
  import { play } from '../../lib/sound/play.ts';
  import { createCustom } from '../frame/custom.svelte.ts';
  import { activeNow, later, type Later } from '../../lib/active-clock.ts';
  import { discardable, type Discard } from '../../data/discard.ts';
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
  import { searchCounts } from '../../engine/counts.ts';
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
  import BestChip from '../frame/BestChip.svelte';
  import Result from '../frame/Result.svelte';
  import Quit from '../frame/Quit.svelte';
  import Run from '../frame/Run.svelte';
  import Setup from '../frame/Setup.svelte';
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
  let discard = $state.raw<Discard | undefined>();
  /** Set while a practice round runs: the hand-set choices in words. */
  let practice = $state<string | undefined>();

  const custom = createCustom(
    () => mode === 'plan',
    () => [
      {
        key: 'level',
        label: t('opt.level'),
        auto: suggested,
        choices: [1, 2, 3].map((n) => ({ value: n, label: String(n) })),
        say: (v) => t('opt.level.say', { n: String(v) }),
      },
      {
        key: 'boards',
        label: t('opt.boards'),
        auto: TRIALS,
        choices: [8, 12, 20].map((n) => ({ value: n, label: String(n) })),
        say: (v) => t('opt.boards.say', { n: String(v) }),
      },
    ],
  );
  let counted = $state(true);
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
  let timers: Later[] = [];
  let heading: HTMLElement | undefined = $state();
  let board: HTMLElement | undefined = $state();

  const suggested = $derived(
    suggestedLevel(
      history.filter((h) => h.r.ok).map((h) => ({ level: h.r.c.l, firstTry: h.r.m.ft })),
    ),
  );
  const trial = $derived(trials[index]);

  onMount(() => {
    void listResults('visual-search').then((r) => (history = r));
    void readSettings().then((s) => (pace = s.pace));
    return () => {
      for (const id of timers) id.cancel();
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
    practice = custom.changed ? custom.summary : undefined;
    level = quick ? 1 : ((custom.value<number>('level') as SearchLevel | undefined) ?? suggested);
    const boards = custom.value<number>('boards') ?? (quick ? QUICK_TRIALS : TRIALS);
    trials = makeTrials(level, seed, boards);
    index = 0;
    times = [];
    wrongs = [];
    touches = keys = 0;
    score = null;
    countdown = 3;
    phase = 'countdown';
    const step = () => {
      countdown -= 1;
      if (countdown > 0) timers.push(later(step, 1000));
      else void show();
    };
    timers.push(later(step, 1000));
  }

  // This countdown is drawn here, so it ticks here.
  $effect(() => {
    if (phase === 'countdown' && countdown > 0) play('tick');
  });

  async function show() {
    phase = 'running';
    if (index === 0) play('go');
    found = false;
    wrongs[index] = 0;
    announce = t('search.board', { n: index + 1, total: trials.length });
    await tick();
    shownAt = activeNow();
    board?.focus();
  }

  function tap(i: number, event: MouseEvent) {
    if (phase !== 'running' || !trial || found) return;
    if (event.detail === 0) keys += 1;
    else touches += 1;
    if (i !== trial.target) {
      wrongs[index] = (wrongs[index] ?? 0) + 1;
      wrong = i;
      play('wrong');
      announce = t('search.wrong');
      timers.push(later(() => (wrong = null), 400));
      return;
    }
    times.push(Math.round(activeNow() - shownAt));
    found = true;
    play('right');
    announce = t('search.found');
    timers.push(
      later(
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
    const ok = practice === undefined && searchCounts(s.firstTry);
    counted = ok;
    isBest = ok && before !== undefined && s.medianMs < before;
    discard = undefined;
    const result: SearchResult = {
      g: 'visual-search',
      c: {
        l: level,
        n: trials.length,
        s: seed,
        ...(practice !== undefined ? { cu: 1 as const } : {}),
      },
      m: { ms: s.medianMs, ft: Math.round(s.firstTry * 1000) / 1000, w: s.wrong },
      im: touches > keys ? 'touch' : 'keyboard',
      pace,
      ok,
    };
    phase = 'done';
    try {
      const event = await recordResult(result);
      const kept = history;
      history = [...kept, { id: event.id, ts: event.ts, day: event.day, r: result }];
      discard = discardable(event, (now) => {
        history = now ? [...kept, { id: now.id, ts: now.ts, day: now.day, r: result }] : kept;
      });
      void requestPersistence();
    } catch {
      // The result still shows; it is only not saved.
    }
    await tick();
    heading?.focus({ preventScroll: true });
  }

  function stop() {
    for (const id of timers) id.cancel();
    phase = 'intro';
  }
</script>

{#snippet ring(gap: Gap, size: string)}
  <svg viewBox="0 0 40 40" style:width={size} style:rotate="{ROTATE[gap]}deg" aria-hidden="true">
    <path d="M 16 5.54 A 15 15 0 1 0 24 5.54" />
  </svg>
{/snippet}

<div class="sr-only" aria-live="polite">{announce}</div>

{#if phase === 'intro'}
  <Setup
    icon="visual-search"
    title={t('game.visualSearch')}
    lede={t('search.intro')}
    tips={[t('search.tip.fast'), t('trail.tip.keys')]}
    back={mode === 'free'}
    startLabel={t('nback.start')}
    onstart={start}
    {custom}
  >
    <div class="ex-example rings">
      <span class="gapring target">{@render ring('up', '4rem')}</span>
      <p class="font-bold">{t('search.target')}</p>
    </div>
    <div class="ex-example rings small" aria-hidden="true">
      {#each ['right', 'down', 'left'] as const as g (g)}
        <span class="gapring">{@render ring(g, '2.5rem')}</span>
      {/each}
      <p class="text-muted">{t('search.others')}</p>
    </div>
    <dl class="ex-facts" hidden={custom.changed}>
      <div>
        <dt>{t('nback.level')}</dt>
        <dd>
          {t('search.levelName', {
            n: quick ? 1 : suggested,
            from: LEVEL_SIZES[quick ? 1 : suggested][0],
            to: LEVEL_SIZES[quick ? 1 : suggested][1],
          })}
        </dd>
      </div>
    </dl>
  </Setup>
{:else if phase === 'countdown'}
  <section class="ex-countdown">
    <Quit onleave={stop} corner />
    <div aria-live="assertive">
      <p>{t('search.target')}</p>
      <span class="gapring target countdown-ring">{@render ring('up', '3rem')}</span>
      <p class="ex-countdown-n">{countdown}</p>
    </div>
  </section>
{:else if phase === 'running' && trial}
  <Run
    icon="visual-search"
    title={t('game.visualSearch')}
    count={t('speed.progress', { n: index + 1, total: trials.length })}
    progress={index / trials.length}
    onquit={stop}
  >
    {#snippet head()}
      <div class="ex-q find" aria-hidden="true">
        <span class="gapring target">{@render ring('up', '2rem')}</span>
        <p>{t('search.target')}</p>
      </div>
    {/snippet}
    {#key index}
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
      <div
        bind:this={board}
        class="board"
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
  </Run>
{:else if phase === 'done' && score}
  {@const result = score}
  <Result
    uncounted={counted || practice !== undefined ? undefined : t('search.invalid')}
    {practice}
    {discard}
    icon="visual-search"
    title={t('game.visualSearch')}
    onplan={mode === 'plan' ? () => onDone?.() : undefined}
    again={{ label: t('nback.again'), onclick: start }}
    change={{ label: t('nback.back'), onclick: stop }}
  >
    {#snippet figure()}
      <p class="ex-kicker">{t('search.result.time')}</p>
      <h2 id="vs-result" bind:this={heading} tabindex="-1" class="ex-big">
        {t('search.seconds', { s: seconds.format(result.medianMs / 1000) })}
      </h2>
      <p class="ex-detail">
        {t('search.detail', { percent: percent.format(result.firstTry) })}
      </p>
      {#if isBest}<BestChip />{/if}
    {/snippet}
    <p>{suggested > level ? t('search.grow', { n: suggested }) : t('search.keep')}</p>
  </Result>
{/if}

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
  .rings {
    display: flex;
    align-items: center;
    gap: 1.25rem;
  }
  .rings.small {
    gap: 0.75rem;
  }
  .countdown-ring {
    margin-block: 0.75rem;
  }
  .find {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.75rem;
    font-weight: 700;
  }
  .find p {
    margin: 0;
    color: var(--muted);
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
    min-width: 44px;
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
  @media (min-width: 48rem) and (min-height: 30.01rem) {
    /* Five wide, six tall: as large as the height left under the bar allows. */
    .board {
      width: min(100%, 26rem, max(17rem, calc((100dvh - 13rem) * 5 / 6)));
    }
  }
</style>
