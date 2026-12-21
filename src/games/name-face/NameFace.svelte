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
  import BestChip from '../frame/BestChip.svelte';
  import Interlude from '../frame/Interlude.svelte';
  import Result from '../frame/Result.svelte';
  import Run from '../frame/Run.svelte';
  import Setup from '../frame/Setup.svelte';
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
  <div class="sr-only" aria-live="polite">{announce}</div>

  {#if phase === 'intro'}
    <Setup
      icon="name-face"
      title={t('game.nameFace')}
      lede={t('nf.intro')}
      tips={[t('nf.tip.hooks'), t('nf.tip.say'), t('nf.tip.keys')]}
      tone="memory"
      back={mode === 'free'}
      startLabel={t('nf.start', { count: size })}
      onstart={start}
    >
      {#if famousOpen}
        <fieldset class="ex-field">
          <legend class="label">{t('nf.kind')}</legend>
          <div class="ex-choices" style:--n="2">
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
      {#if mode === 'free'}
        <fieldset class="ex-field">
          <legend class="label">{t('nf.size')}</legend>
          <div class="ex-choices" style:--n="4">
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
          <p class="ex-note">{t('nf.suggestedNote', { count: suggested })}</p>
        </fieldset>
      {/if}
      <dl class="ex-facts" data-best>
        <div data-best>
          <dt>{t('speed.best')}</dt>
          <dd>
            {best === undefined ? t('speed.none') : t('words.score', { n: best, total: size })}
          </dd>
        </div>
      </dl>
    </Setup>
  {:else if phase === 'study' && round && studied}
    {@const r = round}
    <Run
      icon="name-face"
      title={t('game.nameFace')}
      tone="memory"
      count={t('nf.studyStep', { n: index + 1, total: r.pairs.length })}
      progress={(index + 1) / r.pairs.length}
      onpause={stop}
      pauseLabel={t('speed.stop')}
      pauseIcon="close"
    >
      {#snippet head()}
        <div class="ex-q">
          <h2 id="nf-study" bind:this={heading} tabindex="-1" class="outline-none">
            {t('nf.study')}
          </h2>
          <p>{t('nf.study.how')}</p>
        </div>
      {/snippet}
      {#key index}
        <div class="card ex-facecard">
          {@render portrait(studied.face, 's')}
          <p class="ex-facename" data-name>{studied.name}</p>
        </div>
      {/key}
      {#snippet action()}
        <button type="button" class="btn-primary ex-action" onclick={nextStudy}
          >{index + 1 < r.pairs.length ? t('nf.next') : t('nf.done')}</button
        >
      {/snippet}
    </Run>
  {:else if phase === 'switch' && round}
    <Interlude
      icon="name-face"
      tone="memory"
      title={t('nf.switch.title')}
      body={t('nf.switch.body', { count: round.pairs.length })}
      action={t('nf.switch.go')}
      onaction={quiz}
      bind:heading
    />
  {:else if (phase === 'quiz' || phase === 'feedback') && round && asked}
    {@const r = round}
    <Run
      icon="name-face"
      title={t('game.nameFace')}
      tone="memory"
      count={t('nf.quizStep', { n: index + 1, total: r.order.length })}
      progress={index / r.order.length}
      onpause={stop}
      pauseLabel={t('speed.stop')}
      pauseIcon="close"
    >
      {#snippet head()}
        <div class="ex-q">
          <h2 id="nf-quiz" bind:this={heading} tabindex="-1" class="outline-none">
            {t('nf.who')}
          </h2>
        </div>
      {/snippet}
      {#key index}
        <div class="card ex-facecard">{@render portrait(asked.face, 'q')}</div>
      {/key}
      {#if phase === 'feedback'}
        <p class={['ex-feedback', lastRight ? 'text-accent' : 'text-memory']} data-feedback>
          {lastRight ? t('nf.right', { name: asked.name }) : t('nf.wrong', { name: asked.name })}
        </p>
        <button
          type="button"
          bind:this={nextButton}
          class="btn-primary ex-action"
          onclick={nextQuestion}
          >{index + 1 < r.order.length ? t('nf.nextFace') : t('nf.finish')}</button
        >
      {:else if typing}
        <form class="ex-inline" onsubmit={submitTyped}>
          <label for="nf-name" class="sr-only">{t('nf.typeLabel')}</label>
          <input
            id="nf-name"
            bind:this={input}
            bind:value={typed}
            autocomplete="off"
            autocapitalize="words"
            spellcheck="false"
            class="ex-input"
          />
          <button type="submit" class="btn-secondary">{t('nf.check')}</button>
        </form>
      {:else}
        <div class="ex-picks" role="group" aria-label={t('nf.choices')}>
          {#each r.choices[index] ?? [] as name, i (name)}
            <button type="button" class="ex-pick" onclick={() => answer(name, false)}>
              <span class="sr-only">{i + 1}. </span>{name}
            </button>
          {/each}
          <button type="button" class="ex-pick quiet" onclick={typeInstead}>{t('nf.type')}</button>
        </div>
      {/if}
    </Run>
  {:else if phase === 'done' && round}
    {@const r = round}
    <Result
      icon="name-face"
      title={t('game.nameFace')}
      tone="memory"
      onplan={mode === 'plan' ? () => onDone?.() : undefined}
      again={{ label: t('nf.again'), onclick: start }}
      change={{ label: t('nback.back'), onclick: stop }}
    >
      {#snippet figure()}
        <p class="ex-kicker">{t('nf.pairs', { count: r.pairs.length })}</p>
        <h2 id="nf-result" bind:this={heading} tabindex="-1" class="ex-big">
          <span class="sr-only">{t('nf.result')}: </span>{t('words.score', {
            n: found,
            total: r.pairs.length,
          })}
        </h2>
        {#if foundTyped}
          <p class="ex-detail">{t('nf.typedCount', { count: foundTyped })}</p>
        {/if}
        {#if isBest}<BestChip />{/if}
      {/snippet}
      <p>{suggested > r.pairs.length ? t('nf.grow', { count: suggested }) : t('nf.keep')}</p>
    </Result>
  {/if}
{/if}

<style>
  .face {
    display: block;
    width: min(100%, 15.5rem);
    aspect-ratio: 1;
    margin-inline: auto;
  }
</style>
