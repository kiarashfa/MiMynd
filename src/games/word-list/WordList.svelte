<script lang="ts">
  import { play } from '../../lib/sound/play.ts';
  import { createCustom } from '../frame/custom.svelte.ts';
  import Review from '../frame/Review.svelte';
  import Icon from '../../components/Icon.svelte';
  import { holdClock } from '../../lib/active-clock.ts';
  import Ask from '../frame/Ask.svelte';
  import WordEntry from '../frame/WordEntry.svelte';
  import { activeNow } from '../../lib/active-clock.ts';
  import { discardable, type Discard } from '../../data/discard.ts';
  import { onMount, tick } from 'svelte';
  import { loadWords } from '../../content/bank.ts';
  import { langOf, langTag } from '../../data/language.ts';
  import type { Locale } from '../../i18n/config.ts';
  import { requestPersistence } from '../../data/persist.ts';
  import {
    listResults,
    recordResult,
    type StoredResult,
    type WordListResult,
  } from '../../data/results.ts';
  import { readSettings } from '../../data/settings.ts';
  import { recallCounts } from '../../engine/counts.ts';
  import { type Pace } from '../../engine/math/scoring.ts';
  import { addWords, pickWords, scoreRecall } from '../../engine/recall.ts';
  import { newSeed } from '../../engine/rng.ts';
  import { SIZES, studyMs, suggestedSize, type ListSize } from '../../engine/wordlist.ts';
  import BestChip from '../frame/BestChip.svelte';
  import Result from '../frame/Result.svelte';
  import Run from '../frame/Run.svelte';
  import Setup from '../frame/Setup.svelte';
  import { clock, num, useT } from '../../i18n/index.ts';

  interface Props {
    /** `plan`: one list inside the daily plan, then `onDone`. `quick` uses the shortest list. */
    mode?: 'free' | 'plan';
    quick?: boolean;
    onDone?: () => void;
  }
  let { mode = 'free', quick = false, onDone }: Props = $props();

  const t = useT();

  type Phase = 'intro' | 'study' | 'write' | 'done';
  let discard = $state.raw<Discard | undefined>();
  /** Set while a practice round runs: the hand-set choices in words. */
  let practice = $state<string | undefined>();

  const autoSeconds = () => (pace === 'relaxed' ? 6 : 4);
  const custom = createCustom(
    () => mode === 'plan',
    () => [
      {
        key: 'study',
        label: t('opt.study.word'),
        auto: autoSeconds(),
        choices: [2, 4, 6, 8].map((n) => ({ value: n, label: t('opt.seconds', { n }) })),
        say: (v) => t('opt.study.word.say', { n: String(v) }),
      },
    ],
  );
  /** How long the list shows: by the pace, or hand-set. */
  function studyTime(): number {
    const seconds = custom.value<number>('study');
    return seconds ? size * seconds * 1000 : studyMs(size, pace);
  }
  let counted = $state(true);
  let phase = $state<Phase>('intro');
  let pace = $state<Pace>('standard');
  let history = $state<StoredResult<WordListResult>[]>([]);
  let size = $state<ListSize>(SIZES[0]);
  let chosen = $state(false);
  let list = $state<string[]>([]);
  let left = $state(0);
  let entry = $state('');
  let asking = $state<'start' | 'finish' | null>(null);
  let entries = $state<string[]>([]);
  const written = $derived(addWords(entries, entry).length);
  let found = $state<string[]>([]);
  let extra = $state<string[]>([]);
  let isBest = $state(false);
  let seed = '';
  let frame = 0;
  let heading: HTMLElement | undefined = $state();
  let input: HTMLInputElement | undefined = $state();

  const suggested = $derived(
    suggestedSize(history.filter((h) => h.r.ok).map((h) => ({ size: h.r.c.n, found: h.r.m.f }))),
  );
  const best = $derived(bestAt(size));
  const missed = $derived(list.filter((w) => !found.includes(w)));

  onMount(() => {
    // Lists are compared only with lists in the same language.
    void Promise.all([listResults('word-list'), bank]).then(
      ([r, b]) => (history = r.filter((h) => langOf(h.r.c) === b.lang)),
    );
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

  const bank = loadWords();
  /** The language of the words, once a list was made. */
  let lang: Locale = 'en';
  const listFor = (words: string[], n: number, s: string) => pickWords(words, n, `words:${s}`);

  function bestAt(n: number) {
    const values = history.filter((h) => h.r.ok && h.r.c.n === n && h.r.pace === pace);
    return values.length ? Math.max(...values.map((h) => h.r.m.f)) : undefined;
  }

  async function start() {
    // A list is rebuilt from its seed alone, so the seed with the least overlap with the last
    // list is kept rather than steering the pick itself.
    const { lang: own, texts: words } = await bank;
    lang = own;
    const last = history.at(-1);
    const avoid = new Set(last ? listFor(words, last.r.c.n, last.r.c.s) : []);
    let overlap = Infinity;
    for (let i = 0; i < 24 && overlap > 0; i++) {
      const candidate = newSeed();
      const shared = listFor(words, size, candidate).filter((w) => avoid.has(w)).length;
      if (shared < overlap) {
        overlap = shared;
        seed = candidate;
      }
    }
    list = listFor(words, size, seed);
    entries = [];
    entry = '';
    phase = 'study';
    practice = custom.changed ? custom.summary : undefined;
    const total = studyTime();
    const startAt = activeNow();
    const loop = () => {
      left = Math.max(0, total - (activeNow() - startAt));
      if (left === 0) {
        void write();
        return;
      }
      frame = requestAnimationFrame(loop);
    };
    cancelAnimationFrame(frame);
    loop();
    await tick();
    heading?.focus({ preventScroll: true });
  }

  async function write() {
    cancelAnimationFrame(frame);
    phase = 'write';
    play('part');
    await tick();
    input?.focus();
  }

  /** Ending study early asks first while much of the time is left. */
  function ready() {
    if (left <= studyTime() / 2) {
      void write();
      return;
    }
    holdClock(true);
    asking = 'start';
  }

  function answer(go: boolean) {
    const what = asking;
    asking = null;
    holdClock(false);
    if (what === 'start' && go) void write();
    else if (what === 'finish' && go) void finish();
    else input?.focus();
  }

  async function finish() {
    entries = addWords(entries, entry);
    entry = '';
    const score = scoreRecall(list, entries);
    found = score.found;
    extra = score.extra;
    const before = bestAt(size);
    const ok = practice === undefined && recallCounts(found.length);
    counted = ok;
    isBest = ok && before !== undefined && found.length > before;
    discard = undefined;
    const result: WordListResult = {
      g: 'word-list',
      c: {
        n: list.length,
        s: seed,
        ...langTag(lang),
        ...(practice !== undefined ? { cu: 1 as const } : {}),
      },
      m: { f: found.length, x: score.extra.length },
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
    phase = 'intro';
  }
</script>

{#if phase === 'intro'}
  <Setup
    icon="word-list"
    title={t('game.wordList')}
    lede={t('words.intro')}
    tips={[t('words.tip.time'), t('words.tip.spelling')]}
    tone="memory"
    back={mode === 'free'}
    startLabel={t('words.start', { count: size })}
    onstart={start}
    {custom}
  >
    {#if mode === 'free'}
      <fieldset class="ex-field">
        <legend class="label">{t('words.length')}</legend>
        <div class="ex-choices" style:--n="3">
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
                >{num(n)}{#if n === suggested}<span class="sr-only"
                    >{t('app.comma')}{t('words.suggested')}</span
                  >{/if}</span
              >
            </label>
          {/each}
        </div>
        <p class="ex-note">{t('words.suggestedNote', { count: suggested })}</p>
      </fieldset>
    {/if}
    <dl class="ex-facts">
      <div>
        <dt>{t('words.studyTime')}</dt>
        <dd>{clock(studyTime())}</dd>
      </div>
      <div data-best hidden={custom.changed}>
        <dt>{t('speed.best')}</dt>
        <dd>{best === undefined ? t('speed.none') : t('words.score', { n: best, total: size })}</dd>
      </div>
    </dl>
  </Setup>
{:else if phase === 'study'}
  <Run
    icon="word-list"
    title={t('game.wordList')}
    tone="memory"
    clock={pace === 'standard' ? clock(left + 999) : undefined}
    layout="center"
    onquit={stop}
  >
    {#snippet head()}
      <div class="ex-q">
        <h2 bind:this={heading} tabindex="-1" class="outline-none">{t('words.study')}</h2>
      </div>
    {/snippet}
    <ul class="card words" data-words>
      {#each list as word (word)}<li>{word}</li>{/each}
    </ul>
    {#snippet action()}
      <button type="button" class="btn-primary ex-action" onclick={ready}>{t('words.ready')}</button
      >
    {/snippet}
  </Run>
{:else if phase === 'write'}
  <Run
    icon="word-list"
    title={t('game.wordList')}
    tone="memory"
    count={t('check.recall.count', { count: entries.length })}
    onquit={stop}
    layout="center"
  >
    {#snippet tools()}
      <button type="button" class="ex-pause ex-finish" onclick={() => (asking = 'finish')}>
        <Icon name="check" />{t('words.finish')}
      </button>
    {/snippet}
    {#snippet head()}
      <div class="ex-q"><h2>{t('words.write')}</h2></div>
    {/snippet}
    <WordEntry id="wl-word" bind:entry bind:entries bind:input onadd={() => play('board')} />
  </Run>
{:else}
  <Result
    uncounted={counted || practice !== undefined ? undefined : t('words.invalid')}
    {practice}
    {discard}
    icon="word-list"
    title={t('game.wordList')}
    tone="memory"
    onplan={mode === 'plan' ? () => onDone?.() : undefined}
    again={{ label: t('words.again'), onclick: start }}
    change={{ label: t('nback.back'), onclick: stop }}
  >
    {#snippet figure()}
      <p class="ex-kicker">{t('words.size', { count: list.length })}</p>
      <h2 id="wl-result" bind:this={heading} tabindex="-1" class="ex-big">
        <span class="sr-only">{t('words.result')}: </span>{t('words.score', {
          n: found.length,
          total: list.length,
        })}
      </h2>
      {#if isBest}<BestChip />{/if}
    {/snippet}
    <p>{suggested > list.length ? t('words.grow', { count: suggested }) : t('words.keep')}</p>
    {#snippet review()}
      <Review
        title={t('review.words')}
        groups={[
          {
            label: t('words.missed'),
            items: missed.map((w) => ({ id: w, name: w, state: 'wrong' })),
          },
          {
            label: t('review.remembered'),
            items: found.map((w) => ({ id: w, name: w, state: 'right' })),
          },
          {
            label: t('words.extra'),
            items: extra.map((w, i) => ({ id: `x${i}`, name: w, state: 'extra' })),
          },
        ]}
      />
    {/snippet}
  </Result>
{/if}

{#if asking === 'start'}
  <Ask
    icon="word-list"
    title={t('words.start.title')}
    body={t('words.start.body')}
    safe={t('words.start.stay')}
    act={t('words.start.go')}
    onsafe={() => answer(false)}
    onact={() => answer(true)}
  />
{:else if asking === 'finish'}
  <Ask
    icon="check"
    title={t('words.finish.title', { count: written })}
    body={t('words.finish.body')}
    safe={t('words.finish.stay')}
    act={t('words.finish.go')}
    onsafe={() => answer(false)}
    onact={() => answer(true)}
  />
{/if}

<style>
  .words {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.5rem 1.5rem;
    padding: 1.25rem 1.5rem;
    font-size: 1.125rem;
  }
  @media (min-width: 40rem) {
    .words {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
</style>
