<script lang="ts">
  import { play } from '../../lib/sound/play.ts';
  import { createCustom } from '../frame/custom.svelte.ts';
  import Icon from '../../components/Icon.svelte';
  import { activeNow, later, type Later } from '../../lib/active-clock.ts';
  import { discardable, type Discard } from '../../data/discard.ts';
  import { onMount, tick } from 'svelte';
  import { requestPersistence } from '../../data/persist.ts';
  import {
    listResults,
    recordResult,
    type GoNoGoResult,
    type StoredResult,
  } from '../../data/results.ts';
  import { readSettings } from '../../data/settings.ts';
  import {
    generateTrials,
    QUICK_TRIALS,
    STOP_SHARE,
    scoreGoNoGo,
    timing,
    TRIALS,
    type GoNoGoScore,
    type Trial,
  } from '../../engine/gonogo.ts';
  import type { InputMethod, Pace } from '../../engine/math/scoring.ts';
  import { newSeed } from '../../engine/rng.ts';
  import BestChip from '../frame/BestChip.svelte';
  import Countdown from '../frame/Countdown.svelte';
  import Paused from '../frame/Paused.svelte';
  import Result from '../frame/Result.svelte';
  import Run from '../frame/Run.svelte';
  import Setup from '../frame/Setup.svelte';
  import { formatLocale, num, useT } from '../../i18n/index.ts';

  interface Props {
    /** `plan`: one round inside the daily plan, then `onDone`. `quick` makes the round shorter. */
    mode?: 'free' | 'plan';
    quick?: boolean;
    onDone?: () => void;
  }
  let { mode = 'free', quick = false, onDone }: Props = $props();

  const t = useT();
  const locale = formatLocale();
  const percent = new Intl.NumberFormat(locale, { style: 'percent' });
  const whole = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });

  type Phase = 'intro' | 'countdown' | 'running' | 'paused' | 'done';
  let discard = $state.raw<Discard | undefined>();
  /** Set while a practice round runs: the hand-set choices in words. */
  let practice = $state<string | undefined>();

  const custom = createCustom(
    () => mode === 'plan',
    () => [
      {
        key: 'shapes',
        label: t('opt.shapes'),
        auto: TRIALS,
        choices: [24, 40, 60].map((n) => ({ value: n, label: num(n) })),
        say: (v) => t('opt.shapes.say', { n: String(v) }),
      },
      {
        key: 'stops',
        label: t('opt.stops'),
        auto: STOP_SHARE * 100,
        choices: [10, 25, 40].map((n) => ({ value: n, label: percent.format(n / 100) })),
        say: (v) => t('opt.stops.say', { n: String(v) }),
      },
    ],
  );
  let phase = $state<Phase>('intro');
  let pace = $state<Pace>('standard');
  let history = $state<StoredResult<GoNoGoResult>[]>([]);
  let trials = $state<Trial[]>([]);
  let index = $state(0);
  let showing = $state<'go' | 'stop' | null>(null);
  let pressedNow = $state(false);
  let countdown = $state(3);
  let score = $state<GoNoGoScore | null>(null);
  let isBest = $state(false);
  let announce = $state('');
  let presses = new Map<number, number>();
  let shownAt = 0;
  let touches = 0;
  let keys = 0;
  let seed = '';
  let timers: Later[] = [];
  let stage: HTMLElement | undefined = $state();
  let heading: HTMLElement | undefined = $state();

  const best = $derived(bestRt(history, pace));

  onMount(() => {
    void listResults('go-no-go').then((r) => (history = r));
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

  function bestRt(list: readonly StoredResult<GoNoGoResult>[], p: Pace) {
    const rts = list.filter((h) => h.r.ok && h.r.pace === p).map((h) => h.r.m.rt);
    return rts.length ? Math.min(...rts) : undefined;
  }

  function clearTimers() {
    for (const id of timers) id.cancel();
    timers = [];
  }

  function start() {
    seed = newSeed();
    practice = custom.changed ? custom.summary : undefined;
    const count = custom.value<number>('shapes') ?? (quick ? QUICK_TRIALS : TRIALS);
    const share = custom.value<number>('stops');
    trials = generateTrials(seed, count, pace, share ? share / 100 : STOP_SHARE);
    presses = new Map();
    index = 0;
    touches = keys = 0;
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
    schedule();
  }

  /** The pause before the current trial, then the shape for its window. */
  function schedule() {
    const trial = trials[index];
    if (!trial) {
      void finish();
      return;
    }
    const { window } = timing(pace);
    timers.push(
      later(() => {
        showing = trial.go ? 'go' : 'stop';
        pressedNow = false;
        shownAt = activeNow();
        announce = t(trial.go ? 'gng.shape.go' : 'gng.shape.stop');
        timers.push(
          later(() => {
            showing = null;
            index += 1;
            schedule();
          }, window),
        );
      }, trial.gap),
    );
  }

  function press(input: InputMethod) {
    if (phase !== 'running' || !showing || presses.has(index)) return;
    presses.set(index, Math.round(activeNow() - shownAt));
    pressedNow = true;
    // Sounds only answer a press: nothing marks the shape itself, which is what is measured.
    play(trials[index]?.go ? 'board' : 'wrong');
    if (input === 'touch') touches += 1;
    else keys += 1;
  }

  async function pause() {
    if (phase !== 'running') return;
    clearTimers();
    // The trial on screen starts over after the pause.
    if (showing) presses.delete(index);
    showing = null;
    phase = 'paused';
    await tick();
    heading?.focus({ preventScroll: true });
  }

  async function resume() {
    if (phase !== 'paused') return;
    phase = 'running';
    await tick();
    stage?.focus();
    schedule();
  }

  function stop() {
    clearTimers();
    showing = null;
    phase = 'intro';
  }

  async function finish() {
    clearTimers();
    const s = scoreGoNoGo(trials, presses);
    const before = best;
    score = s;
    const ok = practice === undefined && s.valid;
    isBest = ok && before !== undefined && s.medianRt < before;
    phase = 'done';
    discard = undefined;
    const result: GoNoGoResult = {
      g: 'go-no-go',
      c: { n: trials.length, s: seed, ...(practice !== undefined ? { cu: 1 as const } : {}) },
      m: {
        h: s.hits,
        mi: s.misses,
        fa: s.falseAlarms,
        rt: s.medianRt,
        acc: Math.round(s.accuracy * 1000) / 1000,
      },
      im: touches > keys ? 'touch' : 'keyboard',
      pace,
      ok,
    };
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

  function onKey(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (phase !== 'running') return;
    if (event.key === ' ' || event.key === 'Enter') {
      if ((event.target as HTMLElement | null)?.closest('button:not(.pad)')) return;
      event.preventDefault();
      if (!event.repeat) press('keyboard');
    }
  }
</script>

<svelte:window onkeydown={onKey} />

{#snippet shape(kind: 'go' | 'stop', size: string)}
  <svg viewBox="0 0 100 100" class={['shape', kind]} style:width={size} aria-hidden="true">
    {#if kind === 'go'}
      <circle cx="50" cy="50" r="42" />
      <circle cx="50" cy="50" r="14" class="inner" />
    {:else}
      <polygon points="31,6 69,6 94,31 94,69 69,94 31,94 6,69 6,31" />
      <rect x="24" y="43" width="52" height="14" rx="4" class="inner" />
    {/if}
  </svg>
{/snippet}

<div class="sr-only" aria-live="assertive">{announce}</div>

{#if phase === 'intro'}
  <Setup
    icon="go-no-go"
    title={t('game.goNoGo')}
    lede={t('gng.intro')}
    tips={[t('gng.tip.keys'), t('gng.tip.calm')]}
    back={mode === 'free'}
    startLabel={t('nback.start')}
    onstart={start}
    {custom}
  >
    <div class="ex-example shapes">
      <figure>
        {@render shape('go', '5rem')}
        <figcaption>{t('gng.go')}</figcaption>
      </figure>
      <figure>
        {@render shape('stop', '5rem')}
        <figcaption>{t('gng.stop')}</figcaption>
      </figure>
    </div>
    <dl class="ex-facts" data-best hidden={custom.changed}>
      <div data-best>
        <dt>{t('speed.best')}</dt>
        <dd>{best === undefined ? t('speed.none') : t('gng.ms', { ms: whole.format(best) })}</dd>
      </div>
    </dl>
  </Setup>
{:else if phase === 'countdown'}
  <Countdown label={t('speed.ready')} n={countdown} onquit={stop} />
{:else if phase === 'running' || phase === 'paused'}
  <Run
    icon="go-no-go"
    title={t('game.goNoGo')}
    count={t('speed.progress', { n: Math.min(index + 1, trials.length), total: trials.length })}
    progress={index / trials.length}
    onpause={phase === 'running' ? pause : resume}
    pauseLabel={phase === 'running' ? t('speed.pause') : t('speed.resume')}
    pauseIcon={phase === 'running' ? 'pause' : 'play'}
    onquit={stop}
    hint={phase === 'running' ? t('gng.hint') : undefined}
    bind:root={stage}
  >
    {#if phase === 'paused'}
      <Paused body={t('gng.paused.body')} onresume={resume} bind:heading />
    {:else}
      <button
        type="button"
        class="pad"
        data-showing={showing ?? ''}
        aria-label={t('gng.press')}
        onpointerdown={(e) => {
          e.preventDefault();
          press('touch');
        }}
        onclick={(e) => {
          if (e.detail === 0) press('keyboard');
        }}
      >
        {#if showing && !pressedNow}{@render shape(showing, '62%')}{/if}
        {#if showing && pressedNow}
          <span class={['noted', showing === 'stop' && 'wrong']} aria-hidden="true">
            {#if showing === 'stop'}<Icon name="close" />{/if}
          </span>
        {/if}
      </button>
    {/if}
  </Run>
{:else if phase === 'done' && score}
  {@const result = score}
  <Result
    uncounted={result.valid || practice !== undefined ? undefined : t('gng.invalid')}
    {practice}
    {discard}
    icon="go-no-go"
    title={t('game.goNoGo')}
    onplan={mode === 'plan' ? () => onDone?.() : undefined}
    again={{ label: t('nback.again'), onclick: start }}
    change={{ label: t('nback.back'), onclick: stop }}
  >
    {#snippet figure()}
      <p class="ex-kicker">{t('gng.result.rt')}</p>
      <h2 id="gng-result" bind:this={heading} tabindex="-1" class="ex-big">
        {t('gng.ms', { ms: whole.format(result.medianRt) })}
      </h2>
      <p class="ex-detail">
        {t('gng.detail', {
          percent: percent.format(result.accuracy),
          stops: result.falseAlarms,
        })}
      </p>
      {#if isBest}<BestChip />{/if}
    {/snippet}
    <p>{t('gng.explain')}</p>
  </Result>
{/if}

<style>
  .shape {
    display: block;
    margin-inline: auto;
    aspect-ratio: 1;
  }
  /* Go and stop differ in shape and inner mark, not only in color. */
  .shape.go {
    fill: var(--accent);
  }
  .shape.stop {
    fill: var(--memory);
  }
  .shape .inner {
    fill: var(--ground);
  }
  .shapes {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
    text-align: center;
  }
  .shapes figcaption {
    margin-top: 0.5rem;
    font-weight: 700;
  }
  .pad {
    display: grid;
    width: 100%;
    aspect-ratio: 1;
    max-height: 22rem;
    place-items: center;
    border-radius: 1.5rem;
    background: var(--surface);
    touch-action: manipulation;
    user-select: none;
  }
  @media (min-width: 48rem) {
    .pad {
      background: var(--surface);
    }
  }
  .noted {
    width: 30%;
    aspect-ratio: 1;
    border-radius: 50%;
    box-shadow: inset 0 0 0 4px var(--line);
  }
  .noted.wrong {
    display: grid;
    place-items: center;
    background: var(--tint-danger);
    color: var(--danger);
  }
</style>
