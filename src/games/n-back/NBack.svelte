<script lang="ts">
  import { play } from '../../lib/sound/play.ts';
  import { createCustom } from '../frame/custom.svelte.ts';
  import Icon from '../../components/Icon.svelte';
  import { later, type Later } from '../../lib/active-clock.ts';
  import { discardable, type Discard } from '../../data/discard.ts';
  import { onMount, tick } from 'svelte';
  import { requestPersistence } from '../../data/persist.ts';
  import {
    listResults,
    recordResult,
    type NBackResult,
    type StoredResult,
  } from '../../data/results.ts';
  import { readSettings } from '../../data/settings.ts';
  import { nBackCounts } from '../../engine/counts.ts';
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
  import BestChip from '../frame/BestChip.svelte';
  import Countdown from '../frame/Countdown.svelte';
  import Paused from '../frame/Paused.svelte';
  import Result from '../frame/Result.svelte';
  import Run from '../frame/Run.svelte';
  import Setup from '../frame/Setup.svelte';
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
  let discard = $state.raw<Discard | undefined>();
  /** Set while a practice round runs: the hand-set choices in words. */
  let practice = $state<string | undefined>();

  const custom = createCustom(
    () => mode === 'plan',
    () => [
      {
        key: 'level',
        label: t('opt.level'),
        auto: level,
        choices: [1, 2, 3, 4].map((n) => ({ value: n, label: String(n) })),
        say: (v) => t('opt.nback.say', { n: String(v) }),
      },
      {
        key: 'length',
        label: t('opt.length'),
        auto: SCORED_TRIALS,
        choices: [12, 20, 30].map((n) => ({ value: n, label: String(n) })),
        say: (v) => t('opt.trials.say', { n: String(v) }),
      },
    ],
  );
  let counted = $state(true);
  let phase = $state<Phase>('intro');
  let pace = $state<Pace>('standard');
  let history = $state<StoredResult<NBackResult>[]>([]);
  const level = $derived(levelFor(history));
  /** The level on the start screen: hand-set or the player's own. */
  const shownLevel = $derived(custom.value<number>('level') ?? level);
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
  let timers: Later[] = [];

  let stage: HTMLElement | undefined = $state();
  let resultHeading: HTMLElement | undefined = $state();
  let pauseHeading: HTMLElement | undefined = $state();

  const scored = $derived(quick ? QUICK_SCORED_TRIALS : SCORED_TRIALS);
  const example = $derived(exampleFor(shownLevel));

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
    for (const id of timers) id.cancel();
    timers = [];
  }

  function start() {
    seed = newSeed();
    practice = custom.changed ? custom.summary : undefined;
    round = generateRound(shownLevel, seed, custom.value<number>('length') ?? scored);
    trial = 0;
    lit = -1;
    responses = new Set();
    touches = keys = pauses = 0;
    score = null;
    countdown = 3;
    phase = 'countdown';
    const step = () => {
      countdown -= 1;
      if (countdown > 0) timers.push(later(step, 1000));
      else void begin();
    };
    timers.push(later(step, 1000));
  }

  async function begin() {
    phase = 'running';
    play('go');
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
    timers.push(later(() => (lit = -1), timing.show));
    timers.push(
      later(() => {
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
    play(round.targets.includes(trial) ? 'right' : 'wrong');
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
    const ok = practice === undefined && nBackCounts(s);
    counted = ok;
    isBest = ok && previousBest !== undefined && value > previousBest;
    phase = 'done';
    discard = undefined;
    const result: NBackResult = {
      g: 'n-back',
      c: {
        n: round.level,
        t: round.cells.length - round.level,
        s: seed,
        ...(practice !== undefined ? { cu: 1 as const } : {}),
      },
      m: {
        h: s.hits,
        mi: s.misses,
        fa: s.falseAlarms,
        acc: Math.round(s.accuracy * 1000) / 1000,
        d: Math.round(s.dPrime * 100) / 100,
      },
      im: touches > keys ? 'touch' : 'keyboard',
      pace,
      ok,
    };
    const earlier = history;
    try {
      const event = await recordResult(result);
      const kept = earlier;
      history = [...kept, { id: event.id, ts: event.ts, day: event.day, r: result }];
      discard = discardable(event, (now) => {
        history = now ? [...kept, { id: now.id, ts: now.ts, day: now.day, r: result }] : kept;
      });
      void requestPersistence();
    } catch {
      history = [...earlier, { id: '', ts: Date.now(), day: '', r: result }];
    }
    next = levelFor(history);
    announce = counted
      ? t('nback.result.spoken', { n: round.level, percent: percent.format(s.accuracy) })
      : t('run.uncounted');
    await tick();
    resultHeading?.focus({ preventScroll: true });
  }

  function onKey(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (phase !== 'running') return;
    if (event.key === ' ' || event.key === 'Enter' || event.key.toLowerCase() === 'm') {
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

<p class="sr-only" aria-live="polite">{announce}</p>

{#if phase === 'intro'}
  <Setup
    icon="n-back"
    title={t('game.nBack')}
    lede={t('nback.intro', { count: shownLevel })}
    tips={[t('nback.tip.keys'), t('nback.tip.calm')]}
    tone="memory"
    back={mode === 'free'}
    startLabel={t('nback.start')}
    onstart={start}
    {custom}
  >
    <div class="ex-example">
      <p class="label">{t('nback.example', { n: shownLevel })}</p>
      <ol class="example">
        {#each example as cell, i (i)}
          <li>
            {@render board(CELLS, cell, 'small')}
            <span class={['step', i === example.length - 1 && 'match-step']}
              >{i === example.length - 1
                ? t('nback.example.match')
                : t('nback.example.step', { n: i + 1 })}</span
            >
          </li>
        {/each}
      </ol>
      <p class="sr-only">{t('nback.example.spoken', { count: shownLevel })}</p>
    </div>
    <dl class="ex-facts" hidden={custom.changed}>
      <div>
        <dt>{t('nback.level')}</dt>
        <dd>{t('nback.levelName', { n: level })}</dd>
      </div>
      <div data-best>
        <dt>{t('nback.best')}</dt>
        <dd>{best === undefined ? t('speed.none') : t('nback.bestValue', { value: best })}</dd>
      </div>
    </dl>
  </Setup>
{:else if phase === 'countdown'}
  <Countdown label={t('nback.ready', { n: round?.level ?? level })} n={countdown} onquit={stop} />
{:else if (phase === 'running' || phase === 'paused') && round}
  {@const r = round}
  <Run
    icon="n-back"
    title={t('game.nBack')}
    label={t('nback.levelName', { n: round.level })}
    tone="memory"
    count={t('speed.progress', { n: trial + 1, total: round.cells.length })}
    progress={trial / round.cells.length}
    onpause={phase === 'running' ? pause : resume}
    pauseLabel={phase === 'running' ? t('speed.pause') : t('speed.resume')}
    pauseIcon={phase === 'running' ? 'pause' : 'play'}
    onquit={stop}
    hint={phase === 'running'
      ? trial < round.level
        ? t('nback.warmup', { count: round.level - trial })
        : t('nback.hint', { count: round.level })
      : undefined}
    bind:root={stage}
  >
    {#if phase === 'paused'}
      <Paused body={t('nback.paused.body')} onresume={resume} bind:heading={pauseHeading} />
    {:else}
      <div data-lit={lit}>{@render board(CELLS, lit, 'big')}</div>
    {/if}
    {#snippet action()}
      {#if phase !== 'paused'}
        <button
          type="button"
          class={['match', pressed && 'pressed']}
          disabled={trial < r.level}
          aria-pressed={pressed}
          onclick={(e) => match(e.detail === 0 ? 'keyboard' : 'touch')}
        >
          {#if pressed}
            {@const hit = r.targets.includes(trial)}
            <Icon name={hit ? 'check' : 'close'} />{t(hit ? 'nback.hit' : 'nback.miss')}
          {:else}
            {t('nback.match')}
          {/if}
        </button>
      {/if}
    {/snippet}
  </Run>
{:else if phase === 'done' && score && round}
  {@const result = score}
  {@const level_ = round.level}
  <Result
    uncounted={counted || practice !== undefined ? undefined : t('nback.invalid')}
    {practice}
    {discard}
    icon="n-back"
    title={t('game.nBack')}
    tone="memory"
    onplan={mode === 'plan' ? () => onDone?.() : undefined}
    again={{ label: t('nback.again'), onclick: start }}
    change={{ label: t('nback.back'), onclick: stop }}
  >
    {#snippet figure()}
      <p class="ex-kicker">{t('nback.levelName', { n: level_ })}</p>
      <h2 id="nb-result" bind:this={resultHeading} tabindex="-1" class="ex-big">
        <span class="sr-only">{t('nback.result')}: </span>{percent.format(result.accuracy)}
      </h2>
      <p class="ex-detail">
        {t('nback.detail', {
          hits: result.hits,
          targets: result.hits + result.misses,
          extra: result.falseAlarms,
        })}
      </p>
      {#if isBest}<BestChip />{/if}
    {/snippet}
    <p>
      {next > level_
        ? t('nback.next.up', { n: next })
        : next < level_
          ? t('nback.next.down', { n: next })
          : t('nback.next.same', { n: next })}
    </p>
  </Result>
{/if}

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
  .example {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 0.75rem;
  }
  .example li {
    text-align: center;
  }
  .step {
    display: block;
    margin-top: 0.25rem;
    font-size: 0.75rem;
    font-weight: 700;
    color: var(--muted);
  }
  .step.match-step {
    color: var(--memory);
  }
  .match {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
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
