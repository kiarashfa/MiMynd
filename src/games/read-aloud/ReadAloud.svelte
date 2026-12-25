<script lang="ts">
  import { createCustom } from '../frame/custom.svelte.ts';
  import LockedButton from '../frame/LockedButton.svelte';
  import { activeNow } from '../../lib/active-clock.ts';
  import { discardable, type Discard } from '../../data/discard.ts';
  import { onMount, tick } from 'svelte';
  import { loadPassages } from '../../content/bank.ts';
  import { langOf, langTag } from '../../data/language.ts';
  import type { Locale } from '../../i18n/config.ts';
  import { requestPersistence } from '../../data/persist.ts';
  import {
    listResults,
    recordResult,
    type ReadAloudResult,
    type StoredResult,
  } from '../../data/results.ts';
  import { DEFAULTS, readSettings, saveSetting } from '../../data/settings.ts';
  import {
    countWords,
    MAX_WPM,
    pickPassage,
    wordsPerMinute,
    type Book,
    type PassageLength,
  } from '../../engine/reading.ts';
  import { localDate } from '../../engine/time.ts';
  import BestChip from '../frame/BestChip.svelte';
  import Result from '../frame/Result.svelte';
  import Run from '../frame/Run.svelte';
  import Setup from '../frame/Setup.svelte';
  import PaperRow from '../worksheets/PaperRow.svelte';
  import { clock, formatLocale, type MessageKey, num, useT } from '../../i18n/index.ts';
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
  const whole = new Intl.NumberFormat(formatLocale(), {
    maximumFractionDigits: 0,
  });

  type Phase = 'intro' | 'reading' | 'done';
  let discard = $state.raw<Discard | undefined>();
  /** Set while a practice round runs: the hand-set choices in words. */
  let practice = $state<string | undefined>();

  const custom = createCustom(
    () => mode === 'plan',
    () => [
      {
        key: 'difficulty',
        label: t('opt.difficulty'),
        auto: 'any',
        choices: [
          { value: 'any', label: t('opt.any') },
          ...[1, 2, 3].map((n) => ({ value: n, label: num(n) })),
        ],
        say: (v) => t('opt.difficulty.say', { n: String(v) }),
      },
    ],
  );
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
    source?: { by: string; chapter?: string };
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

  const bank = loadPassages();
  /** The language of the passages, once one was picked. */
  let lang: Locale = 'en';

  // Pasted text stays on this device, so a reload does not lose it.
  const OWN_KEY = 'mimynd:own-text';
  function keepOwnText() {
    try {
      if (ownText) localStorage.setItem(OWN_KEY, ownText);
      else localStorage.removeItem(OWN_KEY);
    } catch {
      // Without storage the text lasts as long as the page.
    }
  }

  const ownWords = $derived(countWords(ownText));
  // Nobody reads this passage aloud faster than this.
  const shortestMs = $derived(text ? (countWords(text.body) * 60_000) / MAX_WPM : 0);
  const best = $derived(bestWpm(history, choice));

  onMount(() => {
    try {
      ownText = localStorage.getItem(OWN_KEY) ?? '';
    } catch {
      // No storage: start empty.
    }
    // Readings are compared only with readings in the same language.
    void Promise.all([listResults('read-aloud'), bank]).then(
      ([r, b]) => (history = r.filter((h) => langOf(h.r.c) === b.lang)),
    );
    void readSettings().then((s) => (size = s.readSize));
    const onVisibility = () => {
      if (phase !== 'reading') return;
      if (document.hidden) {
        cancelAnimationFrame(frame);
        activeMs += activeNow() - segmentStart;
      } else {
        segmentStart = activeNow();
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
    elapsed = activeMs + activeNow() - segmentStart;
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
    // Your own text has no difficulty to choose.
    practice = choice !== 'own' && custom.changed ? custom.summary : undefined;
    const {
      lang: own,
      texts: { books, passages },
    } = await bank;
    lang = own;
    if (choice === 'own') {
      if (ownWords < MIN_WORDS) return;
      text = { id: 'own', title: t('read.own.title'), body: ownText.trim(), len: 'own' };
    } else {
      const seed = `${localDate(new Date())}:${history.length}`;
      const level = custom.value<number>('difficulty') as 1 | 2 | 3 | undefined;
      const p = pickPassage(passages, lang, choice, readIds(history), seed, level);
      if (!p) return;
      const book = books[p.book];
      text = {
        id: p.id,
        title: book?.title ?? p.title ?? '',
        body: p.text,
        len: choice,
        source: book ? { by: byline(book), chapter: p.title } : undefined,
      };
    }
    phase = 'reading';
    activeMs = 0;
    segmentStart = activeNow();
    cancelAnimationFrame(frame);
    loop();
    await tick();
    heading?.focus({ preventScroll: true });
  }

  function leave() {
    cancelAnimationFrame(frame);
    phase = 'intro';
  }

  async function done() {
    if (!text) return;
    cancelAnimationFrame(frame);
    const ms = Math.round(activeMs + activeNow() - segmentStart);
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
      best: ok && practice === undefined && previousBest !== undefined && wpm > previousBest,
      insight: readInsight(earlier, text.len, wpm),
    };
    phase = 'done';
    discard = undefined;
    const payload: ReadAloudResult = {
      g: 'read-aloud',
      c: {
        p: text.id,
        w: words,
        len: text.len,
        ...langTag(lang),
        ...(practice !== undefined ? { cu: 1 as const } : {}),
      },
      m: { ms, wpm },
      ok: ok && practice === undefined,
    };
    try {
      const event = await recordResult(payload);
      const kept = earlier;
      history = [...kept, { id: event.id, ts: event.ts, day: event.day, r: payload }];
      discard = discardable(event, (now) => {
        history = now ? [...kept, { id: now.id, ts: now.ts, day: now.day, r: payload }] : kept;
      });
      void requestPersistence();
    } catch {
      history = earlier;
    }
    await tick();
    resultHeading?.focus({ preventScroll: true });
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

{#if phase === 'intro'}
  <Setup
    icon="read-aloud"
    title={t('game.readAloud')}
    lede={t('read.intro')}
    tips={[t('read.tip.pace'), t('read.tip.done')]}
    back={mode === 'free'}
    startLabel={t('read.start')}
    onstart={start}
    custom={choice === 'own' ? undefined : custom}
    startDisabled={choice === 'own' && ownWords < MIN_WORDS}
  >
    {#if mode === 'free'}
      <fieldset class="ex-field">
        <legend class="label">{t('read.length')}</legend>
        <div class="ex-choices" style:--n="4" data-many>
          {#each lengths as l (l)}
            <label class="choice">
              <input type="radio" name="ra-length" value={l} bind:group={choice} class="sr-only" />
              <span>{t(`read.length.${l}` as MessageKey)}</span>
            </label>
          {/each}
        </div>
      </fieldset>

      {#if choice === 'own'}
        <div>
          <label for="ra-own" class="label mb-2 block">{t('read.own.label')}</label>
          <textarea
            id="ra-own"
            bind:value={ownText}
            oninput={keepOwnText}
            rows="6"
            class="ex-textarea"></textarea>
          <p class="ex-note">{t('read.own.count', { count: ownWords, min: MIN_WORDS })}</p>
        </div>
      {/if}

      <dl class="ex-facts" data-best hidden={custom.changed}>
        <div data-best>
          <dt>{t('read.best')}</dt>
          <dd>
            {best === undefined
              ? t('speed.none')
              : t('read.wpm.short', { wpm: whole.format(best) })}
          </dd>
        </div>
      </dl>
    {/if}
    {#snippet after()}
      {#if mode === 'free'}<PaperRow exercise="read-aloud" />{/if}
    {/snippet}
  </Setup>
{:else if phase === 'reading' && text}
  <Run
    icon="read-aloud"
    title={t('game.readAloud')}
    clock={clock(elapsed)}
    layout="center"
    silent
    fill
    onquit={leave}
  >
    {#snippet tools()}
      <div class="ex-sizes" role="group" aria-label={t('read.size')}>
        <button type="button" class="ex-tool" onclick={() => resize(-1)} disabled={size === 0}
          ><span aria-hidden="true" dir="ltr">{t('user.textSize.sample')}−</span><span
            class="sr-only">{t('read.size.down')}</span
          ></button
        >
        <button
          type="button"
          class="ex-tool"
          onclick={() => resize(1)}
          disabled={size === SIZES.length - 1}
          ><span aria-hidden="true" dir="ltr">{t('user.textSize.sample')}+</span><span
            class="sr-only">{t('read.size.up')}</span
          ></button
        >
      </div>
    {/snippet}
    <article class="card passage" aria-labelledby="ra-title">
      <h2 id="ra-title" bind:this={heading} tabindex="-1" class="outline-none">{text.title}</h2>
      {#if text.source}
        <p class="by">
          {text.source.by}{#if text.source.chapter}{t('app.dot')}{text.source.chapter}{/if}
        </p>
      {/if}
      <p class="body" style:font-size={SIZES[size]}>{text.body}</p>
    </article>
    {#snippet action()}
      <LockedButton
        open={elapsed >= shortestMs}
        label={t('read.done')}
        why={t('read.locked')}
        onclick={done}
      />
    {/snippet}
  </Run>
{:else if phase === 'done' && result}
  {@const r = result}
  <Result
    uncounted={r.ok || practice !== undefined ? undefined : t('read.invalid')}
    {practice}
    {discard}
    icon="read-aloud"
    title={t('game.readAloud')}
    onplan={mode === 'plan' ? () => onDone?.() : undefined}
    again={{ label: t('read.another'), onclick: start }}
    change={{ label: t('read.change'), onclick: () => (phase = 'intro') }}
  >
    {#snippet figure()}
      <h2 id="ra-result" bind:this={resultHeading} tabindex="-1" class="outline-none">
        <span class="ex-big block">{whole.format(r.wpm)}</span>
        <span class="ex-biglabel block">{t('read.wpm.long')}</span>
      </h2>
      <p class="ex-detail">
        {t('read.detail', { words: r.words, time: clock(r.ms) })}
      </p>
      {#if r.best}<BestChip />{/if}
    {/snippet}
    <p>{insightText(r.insight)}</p>
  </Result>
{/if}

<style>
  .passage {
    min-height: 0;
    overflow-y: auto;
    padding: 1.25rem 1.5rem;
    max-height: calc(100dvh - 12rem);
  }
  .passage h2 {
    font-size: 1.25rem;
    font-weight: 800;
  }
  .by {
    margin-top: 0.25rem;
    font-size: 0.875rem;
    color: var(--muted);
  }
  .body {
    margin-top: 0.75rem;
    line-height: 1.6;
    white-space: pre-line;
  }
  /* A computer: only the passage scrolls, never the page under it. */
  @media (min-width: 48rem) and (min-height: 30.01rem) {
    .passage {
      max-height: calc(100dvh - 13rem);
    }
  }
</style>
