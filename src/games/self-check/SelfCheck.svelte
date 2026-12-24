<script lang="ts">
  import Icon from '../../components/Icon.svelte';
  import { discardable, type Discard } from '../../data/discard.ts';
  import Ask from '../frame/Ask.svelte';
  import LockedButton from '../frame/LockedButton.svelte';
  import WordEntry from '../frame/WordEntry.svelte';
  import { activeNow, holdClock } from '../../lib/active-clock.ts';
  import { onMount, tick } from 'svelte';
  import { loadWords } from '../../content/bank.ts';
  import { langOf, langTag } from '../../data/language.ts';
  import { requestPersistence } from '../../data/persist.ts';
  import {
    listActivity,
    recordSelfCheck,
    type SelfCheckPayload,
    type Stored,
  } from '../../data/sessions.ts';
  import { STROOP_MIN_MS_PER_ITEM, stroopCounts } from '../../engine/counts.ts';
  import { addWords, pickWords, scoreRecall } from '../../engine/recall.ts';
  import { newSeed } from '../../engine/rng.ts';
  import { STROOP_INK, stroopList, type StroopItem } from '../../engine/stroop.ts';
  import Result from '../frame/Result.svelte';
  import Run from '../frame/Run.svelte';
  import Setup from '../frame/Setup.svelte';
  import { clock, formatLocale, type MessageKey, num, pageHref, useT } from '../../i18n/index.ts';

  const t = useT();
  const RECALL_WORDS = 30;
  const STUDY_MS = 120_000;
  const STROOP_ITEMS = 24;
  /** Counting to 120 aloud in less time than this is not a real count. */
  const MIN_COUNT_MS = 10_000;
  const decimal = new Intl.NumberFormat(formatLocale(), {
    maximumFractionDigits: 1,
  });
  const home = pageHref('');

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
  let asking = $state(false);
  let discard = $state.raw<Discard | undefined>();
  const written = $derived(addWords(entries, entry).length);
  // Parts already done are kept when the check is left.
  const anyDone = $derived(
    result.c !== undefined || result.sm !== undefined || result.sx !== undefined,
  );
  let frame = 0;

  const last = $derived(earlier.at(-1)?.p);

  const bank = loadWords();
  /** Earlier checks in the same language: only those can be compared. */
  async function listEarlier() {
    const [{ checks }, { lang }] = await Promise.all([listActivity(), bank]);
    earlier = checks.filter((c) => langOf(c.p) === lang);
  }

  onMount(() => {
    void listEarlier();
    return () => cancelAnimationFrame(frame);
  });

  async function go(next: Step) {
    cancelAnimationFrame(frame);
    step = next;
    if (next.endsWith('-run') || next === 'recall-study') {
      startAt = activeNow();
      const loop = () => {
        elapsed = activeNow() - startAt;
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
    heading?.focus({ preventScroll: true });
  }

  // Focus mode during the tasks: the page chrome hides (see global.css).
  $effect(() => {
    if (step !== 'intro' && step !== 'done') document.body.dataset['focus'] = '';
    else delete document.body.dataset['focus'];
    return () => {
      delete document.body.dataset['focus'];
    };
  });

  async function begin() {
    const { lang, texts: words } = await bank;
    const seed = newSeed();
    matching = stroopList('matching', STROOP_ITEMS, seed);
    mixed = stroopList('mixed', STROOP_ITEMS, seed);
    const avoid = earlier.at(-1)?.p.rl ?? [];
    list = pickWords(words, RECALL_WORDS, seed, avoid);
    result = langTag(lang);
    entries = [];
    void go('count-ready');
  }

  function lap(): number {
    return Math.round(activeNow() - startAt);
  }

  function countDone() {
    const ms = lap();
    if (ms >= MIN_COUNT_MS) result.c = ms;
    void go('stroop-m-ready');
  }

  function stroopDone(kind: 'm' | 'x') {
    const ms = lap();
    if (stroopCounts(ms, STROOP_ITEMS)) result[kind === 'm' ? 'sm' : 'sx'] = ms;
    void go(kind === 'm' ? 'stroop-x-ready' : 'recall-study');
  }

  /** Saves whatever was done. */
  async function save() {
    if (result.c === undefined && result.sm === undefined && result.r === undefined) return;
    try {
      // A plain copy: IndexedDB cannot store the reactive proxy.
      const event = await recordSelfCheck($state.snapshot(result));
      discard = discardable(event, () => {});
      void requestPersistence();
    } catch {
      // The results still show; they are only not saved.
    }
  }

  /** Ending study early asks first while much of the time is left. */
  let early = $state(false);
  function ready() {
    if (left <= STUDY_MS / 2) {
      void go('recall-write');
      return;
    }
    holdClock(true);
    early = true;
  }
  function answerEarly(write: boolean) {
    early = false;
    holdClock(false);
    if (write) void go('recall-write');
  }

  async function leave() {
    cancelAnimationFrame(frame);
    step = 'intro';
    entries = [];
    entry = '';
    await save();
    result = {};
    await listEarlier();
  }

  async function finish(skipRecall = false) {
    cancelAnimationFrame(frame);
    // Nothing written is a skipped part, not a score of zero.
    if (!skipRecall && (entries.length || entry.trim())) {
      found = scoreRecall(list, entries).found.length;
      result.r = found;
      result.rl = list;
    }
    discard = undefined;
    step = 'done';
    await save();
    await tick();
    heading?.focus({ preventScroll: true });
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

{#snippet title(key: MessageKey)}
  <div class="ex-q">
    <h2 bind:this={heading} tabindex="-1" class="outline-none">{t(key)}</h2>
  </div>
{/snippet}

{#snippet stroopCard(items: StroopItem[])}
  <ol class="stroop" aria-label={t('check.stroop.list')}>
    {#each items as item, i (i)}
      <li style:color={STROOP_INK[item.ink]}>
        {t(`color.${item.word}` as MessageKey)}
      </li>
    {/each}
  </ol>
{/snippet}

{#if step === 'intro'}
  <Setup
    icon="self-check"
    title={t('check.title')}
    lede={t('check.intro')}
    startLabel={t('check.start')}
    onstart={begin}
  >
    <ol class="ex-parts">
      <li><span>{num(1)}</span>{t('check.count.name')}</li>
      <li><span>{num(2)}</span>{t('check.stroop.name')}</li>
      <li><span>{num(3)}</span>{t('check.recall.name')}</li>
    </ol>
    <p class="ex-note">{t('check.private')}</p>
  </Setup>
{:else if step === 'count-ready' || step === 'count-run'}
  <Run
    icon="self-check"
    title={t('check.title')}
    label={t('check.part', { n: 1, total: 3 })}
    clock={step === 'count-run' ? clock(elapsed) : undefined}
    layout="center"
    silent
    onquit={leave}
    quitBody={anyDone ? t('check.quitBody') : undefined}
  >
    {#snippet head()}{@render title('check.count.name')}{/snippet}
    <p class="ex-text">{t('check.count.how')}</p>
    {#snippet action()}
      {#if step === 'count-ready'}
        <button type="button" class="btn-primary ex-action" onclick={() => go('count-run')}
          >{t('check.go')}</button
        >
        <button type="button" class="text-link min-h-12" onclick={() => go('stroop-m-ready')}
          >{t('check.skip')}</button
        >
      {:else}
        <LockedButton
          open={elapsed >= MIN_COUNT_MS}
          label={t('check.done')}
          why={t('check.count.locked')}
          onclick={countDone}
        />
      {/if}
    {/snippet}
  </Run>
{:else if step.startsWith('stroop')}
  <Run
    icon="self-check"
    title={t('check.title')}
    label={t('check.part', { n: 2, total: 3 })}
    layout="center"
    silent
    onquit={leave}
    quitBody={anyDone ? t('check.quitBody') : undefined}
  >
    {#snippet head()}{@render title('check.stroop.name')}{/snippet}
    {#if step === 'stroop-m-ready'}
      <p class="ex-text">{t('check.stroop.how')}</p>
      <p class="ex-text">{t('check.stroop.first')}</p>
    {:else if step === 'stroop-m-run'}
      {@render stroopCard(matching)}
    {:else if step === 'stroop-x-ready'}
      <p class="ex-text">{t('check.stroop.second')}</p>
    {:else}
      {@render stroopCard(mixed)}
    {/if}
    {#snippet action()}
      {#if step === 'stroop-m-ready'}
        <button type="button" class="btn-primary ex-action" onclick={() => go('stroop-m-run')}
          >{t('check.go')}</button
        >
        <button type="button" class="text-link min-h-12" onclick={() => go('recall-study')}
          >{t('check.skip')}</button
        >
      {:else if step === 'stroop-m-run'}
        <LockedButton
          open={elapsed >= STROOP_ITEMS * STROOP_MIN_MS_PER_ITEM}
          label={t('check.done')}
          why={t('check.stroop.locked')}
          onclick={() => stroopDone('m')}
        />
      {:else if step === 'stroop-x-ready'}
        <button type="button" class="btn-primary ex-action" onclick={() => go('stroop-x-run')}
          >{t('check.go')}</button
        >
      {:else}
        <LockedButton
          open={elapsed >= STROOP_ITEMS * STROOP_MIN_MS_PER_ITEM}
          label={t('check.done')}
          why={t('check.stroop.locked')}
          onclick={() => stroopDone('x')}
        />
      {/if}
    {/snippet}
  </Run>
{:else if step === 'recall-study'}
  <Run
    icon="self-check"
    title={t('check.title')}
    tone="memory"
    label={t('check.part', { n: 3, total: 3 })}
    clock={clock(left + 999)}
    layout="center"
    silent
    onquit={leave}
    quitBody={anyDone ? t('check.quitBody') : undefined}
  >
    {#snippet head()}{@render title('check.recall.name')}{/snippet}
    <p class="ex-text">{t('check.recall.study')}</p>
    <ul class="card words">
      {#each list as word (word)}<li>{word}</li>{/each}
    </ul>
    {#snippet action()}
      <button type="button" class="btn-primary ex-action" onclick={ready}
        >{t('check.recall.ready')}</button
      >
      <button type="button" class="text-link min-h-12" onclick={() => finish(true)}
        >{t('check.skip')}</button
      >
    {/snippet}
  </Run>
{:else if step === 'recall-write'}
  <Run
    icon="self-check"
    title={t('check.title')}
    tone="memory"
    label={t('check.part', { n: 3, total: 3 })}
    count={t('check.recall.count', { count: entries.length })}
    layout="center"
    silent
    onquit={leave}
    quitBody={anyDone ? t('check.quitBody') : undefined}
  >
    {#snippet tools()}
      <button type="button" class="ex-pause ex-finish" onclick={() => (asking = true)}>
        <Icon name="check" />{t('words.finish')}
      </button>
    {/snippet}
    {#snippet head()}{@render title('check.recall.name')}{/snippet}
    <p class="ex-text">{t('check.recall.write')}</p>
    <WordEntry id="sc-word" bind:entry bind:entries />
  </Run>
{:else if step === 'done'}
  <Result
    icon="self-check"
    title={t('check.title')}
    link={{ label: t('check.finish'), href: home }}
    {discard}
  >
    {#snippet figure()}
      <h2 bind:this={heading} tabindex="-1" class="ex-kicker outline-none">{t('check.result')}</h2>
      <dl class="sc-results">
        <div>
          <dt>{t('check.count.name')}</dt>
          <dd>
            {#if result.c !== undefined}
              <span class="sc-big">{clock(result.c)}</span>
              <span class="ex-small">{timeChange(result.c, last?.c)}</span>
            {:else}<span class="ex-small">{t('check.skipped')}</span>{/if}
          </dd>
        </div>
        <div>
          <dt>{t('check.stroop.name')}</dt>
          <dd>
            {#if result.sm !== undefined && result.sx !== undefined}
              <span class="sc-big">{clock(result.sx)}</span>
              <span class="ex-small">
                {t(
                  Math.abs(result.sx - result.sm) < 500 ? 'check.stroop.level' : 'check.stroop.gap',
                  {
                    seconds: decimal.format(Math.max(0, result.sx - result.sm) / 1000),
                  },
                )}
                {timeChange(result.sx, last?.sx)}
              </span>
            {:else}<span class="ex-small">{t('check.skipped')}</span>{/if}
          </dd>
        </div>
        <div>
          <dt>{t('check.recall.name')}</dt>
          <dd>
            {#if result.r !== undefined}
              <span class="sc-big"
                >{t('check.recall.score', { n: result.r, total: RECALL_WORDS })}</span
              >
              <span class="ex-small">{countChange(result.r, last?.r)}</span>
            {:else}<span class="ex-small">{t('check.skipped')}</span>{/if}
          </dd>
        </div>
      </dl>
    {/snippet}
    <p>{last ? t('check.trend') : t('check.first')}</p>
    <p class="ex-small">{t('check.doctor')}</p>
  </Result>
{/if}

{#if asking}
  <Ask
    icon="check"
    title={t('words.finish.title', { count: written })}
    body={t('words.finish.body')}
    safe={t('words.finish.stay')}
    act={t('words.finish.go')}
    onsafe={() => (asking = false)}
    onact={() => {
      asking = false;
      void finish();
    }}
  />
{/if}

{#if early}
  <Ask
    icon="word-list"
    title={t('words.start.title')}
    body={t('words.start.body')}
    safe={t('words.start.stay')}
    act={t('words.start.go')}
    onsafe={() => answerEarly(false)}
    onact={() => answerEarly(true)}
  />
{/if}

<style>
  .sc-results {
    margin-top: 0.75rem;
    text-align: start;
  }
  .sc-results > div {
    padding: 0.875rem 0;
    border-top: 1px solid var(--line);
  }
  .sc-results dt {
    color: var(--muted);
  }
  .sc-results dd {
    display: grid;
    margin-top: 0.125rem;
  }
  .sc-big {
    font-size: 1.5rem;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }
  .stroop {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.75rem 1rem;
    padding: 1.5rem 1.25rem;
    border-radius: 1.5rem;
    background: white;
  }
  @media (min-width: 40rem) {
    .stroop {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }
  .stroop li {
    text-align: center;
    font-size: 1.5rem;
    font-weight: 800;
    letter-spacing: 0.025em;
    text-transform: uppercase;
  }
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
