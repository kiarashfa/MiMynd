<script lang="ts">
  import { play } from '../../lib/sound/play.ts';
  import { createCustom } from '../frame/custom.svelte.ts';
  import Review from '../frame/Review.svelte';
  import Icon from '../../components/Icon.svelte';
  import Ask from '../frame/Ask.svelte';
  import { activeNow, untilAnswered } from '../../lib/active-clock.ts';
  import { discardable, type Discard } from '../../data/discard.ts';
  import { onMount, tick } from 'svelte';
  import poolData from '../../content/pictures/pool.json';
  import { loadPictureTitles } from '../../content/bank.ts';
  import { requestPersistence } from '../../data/persist.ts';
  import {
    listResults,
    recordResult,
    type PictureRecallResult,
    type StoredResult,
  } from '../../data/results.ts';
  import { readSettings } from '../../data/settings.ts';
  import { recallCounts } from '../../engine/counts.ts';
  import { type Pace } from '../../engine/math/scoring.ts';
  import {
    buildPictureRound,
    canLeaveOutLookAlikes,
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
  import Quit from '../frame/Quit.svelte';
  import Run from '../frame/Run.svelte';
  import Setup from '../frame/Setup.svelte';
  import { clock, type MessageKey, num, useT } from '../../i18n/index.ts';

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
  let titles = $state.raw<Record<string, string>>({});
  const titleOf = (p: PoolPicture) => titles[p.id] ?? p.title;
  /** How long to wait for pictures from their own sites before using the offline set. */
  const LOAD_TIMEOUT = 6000;

  const t = useT();
  const base = import.meta.env.BASE_URL;

  type Phase = 'intro' | 'loading' | 'study' | 'test' | 'done';
  let discard = $state.raw<Discard | undefined>();
  /** Set while a practice round runs: the hand-set choices in words. */
  let practice = $state<string | undefined>();

  const autoLevel = () => LEVELS[suggested - 1] ?? LEVELS[0]!;
  const autoStudy = () => studyMsPerPicture(pace) / 1000;
  const custom = createCustom(
    () => mode === 'plan',
    () => {
      const count = custom.raw<number>('count') ?? autoLevel().k;
      const mustMix = !canLeaveOutLookAlikes(POOL[theme], count);
      return [
        {
          key: 'count',
          label: t('opt.count'),
          auto: autoLevel().k,
          choices: [4, 6, 8].map((n) => ({ value: n, label: num(n) })),
          say: (v) => t('opt.count.say', { n: String(v) }),
        },
        {
          key: 'near',
          label: t('opt.near'),
          auto: autoLevel().near || mustMix ? 'on' : 'off',
          choices: [
            { value: 'off', label: t('opt.off') },
            { value: 'on', label: t('opt.on') },
          ],
          blocked: mustMix ? ['off'] : [],
          note: mustMix ? t('opt.near.note') : undefined,
          say: (v) => t(v === 'on' ? 'opt.near.on' : 'opt.near.off'),
        },
        {
          key: 'study',
          label: t('opt.study.picture'),
          auto: autoStudy(),
          choices: [...new Set([1.5, 2.5, 4, 6, autoStudy()])]
            .sort((a, b) => a - b)
            .map((n) => ({ value: n, label: t('opt.seconds', { n }) })),
          say: (v) => t('opt.study.picture.say', { n: String(v) }),
        },
      ];
    },
  );
  let counted = $state(true);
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
  let asking = $state(false);
  let level = $state<1 | 2 | 3 | 4>(1);
  let seed = '';
  let frame = 0;
  let heading: HTMLElement | undefined = $state();

  const suggested = $derived(
    suggestedLevel(
      history.filter((h) => h.r.ok).map((h) => ({ level: h.r.c.l, value: h.r.m.h - h.r.m.fa })),
    ),
  );
  const k = $derived(round?.studied.length ?? 0);

  onMount(() => {
    void loadPictureTitles().then((b) => (titles = b.texts));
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

  /** Counts the starts: a round that was left while it loaded must not begin. */
  let starts = 0;

  async function start() {
    const mine = ++starts;
    seed = newSeed();
    level = quick ? 1 : suggested;
    practice = custom.changed ? custom.summary : undefined;
    // A hand-set round names its own count and look-alikes.
    const setup = custom.changed
      ? {
          k: custom.value<number>('count') ?? autoLevel().k,
          near:
            (custom.value('near') ?? (autoLevel().near ? 'on' : 'off')) === 'on' ||
            !canLeaveOutLookAlikes(POOL[theme], custom.value<number>('count') ?? autoLevel().k),
        }
      : level;
    const perPicture = (custom.value<number>('study') ?? autoStudy()) * 1000;
    phase = 'loading';
    offline = false;
    round = buildPictureRound(POOL[theme], setup, seed);
    if (!(await preload(round.grid.map((p) => p.src)))) {
      offline = true;
      round = buildPictureRound(
        POOL[theme].filter((p) => p.offline),
        setup,
        seed,
      );
      await preload(round.grid.map(srcOf));
    }
    await untilAnswered();
    if (mine !== starts || phase !== 'loading') return;
    picked = [];
    score = null;
    phase = 'study';
    const total = round.studied.length * perPicture;
    const startAt = activeNow();
    const loop = () => {
      left = Math.max(0, total - (activeNow() - startAt));
      if (left === 0) {
        void test();
        return;
      }
      frame = requestAnimationFrame(loop);
    };
    loop();
    await tick();
    heading?.focus({ preventScroll: true });
  }

  async function test() {
    cancelAnimationFrame(frame);
    phase = 'test';
    play('part');
    await tick();
    heading?.focus({ preventScroll: true });
  }

  function toggle(id: string) {
    play('board');
    if (picked.includes(id)) picked = picked.filter((p) => p !== id);
    else if (round && picked.length < round.studied.length) picked = [...picked, id];
  }

  async function finish() {
    if (!round) return;
    const s = scorePictures(round, picked);
    const before = history
      .filter((h) => h.r.ok && h.r.c.l === level && h.r.pace === pace)
      .map((h) => h.r.m.h - h.r.m.fa);
    const ok = practice === undefined && recallCounts(s.hits);
    counted = ok;
    isBest = ok && before.length > 0 && s.value > Math.max(...before);
    score = s;
    discard = undefined;
    const result: PictureRecallResult = {
      g: 'picture-recall',
      c: {
        t: theme,
        l: level,
        s: seed,
        ...(offline ? { o: 1 as const } : {}),
        ...(practice !== undefined ? { cu: 1 as const } : {}),
      },
      m: { h: s.hits, fa: s.falseAlarms, k: round.studied.length },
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

{#snippet picture(p: PoolPicture, size: 'study' | 'test')}
  <img
    src={srcOf(p)}
    alt={size === 'study' ? titleOf(p) : ''}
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
    {custom}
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
    <dl class="ex-facts" hidden={custom.changed}>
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
    <Quit onleave={stop} corner />
    <p>{t('pics.loading')}</p>
  </section>
{:else if phase === 'study' && round}
  <Run
    icon="picture-recall"
    title={t('game.pictureRecall')}
    tone="memory"
    clock={pace === 'standard' ? clock(left + 999) : undefined}
    layout="center"
    onquit={stop}
  >
    {#snippet head()}
      <div class="ex-q">
        <h2 id="pr-study" bind:this={heading} tabindex="-1" class="outline-none">
          {t('pics.study', { count: k })}
        </h2>
      </div>
    {/snippet}
    {@const cols = k > 6 ? 4 : k > 4 ? 3 : 2}
    {@const flat = k > 6 ? 4 : k}
    <ul
      class="studied"
      style:--cols={cols}
      style:--rows={Math.ceil(k / cols)}
      style:--flat={flat}
      style:--flat-rows={Math.ceil(k / flat)}
      style:--ratio={theme === 'cars' ? 4 / 3 : theme === 'drinks' ? 4 / 5 : 1}
    >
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
    onquit={stop}
    layout="center"
  >
    {#snippet head()}
      <div class="ex-q">
        <h2 id="pr-test" bind:this={heading} tabindex="-1" class="outline-none">
          {t('pics.test', { count: k })}
        </h2>
      </div>
    {/snippet}
    <ul class="choices grid grid-cols-3 gap-2 sm:grid-cols-4" style:--half={round.grid.length / 2}>
      {#each round.grid as p (p.id)}
        <li>
          <button
            type="button"
            class="tile"
            aria-pressed={picked.includes(p.id)}
            aria-label={titleOf(p)}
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
      <button type="button" class="btn-primary ex-action" onclick={() => (asking = true)}
        >{t('pics.done')}</button
      >
    {/snippet}
  </Run>
{:else if phase === 'done' && round && score}
  {@const r = round}
  {@const hits = score.hits}
  {@const extra = score.falseAlarms}
  <Result
    uncounted={counted || practice !== undefined ? undefined : t('pics.invalid')}
    {practice}
    {discard}
    icon="picture-recall"
    title={t('game.pictureRecall')}
    tone="memory"
    onplan={mode === 'plan' ? () => onDone?.() : undefined}
    again={{ label: t('pics.again'), onclick: start }}
    change={{ label: t('nback.back'), onclick: stop }}
  >
    {#snippet figure()}
      <p class="ex-kicker">
        {practice === undefined
          ? t('pics.levelName', { n: level, count: k })
          : t('opt.count.say', { n: k })}
      </p>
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
      <summary><Icon name="chevron-right" />{t('pics.credits')}</summary>
      <p class="ex-small">{t('pics.credits.how')}</p>
      <ul>
        {#each r.grid as p (p.id)}
          <li><a class="text-link" href={p.credit} rel="noopener">{titleOf(p)}</a></li>
        {/each}
      </ul>
    </details>
    {#snippet review()}
      <Review
        title={t('review.pictures')}
        groups={[
          {
            items: r.studied.map((p) => ({
              id: p.id,
              name: titleOf(p),
              state: picked.includes(p.id) ? 'right' : 'wrong',
              note: t(picked.includes(p.id) ? 'review.found' : 'review.missed'),
            })),
          },
          {
            label: t('review.extra'),
            items: r.grid
              .filter((p) => picked.includes(p.id) && !r.studied.some((s) => s.id === p.id))
              .map((p) => ({
                id: p.id,
                name: titleOf(p),
                state: 'extra',
                note: t('review.notShown'),
              })),
          },
        ]}
      >
        {#snippet media(id)}
          {@const p = r.grid.find((g) => g.id === id)}
          {#if p}<img class="thumb" src={srcOf(p)} alt="" />{/if}
        {/snippet}
      </Review>
    {/snippet}
  </Result>
{/if}

{#if asking}
  <Ask
    icon="check"
    title={t('pics.finish.title', { count: picked.length })}
    body={t('pics.finish.body')}
    safe={t('pics.finish.stay')}
    act={t('words.finish.go')}
    onsafe={() => (asking = false)}
    onact={() => {
      asking = false;
      void finish();
    }}
  />
{/if}

<style>
  /* The width follows from the height that is left, so all pictures fit without scrolling. */
  .studied {
    display: grid;
    grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
    gap: 0.5rem;
    width: min(100%, max(12rem, calc((100dvh - 20rem) / var(--rows) * var(--cols) * var(--ratio))));
    margin-inline: auto;
  }
  @media (orientation: landscape) and (max-height: 30rem) {
    .studied {
      grid-template-columns: repeat(var(--flat), minmax(0, 1fr));
      width: min(100%, calc((100dvh - 12rem) / var(--flat-rows) * var(--flat) * var(--ratio)));
    }
  }
  @media (min-width: 64rem) and (min-height: 30.01rem) {
    .choices {
      grid-template-columns: repeat(var(--half), minmax(0, 1fr));
      width: min(100%, var(--half) * 11rem);
      margin-inline: auto;
    }
  }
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
    display: flex;
    min-height: 2.5rem;
    align-items: center;
    gap: 0.25rem;
    cursor: pointer;
    font-weight: 700;
    list-style: none;
  }
  .ex-credits summary::-webkit-details-marker {
    display: none;
  }
  .ex-credits[open] summary :global(.icon) {
    rotate: calc(var(--turn, 1) * 90deg);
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
