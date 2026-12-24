<script lang="ts">
  import { play } from '../../lib/sound/play.ts';
  import { untilAnswered } from '../../lib/active-clock.ts';
  import { createCustom } from '../frame/custom.svelte.ts';
  import Review from '../frame/Review.svelte';
  import { discardable, type Discard } from '../../data/discard.ts';
  import { onMount, tick } from 'svelte';
  import { loadPeople } from '../../content/bank.ts';
  import { langOf, langTag } from '../../data/language.ts';
  import type { Locale } from '../../i18n/config.ts';
  import people from '../../content/people/tmdb.json';
  import { requestPersistence } from '../../data/persist.ts';
  import {
    listResults,
    recordResult,
    type NameFaceResult,
    type StoredResult,
  } from '../../data/results.ts';
  import { readSettings } from '../../data/settings.ts';
  import {
    buildFamousRound,
    ROUND_SIZE,
    suggestedTier,
    typedName,
    type FamousRound,
    type Person,
    type Tier,
  } from '../../engine/famous.ts';
  import { recallCounts } from '../../engine/counts.ts';
  import type { Pace } from '../../engine/math/scoring.ts';
  import { newSeed } from '../../engine/rng.ts';
  import BestChip from '../frame/BestChip.svelte';
  import Result from '../frame/Result.svelte';
  import Quit from '../frame/Quit.svelte';
  import Run from '../frame/Run.svelte';
  import Setup from '../frame/Setup.svelte';
  import { latinDigits, num, useT } from '../../i18n/index.ts';

  interface Props {
    /** Back to new (generated) people. */
    onLeave: () => void;
  }
  let { onLeave }: Props = $props();

  const t = useT();
  /** The actors everyone gets, and those the language of the page adds. */
  const COMMON = people.people as Person[];
  const bank = loadPeople();
  let lang = $state<Locale>('en');
  let own = $state.raw<Person[]>([]);
  let common = $state.raw<Person[]>(COMMON);
  const GROUPS = ['both', 'own', 'common'] as const;
  let group = $state<(typeof GROUPS)[number]>('both');
  const everyone = $derived(
    group === 'own' ? own : group === 'common' ? common : [...common, ...own],
  );
  const PHOTO = 'https://image.tmdb.org/t/p/w185';
  const LOAD_TIMEOUT = 8000;
  /** Recent rounds whose people a new round avoids. */
  const AVOID_ROUNDS = 3;
  const base = import.meta.env.BASE_URL;

  type Phase = 'intro' | 'loading' | 'quiz' | 'feedback' | 'done';
  let discard = $state.raw<Discard | undefined>();
  /** Set while a practice round runs: the hand-set choices in words. */
  let practice = $state<string | undefined>();

  const ERAS = ['classic', 'modern', 'recent'] as const;
  const custom = createCustom(
    () => false,
    () => [
      {
        key: 'tier',
        label: t('opt.fame'),
        auto: suggested,
        choices: [1, 2, 3].map((n) => ({ value: n, label: num(n) })),
        say: (v) => t('opt.fame.say', { n: String(v) }),
      },
      {
        key: 'era',
        label: t('opt.era'),
        auto: 'any',
        choices: [
          { value: 'any', label: t('opt.any') },
          ...ERAS.map((era) => ({ value: era, label: t(`opt.era.${era}`) })),
        ],
        say: (v) => t(`opt.era.${v as (typeof ERAS)[number]}`),
      },
    ],
  );
  let counted = $state(true);
  let phase = $state<Phase>('intro');
  let pace = $state<Pace>('standard');
  let history = $state<StoredResult<NameFaceResult>[]>([]);
  let round = $state<FamousRound | null>(null);
  let tier = $state<Tier>(1);
  let index = $state(0);
  let typing = $state(false);
  let typed = $state('');
  let outcome = $state<'right' | 'wrong' | 'unknown'>('right');
  let found = $state(0);
  let foundTyped = $state(0);
  let unknown = $state(0);
  let isBest = $state(false);
  let noConnection = $state(false);
  let announce = $state('');
  let seed = '';
  let heading: HTMLElement | undefined = $state();
  let nextButton: HTMLButtonElement | undefined = $state();
  let input: HTMLInputElement | undefined = $state();

  const famous = $derived(history.filter((h) => h.r.c.m === 'recall' && langOf(h.r.c) === lang));
  const suggested = $derived(
    suggestedTier(
      famous
        .filter((h) => h.r.ok)
        // People the player did not know are left out of the score.
        .map((h) => ({ tier: h.r.c.tr ?? 1, found: h.r.m.f, size: h.r.c.n - (h.r.m.u ?? 0) })),
    ),
  );
  const asked = $derived(round?.people[index]);

  onMount(() => {
    void bank.then((b) => {
      lang = b.lang;
      common = COMMON.map((p) => ({ ...p, name: b.texts.names[p.id] ?? p.name }));
      own = b.texts.people.map((p) => ({ ...p, own: true }));
    });
    void listResults('name-face').then((r) => (history = r));
    void readSettings().then((s) => (pace = s.pace));
  });

  $effect(() => {
    const on = phase === 'loading' || phase === 'quiz' || phase === 'feedback';
    if (on) document.body.dataset['focus'] = '';
    else delete document.body.dataset['focus'];
    return () => {
      delete document.body.dataset['focus'];
    };
  });

  function preload(urls: string[]): Promise<boolean> {
    return new Promise((resolve) => {
      let pending = urls.length;
      let done = false;
      const finish = (ok: boolean) => {
        if (!done) {
          done = true;
          resolve(ok);
        }
      };
      const timer = setTimeout(() => finish(false), LOAD_TIMEOUT);
      for (const url of urls) {
        const img = new Image();
        img.onload = () => {
          pending -= 1;
          if (pending === 0) {
            clearTimeout(timer);
            finish(true);
          }
        };
        img.onerror = () => {
          clearTimeout(timer);
          finish(false);
        };
        img.src = url;
      }
    });
  }

  /** Counts the starts: a round that was left while it loaded must not begin. */
  let starts = 0;

  async function start() {
    const mine = ++starts;
    await bank;
    seed = newSeed();
    practice = custom.changed ? custom.summary : undefined;
    tier = (custom.value<number>('tier') as Tier | undefined) ?? suggested;
    const era = custom.value<string>('era') as Person['era'] | undefined;
    const avoid = new Set(famous.slice(-AVOID_ROUNDS).flatMap((h) => h.r.c.p ?? []));
    round = buildFamousRound(everyone, tier, ROUND_SIZE, seed, avoid, era);
    index = 0;
    found = foundTyped = unknown = 0;
    said = {};
    noConnection = false;
    phase = 'loading';
    const loaded = await preload(round.people.map((p) => `${PHOTO}${p.path}`));
    await untilAnswered();
    if (mine !== starts || phase !== 'loading') return;
    if (!loaded) {
      noConnection = true;
      phase = 'intro';
      return;
    }
    await ask();
  }

  async function ask() {
    typing = false;
    typed = '';
    phase = 'quiz';
    await tick();
    heading?.focus({ preventScroll: true });
  }

  /** What was answered for each person, for the summary (not saved). */
  let said = $state<Record<number, { name: string; result: 'right' | 'wrong' | 'unknown' }>>({});

  async function answer(result: 'right' | 'wrong' | 'unknown', byTyping = false, name = '') {
    if (!asked || phase !== 'quiz') return;
    outcome = result;
    play(result === 'unknown' ? 'board' : result);
    said[index] = { name, result };
    if (result === 'right') {
      found += 1;
      if (byTyping) foundTyped += 1;
    }
    if (result === 'unknown') unknown += 1;
    announce =
      result === 'right'
        ? t('nf.right', { name: asked.name })
        : t('nf.wrong', { name: asked.name });
    phase = 'feedback';
    await tick();
    nextButton?.focus();
  }

  function pick(name: string) {
    if (asked) void answer(name === asked.name ? 'right' : 'wrong', false, name);
  }

  function submitTyped(event: SubmitEvent) {
    event.preventDefault();
    if (asked && typed.trim())
      void answer(typedName(asked.name, typed) ? 'right' : 'wrong', true, typed.trim());
  }

  async function next() {
    if (!round) return;
    if (index + 1 < round.people.length) {
      index += 1;
      await ask();
      return;
    }
    const before = famous.filter((h) => h.r.ok && (h.r.c.tr ?? 1) === tier && h.r.pace === pace);
    const ok = practice === undefined && recallCounts(found);
    counted = ok;
    isBest = ok && before.length > 0 && found > Math.max(...before.map((h) => h.r.m.f));
    discard = undefined;
    const result: NameFaceResult = {
      g: 'name-face',
      c: {
        n: round.people.length,
        s: seed,
        m: 'recall',
        tr: tier,
        p: round.people.map((p) => p.id),
        ...langTag(lang),
        ...(practice !== undefined ? { cu: 1 as const } : {}),
      },
      m: { f: found, ty: foundTyped, u: unknown },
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

  async function typeInstead() {
    typing = true;
    await tick();
    input?.focus();
  }

  function onKey(event: KeyboardEvent) {
    if (phase !== 'quiz' || typing || event.altKey || event.ctrlKey || event.metaKey) return;
    const n = Number(latinDigits(event.key));
    const choices = round?.choices[index];
    if (choices && n >= 1 && n <= choices.length) {
      event.preventDefault();
      pick(choices[n - 1] as string);
    }
  }
</script>

<svelte:window onkeydown={onKey} />

{#snippet credit()}
  <div class="tmdb-row">
    <img src="{base}images/tmdb.svg" alt="TMDB" width="273" height="36" class="tmdb-logo" />
    <p>{t('tmdb.notice')}</p>
  </div>
{/snippet}

<div class="sr-only" aria-live="polite">{announce}</div>

{#if phase === 'intro'}
  <Setup
    icon="name-face"
    title={t('game.nameFace')}
    lede={t('nf.famous.intro')}
    tips={[t('nf.famous.tip.tongue'), t('nf.famous.tip.unknown')]}
    tone="memory"
    startLabel={t('nf.famous.start')}
    onstart={start}
    {custom}
  >
    <fieldset class="ex-field">
      <legend class="label">{t('nf.kind')}</legend>
      <div class="ex-choices" style:--n="2">
        <label class="choice">
          <input type="radio" name="ff-kind" class="sr-only" onchange={onLeave} />
          <span>{t('nf.kind.learn')}</span>
        </label>
        <label class="choice">
          <input type="radio" name="ff-kind" class="sr-only" checked />
          <span>{t('nf.kind.famous')}</span>
        </label>
      </div>
    </fieldset>
    {#if own.length}
      <fieldset class="ex-field">
        <legend class="label">{t('nf.famous.group')}</legend>
        <div class="ex-choices" style:--n="3">
          {#each GROUPS as g (g)}
            <label class="choice">
              <input type="radio" name="ff-group" value={g} bind:group class="sr-only" />
              <span>{t(`nf.famous.group.${g}`)}</span>
            </label>
          {/each}
        </div>
      </fieldset>
    {/if}
    {#if noConnection}
      <p class="ex-note" role="status">{t('nf.famous.offline')}</p>
    {/if}
    <dl class="ex-facts">
      <div>
        <dt>{t('nback.level')}</dt>
        <dd>{t('nf.famous.tier', { n: suggested })}</dd>
      </div>
    </dl>
    {@render credit()}
  </Setup>
{:else if phase === 'loading'}
  <section class="ex-loading" aria-live="polite">
    <Quit onleave={() => (phase = 'intro')} corner />
    <p>{t('pics.loading')}</p>
  </section>
{:else if (phase === 'quiz' || phase === 'feedback') && round && asked}
  {@const r = round}
  <Run
    icon="name-face"
    title={t('game.nameFace')}
    tone="memory"
    count={t('nf.quizStep', { n: index + 1, total: r.people.length })}
    progress={index / r.people.length}
    onquit={() => (phase = 'intro')}
  >
    {#snippet head()}
      <div class="ex-q">
        <h2 id="ff-quiz" bind:this={heading} tabindex="-1" class="outline-none">
          {t('nf.who')}
        </h2>
      </div>
    {/snippet}
    {#key index}
      <div class="card ex-facecard">
        <img
          src="{PHOTO}{asked.path}"
          alt={t('nf.famous.photo')}
          class="photo"
          data-person={asked.id}
        />
      </div>
    {/key}
    {#if phase === 'feedback'}
      <p class={['ex-feedback', outcome === 'right' ? 'text-accent' : 'text-memory']} data-feedback>
        {outcome === 'right'
          ? t('nf.right', { name: asked.name })
          : t('nf.wrong', { name: asked.name })}
      </p>
      {#key index}
        <button type="button" bind:this={nextButton} class="btn-primary ex-action" onclick={next}
          >{index + 1 < r.people.length ? t('nf.nextFace') : t('nf.finish')}</button
        >
      {/key}
    {:else if typing}
      <form class="ex-inline" onsubmit={submitTyped}>
        <label for="ff-name" class="sr-only">{t('nf.typeLabel')}</label>
        <input
          id="ff-name"
          bind:this={input}
          bind:value={typed}
          autocomplete="off"
          autocapitalize="words"
          autocorrect="off"
          spellcheck="false"
          class="ex-input"
        />
        <button type="submit" class="btn-secondary">{t('nf.check')}</button>
      </form>
      <button type="button" class="ex-quiet" onclick={() => (typing = false)}>
        {t('nf.choicesAgain')}
      </button>
    {:else}
      <div class="ex-picks" role="group" aria-label={t('nf.choices')}>
        {#each r.choices[index] ?? [] as name, i (name)}
          <button type="button" class="ex-pick" onclick={() => pick(name)}>
            <span class="sr-only">{num(i + 1)}. </span>{name}
          </button>
        {/each}
        <button type="button" class="ex-pick quiet" onclick={typeInstead}>{t('nf.type')}</button>
        <button type="button" class="ex-pick quiet" onclick={() => answer('unknown')}
          >{t('nf.famous.unknown')}</button
        >
      </div>
    {/if}
  </Run>
{:else if phase === 'done' && round}
  {@const r = round}
  <Result
    uncounted={counted || practice !== undefined ? undefined : t('nf.invalid')}
    {practice}
    {discard}
    icon="name-face"
    title={t('game.nameFace')}
    tone="memory"
    again={{ label: t('nf.famous.again'), onclick: start }}
    change={{ label: t('nback.back'), onclick: () => (phase = 'intro') }}
  >
    {#snippet figure()}
      <p class="ex-kicker">{t('nf.famous.tier', { n: tier })}</p>
      <h2 id="ff-result" bind:this={heading} tabindex="-1" class="ex-big">
        <span class="sr-only">{t('nf.result')}: </span>{t('words.score', {
          n: found,
          total: r.people.length - unknown,
        })}
      </h2>
      {#if unknown}
        <p class="ex-detail">{t('nf.famous.unknownCount', { count: unknown })}</p>
      {/if}
      {#if isBest}<BestChip />{/if}
    {/snippet}
    <p>{suggested > tier ? t('nf.famous.grow', { n: suggested }) : t('nf.famous.keep')}</p>
    {@render credit()}
    {#snippet review()}
      <Review
        title={t('review.faces')}
        groups={[
          {
            items: r.people.map((person, i) => ({
              id: String(i),
              name: person.name,
              state: said[i]?.result === 'right' ? 'right' : 'wrong',
              note:
                said[i]?.result === 'right'
                  ? t('review.right')
                  : said[i]?.result === 'unknown'
                    ? t('review.unknown')
                    : t('review.said', { name: said[i]?.name ?? '' }),
            })),
          },
        ]}
      >
        {#snippet media(id)}
          <img class="thumb photo" src="{PHOTO}{r.people[Number(id)]?.path}" alt="" />
        {/snippet}
      </Review>
    {/snippet}
  </Result>
{/if}

<style>
  .photo:not(.thumb) {
    display: block;
    width: min(100%, 11.5rem);
    aspect-ratio: 2 / 3;
    margin-inline: auto;
    border-radius: 1rem;
    background: var(--surface-2);
  }
</style>
