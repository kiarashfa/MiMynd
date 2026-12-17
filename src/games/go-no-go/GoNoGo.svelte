<script lang="ts">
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
    scoreGoNoGo,
    timing,
    TRIALS,
    type GoNoGoScore,
    type Trial,
  } from '../../engine/gonogo.ts';
  import type { InputMethod, Pace } from '../../engine/math/scoring.ts';
  import { newSeed } from '../../engine/rng.ts';
  import { useT } from '../../i18n/index.ts';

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
  const whole = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });

  type Phase = 'intro' | 'countdown' | 'running' | 'paused' | 'done';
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
  let timers: ReturnType<typeof setTimeout>[] = [];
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
    for (const id of timers) clearTimeout(id);
    timers = [];
  }

  function start() {
    seed = newSeed();
    trials = generateTrials(seed, quick ? QUICK_TRIALS : TRIALS, pace);
    presses = new Map();
    index = 0;
    touches = keys = 0;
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
      setTimeout(() => {
        showing = trial.go ? 'go' : 'stop';
        pressedNow = false;
        shownAt = performance.now();
        announce = t(trial.go ? 'gng.shape.go' : 'gng.shape.stop');
        timers.push(
          setTimeout(() => {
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
    presses.set(index, Math.round(performance.now() - shownAt));
    pressedNow = true;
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
    heading?.focus();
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
    isBest = s.valid && before !== undefined && s.medianRt < before;
    phase = 'done';
    const result: GoNoGoResult = {
      g: 'go-no-go',
      c: { n: trials.length, s: seed },
      m: {
        h: s.hits,
        mi: s.misses,
        fa: s.falseAlarms,
        rt: s.medianRt,
        acc: Math.round(s.accuracy * 1000) / 1000,
      },
      im: touches > keys ? 'touch' : 'keyboard',
      pace,
      ok: s.valid,
    };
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
    } else if (event.key === ' ' || event.key === 'Enter') {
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

<div class="mx-auto w-full max-w-xl">
  <p class="sr-only" aria-live="assertive">{announce}</p>

  {#if phase === 'intro'}
    <section aria-labelledby="gng-intro" class="space-y-6">
      <h2 id="gng-intro" class="sr-only">{t('game.goNoGo')}</h2>
      <p class="text-lg text-muted">{t('gng.intro')}</p>
      <div class="card grid grid-cols-2 gap-4 px-5 py-5 text-center">
        <div>
          {@render shape('go', '5rem')}
          <p class="mt-2 font-bold">{t('gng.go')}</p>
        </div>
        <div>
          {@render shape('stop', '5rem')}
          <p class="mt-2 font-bold">{t('gng.stop')}</p>
        </div>
      </div>
      <ul class="card space-y-2 px-5 py-4 text-[0.9375rem]">
        <li>{t('gng.tip.keys')}</li>
        <li>{t('gng.tip.calm')}</li>
      </ul>
      <dl class="card divide-y divide-line px-5">
        <div class="flex justify-between gap-4 py-3">
          <dt class="text-muted">{t('speed.best')}</dt>
          <dd class="font-bold tabular-nums">
            {best === undefined ? t('speed.none') : t('gng.ms', { ms: whole.format(best) })}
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
        <p class="text-muted">{t('speed.ready')}</p>
        <p class="text-[5rem] leading-none font-extrabold tabular-nums">{countdown}</p>
      </div>
    </section>
  {:else if phase === 'running' || phase === 'paused'}
    <section aria-label={t('game.goNoGo')} bind:this={stage} tabindex="-1" class="outline-none">
      <div class="flex items-baseline gap-3">
        <span class="text-muted tabular-nums"
          >{t('speed.progress', {
            n: Math.min(index + 1, trials.length),
            total: trials.length,
          })}</span
        >
        <button
          type="button"
          class="ms-auto min-h-12 rounded-[0.875rem] bg-surface-2 px-4 font-bold"
          onclick={phase === 'running' ? pause : resume}
        >
          {phase === 'running' ? t('speed.pause') : t('speed.resume')}
        </button>
      </div>
      {#if phase === 'paused'}
        <div class="card mt-6 px-6 py-8 text-center">
          <h2 bind:this={heading} tabindex="-1" class="text-2xl font-extrabold outline-none">
            {t('speed.paused')}
          </h2>
          <p class="mt-2 text-muted">{t('gng.paused.body')}</p>
          <div class="mt-6 flex flex-col gap-3">
            <button type="button" class="btn-primary" onclick={resume}>{t('speed.resume')}</button>
            <button type="button" class="text-link min-h-12" onclick={stop}
              >{t('speed.stop')}</button
            >
          </div>
        </div>
      {:else}
        <button
          type="button"
          class="pad mt-5"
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
          {#if showing && pressedNow}<span class="noted" aria-hidden="true"></span>{/if}
        </button>
        <p class="mt-3 text-center text-sm text-muted">{t('gng.hint')}</p>
      {/if}
    </section>
  {:else if phase === 'done' && score}
    <section aria-labelledby="gng-result" class="space-y-5">
      <div class="card px-6 py-7 text-center">
        <p class="font-bold text-muted">{t('gng.result.rt')}</p>
        <h2
          id="gng-result"
          bind:this={heading}
          tabindex="-1"
          class="mt-1 text-[3.5rem] leading-none font-extrabold tabular-nums outline-none"
        >
          {t('gng.ms', { ms: whole.format(score.medianRt) })}
        </h2>
        <p class="mt-3 text-muted">
          {t('gng.detail', {
            percent: percent.format(score.accuracy),
            stops: score.falseAlarms,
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
      <p>{score.valid ? t('gng.explain') : t('gng.invalid')}</p>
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
  .noted {
    width: 30%;
    aspect-ratio: 1;
    border-radius: 50%;
    box-shadow: inset 0 0 0 4px var(--line);
  }
</style>
