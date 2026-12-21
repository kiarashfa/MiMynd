<script lang="ts">
  import { onMount, tick } from 'svelte';
  import poolData from '../../content/pictures/pool.json';
  import { requestPersistence } from '../../data/persist.ts';
  import {
    listResults,
    recordResult,
    type PictureRecallResult,
    type StoredResult,
  } from '../../data/results.ts';
  import { readSettings } from '../../data/settings.ts';
  import { formatClock, type Pace } from '../../engine/math/scoring.ts';
  import {
    buildPictureRound,
    LEVELS,
    scorePictures,
    studyMsPerPicture,
    suggestedLevel,
    type PictureRound,
    type PictureScore,
  } from '../../engine/pictures.ts';
  import { newSeed } from '../../engine/rng.ts';
  import BestChip from '../frame/BestChip.svelte';
  import Result from '../frame/Result.svelte';
  import Run from '../frame/Run.svelte';
  import Setup from '../frame/Setup.svelte';
  import { useT, type MessageKey } from '../../i18n/index.ts';

  interface Props {
    /** `plan`: one round inside the daily plan, then `onDone`. `quick` keeps to the first level. */
    mode?: 'free' | 'plan';
    quick?: boolean;
    onDone?: () => void;
  }
  let { mode = 'free', quick = false, onDone }: Props = $props();

  type Theme = PictureRecallResult['c']['t'];
  interface PoolPicture {
    id: string;
    title: string;
    group: string;
    src: string;
    credit: string;
    offline?: string;
  }
  const POOL = poolData as Record<Theme, PoolPicture[]>;
  const THEMES: Theme[] = ['food', 'drinks', 'cars'];
  /** How long to wait for pictures from their own sites before using the offline set. */
  const LOAD_TIMEOUT = 6000;

  const t = useT();
  const base = import.meta.env.BASE_URL;

  type Phase = 'intro' | 'loading' | 'study' | 'test' | 'done';
  let phase = $state<Phase>('intro');
  let pace = $state<Pace>('standard');
  let history = $state<StoredResult<PictureRecallResult>[]>([]);
  let theme = $state<Theme>('food');
  let themeChosen = $state(false);
  let round = $state<PictureRound<PoolPicture> | null>(null);
  let offline = $state(false);
  let picked = $state<string[]>([]);
  let left = $state(0);
  let score = $state<PictureScore | null>(null);
  let isBest = $state(false);
  let level = $state<1 | 2 | 3 | 4>(1);
  let seed = '';
  let frame = 0;
  let heading: HTMLElement | undefined = $state();

  const suggested = $derived(
    suggestedLevel(history.map((h) => ({ level: h.r.c.l, value: h.r.m.h - h.r.m.fa }))),
  );
  const k = $derived(round?.studied.length ?? 0);

  onMount(() => {
    void listResults('picture-recall').then((r) => (history = r));
    void readSettings().then((s) => (pace = s.pace));
    return () => cancelAnimationFrame(frame);
  });

  // Until a theme is picked by hand, the one played longest ago comes next.
  $effect(() => {
    if (themeChosen || phase !== 'intro') return;
    const last = (th: Theme) => history.findLastIndex((h) => h.r.c.t === th);
    theme = [...THEMES].sort((a, b) => last(a) - last(b))[0] as Theme;
  });

  $effect(() => {
    const on = phase === 'loading' || phase === 'study' || phase === 'test';
    if (on) document.body.dataset['focus'] = '';
    else delete document.body.dataset['focus'];
    return () => {
      delete document.body.dataset['focus'];
    };
  });

  const srcOf = (p: PoolPicture) => (offline && p.offline ? `${base}${p.offline}` : p.src);

  /** Resolves true when every picture loads within the time limit. */
  function preload(urls: string[]): Promise<boolean> {
    return new Promise((resolve) => {
      let pending = urls.length;
      let done = false;
      const finish = (ok: boolean) => {
        if (done) return;
        done = true;
        resolve(ok);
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
    level = quick ? 1 : suggested;
    phase = 'loading';
    offline = false;
    round = buildPictureRound(POOL[theme], level, seed);
    if (!(await preload(round.grid.map((p) => p.src)))) {
      offline = true;
      round = buildPictureRound(
        POOL[theme].filter((p) => p.offline),
        level,
        seed,
      );
      await preload(round.grid.map(srcOf));
    }
    picked = [];
    score = null;
    phase = 'study';
    const total = round.studied.length * studyMsPerPicture(pace);
    const startAt = performance.now();
    const loop = () => {
      left = Math.max(0, total - (performance.now() - startAt));
      if (left === 0) {
        void test();
        return;
      }
      frame = requestAnimationFrame(loop);
    };
    loop();
    await tick();
    heading?.focus();
  }

  async function test() {
    cancelAnimationFrame(frame);
    phase = 'test';
    await tick();
    heading?.focus();
  }

  function toggle(id: string) {
    picked = picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id];
  }

  async function finish() {
    if (!round) return;
    const s = scorePictures(round, picked);
    const before = history
      .filter((h) => h.r.ok && h.r.c.l === level && h.r.pace === pace)
      .map((h) => h.r.m.h - h.r.m.fa);
    isBest = before.length > 0 && s.value > Math.max(...before);
    score = s;
    const result: PictureRecallResult = {
      g: 'picture-recall',
      c: { t: theme, l: level, s: seed, ...(offline ? { o: 1 as const } : {}) },
      m: { h: s.hits, fa: s.falseAlarms, k: round.studied.length },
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

{#snippet picture(p: PoolPicture, size: 'study' | 'test')}
  <img
    src={srcOf(p)}
    alt={size === 'study' ? p.title : ''}
    class={['pic', theme]}
    loading="eager"
    decoding="async"
    draggable="false"
  />
{/snippet}

{#if phase === 'intro'}
  <Setup
    icon="picture-recall"
    title={t('game.pictureRecall')}
    lede={t('pics.intro')}
    tips={[t('pics.tip.look'), t('pics.tip.pick')]}
    tone="memory"
    back={mode === 'free'}
    startLabel={t('pics.start')}
    onstart={start}
  >
    {#if mode === 'free'}
      <fieldset class="ex-field">
        <legend class="label">{t('pics.theme')}</legend>
        <div class="ex-choices" style:--n="3">
          {#each THEMES as th (th)}
            <label class="choice">
              <input
                type="radio"
                name="pr-theme"
                value={th}
                bind:group={theme}
                onchange={() => (themeChosen = true)}
                class="sr-only"
              />
              <span>{t(`pics.theme.${th}` as MessageKey)}</span>
            </label>
          {/each}
        </div>
      </fieldset>
    {/if}
    <dl class="ex-facts">
      <div>
        <dt>{t('nback.level')}</dt>
        <dd>
          {t('pics.levelName', {
            n: quick ? 1 : suggested,
            count: (LEVELS[(quick ? 1 : suggested) - 1] ?? LEVELS[0])?.k ?? 4,
          })}
        </dd>
      </div>
    </dl>
  </Setup>
{:else if phase === 'loading'}
  <section class="ex-loading" aria-live="polite">
    <p>{t('pics.loading')}</p>
  </section>
{:else if phase === 'study' && round}
  <Run
    icon="picture-recall"
    title={t('game.pictureRecall')}
    tone="memory"
    clock={pace === 'standard' ? formatClock(left + 999) : undefined}
    layout="center"
    onpause={stop}
    pauseLabel={t('speed.stop')}
    pauseIcon="close"
  >
    {#snippet head()}
      <div class="ex-q">
        <h2 id="pr-study" bind:this={heading} tabindex="-1" class="outline-none">
          {t('pics.study', { count: k })}
        </h2>
      </div>
    {/snippet}
    <ul class={['grid gap-2', k > 6 ? 'grid-cols-4' : k > 4 ? 'grid-cols-3' : 'grid-cols-2']}>
      {#each round.studied as p (p.id)}
        <li class="overflow-hidden rounded-[1rem] bg-surface" data-studied={p.id}>
          {@render picture(p, 'study')}
        </li>
      {/each}
    </ul>
    {#snippet action()}
      <button type="button" class="btn-primary ex-action" onclick={test}>{t('pics.ready')}</button>
    {/snippet}
  </Run>
{:else if phase === 'test' && round}
  <Run
    icon="picture-recall"
    title={t('game.pictureRecall')}
    tone="memory"
    count={t('pics.picked', { n: picked.length, total: k })}
    layout="center"
  >
    {#snippet head()}
      <div class="ex-q">
        <h2 id="pr-test" bind:this={heading} tabindex="-1" class="outline-none">
          {t('pics.test', { count: k })}
        </h2>
      </div>
    {/snippet}
    <ul class="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {#each round.grid as p (p.id)}
        <li>
          <button
            type="button"
            class="tile"
            aria-pressed={picked.includes(p.id)}
            aria-label={p.title}
            data-pick={p.id}
            onclick={() => toggle(p.id)}
          >
            {@render picture(p, 'test')}
            {#if picked.includes(p.id)}<span class="tick" aria-hidden="true">✓</span>{/if}
          </button>
        </li>
      {/each}
    </ul>
    {#snippet action()}
      <button type="button" class="btn-primary ex-action" onclick={finish}>{t('pics.done')}</button>
    {/snippet}
  </Run>
{:else if phase === 'done' && round && score}
  {@const r = round}
  {@const hits = score.hits}
  {@const extra = score.falseAlarms}
  <Result
    icon="picture-recall"
    title={t('game.pictureRecall')}
    tone="memory"
    onplan={mode === 'plan' ? () => onDone?.() : undefined}
    again={{ label: t('pics.again'), onclick: start }}
    change={{ label: t('nback.back'), onclick: stop }}
  >
    {#snippet figure()}
      <p class="ex-kicker">{t('pics.levelName', { n: level, count: k })}</p>
      <h2 id="pr-result" bind:this={heading} tabindex="-1" class="ex-big">
        <span class="sr-only">{t('pics.result')}: </span>{t('words.score', {
          n: hits,
          total: k,
        })}
      </h2>
      <p class="ex-detail">{t('pics.extra', { count: extra })}</p>
      {#if isBest}<BestChip />{/if}
    {/snippet}
    <p>{suggested > level ? t('pics.grow', { n: suggested }) : t('pics.keep')}</p>
    {#if offline}<p class="ex-small">{t('pics.offline')}</p>{/if}
    <details class="ex-credits card">
      <summary>{t('pics.credits')}</summary>
      <p class="ex-small">{t('pics.credits.how')}</p>
      <ul>
        {#each r.grid as p (p.id)}
          <li><a class="text-link" href={p.credit} rel="noopener">{p.title}</a></li>
        {/each}
      </ul>
    </details>
  </Result>
{/if}

<style>
  .pic {
    display: block;
    width: 100%;
    object-fit: cover;
    aspect-ratio: 1;
  }
  .pic.drinks {
    aspect-ratio: 4 / 5;
  }
  .pic.cars {
    aspect-ratio: 4 / 3;
  }
  .tile {
    position: relative;
    display: block;
    width: 100%;
    overflow: hidden;
    border-radius: 1rem;
    background: var(--surface);
    touch-action: manipulation;
  }
  /* Picked: a check mark and an outline, never color alone. */
  .tile[aria-pressed='true'] {
    box-shadow:
      0 0 0 3px var(--ground),
      0 0 0 6px var(--accent);
  }
  .tile[aria-pressed='true'] .pic {
    opacity: 0.75;
  }
  .tick {
    position: absolute;
    inset-block-start: 0.375rem;
    inset-inline-end: 0.375rem;
    display: grid;
    width: 2rem;
    height: 2rem;
    place-items: center;
    border-radius: 50%;
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 800;
  }
  .ex-credits {
    padding: 1rem 1.25rem;
  }
  .ex-credits summary {
    cursor: pointer;
    font-weight: 700;
  }
  .ex-credits p {
    margin-top: 0.5rem;
  }
  .ex-credits ul {
    margin-top: 0.5rem;
    display: grid;
    gap: 0.25rem;
  }
</style>
