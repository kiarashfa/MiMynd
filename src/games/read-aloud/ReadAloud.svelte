<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { books, passages } from '../../content/passages/en.ts';
  import { requestPersistence } from '../../data/persist.ts';
  import {
    listResults,
    recordResult,
    type ReadAloudResult,
    type StoredResult,
  } from '../../data/results.ts';
  import { DEFAULTS, readSettings, saveSetting } from '../../data/settings.ts';
  import { formatClock } from '../../engine/math/scoring.ts';
  import {
    countWords,
    MAX_WPM,
    pickPassage,
    wordsPerMinute,
    type Book,
    type PassageLength,
  } from '../../engine/reading.ts';
  import { localDate } from '../../engine/time.ts';
  import { useT, type MessageKey } from '../../i18n/index.ts';
  import { bestWpm, readIds, readInsight, type ReadInsight, type ReadKind } from './history.ts';

  interface Props {
    /** `plan`: one passage of `length` inside the daily plan, then `onDone`. */
    mode?: 'free' | 'plan';
    length?: PassageLength;
    onDone?: () => void;
  }
  let { mode = 'free', length = 'medium', onDone }: Props = $props();

  const t = useT();
  const SIZES = ['1.125rem', '1.375rem', '1.625rem', '1.875rem'];
  const MIN_WORDS = 10;
  const whole = new Intl.NumberFormat(document.documentElement.lang || 'en', {
    maximumFractionDigits: 0,
  });

  type Phase = 'intro' | 'reading' | 'done';
  let phase = $state<Phase>('intro');
  // svelte-ignore state_referenced_locally
  let choice = $state<ReadKind>(length);
  let ownText = $state('');
  let history = $state<StoredResult<ReadAloudResult>[]>([]);
  let size = $state(DEFAULTS.readSize);
  let text = $state<{
    id: string;
    title: string;
    body: string;
    len: ReadKind;
    /** Where a passage comes from: the author line and the chapter. */
    source?: { by: string; chapter: string };
  } | null>(null);
  let elapsed = $state(0);
  let result = $state<{
    wpm: number;
    ms: number;
    words: number;
    ok: boolean;
    best: boolean;
    insight: ReadInsight;
  } | null>(null);
  let heading: HTMLElement | undefined = $state();
  let resultHeading: HTMLElement | undefined = $state();
  let activeMs = 0;
  let segmentStart = 0;
  let frame = 0;

  const ownWords = $derived(countWords(ownText));
  const best = $derived(bestWpm(history, choice));

  onMount(() => {
    void listResults('read-aloud').then((r) => (history = r));
    void readSettings().then((s) => (size = s.readSize));
    const onVisibility = () => {
      if (phase !== 'reading') return;
      if (document.hidden) {
        cancelAnimationFrame(frame);
        activeMs += performance.now() - segmentStart;
      } else {
        segmentStart = performance.now();
        loop();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      cancelAnimationFrame(frame);
    };
  });

  // Focus mode while reading: the page chrome hides (see global.css).
  $effect(() => {
    if (phase === 'reading') document.body.dataset['focus'] = '';
    else delete document.body.dataset['focus'];
    return () => {
      delete document.body.dataset['focus'];
    };
  });

  function loop() {
    elapsed = activeMs + performance.now() - segmentStart;
    frame = requestAnimationFrame(loop);
  }

  function byline(book: Book) {
    const values = {
      author: book.author,
      translator: book.translator ?? '',
      year: book.year ? String(book.year) : '',
    };
    const key: MessageKey = book.translator
      ? book.year
        ? 'read.by.translated.year'
        : 'read.by.translated'
      : book.year
        ? 'read.by.year'
        : 'read.by';
    return t(key, values);
  }

  async function start() {
    if (choice === 'own') {
      if (ownWords < MIN_WORDS) return;
      text = { id: 'own', title: t('read.own.title'), body: ownText.trim(), len: 'own' };
    } else {
      const seed = `${localDate(new Date())}:${history.length}`;
      const p = pickPassage(passages, 'en', choice, readIds(history), seed);
      if (!p) return;
      const book = books[p.book];
      text = {
        id: p.id,
        title: book?.title ?? p.title,
        body: p.text,
        len: choice,
        source: book ? { by: byline(book), chapter: p.title } : undefined,
      };
    }
    phase = 'reading';
    activeMs = 0;
    segmentStart = performance.now();
    loop();
    await tick();
    heading?.focus();
  }

  async function done() {
    if (!text) return;
    cancelAnimationFrame(frame);
    const ms = Math.round(activeMs + performance.now() - segmentStart);
    const words = countWords(text.body);
    const wpm = Math.round(wordsPerMinute(words, ms) * 10) / 10;
    const ok = words >= MIN_WORDS && wpm > 0 && wpm <= MAX_WPM;
    const earlier = history;
    const previousBest = bestWpm(earlier, text.len);
    result = {
      wpm,
      ms,
      words,
      ok,
      best: ok && previousBest !== undefined && wpm > previousBest,
      insight: readInsight(earlier, text.len, wpm),
    };
    phase = 'done';
    const payload: ReadAloudResult = {
      g: 'read-aloud',
      c: { p: text.id, w: words, len: text.len },
      m: { ms, wpm },
      ok,
    };
    try {
      const event = await recordResult(payload);
      history = [...earlier, { id: event.id, ts: event.ts, day: event.day, r: payload }];
      void requestPersistence();
    } catch {
      history = earlier;
    }
    await tick();
    resultHeading?.focus();
  }

  function resize(step: number) {
    const next = Math.min(SIZES.length - 1, Math.max(0, size + step));
    if (next === size) return;
    size = next;
    void saveSetting('readSize', next);
  }

  function insightText(i: ReadInsight) {
    if (i.kind === 'faster' || i.kind === 'slower')
      return t(`read.insight.${i.kind}`, { wpm: whole.format(i.diff) });
    return t(`read.insight.${i.kind}` as MessageKey);
  }

  const lengths: ReadKind[] = ['short', 'medium', 'long', 'own'];
</script>

<div class="mx-auto w-full max-w-2xl">
  {#if phase === 'intro'}
    <section aria-labelledby="ra-intro" class="space-y-6">
      <h2 id="ra-intro" class="sr-only">{t('game.readAloud')}</h2>
      <p class="text-lg text-muted">{t('read.intro')}</p>
      <ul class="card space-y-2 px-5 py-4 text-[0.9375rem]">
        <li>{t('read.tip.pace')}</li>
        <li>{t('read.tip.done')}</li>
      </ul>

      {#if mode === 'free'}
        <fieldset>
          <legend class="mb-2 text-sm font-bold text-muted">{t('read.length')}</legend>
          <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {#each lengths as l (l)}
              <label class="choice">
                <input
                  type="radio"
                  name="ra-length"
                  value={l}
                  bind:group={choice}
                  class="sr-only"
                />
                <span>{t(`read.length.${l}` as MessageKey)}</span>
              </label>
            {/each}
          </div>
        </fieldset>

        {#if choice === 'own'}
          <div>
            <label for="ra-own" class="mb-2 block text-sm font-bold text-muted"
              >{t('read.own.label')}</label
            >
            <textarea
              id="ra-own"
              bind:value={ownText}
              rows="6"
              class="w-full rounded-[1.125rem] border border-line bg-surface p-4 text-base"
            ></textarea>
            <p class="mt-1 text-sm text-muted">
              {t('read.own.count', { count: ownWords, min: MIN_WORDS })}
            </p>
          </div>
        {/if}

        <dl class="card divide-y divide-line px-5">
          <div class="flex justify-between gap-4 py-3">
            <dt class="text-muted">{t('read.best')}</dt>
            <dd class="font-bold tabular-nums">
              {best === undefined
                ? t('speed.none')
                : t('read.wpm.short', { wpm: whole.format(best) })}
            </dd>
          </div>
        </dl>
      {/if}

      <button
        type="button"
        class="btn-primary w-full text-lg"
        onclick={start}
        disabled={choice === 'own' && ownWords < MIN_WORDS}>{t('read.start')}</button
      >
    </section>
  {:else if phase === 'reading' && text}
    <section aria-labelledby="ra-title">
      <div class="flex items-center gap-3">
        <span class="text-muted tabular-nums" aria-hidden="true">{formatClock(elapsed)}</span>
        <div class="ms-auto flex gap-2" role="group" aria-label={t('read.size')}>
          <button type="button" class="size-btn" onclick={() => resize(-1)} disabled={size === 0}
            ><span aria-hidden="true">A−</span><span class="sr-only">{t('read.size.down')}</span
            ></button
          >
          <button
            type="button"
            class="size-btn text-lg"
            onclick={() => resize(1)}
            disabled={size === SIZES.length - 1}
            ><span aria-hidden="true">A+</span><span class="sr-only">{t('read.size.up')}</span
            ></button
          >
        </div>
      </div>
      <article class="card mt-4 px-6 py-6">
        <h2
          id="ra-title"
          bind:this={heading}
          tabindex="-1"
          class="text-xl font-extrabold outline-none"
        >
          {text.title}
        </h2>
        {#if text.source}
          <p class="mt-1 text-sm text-muted">
            {text.source.by} · {text.source.chapter}
          </p>
        {/if}
        <p class="mt-3 leading-relaxed whitespace-pre-line" style:font-size={SIZES[size]}>
          {text.body}
        </p>
      </article>
      <button type="button" class="btn-primary mt-5 w-full text-lg" onclick={done}
        >{t('read.done')}</button
      >
    </section>
  {:else if phase === 'done' && result}
    <section aria-labelledby="ra-result" class="space-y-5">
      <div class="card px-6 py-7 text-center">
        <h2 id="ra-result" bind:this={resultHeading} tabindex="-1" class="outline-none">
          <span class="block text-[3.5rem] leading-none font-extrabold tabular-nums"
            >{whole.format(result.wpm)}</span
          >
          <span class="mt-1 block font-bold text-muted">{t('read.wpm.long')}</span>
        </h2>
        <p class="mt-3 text-muted">
          {t('read.detail', { words: result.words, time: formatClock(result.ms) })}
        </p>
        {#if result.best}
          <p
            class="mt-4 inline-flex rounded-[0.875rem] bg-tint-memory px-4 py-2 font-bold text-memory"
          >
            {t('speed.newBest')}
          </p>
        {/if}
      </div>
      <p>{result.ok ? insightText(result.insight) : t('read.invalid')}</p>
      {#if mode === 'plan'}
        <button type="button" class="btn-primary w-full" onclick={() => onDone?.()}
          >{t('plan.continue')}</button
        >
      {:else}
        <div class="flex flex-col gap-3 sm:flex-row">
          <button type="button" class="btn-primary flex-1" onclick={start}
            >{t('read.another')}</button
          >
          <button
            type="button"
            class="min-h-12 flex-1 rounded-[1.125rem] bg-surface-2 px-6 font-bold"
            onclick={() => (phase = 'intro')}>{t('read.change')}</button
          >
        </div>
      {/if}
    </section>
  {/if}
</div>

<style>
  .choice {
    display: flex;
    min-height: 3rem;
    align-items: center;
    justify-content: center;
    border-radius: 0.875rem;
    background: var(--surface);
    box-shadow: var(--shadow);
    font-weight: 700;
    cursor: pointer;
  }
  .choice:has(input:checked) {
    background: var(--tint);
    color: var(--accent);
    box-shadow: inset 0 0 0 2px var(--accent);
  }
  .choice:has(input:focus-visible) {
    outline: 3px solid var(--accent);
    outline-offset: 3px;
  }
  .size-btn {
    min-width: 3rem;
    min-height: 3rem;
    border-radius: 0.875rem;
    background: var(--surface-2);
    font-weight: 800;
  }
  .size-btn:disabled {
    opacity: 0.45;
  }
  button.btn-primary:disabled {
    opacity: 0.5;
  }
</style>
