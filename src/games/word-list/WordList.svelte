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
  import BestChip from '../frame/BestChip.svelte';
  import Result from '../frame/Result.svelte';
  import Run from '../frame/Run.svelte';
  import Setup from '../frame/Setup.svelte';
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
                >{n}{#if n === suggested}<span class="sr-only">, {t('words.suggested')}</span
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
        <dd>{formatClock(studyMs(size, pace))}</dd>
      </div>
      <div data-best>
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
    clock={pace === 'standard' ? formatClock(left + 999) : undefined}
    layout="center"
    onpause={stop}
    pauseLabel={t('speed.stop')}
    pauseIcon="close"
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
      <button type="button" class="btn-primary ex-action" onclick={write}>{t('words.ready')}</button
      >
    {/snippet}
  </Run>
{:else if phase === 'write'}
  <Run
    icon="word-list"
    title={t('game.wordList')}
    tone="memory"
    count={t('check.recall.count', { count: entries.length })}
    layout="center"
  >
    {#snippet head()}
      <div class="ex-q"><h2>{t('words.write')}</h2></div>
    {/snippet}
    <form class="ex-inline" onsubmit={add}>
      <label for="wl-word" class="sr-only">{t('check.recall.word')}</label>
      <input
        id="wl-word"
        bind:this={input}
        bind:value={entry}
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        class="ex-input"
      />
      <button type="submit" class="btn-secondary">{t('check.recall.add')}</button>
    </form>
    {#if entries.length}
      <ul class="ex-wordlist">
        {#each entries as e, i (i)}<li>{e}</li>{/each}
      </ul>
    {/if}
    {#snippet action()}
      <button type="button" class="btn-primary ex-action" onclick={finish}
        >{t('check.recall.finish')}</button
      >
    {/snippet}
  </Run>
{:else}
  <Result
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
    {#if missed.length}
      <div class="missed">
        <h3 class="label">{t('words.missed')}</h3>
        <ul class="ex-wordlist">
          {#each missed as w (w)}<li>{w}</li>{/each}
        </ul>
      </div>
    {/if}
    <p>{suggested > list.length ? t('words.grow', { count: suggested }) : t('words.keep')}</p>
  </Result>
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
  .missed {
    display: grid;
    gap: 0.5rem;
  }
</style>
