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
    type StoredResult,
    type TrailResult,
  } from '../../data/results.ts';
  import { readSettings } from '../../data/settings.ts';
  import { moveOnBoard } from '../../lib/board-keys.ts';
  import { trailCounts } from '../../engine/counts.ts';
  import { type Pace } from '../../engine/math/scoring.ts';
  import { newSeed } from '../../engine/rng.ts';
  import {
    A_COUNT,
    B_NUMBERS,
    makeTrail,
    tapTrail,
    type Node,
    type Part,
    type Trail,
  } from '../../engine/trails.ts';
  import BestChip from '../frame/BestChip.svelte';
  import Countdown from '../frame/Countdown.svelte';
  import Interlude from '../frame/Interlude.svelte';
  import Result from '../frame/Result.svelte';
  import Run from '../frame/Run.svelte';
  import Setup from '../frame/Setup.svelte';
  import PaperRow from '../worksheets/PaperRow.svelte';
  import { clock, num, useT } from '../../i18n/index.ts';

  interface Props {
    /** `plan`: one run inside the daily plan, then `onDone`. `quick` plays part A only. */
    mode?: 'free' | 'plan';
    quick?: boolean;
    onDone?: () => void;
  }
  let { mode = 'free', quick = false, onDone }: Props = $props();

  const t = useT();

  type Phase = 'intro' | 'countdown' | 'running' | 'switch' | 'done';
  let discard = $state.raw<Discard | undefined>();
  /** Set while a practice round runs: the hand-set choices in words. */
  let practice = $state<string | undefined>();

  const custom = createCustom(
    () => mode === 'plan',
    () => [
      {
        key: 'parts',
        label: t('opt.parts'),
        auto: 'AB',
        choices: [
          { value: 'A', label: t('trail.partA') },
          { value: 'B', label: t('trail.partB') },
          { value: 'AB', label: t('opt.both') },
        ],
        say: (v) => t(`opt.parts.say.${v as 'A' | 'B' | 'AB'}`),
      },
    ],
  );
  let counted = $state(true);
  let phase = $state<Phase>('intro');
  let pace = $state<Pace>('standard');
  let history = $state<StoredResult<TrailResult>[]>([]);
  let trail = $state<Trail | null>(null);
  let step = $state(0);
  let wrong = $state<string | null>(null);
  let elapsed = $state(0);
  let countdown = $state(3);
  let times = $state<{ a?: number; b?: number }>({});
  let errors = $state({ a: 0, b: 0 });
  let newBest = $state<Part[]>([]);
  let announce = $state('');
  let seed = '';
  let startAt = 0;
  let frame = 0;
  let touches = 0;
  let keys = 0;
  let timers: Later[] = [];
  let heading: HTMLElement | undefined = $state();
  let board: HTMLElement | undefined = $state();

  const parts = $derived.by<Part[]>(() => {
    if (quick) return ['A'];
    const picked = custom.value<string>('parts');
    return picked === 'A' ? ['A'] : picked === 'B' ? ['B'] : ['A', 'B'];
  });
  const done = $derived(new Set(trail?.order.slice(0, step) ?? []));
  const path = $derived(
    (trail?.order.slice(0, step) ?? [])
      .map((id) => trail?.nodes.find((n) => n.id === id))
      .filter((n): n is Node => !!n)
      .map((n) => `${n.x},${n.y}`)
      .join(' '),
  );

  onMount(() => {
    void listResults('trail-making').then((r) => (history = r));
    void readSettings().then((s) => (pace = s.pace));
    return () => {
      cancelAnimationFrame(frame);
      for (const id of timers) id.cancel();
    };
  });

  $effect(() => {
    const on = phase === 'countdown' || phase === 'running' || phase === 'switch';
    if (on) document.body.dataset['focus'] = '';
    else delete document.body.dataset['focus'];
    return () => {
      delete document.body.dataset['focus'];
    };
  });

  function bestOf(part: 'a' | 'b') {
    const values = history
      .filter((h) => h.r.ok && h.r.pace === pace)
      .map((h) => h.r.m[part])
      .filter((v): v is number => v !== undefined);
    return values.length ? Math.min(...values) : undefined;
  }

  function start() {
    seed = newSeed();
    times = {};
    errors = { a: 0, b: 0 };
    touches = keys = 0;
    newBest = [];
    practice = custom.changed ? custom.summary : undefined;
    runPart(parts[0] as Part);
  }

  function runPart(part: Part) {
    trail = makeTrail(part, seed);
    step = 0;
    elapsed = 0;
    countdown = 3;
    phase = 'countdown';
    const tickDown = () => {
      countdown -= 1;
      if (countdown > 0) timers.push(later(tickDown, 1000));
      else void go();
    };
    timers.push(later(tickDown, 1000));
  }

  async function go() {
    phase = 'running';
    play('go');
    startAt = activeNow();
    const loop = () => {
      elapsed = activeNow() - startAt;
      frame = requestAnimationFrame(loop);
    };
    loop();
    await tick();
    board?.focus();
  }

  function tap(node: Node, event: MouseEvent) {
    if (phase !== 'running' || !trail || done.has(node.id)) return;
    if (event.detail === 0) keys += 1;
    else touches += 1;
    const next = tapTrail(trail, step, node.id);
    if (!next.right) {
      const key = trail.part === 'A' ? 'a' : 'b';
      errors = { ...errors, [key]: errors[key] + 1 };
      wrong = node.id;
      play('wrong');
      announce = t('trail.wrong');
      timers.push(later(() => (wrong = null), 400));
      return;
    }
    step = next.step;
    announce = t('trail.tapped', { n: node.label });
    if (step >= trail.order.length) void partDone();
    else play('board');
  }

  async function partDone() {
    if (!trail) return;
    cancelAnimationFrame(frame);
    const ms = Math.round(activeNow() - startAt);
    const part = trail.part;
    times = { ...times, [part === 'A' ? 'a' : 'b']: ms };
    if (part === 'A' && parts.includes('B')) {
      phase = 'switch';
      play('part');
      await tick();
      heading?.focus({ preventScroll: true });
      return;
    }
    await finish();
  }

  async function finish() {
    const ok =
      practice === undefined &&
      trailCounts(
        parts.map((p) => ({
          ms: times[p === 'A' ? 'a' : 'b'] ?? 0,
          errors: errors[p === 'A' ? 'a' : 'b'],
          nodes: p === 'A' ? A_COUNT : B_NUMBERS * 2,
        })),
      );
    counted = ok;
    newBest = parts.filter((p) => {
      const key = p === 'A' ? 'a' : 'b';
      const before = bestOf(key);
      const now = times[key];
      return ok && before !== undefined && now !== undefined && now < before;
    });
    discard = undefined;
    const result: TrailResult = {
      g: 'trail-making',
      c: {
        s: seed,
        p: parts.join('') as 'A' | 'B' | 'AB',
        ...(practice !== undefined ? { cu: 1 as const } : {}),
      },
      m: { ...times, ea: errors.a, eb: errors.b },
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
    cancelAnimationFrame(frame);
    for (const id of timers) id.cancel();
    phase = 'intro';
  }

  function nodeLabel(n: Node) {
    return t(n.shape === 'circle' ? 'trail.node.circle' : 'trail.node.square', { n: n.label });
  }
</script>

{#snippet example(part: Part)}
  <ol class="trail-example" dir="ltr" aria-hidden="true">
    {#each part === 'A' ? [1, 2, 3, 4] : [1, 1, 2, 2, 3] as n, i (i)}
      {@const shape = part === 'A' || i % 2 === 0 ? 'circle' : 'square'}
      <li class={['chip', shape]}>{num(n)}</li>
      <li class="text-muted">→</li>
    {/each}
    <li class="text-muted">…</li>
  </ol>
{/snippet}

<div class="sr-only" aria-live="polite">{announce}</div>

{#if phase === 'intro'}
  <Setup
    icon="trail-making"
    title={t('game.trailMaking')}
    lede={t('trail.intro')}
    tips={[t('trail.tip.wrong'), t('trail.tip.keys')]}
    back={mode === 'free'}
    startLabel={t('nback.start')}
    onstart={start}
    {custom}
  >
    <div class="ex-example trail-intro">
      <div>
        <p class="label">{t('trail.partA')}</p>
        {@render example('A')}
        <p class="sr-only">{t('trail.partA.how')}</p>
      </div>
      {#if !quick}
        <div>
          <p class="label">{t('trail.partB')}</p>
          {@render example('B')}
          <p class="ex-small">{t('trail.partB.how')}</p>
        </div>
      {/if}
    </div>
    <dl class="ex-facts" data-best hidden={custom.changed}>
      {#each parts as p (p)}
        {@const b = bestOf(p === 'A' ? 'a' : 'b')}
        <div data-best>
          <dt>{t(p === 'A' ? 'trail.best.a' : 'trail.best.b')}</dt>
          <dd>{b === undefined ? t('speed.none') : clock(b)}</dd>
        </div>
      {/each}
    </dl>
    {#snippet after()}
      {#if mode === 'free'}<PaperRow exercise="trail-making" />{/if}
    {/snippet}
  </Setup>
{:else if phase === 'countdown' && trail}
  <Countdown
    label={t(trail.part === 'A' ? 'trail.partA' : 'trail.partB')}
    n={countdown}
    onquit={stop}
  />
{:else if phase === 'switch'}
  <Interlude
    onquit={stop}
    icon="trail-making"
    title={t('trail.switch.title')}
    body={t('trail.partB.how')}
    action={t('trail.switch.go')}
    onaction={() => runPart('B')}
    bind:heading
  >
    {@render example('B')}
  </Interlude>
{:else if phase === 'running' && trail}
  <Run
    icon="trail-making"
    title={t('game.trailMaking')}
    label={t(trail.part === 'A' ? 'trail.partA' : 'trail.partB')}
    clock={pace === 'standard' ? clock(elapsed) : undefined}
    count={t('speed.progress', { n: step, total: trail.order.length })}
    progress={step / trail.order.length}
    onquit={stop}
  >
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div
      bind:this={board}
      class="board"
      role="group"
      aria-label={t('trail.board')}
      tabindex="-1"
      onkeydown={(e) => moveOnBoard(e, board)}
      data-part={trail.part}
    >
      <svg class="lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={path} />
      </svg>
      {#each trail.nodes as n (n.id)}
        <button
          type="button"
          class={['node', n.shape, done.has(n.id) && 'done', wrong === n.id && 'wrong']}
          style:left="{n.x}%"
          style:top="{n.y}%"
          data-x={n.x}
          data-y={n.y}
          data-node={n.id}
          aria-label={nodeLabel(n)}
          aria-pressed={done.has(n.id)}
          onclick={(e) => tap(n, e)}>{num(n.label)}</button
        >
      {/each}
    </div>
  </Run>
{:else if phase === 'done'}
  <Result
    uncounted={counted || practice !== undefined ? undefined : t('trail.invalid')}
    {practice}
    {discard}
    icon="trail-making"
    title={t('game.trailMaking')}
    onplan={mode === 'plan' ? () => onDone?.() : undefined}
    again={{ label: t('nback.again'), onclick: start }}
    change={{ label: t('nback.back'), onclick: stop }}
  >
    {#snippet figure()}
      <h2 id="tm-result" bind:this={heading} tabindex="-1" class="ex-kicker outline-none">
        {t('trail.result')}
      </h2>
      <dl class="ex-figures">
        {#each parts as p (p)}
          {@const key = p === 'A' ? 'a' : 'b'}
          <div>
            <dt>{t(p === 'A' ? 'trail.partA' : 'trail.partB')}</dt>
            <dd class="ex-big mid">{clock(times[key] ?? 0)}</dd>
            <dd class="ex-small">{t('trail.errors', { count: errors[key] })}</dd>
            {#if newBest.includes(p)}
              <dd><BestChip /></dd>
            {/if}
          </div>
        {/each}
      </dl>
    {/snippet}
    <p>{t(parts.length === 1 ? 'trail.explain.a' : 'trail.explain')}</p>
  </Result>
{/if}

<style>
  .trail-intro {
    display: grid;
    gap: 1rem;
  }
  .trail-intro .label {
    margin-bottom: 0.5rem;
  }
  .trail-example {
    width: fit-content;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
  }
  .board {
    position: relative;
    width: min(100%, 26rem);
    aspect-ratio: 1;
    margin-inline: auto;
    border-radius: 1.5rem;
    background: var(--surface);
  }
  .lines {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .lines polyline {
    fill: none;
    stroke: var(--accent);
    stroke-linejoin: round;
    vector-effect: non-scaling-stroke;
    stroke-width: 3px;
  }
  .node {
    position: absolute;
    display: grid;
    width: 13%;
    min-width: 44px;
    aspect-ratio: 1;
    place-items: center;
    translate: -50% -50%;
    background: var(--surface-2);
    box-shadow: inset 0 0 0 2px var(--line);
    color: var(--ink);
    font-size: 1.125rem;
    font-weight: 800;
    touch-action: manipulation;
  }
  .node.circle {
    border-radius: 50%;
  }
  .node.square {
    border-radius: 0.375rem;
  }
  /* Done: accent fill plus the line through it; wrong: the memory color and a thick ring. */
  .node.done {
    background: var(--accent);
    color: var(--on-accent);
    box-shadow: none;
  }
  .node.wrong {
    box-shadow: inset 0 0 0 4px var(--memory);
  }
  .chip {
    display: grid;
    width: 2.25rem;
    height: 2.25rem;
    place-items: center;
    background: var(--surface-2);
    box-shadow: inset 0 0 0 2px var(--line);
    font-weight: 800;
  }
  .chip.circle {
    border-radius: 50%;
  }
  .chip.square {
    border-radius: 0.375rem;
  }
  .ex-big.mid {
    font-size: 2.75rem;
  }
</style>
