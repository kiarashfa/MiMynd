<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { requestPersistence } from '../../data/persist.ts';
  import {
    listResults,
    recordResult,
    type SpatialSpanResult,
    type StoredResult,
  } from '../../data/results.ts';
  import { readSettings } from '../../data/settings.ts';
  import type { Pace } from '../../engine/math/scoring.ts';
  import { newSeed } from '../../engine/rng.ts';
  import {
    advance,
    BLOCKS,
    blockTiming,
    expected,
    onTrack,
    sequenceFor,
    startState,
    type Direction,
    type SpanState,
  } from '../../engine/span.ts';
  import { useT } from '../../i18n/index.ts';
  import { bestSpan, lastSpan } from './history.ts';

  interface Props {
    /** `plan`: one run inside the daily plan, then `onDone`. `quick` plays forward only. */
    mode?: 'free' | 'plan';
    quick?: boolean;
    onDone?: () => void;
  }
  let { mode = 'free', quick = false, onDone }: Props = $props();

  const t = useT();

  type Phase = 'intro' | 'show' | 'answer' | 'feedback' | 'switch' | 'done';
  let phase = $state<Phase>('intro');
  let pace = $state<Pace>('standard');
  let history = $state<StoredResult<SpatialSpanResult>[]>([]);
  let run = $state<SpanState>(startState('f'));
  let sequence = $state<number[]>([]);
  let lit = $state(-1);
  let taps = $state<number[]>([]);
  let flash = $state(-1);
  let lastRight = $state(false);
  let announce = $state('');
  let spans = $state<{ f?: number; b?: number }>({});
  let newBest = $state<Direction[]>([]);
  let seed = '';
  let touches = 0;
  let keys = 0;
  let timers: ReturnType<typeof setTimeout>[] = [];
  let heading: HTMLElement | undefined = $state();
  let boardEl: HTMLElement | undefined = $state();

  const directions = $derived<Direction[]>(quick ? ['f'] : ['f', 'b']);

  onMount(() => {
    void listResults('spatial-span').then((r) => (history = r));
    void readSettings().then((s) => (pace = s.pace));
    const onVisibility = () => {
      // A sequence shown to a hidden page is shown again on return.
      if (!document.hidden && phase === 'show') playSequence();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      clearTimers();
    };
  });

  $effect(() => {
    const on = phase === 'show' || phase === 'answer' || phase === 'feedback';
    if (on) document.body.dataset['focus'] = '';
    else delete document.body.dataset['focus'];
    return () => {
      delete document.body.dataset['focus'];
    };
  });

  function clearTimers() {
    for (const id of timers) clearTimeout(id);
    timers = [];
  }

  function start() {
    seed = newSeed();
    spans = {};
    newBest = [];
    touches = keys = 0;
    void beginDirection('f');
  }

  async function beginDirection(d: Direction) {
    run = startState(d, lastSpan(history, d));
    await nextSequence();
  }

  async function nextSequence() {
    sequence = sequenceFor(run.length, `${seed}:${run.direction}`, run.step);
    taps = [];
    phase = 'show';
    await tick();
    boardEl?.focus();
    playSequence();
  }

  function playSequence() {
    clearTimers();
    const { on, off } = blockTiming(pace);
    lit = -1;
    announce = t('span.watch', { count: sequence.length });
    sequence.forEach((block, i) => {
      const at = 700 + i * (on + off);
      timers.push(
        setTimeout(() => {
          lit = block;
          announce = t('span.block', { n: block + 1 });
        }, at),
      );
      timers.push(setTimeout(() => (lit = -1), at + on));
    });
    timers.push(
      setTimeout(
        () => {
          phase = 'answer';
          announce = t(run.direction === 'f' ? 'span.turn.f' : 'span.turn.b');
        },
        700 + sequence.length * (on + off),
      ),
    );
  }

  function tap(block: number, event: MouseEvent) {
    if (phase !== 'answer') return;
    if (event.detail === 0) keys += 1;
    else touches += 1;
    taps = [...taps, block];
    flash = block;
    timers.push(setTimeout(() => (flash = -1), 200));
    const target = expected(sequence, run.direction);
    const right = onTrack(target, taps);
    if (right && taps.length < target.length) return;
    void answered(right);
  }

  async function answered(right: boolean) {
    lastRight = right;
    run = advance(run, right);
    phase = 'feedback';
    announce = right ? t('span.right') : t('span.miss');
    await new Promise((done) => timers.push(setTimeout(done, 900)));
    if (!run.done) {
      await nextSequence();
      return;
    }
    spans = { ...spans, [run.direction]: run.span };
    const i = directions.indexOf(run.direction);
    if (i + 1 < directions.length) {
      phase = 'switch';
      await tick();
      heading?.focus();
      return;
    }
    await finish();
  }

  async function finish() {
    clearTimers();
    newBest = directions.filter((d) => {
      const before = bestSpan(history, d, pace);
      const now = spans[d];
      return before !== undefined && now !== undefined && now > before;
    });
    const result: SpatialSpanResult = {
      g: 'spatial-span',
      c: { s: seed, d: quick ? 'f' : 'fb' },
      m: { ...spans },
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
    clearTimers();
    phase = 'intro';
  }

  /** Arrow keys move to the nearest block in that direction. */
  function onBoardKey(event: KeyboardEvent) {
    const dirs: Record<string, [number, number]> = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
    };
    const dir = dirs[event.key];
    if (!dir) return;
    const current = Number((document.activeElement as HTMLElement | null)?.dataset['block'] ?? -1);
    const from = BLOCKS[current] ?? { x: 50, y: 50 };
    let best = -1;
    let bestScore = Infinity;
    BLOCKS.forEach((b, i) => {
      const dx = b.x - from.x;
      const dy = b.y - from.y;
      const along = dx * dir[0] + dy * dir[1];
      if (i === current || along <= 0) return;
      const score = along + 2 * Math.abs(dx * dir[1] + dy * dir[0]);
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    });
    if (best < 0) return;
    event.preventDefault();
    boardEl?.querySelector<HTMLElement>(`[data-block="${best}"]`)?.focus();
  }
