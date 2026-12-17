<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { words as wordPool } from '../../content/words/en.ts';
  import { requestPersistence } from '../../data/persist.ts';
  import {
    listActivity,
    recordSelfCheck,
    type SelfCheckPayload,
    type Stored,
  } from '../../data/sessions.ts';
  import { formatClock } from '../../engine/math/scoring.ts';
  import { pickWords, scoreRecall } from '../../engine/recall.ts';
  import { newSeed } from '../../engine/rng.ts';
  import { STROOP_INK, stroopList, type StroopItem } from '../../engine/stroop.ts';
  import { localePath } from '../../i18n/config.ts';
  import { useT, type MessageKey } from '../../i18n/index.ts';

  const t = useT();
  const RECALL_WORDS = 30;
  const STUDY_MS = 120_000;
  const STROOP_ITEMS = 24;
  /** Counting to 120 aloud in less time than this is not a real count. */
  const MIN_COUNT_MS = 10_000;
  const decimal = new Intl.NumberFormat(document.documentElement.lang || 'en', {
    maximumFractionDigits: 1,
  });
  const home = localePath('en', '', import.meta.env.BASE_URL);

  type Step =
    | 'intro'
    | 'count-ready'
    | 'count-run'
    | 'stroop-m-ready'
    | 'stroop-m-run'
    | 'stroop-x-ready'
    | 'stroop-x-run'
    | 'recall-study'
    | 'recall-write'
    | 'done';

  let step = $state<Step>('intro');
  let earlier = $state<Stored<SelfCheckPayload>[]>([]);
  let result = $state<SelfCheckPayload>({});
  let elapsed = $state(0);
  let left = $state(STUDY_MS);
  let matching = $state<StroopItem[]>([]);
  let mixed = $state<StroopItem[]>([]);
  let list = $state<string[]>([]);
  let entry = $state('');
  let entries = $state<string[]>([]);
  let found = $state(0);
  let heading: HTMLElement | undefined = $state();
  let startAt = 0;
  let frame = 0;

  const last = $derived(earlier.at(-1)?.p);

  onMount(() => {
    void listActivity().then((a) => (earlier = a.checks));
    return () => cancelAnimationFrame(frame);
  });

  async function go(next: Step) {
    cancelAnimationFrame(frame);
    step = next;
    if (next.endsWith('-run') || next === 'recall-study') {
      startAt = performance.now();
      const loop = () => {
        elapsed = performance.now() - startAt;
        left = Math.max(0, STUDY_MS - elapsed);
        if (step === 'recall-study' && left === 0) {
          void go('recall-write');
          return;
        }
        frame = requestAnimationFrame(loop);
      };
      loop();
    }
    await tick();
    heading?.focus();
  }

  // Focus mode during the tasks: the page chrome hides (see global.css).
  $effect(() => {
    if (step !== 'intro' && step !== 'done') document.body.dataset['focus'] = '';
    else delete document.body.dataset['focus'];
    return () => {
      delete document.body.dataset['focus'];
    };
  });

  function begin() {
    const seed = newSeed();
    matching = stroopList('matching', STROOP_ITEMS, seed);
    mixed = stroopList('mixed', STROOP_ITEMS, seed);
    const avoid = earlier.at(-1)?.p.rl ?? [];
    list = pickWords(wordPool, RECALL_WORDS, seed, avoid);
    result = {};
    entries = [];
    void go('count-ready');
  }

  function lap(): number {
    return Math.round(performance.now() - startAt);
  }

  function countDone() {
    const ms = lap();
    if (ms >= MIN_COUNT_MS) result.c = ms;
    void go('stroop-m-ready');
  }

  function stroopDone(kind: 'm' | 'x') {
    if (kind === 'm') {
      result.sm = lap();
      void go('stroop-x-ready');
    } else {
      result.sx = lap();
      void go('recall-study');
    }
  }

  function addEntry(event: SubmitEvent) {
    event.preventDefault();
    const word = entry.trim();
    if (word) entries = [...entries, word];
    entry = '';
  }

  async function finish(skipRecall = false) {
    cancelAnimationFrame(frame);
    if (!skipRecall) {
      found = scoreRecall(list, entries).found.length;
      result.r = found;
      result.rl = list;
    }
    step = 'done';
    if (result.c !== undefined || result.sm !== undefined || result.r !== undefined) {
      try {
        // A plain copy: IndexedDB cannot store the reactive proxy.
        await recordSelfCheck($state.snapshot(result));
        void requestPersistence();
      } catch {
        // The results still show; they are only not saved.
      }
    }
    await tick();
    heading?.focus();
  }

  /** "{n} s faster/slower than last time", for times (lower is quicker). */
  function timeChange(now: number | undefined, before: number | undefined): string {
    if (now === undefined || before === undefined) return '';
    const diff = (before - now) / 1000;
    if (Math.abs(diff) < 0.5) return t('check.same');
    return t(diff > 0 ? 'check.faster' : 'check.slower', {
      seconds: decimal.format(Math.abs(diff)),
    });
  }

  function countChange(now: number | undefined, before: number | undefined): string {
    if (now === undefined || before === undefined) return '';
    const diff = now - before;
    if (diff === 0) return t('check.same');
    return t(diff > 0 ? 'check.more' : 'check.fewer', { count: Math.abs(diff) });
  }
