<script lang="ts">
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
  import { formatClock, type Pace } from '../../engine/math/scoring.ts';
  import { newSeed } from '../../engine/rng.ts';
  import { makeTrail, tapTrail, type Node, type Part, type Trail } from '../../engine/trails.ts';
  import { useT } from '../../i18n/index.ts';

  interface Props {
    /** `plan`: one run inside the daily plan, then `onDone`. `quick` plays part A only. */
    mode?: 'free' | 'plan';
    quick?: boolean;
    onDone?: () => void;
  }
  let { mode = 'free', quick = false, onDone }: Props = $props();

  const t = useT();

  type Phase = 'intro' | 'countdown' | 'running' | 'switch' | 'done';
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
  let timers: ReturnType<typeof setTimeout>[] = [];
  let heading: HTMLElement | undefined = $state();
  let board: HTMLElement | undefined = $state();

  const parts = $derived<Part[]>(quick ? ['A'] : ['A', 'B']);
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
      for (const id of timers) clearTimeout(id);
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
    runPart('A');
  }

  function runPart(part: Part) {
    trail = makeTrail(part, seed);
    step = 0;
    elapsed = 0;
    countdown = 3;
    phase = 'countdown';
    const tickDown = () => {
      countdown -= 1;
      if (countdown > 0) timers.push(setTimeout(tickDown, 1000));
      else void go();
    };
    timers.push(setTimeout(tickDown, 1000));
  }

  async function go() {
    phase = 'running';
    startAt = performance.now();
    const loop = () => {
      elapsed = performance.now() - startAt;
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
      announce = t('trail.wrong');
      timers.push(setTimeout(() => (wrong = null), 400));
      return;
    }
    step = next.step;
    announce = t('trail.tapped', { n: node.label });
    if (step >= trail.order.length) void partDone();
  }

  async function partDone() {
    if (!trail) return;
    cancelAnimationFrame(frame);
    const ms = Math.round(performance.now() - startAt);
    const part = trail.part;
    times = { ...times, [part === 'A' ? 'a' : 'b']: ms };
    if (part === 'A' && parts.includes('B')) {
      phase = 'switch';
      await tick();
      heading?.focus();
      return;
    }
    await finish();
  }

  async function finish() {
    newBest = parts.filter((p) => {
      const key = p === 'A' ? 'a' : 'b';
      const before = bestOf(key);
      const now = times[key];
      return before !== undefined && now !== undefined && now < before;
    });
    const result: TrailResult = {
      g: 'trail-making',
      c: { s: seed, p: quick ? 'A' : 'AB' },
      m: { ...times, ea: errors.a, eb: errors.b },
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
    cancelAnimationFrame(frame);
    for (const id of timers) clearTimeout(id);
    phase = 'intro';
  }

  function nodeLabel(n: Node) {
    return t(n.shape === 'circle' ? 'trail.node.circle' : 'trail.node.square', { n: n.label });
  }
</script>

{#snippet example(part: Part)}
  <ol class="flex flex-wrap items-center gap-2" aria-hidden="true">
    {#each part === 'A' ? [1, 2, 3, 4] : [1, 1, 2, 2, 3] as n, i (i)}
      {@const shape = part === 'A' || i % 2 === 0 ? 'circle' : 'square'}
      <li class={['chip', shape]}>{n}</li>
      <li class="text-muted">→</li>
    {/each}
    <li class="text-muted">…</li>
  </ol>
{/snippet}

<div class="mx-auto w-full max-w-xl">
  <p class="sr-only" aria-live="polite">{announce}</p>

  {#if phase === 'intro'}
    <section aria-labelledby="tm-intro" class="space-y-6">
      <h2 id="tm-intro" class="sr-only">{t('game.trailMaking')}</h2>
      <p class="text-lg text-muted">{t('trail.intro')}</p>
      <div class="card space-y-4 px-5 py-5">
        <div>
          <p class="mb-2 text-sm font-bold text-muted">{t('trail.partA')}</p>
          {@render example('A')}
          <p class="sr-only">{t('trail.partA.how')}</p>
        </div>
        {#if !quick}
          <div>
            <p class="mb-2 text-sm font-bold text-muted">{t('trail.partB')}</p>
            {@render example('B')}
            <p class="mt-2 text-[0.9375rem]">{t('trail.partB.how')}</p>
          </div>
        {/if}
      </div>
      <ul class="card space-y-2 px-5 py-4 text-[0.9375rem]">
        <li>{t('trail.tip.wrong')}</li>
        <li>{t('trail.tip.keys')}</li>
      </ul>
      <dl class="card divide-y divide-line px-5">
        {#each parts as p (p)}
          {@const b = bestOf(p === 'A' ? 'a' : 'b')}
          <div class="flex justify-between gap-4 py-3">
            <dt class="text-muted">{t(p === 'A' ? 'trail.best.a' : 'trail.best.b')}</dt>
            <dd class="font-bold tabular-nums">
              {b === undefined ? t('speed.none') : formatClock(b)}
            </dd>
          </div>
        {/each}
      </dl>
      <button type="button" class="btn-primary w-full text-lg" onclick={start}
        >{t('nback.start')}</button
      >
    </section>
  {:else if phase === 'countdown' && trail}
    <section class="grid min-h-[22rem] place-items-center text-center" aria-live="assertive">
      <div>
        <p class="text-muted">{t(trail.part === 'A' ? 'trail.partA' : 'trail.partB')}</p>
        <p class="text-[5rem] leading-none font-extrabold tabular-nums">{countdown}</p>
      </div>
    </section>
  {:else if phase === 'switch'}
    <section class="space-y-5">
      <h2 bind:this={heading} tabindex="-1" class="text-2xl font-extrabold outline-none">
        {t('trail.switch.title')}
      </h2>
      {@render example('B')}
      <p class="text-lg">{t('trail.partB.how')}</p>
      <button type="button" class="btn-primary w-full text-lg" onclick={() => runPart('B')}
        >{t('trail.switch.go')}</button
      >
    </section>
  {:else if phase === 'running' && trail}
    <section aria-label={t('game.trailMaking')}>
      <div class="flex items-baseline gap-3">
        <span class="font-bold">{t(trail.part === 'A' ? 'trail.partA' : 'trail.partB')}</span>
        {#if pace === 'standard'}
          <span class="text-muted tabular-nums" aria-hidden="true">{formatClock(elapsed)}</span>
        {/if}
        <button
          type="button"
          class="ms-auto min-h-12 rounded-[0.875rem] bg-surface-2 px-4 font-bold"
          onclick={stop}>{t('speed.stop')}</button
        >
      </div>
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
      <div
        bind:this={board}
        class="board mt-4"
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
            onclick={(e) => tap(n, e)}>{n.label}</button
          >
        {/each}
      </div>
      <p class="mt-3 text-center text-sm text-muted tabular-nums">
        {t('speed.progress', { n: step, total: trail.order.length })}
      </p>
    </section>
  {:else if phase === 'done'}
    <section aria-labelledby="tm-result" class="space-y-5">
      <div class="card px-6 py-7 text-center">
        <h2
          id="tm-result"
          bind:this={heading}
          tabindex="-1"
          class="text-sm font-bold text-muted outline-none"
        >
          {t('trail.result')}
        </h2>
        <dl class="mt-3 flex justify-center gap-10">
          {#each parts as p (p)}
            {@const key = p === 'A' ? 'a' : 'b'}
            <div>
              <dt class="text-muted">{t(p === 'A' ? 'trail.partA' : 'trail.partB')}</dt>
              <dd class="text-[2.75rem] leading-none font-extrabold tabular-nums">
                {formatClock(times[key] ?? 0)}
              </dd>
              <dd class="mt-1 text-sm text-muted">
                {t('trail.errors', { count: errors[key] })}
              </dd>
              {#if newBest.includes(p)}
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
      <p>{t(quick ? 'trail.explain.a' : 'trail.explain')}</p>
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
    min-width: 3rem;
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
</style>
