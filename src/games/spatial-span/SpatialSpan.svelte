<script lang="ts">
  import { play } from '../../lib/sound/play.ts';
  import { createCustom } from '../frame/custom.svelte.ts';
  import { later, type Later } from '../../lib/active-clock.ts';
  import { discardable, type Discard } from '../../data/discard.ts';
  import { onMount, tick } from 'svelte';
  import { requestPersistence } from '../../data/persist.ts';
  import {
    listResults,
    recordResult,
    type SpatialSpanResult,
    type StoredResult,
  } from '../../data/results.ts';
  import { readSettings } from '../../data/settings.ts';
  import { spanCounts } from '../../engine/counts.ts';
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
  import { num, useT } from '../../i18n/index.ts';
  import BestChip from '../frame/BestChip.svelte';
  import Interlude from '../frame/Interlude.svelte';
  import Result from '../frame/Result.svelte';
  import Run from '../frame/Run.svelte';
  import Setup from '../frame/Setup.svelte';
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
  let discard = $state.raw<Discard | undefined>();
  /** Set while a practice round runs: the hand-set choices in words. */
  let practice = $state<string | undefined>();

  const custom = createCustom(
    () => mode === 'plan',
    () => [
      {
        key: 'direction',
        label: t('opt.direction'),
        auto: 'fb',
        choices: [
          { value: 'f', label: t('span.forward') },
          { value: 'b', label: t('span.backward') },
          { value: 'fb', label: t('opt.both') },
        ],
        say: (v) => t(`opt.direction.say.${v as 'f' | 'b' | 'fb'}`),
      },
      {
        key: 'start',
        label: t('opt.start'),
        auto: 0,
        choices: [
          { value: 0, label: t('opt.auto') },
          ...[2, 3, 4, 5, 6, 7].map((n) => ({ value: n, label: num(n) })),
        ],
        say: (v) => t('opt.start.say', { n: String(v) }),
      },
    ],
  );
  let counted = $state(true);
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
  let timers: Later[] = [];
  let heading: HTMLElement | undefined = $state();
  let boardEl: HTMLElement | undefined = $state();

  const directions = $derived.by<Direction[]>(() => {
    if (quick) return ['f'];
    const picked = custom.value<string>('direction');
    return picked === 'f' ? ['f'] : picked === 'b' ? ['b'] : ['f', 'b'];
  });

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
    const on = phase === 'show' || phase === 'answer' || phase === 'feedback' || phase === 'switch';
    if (on) document.body.dataset['focus'] = '';
    else delete document.body.dataset['focus'];
    return () => {
      delete document.body.dataset['focus'];
    };
  });

  function clearTimers() {
    for (const id of timers) id.cancel();
    timers = [];
  }

  function start() {
    seed = newSeed();
    spans = {};
    newBest = [];
    touches = keys = 0;
    practice = custom.changed ? custom.summary : undefined;
    void beginDirection(directions[0] as Direction);
  }

  async function beginDirection(d: Direction) {
    run = startState(d, lastSpan(history, d));
    const from = custom.value<number>('start');
    if (from) run = { ...run, length: from };
    await nextSequence();
  }

  async function nextSequence() {
    early = false;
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
        later(() => {
          lit = block;
          announce = t('span.block', { n: block + 1 });
        }, at),
      );
      timers.push(later(() => (lit = -1), at + on));
    });
    timers.push(
      later(
        () => {
          phase = 'answer';
          announce = t(run.direction === 'f' ? 'span.turn.f' : 'span.turn.b');
        },
        700 + sequence.length * (on + off),
      ),
    );
  }

  // A tap while the blocks still light up.
  let early = $state(false);

  function tap(block: number, event: MouseEvent) {
    if (phase === 'show') early = true;
    if (phase !== 'answer' || taps.includes(block)) return;
    if (event.detail === 0) keys += 1;
    else touches += 1;
    taps = [...taps, block];
    flash = block;
    timers.push(later(() => (flash = -1), 200));
    const target = expected(sequence, run.direction);
    const right = onTrack(target, taps);
    if (right && taps.length < target.length) {
      play('board');
      return;
    }
    void answered(right);
  }

  async function answered(right: boolean) {
    lastRight = right;
    play(right ? 'right' : 'wrong');
    run = advance(run, right);
    phase = 'feedback';
    announce = right ? t('span.right') : t('span.miss');
    await new Promise<void>((done) => timers.push(later(done, 900)));
    if (!run.done) {
      await nextSequence();
      return;
    }
    spans = { ...spans, [run.direction]: run.span };
    const i = directions.indexOf(run.direction);
    if (i + 1 < directions.length) {
      phase = 'switch';
      play('part');
      await tick();
      heading?.focus({ preventScroll: true });
      return;
    }
    await finish();
  }

  async function finish() {
    clearTimers();
    newBest = directions.filter((d) => {
      const before = bestSpan(history, d, pace);
      const now = spans[d];
      return practice === undefined && before !== undefined && now !== undefined && now > before;
    });
    counted = practice === undefined && spanCounts(spans.f, spans.b);
    discard = undefined;
    const result: SpatialSpanResult = {
      g: 'spatial-span',
      c: {
        s: seed,
        d: directions.join('') as 'f' | 'b' | 'fb',
        ...(practice !== undefined ? { cu: 1 as const } : {}),
      },
      m: { ...spans },
      im: touches > keys ? 'touch' : 'keyboard',
      pace,
      ok: counted,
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

<div class="sr-only" aria-live="polite">{announce}</div>

{#if phase === 'intro'}
  <Setup
    icon="spatial-span"
    title={t('game.spatialSpan')}
    lede={t('span.intro')}
    tips={[t('span.tip.forward'), ...(quick ? [] : [t('span.tip.backward')]), t('span.tip.keys')]}
    tone="memory"
    back={mode === 'free'}
    startLabel={t('span.start')}
    onstart={start}
    {custom}
  >
    <dl class="ex-facts" data-best hidden={custom.changed}>
      {#each directions as d (d)}
        {@const best = bestSpan(history, d, pace)}
        <div data-best>
          <dt>{t(d === 'f' ? 'span.best.f' : 'span.best.b')}</dt>
          <dd>{best === undefined ? t('speed.none') : t('span.blocks', { count: best })}</dd>
        </div>
      {/each}
    </dl>
  </Setup>
{:else if phase === 'switch'}
  <Interlude
    onquit={stop}
    icon="spatial-span"
    tone="memory"
    title={t('span.switch.title')}
    body={t('span.switch.body', { count: spans.f ?? 0 })}
    action={t('span.switch.go')}
    onaction={() => beginDirection('b')}
    bind:heading
  />
{:else if phase === 'done'}
  <Result
    uncounted={counted || practice !== undefined ? undefined : t('span.invalid')}
    {practice}
    {discard}
    icon="spatial-span"
    title={t('game.spatialSpan')}
    tone="memory"
    onplan={mode === 'plan' ? () => onDone?.() : undefined}
    again={{ label: t('span.again'), onclick: start }}
    change={{ label: t('nback.back'), onclick: stop }}
  >
    {#snippet figure()}
      <h2 id="ss-result" bind:this={heading} tabindex="-1" class="ex-kicker outline-none">
        {t('span.result')}
      </h2>
      <dl class="ex-figures">
        {#each directions as d (d)}
          <div>
            <dt>{t(d === 'f' ? 'span.forward' : 'span.backward')}</dt>
            <dd class="ex-big">{num(spans[d] ?? 0)}</dd>
            {#if newBest.includes(d)}
              <dd><BestChip /></dd>
            {/if}
          </div>
        {/each}
      </dl>
    {/snippet}
    <p>{t('span.explain')}</p>
  </Result>
{:else}
  <Run
    icon="spatial-span"
    title={t('game.spatialSpan')}
    label={t(run.direction === 'f' ? 'span.forward' : 'span.backward')}
    tone="memory"
    count={t('span.length', { count: run.length })}
    onquit={stop}
  >
    <p class="status" aria-hidden="true">
      {#if phase === 'show'}{t(
          early ? 'span.wait' : 'span.watching',
        )}{:else if phase === 'answer'}{t(
          run.direction === 'f' ? 'span.turn.f' : 'span.turn.b',
        )}{:else}<span class={lastRight ? 'text-accent' : 'text-memory'}
          >{lastRight ? t('span.right') : t('span.miss')}</span
        >{/if}
    </p>
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div
      bind:this={boardEl}
      class="board"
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
    <p class="tapped-count" aria-hidden="true">
      {phase === 'answer' ? t('span.tapped', { n: taps.length, total: sequence.length }) : ''}
    </p>
  </Run>
{/if}

<style>
  .status {
    min-height: 1.5em;
    text-align: center;
    font-weight: 700;
  }
  .tapped-count {
    min-height: 1.5em;
    text-align: center;
    font-size: 0.875rem;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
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
  @media (min-width: 48rem) {
    .board {
      background: var(--surface);
    }
  }
</style>
