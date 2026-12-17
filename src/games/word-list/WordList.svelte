<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { words as wordPool } from '../../content/words/en.ts';
  import { requestPersistence } from '../../data/persist.ts';
  import {
    listResults,
    recordResult,
    type StoredResult,
    type WordListResult,
  } from '../../data/results.ts';
  import { readSettings } from '../../data/settings.ts';
  import { formatClock, type Pace } from '../../engine/math/scoring.ts';
  import { pickWords, scoreRecall } from '../../engine/recall.ts';
  import { newSeed } from '../../engine/rng.ts';
  import { SIZES, studyMs, suggestedSize, type ListSize } from '../../engine/wordlist.ts';
  import { useT } from '../../i18n/index.ts';

  interface Props {
    /** `plan`: one list inside the daily plan, then `onDone`. `quick` uses the shortest list. */
    mode?: 'free' | 'plan';
    quick?: boolean;
    onDone?: () => void;
  }
  let { mode = 'free', quick = false, onDone }: Props = $props();

  const t = useT();

  type Phase = 'intro' | 'study' | 'write' | 'done';
  let phase = $state<Phase>('intro');
  let pace = $state<Pace>('standard');
  let history = $state<StoredResult<WordListResult>[]>([]);
  let size = $state<ListSize>(SIZES[0]);
  let chosen = $state(false);
  let list = $state<string[]>([]);
  let left = $state(0);
  let entry = $state('');
  let entries = $state<string[]>([]);
  let found = $state<string[]>([]);
  let isBest = $state(false);
  let seed = '';
  let frame = 0;
  let heading: HTMLElement | undefined = $state();
  let input: HTMLInputElement | undefined = $state();

  const suggested = $derived(
    suggestedSize(history.map((h) => ({ size: h.r.c.n, found: h.r.m.f }))),
  );
  const best = $derived(bestAt(size));
  const missed = $derived(list.filter((w) => !found.includes(w)));

  onMount(() => {
    void listResults('word-list').then((r) => (history = r));
    void readSettings().then((s) => (pace = s.pace));
    return () => cancelAnimationFrame(frame);
  });

  // Until a size is picked by hand, the list follows the suggestion as it changes.
  $effect(() => {
    const next = quick ? SIZES[0] : suggested;
    if (!chosen && phase === 'intro') size = next;
  });

  $effect(() => {
    const on = phase === 'study' || phase === 'write';
    if (on) document.body.dataset['focus'] = '';
    else delete document.body.dataset['focus'];
    return () => {
      delete document.body.dataset['focus'];
    };
  });

  const listFor = (n: number, s: string) => pickWords(wordPool, n, `words:${s}`);

  function bestAt(n: number) {
    const values = history.filter((h) => h.r.ok && h.r.c.n === n && h.r.pace === pace);
    return values.length ? Math.max(...values.map((h) => h.r.m.f)) : undefined;
  }

  async function start() {
    // A list is rebuilt from its seed alone, so the seed with the least overlap with the last
    // list is kept rather than steering the pick itself.
    const last = history.at(-1);
    const avoid = new Set(last ? listFor(last.r.c.n, last.r.c.s) : []);
    let overlap = Infinity;
    for (let i = 0; i < 24 && overlap > 0; i++) {
      const candidate = newSeed();
      const shared = listFor(size, candidate).filter((w) => avoid.has(w)).length;
      if (shared < overlap) {
        overlap = shared;
        seed = candidate;
      }
    }
    list = listFor(size, seed);
    entries = [];
    entry = '';
    phase = 'study';
    const total = studyMs(size, pace);
    const startAt = performance.now();
    const loop = () => {
      left = Math.max(0, total - (performance.now() - startAt));
      if (left === 0) {
        void write();
        return;
      }
      frame = requestAnimationFrame(loop);
    };
    loop();
    await tick();
    heading?.focus();
  }

  async function write() {
    cancelAnimationFrame(frame);
    phase = 'write';
    await tick();
    input?.focus();
  }

  function add(event: SubmitEvent) {
    event.preventDefault();
    const word = entry.trim();
    if (word) entries = [...entries, word];
    entry = '';
  }

  async function finish() {
    const word = entry.trim();
    if (word) entries = [...entries, word];
    entry = '';
    const score = scoreRecall(list, entries);
    found = score.found;
    const before = bestAt(size);
    isBest = before !== undefined && found.length > before;
    const result: WordListResult = {
      g: 'word-list',
      c: { n: list.length, s: seed },
      m: { f: found.length, x: score.extra.length },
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
    phase = 'intro';
  }
</script>

<div class="mx-auto w-full max-w-2xl">
  {#if phase === 'intro'}
    <section aria-labelledby="wl-intro" class="space-y-6">
      <h2 id="wl-intro" class="sr-only">{t('game.wordList')}</h2>
      <p class="text-lg text-muted">{t('words.intro')}</p>
      <ul class="card space-y-2 px-5 py-4 text-[0.9375rem]">
        <li>{t('words.tip.time')}</li>
        <li>{t('words.tip.spelling')}</li>
      </ul>
      {#if mode === 'free'}
        <fieldset>
          <legend class="mb-2 text-sm font-bold text-muted">{t('words.length')}</legend>
          <div class="grid grid-cols-3 gap-2">
            {#each SIZES as n (n)}
              <label class="choice">
                <input
                  type="radio"
                  name="wl-size"
                  value={n}
                  bind:group={size}
                  onchange={() => (chosen = true)}
                  class="sr-only"
                />
                <span
                  >{n}{#if n === suggested}<span class="sr-only">, {t('words.suggested')}</span
                    >{/if}</span
                >
              </label>
            {/each}
          </div>
          <p class="mt-2 text-sm text-muted">{t('words.suggestedNote', { count: suggested })}</p>
        </fieldset>
      {/if}
      <dl class="card divide-y divide-line px-5">
        <div class="flex justify-between gap-4 py-3">
          <dt class="text-muted">{t('words.studyTime')}</dt>
          <dd class="font-bold tabular-nums">{formatClock(studyMs(size, pace))}</dd>
        </div>
        <div class="flex justify-between gap-4 py-3">
          <dt class="text-muted">{t('speed.best')}</dt>
          <dd class="font-bold tabular-nums">
            {best === undefined ? t('speed.none') : t('words.score', { n: best, total: size })}
          </dd>
        </div>
      </dl>
      <button type="button" class="btn-primary w-full text-lg" onclick={start}
        >{t('words.start', { count: size })}</button
      >
    </section>
  {:else if phase === 'study'}
    <section class="space-y-5">
      <h2 bind:this={heading} tabindex="-1" class="text-2xl font-extrabold outline-none">
        {t('words.study')}
      </h2>
      {#if pace === 'standard'}
        <p class="text-center text-[2rem] font-extrabold tabular-nums" aria-hidden="true">
          {formatClock(left + 999)}
        </p>
      {/if}
      <ul class="card grid grid-cols-2 gap-x-6 gap-y-2 px-6 py-5 text-lg sm:grid-cols-3" data-words>
        {#each list as word (word)}<li>{word}</li>{/each}
      </ul>
      <button type="button" class="btn-primary w-full" onclick={write}>{t('words.ready')}</button>
      <button type="button" class="text-link min-h-12 w-full" onclick={stop}
        >{t('speed.stop')}</button
      >
    </section>
  {:else if phase === 'write'}
    <section class="space-y-5">
      <h2 class="text-2xl font-extrabold">{t('words.write')}</h2>
      <form class="flex gap-2" onsubmit={add}>
        <label for="wl-word" class="sr-only">{t('check.recall.word')}</label>
        <input
          id="wl-word"
          bind:this={input}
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
      <button type="button" class="btn-primary w-full text-lg" onclick={finish}
        >{t('check.recall.finish')}</button
      >
    </section>
  {:else}
    <section aria-labelledby="wl-result" class="space-y-5">
      <div class="card px-6 py-7 text-center">
        <p class="font-bold text-muted">{t('words.size', { count: list.length })}</p>
        <h2
          id="wl-result"
          bind:this={heading}
          tabindex="-1"
          class="mt-1 text-[3.5rem] leading-none font-extrabold tabular-nums outline-none"
        >
          <span class="sr-only">{t('words.result')}: </span>{t('words.score', {
            n: found.length,
            total: list.length,
          })}
        </h2>
        {#if isBest}
          <p
            class="mt-4 inline-flex items-center gap-2 rounded-[0.875rem] bg-tint-memory px-4 py-2 font-bold text-memory"
          >
            {t('speed.newBest')}
          </p>
        {/if}
      </div>
      {#if missed.length}
        <div class="card px-5 py-4">
          <h3 class="text-sm font-bold text-muted">{t('words.missed')}</h3>
          <ul class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-lg">
            {#each missed as w (w)}<li>{w}</li>{/each}
          </ul>
        </div>
      {/if}
      <p>{suggested > list.length ? t('words.grow', { count: suggested }) : t('words.keep')}</p>
      {#if mode === 'plan'}
        <button type="button" class="btn-primary w-full" onclick={() => onDone?.()}
          >{t('plan.continue')}</button
        >
      {:else}
        <div class="flex flex-col gap-3 sm:flex-row">
          <button type="button" class="btn-primary flex-1" onclick={start}
            >{t('words.again')}</button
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
