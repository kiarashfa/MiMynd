<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { names as namePool } from '../../content/names/en.ts';
  import { requestPersistence } from '../../data/persist.ts';
  import {
    listResults,
    recordResult,
    type NameFaceResult,
    type StoredResult,
  } from '../../data/results.ts';
  import { readSettings } from '../../data/settings.ts';
  import { drawFace, FACE_VIEWBOX } from '../../engine/face-art.ts';
  import type { Face } from '../../engine/faces.ts';
  import type { Pace } from '../../engine/math/scoring.ts';
  import {
    buildRound,
    freshestSeed,
    SIZES,
    studyMs,
    suggestedSize,
    typedMatches,
    type Round,
    type SetSize,
  } from '../../engine/namefaces.ts';
  import { newSeed } from '../../engine/rng.ts';
  import { useT, type MessageKey } from '../../i18n/index.ts';
  import people from '../../content/people/tmdb.json';
  import { isFresh } from '../../engine/famous.ts';
  import FamousFaces from './FamousFaces.svelte';

  interface Props {
    /** `plan`: one round inside the daily plan, then `onDone`. `quick` uses the smallest set. */
    mode?: 'free' | 'plan';
    quick?: boolean;
    onDone?: () => void;
    /** Famous faces can be offered (the TMDB credit is in place). */
    famous?: boolean;
  }
  let { mode = 'free', quick = false, onDone, famous = false }: Props = $props();
  // Famous faces need TMDB data under six months old, and are offered outside the daily plan.
  const famousOpen = $derived(famous && mode === 'free' && isFresh(people.fetched, new Date()));
  let kind = $state<'learn' | 'famous'>('learn');

  const t = useT();

  type Phase = 'intro' | 'study' | 'switch' | 'quiz' | 'feedback' | 'done';
  let phase = $state<Phase>('intro');
  let pace = $state<Pace>('standard');
  let history = $state<StoredResult<NameFaceResult>[]>([]);
  let size = $state<SetSize>(SIZES[0]);
  let chosen = $state(false);
  let round = $state<Round | null>(null);
  let index = $state(0);
  let typing = $state(false);
  let typed = $state('');
  let lastRight = $state(false);
  let found = $state(0);
  let foundTyped = $state(0);
  let isBest = $state(false);
  let announce = $state('');
  let seed = '';
  let timer: ReturnType<typeof setTimeout> | undefined;
  let heading: HTMLElement | undefined = $state();
  let nextButton: HTMLButtonElement | undefined = $state();
  let input: HTMLInputElement | undefined = $state();

  const suggested = $derived(
    suggestedSize(history.map((h) => ({ size: h.r.c.n, found: h.r.m.f }))),
  );
  const best = $derived(bestAt(size));
  const studied = $derived(round?.pairs[index]);
  const asked = $derived(round ? round.pairs[round.order[index] as number] : undefined);

  onMount(() => {
    void listResults('name-face').then((r) => (history = r));
    void readSettings().then((s) => (pace = s.pace));
    const onVisibility = () => {
      // Study time only runs while the page is in view.
      if (phase !== 'study') return;
      clearTimeout(timer);
      if (!document.hidden) armStudy();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      clearTimeout(timer);
    };
  });

  // Until a size is picked by hand, the set follows the suggestion as it changes.
  $effect(() => {
    const next = quick ? SIZES[0] : suggested;
    if (!chosen && phase === 'intro') size = next;
  });

  $effect(() => {
    const on = phase === 'study' || phase === 'switch' || phase === 'quiz' || phase === 'feedback';
    if (on) document.body.dataset['focus'] = '';
    else delete document.body.dataset['focus'];
    return () => {
      delete document.body.dataset['focus'];
    };
  });

  function bestAt(n: number) {
    const values = history.filter((h) => h.r.ok && h.r.c.n === n && h.r.pace === pace);
    return values.length ? Math.max(...values.map((h) => h.r.m.f)) : undefined;
  }

  /** Words for what makes a face stand out, for screen readers. */
  function describe(face: Face): string {
    const parts = face.features.map((f) => t(`face.feature.${f}` as MessageKey));
    if (!face.features.some((f) => ['beanie', 'flatcap', 'headscarf', 'beret'].includes(f)))
      parts.push(
        face.style === 'bald'
          ? t('face.hair.bald')
          : t(`face.hair.${face.dye ? 'dyed' : face.hair}` as MessageKey),
      );
    return t('face.label', { details: parts.join(', ') });
  }

  function armStudy() {
    clearTimeout(timer);
    timer = setTimeout(nextStudy, studyMs(pace));
  }

  async function start() {
    // New names where possible: the seed whose names overlap least with the last few rounds.
    seed = freshestSeed(
      Array.from({ length: 12 }, () => newSeed()),
      size,
      history.map((h) => ({ seed: h.r.c.s, size: h.r.c.n })),
      namePool,
    );
    round = buildRound(seed, size, namePool);
    index = 0;
    found = foundTyped = 0;
    phase = 'study';
    armStudy();
    await tick();
    heading?.focus();
  }

  async function nextStudy() {
    if (!round || phase !== 'study') return;
    if (index + 1 < round.pairs.length) {
      index += 1;
      armStudy();
      return;
    }
    clearTimeout(timer);
    phase = 'switch';
    await tick();
    heading?.focus();
  }

  async function quiz() {
    index = 0;
    typing = false;
    typed = '';
    phase = 'quiz';
    await tick();
    heading?.focus();
  }

  async function answer(name: string, byTyping: boolean) {
    if (!asked || phase !== 'quiz') return;
    const right = byTyping ? typedMatches(asked.name, name) : name === asked.name;
    lastRight = right;
    if (right) {
      found += 1;
      if (byTyping) foundTyped += 1;
    }
    announce = right ? t('nf.right', { name: asked.name }) : t('nf.wrong', { name: asked.name });
    phase = 'feedback';
    await tick();
    nextButton?.focus();
  }

  async function nextQuestion() {
    if (!round) return;
    if (index + 1 < round.order.length) {
      index += 1;
      typing = false;
      typed = '';
      phase = 'quiz';
      await tick();
      heading?.focus();
      return;
    }
    await finish();
  }

  async function finish() {
    if (!round) return;
    const before = bestAt(round.pairs.length);
    isBest = before !== undefined && found > before;
    const result: NameFaceResult = {
      g: 'name-face',
      c: { n: round.pairs.length, s: seed, m: 'learn' },
      m: { f: found, ty: foundTyped },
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

  function submitTyped(event: SubmitEvent) {
    event.preventDefault();
    if (typed.trim()) void answer(typed, true);
  }

  function stop() {
    clearTimeout(timer);
    phase = 'intro';
  }

  function onKey(event: KeyboardEvent) {
    if (phase !== 'quiz' || typing || event.altKey || event.ctrlKey || event.metaKey) return;
    const n = Number(event.key);
    const choices = round?.choices[index];
    if (choices && n >= 1 && n <= choices.length) {
      event.preventDefault();
      void answer(choices[n - 1] as string, false);
    }
  }
</script>

<svelte:window onkeydown={onKey} />

{#snippet portrait(face: Face, key: string)}
  <svg
    viewBox={FACE_VIEWBOX}
    class="face"
    role="img"
    aria-label={describe(face)}
    data-face={face.id}
  >
    {@html drawFace(face, key)}
  </svg>
{/snippet}

{#if kind === 'famous'}
  <FamousFaces onLeave={() => (kind = 'learn')} />
{:else}
  <div class="mx-auto w-full max-w-xl">
    <p class="sr-only" aria-live="polite">{announce}</p>

    {#if phase === 'intro'}
      <section aria-labelledby="nf-intro" class="space-y-6">
        <h2 id="nf-intro" class="sr-only">{t('game.nameFace')}</h2>
        {#if famousOpen}
          <fieldset>
            <legend class="mb-2 text-sm font-bold text-muted">{t('nf.kind')}</legend>
            <div class="grid grid-cols-2 gap-2">
              <label class="choice">
                <input type="radio" name="nf-kind" class="sr-only" checked />
                <span>{t('nf.kind.learn')}</span>
              </label>
              <label class="choice">
                <input
                  type="radio"
                  name="nf-kind"
                  class="sr-only"
                  onchange={() => (kind = 'famous')}
                />
                <span>{t('nf.kind.famous')}</span>
              </label>
            </div>
          </fieldset>
        {/if}
        <p class="text-lg text-muted">{t('nf.intro')}</p>
        <ul class="card space-y-2 px-5 py-4 text-[0.9375rem]">
          <li>{t('nf.tip.hooks')}</li>
          <li>{t('nf.tip.say')}</li>
          <li>{t('nf.tip.keys')}</li>
        </ul>
        {#if mode === 'free'}
          <fieldset>
            <legend class="mb-2 text-sm font-bold text-muted">{t('nf.size')}</legend>
            <div class="grid grid-cols-4 gap-2">
              {#each SIZES as n (n)}
                <label class="choice">
                  <input
                    type="radio"
                    name="nf-size"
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
            <p class="mt-2 text-sm text-muted">{t('nf.suggestedNote', { count: suggested })}</p>
          </fieldset>
        {/if}
        <dl class="card divide-y divide-line px-5">
          <div class="flex justify-between gap-4 py-3">
            <dt class="text-muted">{t('speed.best')}</dt>
            <dd class="font-bold tabular-nums">
              {best === undefined ? t('speed.none') : t('words.score', { n: best, total: size })}
            </dd>
          </div>
        </dl>
        <button type="button" class="btn-primary w-full text-lg" onclick={start}
          >{t('nf.start', { count: size })}</button
        >
      </section>
    {:else if phase === 'study' && round && studied}
      <section aria-labelledby="nf-study">
        <div class="flex items-baseline gap-3">
          <span class="font-bold text-muted tabular-nums"
            >{t('nf.studyStep', { n: index + 1, total: round.pairs.length })}</span
          >
          <button
            type="button"
            class="ms-auto min-h-12 rounded-[0.875rem] bg-surface-2 px-4 font-bold"
            onclick={stop}>{t('speed.stop')}</button
          >
        </div>
        <div class="mt-3 h-1 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
          <div
            class="h-full rounded-full bg-memory"
            style:width="{((index + 1) / round.pairs.length) * 100}%"
          ></div>
        </div>
        <h2
          id="nf-study"
          bind:this={heading}
          tabindex="-1"
          class="mt-5 text-2xl font-extrabold outline-none"
        >
          {t('nf.study')}
        </h2>
        <p class="mt-1 text-muted">{t('nf.study.how')}</p>
        {#key index}
          <div class="card mt-4 px-5 py-5 text-center">
            {@render portrait(studied.face, 's')}
            <p class="mt-2 text-[2.125rem] font-extrabold" data-name>{studied.name}</p>
          </div>
        {/key}
        <button type="button" class="btn-primary mt-5 w-full text-lg" onclick={nextStudy}
          >{index + 1 < round.pairs.length ? t('nf.next') : t('nf.done')}</button
        >
      </section>
    {:else if phase === 'switch' && round}
      <section class="space-y-5">
        <h2 bind:this={heading} tabindex="-1" class="text-2xl font-extrabold outline-none">
          {t('nf.switch.title')}
        </h2>
        <p class="text-lg">{t('nf.switch.body', { count: round.pairs.length })}</p>
        <button type="button" class="btn-primary w-full text-lg" onclick={quiz}
          >{t('nf.switch.go')}</button
        >
      </section>
    {:else if (phase === 'quiz' || phase === 'feedback') && round && asked}
      <section aria-labelledby="nf-quiz">
        <div class="flex items-baseline gap-3">
          <span class="font-bold text-muted tabular-nums"
            >{t('nf.quizStep', { n: index + 1, total: round.order.length })}</span
          >
          <button
            type="button"
            class="ms-auto min-h-12 rounded-[0.875rem] bg-surface-2 px-4 font-bold"
            onclick={stop}>{t('speed.stop')}</button
          >
        </div>
        <div class="mt-3 h-1 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
          <div
            class="h-full rounded-full bg-memory"
            style:width="{(index / round.order.length) * 100}%"
          ></div>
        </div>
        <h2
          id="nf-quiz"
          bind:this={heading}
          tabindex="-1"
          class="mt-5 text-2xl font-extrabold outline-none"
        >
          {t('nf.who')}
        </h2>
        {#key index}
          <div class="card mt-4 px-5 py-5 text-center">{@render portrait(asked.face, 'q')}</div>
        {/key}
        {#if phase === 'feedback'}
          <p
            class={[
              'mt-5 text-center text-xl font-bold',
              lastRight ? 'text-accent' : 'text-memory',
            ]}
            data-feedback
          >
            {lastRight ? t('nf.right', { name: asked.name }) : t('nf.wrong', { name: asked.name })}
          </p>
          <button
            type="button"
            bind:this={nextButton}
            class="btn-primary mt-4 w-full text-lg"
            onclick={nextQuestion}
            >{index + 1 < round.order.length ? t('nf.nextFace') : t('nf.finish')}</button
          >
        {:else if typing}
          <form class="mt-5 flex gap-2" onsubmit={submitTyped}>
            <label for="nf-name" class="sr-only">{t('nf.typeLabel')}</label>
            <input
              id="nf-name"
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
              <button type="button" class="pick" onclick={() => answer(name, false)}>
                <span class="sr-only">{i + 1}. </span>{name}
              </button>
            {/each}
            <button type="button" class="pick type col-span-2" onclick={typeInstead}
              >{t('nf.type')}</button
            >
          </div>
        {/if}
      </section>
    {:else if phase === 'done' && round}
      <section aria-labelledby="nf-result" class="space-y-5">
        <div class="card px-6 py-7 text-center">
          <p class="font-bold text-muted">{t('nf.pairs', { count: round.pairs.length })}</p>
          <h2
            id="nf-result"
            bind:this={heading}
            tabindex="-1"
            class="mt-1 text-[3.5rem] leading-none font-extrabold tabular-nums outline-none"
          >
            <span class="sr-only">{t('nf.result')}: </span>{t('words.score', {
              n: found,
              total: round.pairs.length,
            })}
          </h2>
          {#if foundTyped}
            <p class="mt-3 text-muted">{t('nf.typedCount', { count: foundTyped })}</p>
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
          {suggested > round.pairs.length ? t('nf.grow', { count: suggested }) : t('nf.keep')}
        </p>
        {#if mode === 'plan'}
          <button type="button" class="btn-primary w-full" onclick={() => onDone?.()}
            >{t('plan.continue')}</button
          >
        {:else}
          <div class="flex flex-col gap-3 sm:flex-row">
            <button type="button" class="btn-primary flex-1" onclick={start}>{t('nf.again')}</button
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
{/if}

<style>
  .face {
    display: block;
    width: min(100%, 15.5rem);
    aspect-ratio: 1;
    margin-inline: auto;
  }
  .pick {
    min-height: 3.5rem;
    border-radius: 1rem;
    background: var(--surface-2);
    font-size: 1.1875rem;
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
