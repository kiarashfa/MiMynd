<script lang="ts">
  import { onMount, tick } from 'svelte';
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
  import type { Pace } from '../../engine/math/scoring.ts';
  import { newSeed } from '../../engine/rng.ts';
  import { useT } from '../../i18n/index.ts';

  interface Props {
    /** Back to new (generated) people. */
    onLeave: () => void;
  }
  let { onLeave }: Props = $props();

  const t = useT();
  const PEOPLE = people.people as Person[];
  const PHOTO = 'https://image.tmdb.org/t/p/w185';
  const LOAD_TIMEOUT = 8000;
  /** Recent rounds whose people a new round avoids. */
  const AVOID_ROUNDS = 3;
  const base = import.meta.env.BASE_URL;

  type Phase = 'intro' | 'loading' | 'quiz' | 'feedback' | 'done';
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

  const famous = $derived(history.filter((h) => h.r.c.m === 'recall'));
  const suggested = $derived(
    suggestedTier(famous.map((h) => ({ tier: h.r.c.tr ?? 1, found: h.r.m.f, size: h.r.c.n }))),
  );
  const asked = $derived(round?.people[index]);

  onMount(() => {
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

  async function start() {
    seed = newSeed();
    tier = suggested;
    const avoid = new Set(famous.slice(-AVOID_ROUNDS).flatMap((h) => h.r.c.p ?? []));
    round = buildFamousRound(PEOPLE, tier, ROUND_SIZE, seed, avoid);
    index = 0;
    found = foundTyped = unknown = 0;
    noConnection = false;
    phase = 'loading';
    if (!(await preload(round.people.map((p) => `${PHOTO}${p.path}`)))) {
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
    heading?.focus();
  }

  async function answer(result: 'right' | 'wrong' | 'unknown', byTyping = false) {
    if (!asked || phase !== 'quiz') return;
    outcome = result;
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
    if (asked) void answer(name === asked.name ? 'right' : 'wrong');
  }

  function submitTyped(event: SubmitEvent) {
    event.preventDefault();
    if (asked && typed.trim()) void answer(typedName(asked.name, typed) ? 'right' : 'wrong', true);
  }

  async function next() {
    if (!round) return;
    if (index + 1 < round.people.length) {
      index += 1;
      await ask();
      return;
    }
    const before = famous.filter((h) => h.r.ok && (h.r.c.tr ?? 1) === tier && h.r.pace === pace);
    isBest = before.length > 0 && found > Math.max(...before.map((h) => h.r.m.f));
    const result: NameFaceResult = {
      g: 'name-face',
      c: {
        n: round.people.length,
        s: seed,
        m: 'recall',
        tr: tier,
        p: round.people.map((p) => p.id),
      },
      m: { f: found, ty: foundTyped, u: unknown },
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

  async function typeInstead() {
    typing = true;
    await tick();
    input?.focus();
  }

  function onKey(event: KeyboardEvent) {
    if (phase !== 'quiz' || typing || event.altKey || event.ctrlKey || event.metaKey) return;
    const n = Number(event.key);
    const choices = round?.choices[index];
    if (choices && n >= 1 && n <= choices.length) {
      event.preventDefault();
      pick(choices[n - 1] as string);
    }
  }
</script>

<svelte:window onkeydown={onKey} />

{#snippet credit()}
  <div class="card flex items-center gap-3 px-5 py-4 text-sm text-muted">
    <img src="{base}images/tmdb.svg" alt="TMDB" width="273" height="36" class="tmdb-logo" />
    <p>{t('tmdb.notice')}</p>
  </div>
{/snippet}

<div class="mx-auto w-full max-w-xl">
  <p class="sr-only" aria-live="polite">{announce}</p>

  {#if phase === 'intro'}
    <section aria-labelledby="ff-intro" class="space-y-6">
      <h2 id="ff-intro" class="sr-only">{t('nf.kind.famous')}</h2>
      <fieldset>
        <legend class="mb-2 text-sm font-bold text-muted">{t('nf.kind')}</legend>
        <div class="grid grid-cols-2 gap-2">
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
      <p class="text-lg text-muted">{t('nf.famous.intro')}</p>
      <ul class="card space-y-2 px-5 py-4 text-[0.9375rem]">
        <li>{t('nf.famous.tip.tongue')}</li>
        <li>{t('nf.famous.tip.unknown')}</li>
      </ul>
      {#if noConnection}
        <p class="card px-5 py-4" role="status">{t('nf.famous.offline')}</p>
      {/if}
      <dl class="card divide-y divide-line px-5">
        <div class="flex justify-between gap-4 py-3">
          <dt class="text-muted">{t('nback.level')}</dt>
          <dd class="font-bold">{t('nf.famous.tier', { n: suggested })}</dd>
        </div>
      </dl>
      <button type="button" class="btn-primary w-full text-lg" onclick={start}
        >{t('nf.famous.start')}</button
      >
      {@render credit()}
    </section>
  {:else if phase === 'loading'}
    <section class="grid min-h-[16rem] place-items-center text-center" aria-live="polite">
      <p class="text-lg text-muted">{t('pics.loading')}</p>
    </section>
  {:else if (phase === 'quiz' || phase === 'feedback') && round && asked}
    <section aria-labelledby="ff-quiz">
      <div class="flex items-baseline gap-3">
        <span class="font-bold text-muted tabular-nums"
          >{t('nf.quizStep', { n: index + 1, total: round.people.length })}</span
        >
        <button
          type="button"
          class="ms-auto min-h-12 rounded-[0.875rem] bg-surface-2 px-4 font-bold"
          onclick={() => (phase = 'intro')}>{t('speed.stop')}</button
        >
      </div>
      <h2
        id="ff-quiz"
        bind:this={heading}
        tabindex="-1"
        class="mt-5 text-2xl font-extrabold outline-none"
      >
        {t('nf.who')}
      </h2>
      {#key index}
        <div class="card mt-4 px-5 py-5 text-center">
          <img
            src="{PHOTO}{asked.path}"
            alt={t('nf.famous.photo')}
            class="photo"
            data-person={asked.id}
          />
        </div>
      {/key}
      {#if phase === 'feedback'}
        <p
          class={[
            'mt-5 text-center text-xl font-bold',
            outcome === 'right' ? 'text-accent' : 'text-memory',
          ]}
          data-feedback
        >
          {outcome === 'right'
            ? t('nf.right', { name: asked.name })
            : t('nf.wrong', { name: asked.name })}
        </p>
        <button
          type="button"
          bind:this={nextButton}
          class="btn-primary mt-4 w-full text-lg"
          onclick={next}
          >{index + 1 < round.people.length ? t('nf.nextFace') : t('nf.finish')}</button
        >
      {:else if typing}
        <form class="mt-5 flex gap-2" onsubmit={submitTyped}>
          <label for="ff-name" class="sr-only">{t('nf.typeLabel')}</label>
          <input
            id="ff-name"
            bind:this={input}
            bind:value={typed}
            autocomplete="off"
            autocapitalize="words"
            spellcheck="false"
            class="min-h-12 flex-1 rounded-[1.125rem] border border-line bg-surface px-4 text-lg"
          />
          <button type="submit" class="min-h-12 rounded-[1.125rem] bg-surface-2 px-5 font-bold"
            >{t('nf.check')}</button
          >
        </form>
      {:else}
        <div class="mt-5 grid grid-cols-2 gap-2" role="group" aria-label={t('nf.choices')}>
          {#each round.choices[index] ?? [] as name, i (name)}
            <button type="button" class="pick" onclick={() => pick(name)}>
              <span class="sr-only">{i + 1}. </span>{name}
            </button>
          {/each}
          <button type="button" class="pick type col-span-2" onclick={typeInstead}
            >{t('nf.type')}</button
          >
          <button type="button" class="pick type col-span-2" onclick={() => answer('unknown')}
            >{t('nf.famous.unknown')}</button
          >
        </div>
      {/if}
    </section>
  {:else if phase === 'done' && round}
    <section aria-labelledby="ff-result" class="space-y-5">
      <div class="card px-6 py-7 text-center">
        <p class="font-bold text-muted">{t('nf.famous.tier', { n: tier })}</p>
        <h2
          id="ff-result"
          bind:this={heading}
          tabindex="-1"
          class="mt-1 text-[3.5rem] leading-none font-extrabold tabular-nums outline-none"
        >
          <span class="sr-only">{t('nf.result')}: </span>{t('words.score', {
            n: found,
            total: round.people.length,
          })}
        </h2>
        {#if unknown}
          <p class="mt-3 text-muted">{t('nf.famous.unknownCount', { count: unknown })}</p>
        {/if}
        {#if isBest}
          <p
            class="mt-4 inline-flex items-center gap-2 rounded-[0.875rem] bg-tint-memory px-4 py-2 font-bold text-memory"
          >
            {t('speed.newBest')}
          </p>
        {/if}
      </div>
      <p>
        {suggested > tier ? t('nf.famous.grow', { n: suggested }) : t('nf.famous.keep')}
      </p>
      <div class="flex flex-col gap-3 sm:flex-row">
        <button type="button" class="btn-primary flex-1" onclick={start}
          >{t('nf.famous.again')}</button
        >
        <button
          type="button"
          class="min-h-12 flex-1 rounded-[1.125rem] bg-surface-2 px-6 font-bold"
          onclick={() => (phase = 'intro')}>{t('nback.back')}</button
        >
      </div>
      {@render credit()}
    </section>
  {/if}
</div>

<style>
  .photo {
    display: block;
    width: min(100%, 11.5rem);
    aspect-ratio: 2 / 3;
    margin-inline: auto;
    border-radius: 1rem;
    background: var(--surface-2);
  }
  .pick {
    min-height: 3.5rem;
    border-radius: 1rem;
    background: var(--surface-2);
    font-size: 1.0625rem;
    font-weight: 800;
    touch-action: manipulation;
  }
  .pick.type {
    background: transparent;
    box-shadow: inset 0 0 0 1px var(--line);
    color: var(--muted);
    font-size: 1rem;
    font-weight: 700;
  }
</style>