</script>

<div class="mx-auto w-full max-w-xl">
  <p class="sr-only" aria-live="polite">{announce}</p>

  {#if phase === 'intro'}
    <section aria-labelledby="ss-intro" class="space-y-6">
      <h2 id="ss-intro" class="sr-only">{t('game.spatialSpan')}</h2>
      <p class="text-lg text-muted">{t('span.intro')}</p>
      <ul class="card space-y-2 px-5 py-4 text-[0.9375rem]">
        <li>{t('span.tip.forward')}</li>
        {#if !quick}<li>{t('span.tip.backward')}</li>{/if}
        <li>{t('span.tip.keys')}</li>
      </ul>
      <dl class="card divide-y divide-line px-5">
        {#each directions as d (d)}
          {@const best = bestSpan(history, d, pace)}
          <div class="flex justify-between gap-4 py-3">
            <dt class="text-muted">
              {t(d === 'f' ? 'span.best.f' : 'span.best.b')}
            </dt>
            <dd class="font-bold tabular-nums">
              {best === undefined ? t('speed.none') : t('span.blocks', { count: best })}
            </dd>
          </div>
        {/each}
      </dl>
      <button type="button" class="btn-primary w-full text-lg" onclick={start}
        >{t('span.start')}</button
      >
    </section>
  {:else if phase === 'switch'}
    <section class="space-y-5">
      <h2 bind:this={heading} tabindex="-1" class="text-2xl font-extrabold outline-none">
        {t('span.switch.title')}
      </h2>
      <p class="text-lg">{t('span.switch.body', { count: spans.f ?? 0 })}</p>
      <button type="button" class="btn-primary w-full text-lg" onclick={() => beginDirection('b')}
        >{t('span.switch.go')}</button
      >
    </section>
  {:else if phase === 'done'}
    <section aria-labelledby="ss-result" class="space-y-5">
      <div class="card px-6 py-7 text-center">
        <h2
          id="ss-result"
          bind:this={heading}
          tabindex="-1"
          class="text-sm font-bold text-muted outline-none"
        >
          {t('span.result')}
        </h2>
        <dl class="mt-3 flex justify-center gap-10">
          {#each directions as d (d)}
            <div>
              <dt class="text-muted">{t(d === 'f' ? 'span.forward' : 'span.backward')}</dt>
              <dd class="text-[3rem] leading-none font-extrabold tabular-nums">{spans[d] ?? 0}</dd>
              {#if newBest.includes(d)}
                <dd
                  class="mt-2 rounded-[0.875rem] bg-tint-memory px-3 py-1 text-sm font-bold text-memory"
                >
                  {t('speed.newBest')}
                </dd>
              {/if}
            </div>
          {/each}
        </dl>
      </div>
      <p>{t('span.explain')}</p>
      {#if mode === 'plan'}
        <button type="button" class="btn-primary w-full" onclick={() => onDone?.()}
          >{t('plan.continue')}</button
        >
      {:else}
        <div class="flex flex-col gap-3 sm:flex-row">
          <button type="button" class="btn-primary flex-1" onclick={start}>{t('span.again')}</button
          >
          <button
            type="button"
            class="min-h-12 flex-1 rounded-[1.125rem] bg-surface-2 px-6 font-bold"
            onclick={stop}>{t('nback.back')}</button
          >
        </div>
      {/if}
    </section>
  {:else}
    <section aria-label={t('game.spatialSpan')}>
      <div class="flex items-baseline gap-3">
        <span class="font-bold">{t(run.direction === 'f' ? 'span.forward' : 'span.backward')}</span>
        <span class="text-muted tabular-nums">{t('span.length', { count: run.length })}</span>
        <button
          type="button"
          class="ms-auto min-h-12 rounded-[0.875rem] bg-surface-2 px-4 font-bold"
          onclick={stop}>{t('speed.stop')}</button
        >
      </div>
      <p class="mt-3 min-h-[1.5em] font-bold" aria-hidden="true">
        {#if phase === 'show'}{t('span.watching')}{:else if phase === 'answer'}{t(
            run.direction === 'f' ? 'span.turn.f' : 'span.turn.b',
          )}{:else}<span class={lastRight ? 'text-accent' : 'text-memory'}
            >{lastRight ? t('span.right') : t('span.miss')}</span
          >{/if}
      </p>
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
      <div
        bind:this={boardEl}
        class="board mt-4"
        role="group"
        aria-label={t('span.board')}
        tabindex="-1"
        onkeydown={onBoardKey}
        data-phase={phase}
      >
        {#each BLOCKS as b, i (i)}
          <button
            type="button"
            class={['block', lit === i && 'on', flash === i && 'tapped']}
            style:left="{b.x}%"
            style:top="{b.y}%"
            data-block={i}
            data-lit={lit === i ? '' : undefined}
            aria-label={t('span.block', { n: i + 1 })}
            aria-disabled={phase !== 'answer'}
            onclick={(e) => tap(i, e)}
          ></button>
        {/each}
      </div>
      <p class="mt-4 text-center text-sm text-muted tabular-nums" aria-hidden="true">
        {phase === 'answer' ? t('span.tapped', { n: taps.length, total: sequence.length }) : ''}
      </p>
    </section>
  {/if}
</div>

<style>
  .board {
    position: relative;
    width: min(100%, 24rem);
    aspect-ratio: 1;
    margin-inline: auto;
    border-radius: 1.5rem;
    background: var(--surface);
    outline-offset: 4px;
  }
  .block {
    position: absolute;
    width: 17%;
    min-width: 3rem;
    aspect-ratio: 1;
    translate: -50% -50%;
    border-radius: 0.875rem;
    background: var(--surface-2);
    box-shadow: inset 0 0 0 1px var(--line);
    touch-action: manipulation;
  }
  /* Lit by the sequence: the memory color plus a ring, never color alone. */
  .block.on {
    background: var(--memory);
    box-shadow:
      inset 0 0 0 4px var(--memory),
      inset 0 0 0 9px var(--ground);
  }
  /* A tap: a short accent outline. */
  .block.tapped {
    background: var(--tint);
    box-shadow: inset 0 0 0 3px var(--accent);
  }
</style>