</script>

{#snippet title(key: MessageKey, part?: number)}
  {#if part}<p class="text-sm font-bold text-muted">
      {t('check.part', { n: part, total: 3 })}
    </p>{/if}
  <h2 bind:this={heading} tabindex="-1" class="mt-1 text-2xl font-extrabold outline-none">
    {t(key)}
  </h2>
{/snippet}

{#snippet stroopCard(items: StroopItem[])}
  <ol
    class="mt-5 grid grid-cols-3 gap-x-4 gap-y-3 rounded-[1.5rem] bg-white px-5 py-6 sm:grid-cols-4"
    aria-label={t('check.stroop.list')}
  >
    {#each items as item, i (i)}
      <li
        class="text-center text-[1.5rem] font-extrabold tracking-wide uppercase"
        style:color={STROOP_INK[item.ink]}
      >
        {t(`color.${item.word}` as MessageKey)}
      </li>
    {/each}
  </ol>
{/snippet}

<div class="mx-auto w-full max-w-2xl">
  {#if step === 'intro'}
    <section class="space-y-5">
      {@render title('check.title')}
      <p class="text-lg text-muted">{t('check.intro')}</p>
      <ol class="card space-y-2 px-5 py-4">
        <li>1. {t('check.count.name')}</li>
        <li>2. {t('check.stroop.name')}</li>
        <li>3. {t('check.recall.name')}</li>
      </ol>
      <p class="text-[0.9375rem] text-muted">{t('check.private')}</p>
      <button type="button" class="btn-primary w-full text-lg" onclick={begin}
        >{t('check.start')}</button
      >
    </section>
  {:else if step === 'count-ready' || step === 'count-run'}
    <section class="space-y-5">
      {@render title('check.count.name', 1)}
      <p>{t('check.count.how')}</p>
      {#if step === 'count-ready'}
        <button type="button" class="btn-primary w-full text-lg" onclick={() => go('count-run')}
          >{t('check.go')}</button
        >
        <button type="button" class="text-link min-h-12 w-full" onclick={() => go('stroop-m-ready')}
          >{t('check.skip')}</button
        >
      {:else}
        <p class="text-center text-[3rem] font-extrabold tabular-nums" aria-hidden="true">
          {formatClock(elapsed)}
        </p>
        <button type="button" class="btn-primary w-full text-lg" onclick={countDone}
          >{t('check.done')}</button
        >
      {/if}
    </section>
  {:else if step.startsWith('stroop')}
    <section class="space-y-5">
      {@render title('check.stroop.name', 2)}
      {#if step === 'stroop-m-ready'}
        <p>{t('check.stroop.how')}</p>
        <p>{t('check.stroop.first')}</p>
        <button type="button" class="btn-primary w-full text-lg" onclick={() => go('stroop-m-run')}
          >{t('check.go')}</button
        >
        <button type="button" class="text-link min-h-12 w-full" onclick={() => go('recall-study')}
          >{t('check.skip')}</button
        >
      {:else if step === 'stroop-m-run'}
        {@render stroopCard(matching)}
        <button type="button" class="btn-primary w-full text-lg" onclick={() => stroopDone('m')}
          >{t('check.done')}</button
        >
      {:else if step === 'stroop-x-ready'}
        <p>{t('check.stroop.second')}</p>
        <button type="button" class="btn-primary w-full text-lg" onclick={() => go('stroop-x-run')}
          >{t('check.go')}</button
        >
      {:else}
        {@render stroopCard(mixed)}
        <button type="button" class="btn-primary w-full text-lg" onclick={() => stroopDone('x')}
          >{t('check.done')}</button
        >
      {/if}
    </section>
  {:else if step === 'recall-study'}
    <section class="space-y-5">
      {@render title('check.recall.name', 3)}
      <p>{t('check.recall.study')}</p>
      <p class="text-center text-[2rem] font-extrabold tabular-nums" aria-hidden="true">
        {formatClock(left + 999)}
      </p>
      <ul class="card grid grid-cols-2 gap-x-6 gap-y-2 px-6 py-5 text-lg sm:grid-cols-3">
        {#each list as word (word)}<li>{word}</li>{/each}
      </ul>
      <button type="button" class="btn-primary w-full" onclick={() => go('recall-write')}
        >{t('check.recall.ready')}</button
      >
    </section>
  {:else if step === 'recall-write'}
    <section class="space-y-5">
      {@render title('check.recall.name', 3)}
      <p>{t('check.recall.write')}</p>
      <form class="flex gap-2" onsubmit={addEntry}>
        <label for="sc-word" class="sr-only">{t('check.recall.word')}</label>
        <input
          id="sc-word"
          bind:value={entry}
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          class="min-h-12 flex-1 rounded-[1.125rem] border border-line bg-surface px-4 text-lg"
        />
        <button type="submit" class="min-h-12 rounded-[1.125rem] bg-surface-2 px-5 font-bold"
          >{t('check.recall.add')}</button
        >
      </form>
      <p class="text-sm text-muted" aria-live="polite">
        {t('check.recall.count', { count: entries.length })}
      </p>
      {#if entries.length}
        <ul class="flex flex-wrap gap-x-4 gap-y-1 text-lg">
          {#each entries as e, i (i)}<li>{e}</li>{/each}
        </ul>
      {/if}
      <button type="button" class="btn-primary w-full text-lg" onclick={() => finish()}
        >{t('check.recall.finish')}</button
      >
    </section>
  {:else if step === 'done'}
    <section class="space-y-5">
      {@render title('check.result')}
      <dl class="card divide-y divide-line px-5">
        <div class="py-4">
          <dt class="text-muted">{t('check.count.name')}</dt>
          <dd class="mt-1">
            {#if result.c !== undefined}
              <span class="text-2xl font-extrabold tabular-nums">{formatClock(result.c)}</span>
              <span class="block text-sm text-muted">{timeChange(result.c, last?.c)}</span>
            {:else}<span class="text-muted">{t('check.skipped')}</span>{/if}
          </dd>
        </div>
        <div class="py-4">
          <dt class="text-muted">{t('check.stroop.name')}</dt>
          <dd class="mt-1">
            {#if result.sm !== undefined && result.sx !== undefined}
              <span class="text-2xl font-extrabold tabular-nums">{formatClock(result.sx)}</span>
              <span class="block text-sm text-muted">
                {t('check.stroop.gap', {
                  seconds: decimal.format(Math.max(0, result.sx - result.sm) / 1000),
                })}
                {timeChange(result.sx, last?.sx)}
              </span>
            {:else}<span class="text-muted">{t('check.skipped')}</span>{/if}
          </dd>
        </div>
        <div class="py-4">
          <dt class="text-muted">{t('check.recall.name')}</dt>
          <dd class="mt-1">
            {#if result.r !== undefined}
              <span class="text-2xl font-extrabold tabular-nums"
                >{t('check.recall.score', { n: result.r, total: RECALL_WORDS })}</span
              >
              <span class="block text-sm text-muted">{countChange(result.r, last?.r)}</span>
            {:else}<span class="text-muted">{t('check.skipped')}</span>{/if}
          </dd>
        </div>
      </dl>
      <p>{last ? t('check.trend') : t('check.first')}</p>
      <p class="text-[0.9375rem] text-muted">{t('check.doctor')}</p>
      <a class="btn-primary w-full" href={home}>{t('check.finish')}</a>
    </section>
  {/if}
  {#if step === 'recall-study'}
    <button type="button" class="text-link mt-3 min-h-12 w-full" onclick={() => finish(true)}
      >{t('check.skip')}</button
    >
  {/if}
</div>
