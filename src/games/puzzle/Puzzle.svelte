<script lang="ts">
  import { holdClock } from '../../lib/active-clock.ts';
  import Ask from '../frame/Ask.svelte';
  import { activeNow } from '../../lib/active-clock.ts';
  import { onMount, tick } from 'svelte';
  import { requestPersistence } from '../../data/persist.ts';
  import {
    firstFinishes,
    listPuzzles,
    recordPuzzle,
    type StoredPuzzle,
    solves,
  } from '../../data/puzzles.ts';
  import { formatClock } from '../../engine/math/scoring.ts';
  import { puzzleFor, recentDays, type DailyPuzzle } from '../../engine/puzzle/daily.ts';
  import { HINTS_THAT_COUNT, puzzleRun, solvedOnTheDay } from '../../engine/puzzle/streak.ts';
  import { localDate } from '../../engine/time.ts';
  import { useT, type MessageKey } from '../../i18n/index.ts';
  import Icon from '../../components/Icon.svelte';
  import { localePath } from '../../i18n/config.ts';
  import Result from '../frame/Result.svelte';
  import Run from '../frame/Run.svelte';
  import PathGame from './PathGame.svelte';
  import PatternGame from './PatternGame.svelte';
  import SudokuGame from './SudokuGame.svelte';
  import TargetGame from './TargetGame.svelte';
  import PaperRow from '../worksheets/PaperRow.svelte';
  import { forPuzzle } from '../worksheets/titles.ts';

  const t = useT();
  const locale = document.documentElement.lang || 'en';
  const today = localDate(new Date());
  const days = recentDays(today, 7);
  const asked = new URLSearchParams(location.search).get('day');
  const day = asked && days.includes(asked) ? asked : today;
  const puzzle: DailyPuzzle = puzzleFor(day);
  const GAMES = {
    target: TargetGame,
    sudoku4: SudokuGame,
    sudoku6: SudokuGame,
    pattern: PatternGame,
    path: PathGame,
  };
  const Game = GAMES[puzzle.kind];
  const dateLabel = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
  const asDate = (d: string) => dateLabel.format(new Date(`${d}T00:00:00Z`));
  const backHref = localePath('en', 'practice/', import.meta.env.BASE_URL);
  const href = (d: string) => (d === today ? '?' : `?day=${d}`);

  type Phase = 'ready' | 'playing' | 'done';
  let phase = $state<Phase>('ready');
  let list = $state<StoredPuzzle[]>([]);
  let elapsed = $state(0);
  let hints = $state(0);
  let mistakes = $state(0);
  let solvedNow = $state(false);
  let reveal = $state(false);
  let hintText = $state('');
  let copied = $state(false);
  let practice = $state(false);
  let ready = $state(false);
  let game: { hint: () => string; canHint?: () => boolean; snapshot: () => unknown } | undefined =
    $state();
  let asking = $state(false);
  let resume = $state.raw<unknown>();

  // A puzzle left half done is picked up where it was, with its clock.
  const KEPT = `mimynd:puzzle:${day}`;
  interface Kept {
    ms: number;
    hints: number;
    mistakes: number;
    state: unknown;
  }
  function readKept(): Kept | undefined {
    try {
      return (JSON.parse(localStorage.getItem(KEPT) ?? 'null') as Kept | null) ?? undefined;
    } catch {
      return undefined;
    }
  }
  function keep() {
    if (phase !== 'playing' || !game) return;
    const ms = Math.round(activeMs + activeNow() - segment);
    try {
      const kept: Kept = { ms, hints, mistakes, state: game.snapshot() };
      localStorage.setItem(KEPT, JSON.stringify(kept));
    } catch {
      // Without storage the puzzle only lasts as long as the page.
    }
  }
  function forget() {
    try {
      localStorage.removeItem(KEPT);
    } catch {
      // Nothing to remove.
    }
  }
  // Left half done: the start button offers to go on.
  let begun = $state(readKept() !== undefined);
  function leave() {
    keep();
    begun = readKept() !== undefined;
    cancelAnimationFrame(frame);
    phase = 'ready';
  }
  function answer(show: boolean) {
    asking = false;
    holdClock(false);
    if (show) void end(false);
  }
  let heading: HTMLElement | undefined = $state();
  let activeMs = 0;
  let segment = 0;
  let frame = 0;

  const finishes = $derived(firstFinishes(list));
  const earlier = $derived(finishes.get(day));
  const run = $derived(puzzleRun(solvedOnTheDay(solves(list)), today));
  const kindName = (k: DailyPuzzle) =>
    t(`puzzle.kind.${k.kind}` as MessageKey) + (k.hard ? ` · ${t('puzzle.harder')}` : '');

  onMount(() => {
    void listPuzzles().then((l) => {
      list = l;
      ready = true;
    });
    const onVisibility = () => {
      if (phase !== 'playing') return;
      if (document.hidden) {
        activeMs += activeNow() - segment;
        cancelAnimationFrame(frame);
      } else {
        segment = activeNow();
        loop();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      cancelAnimationFrame(frame);
    };
  });

  // Focus mode while the puzzle is on: the page chrome hides (see global.css).
  $effect(() => {
    if (phase === 'playing') document.body.dataset['focus'] = '';
    else delete document.body.dataset['focus'];
    return () => {
      delete document.body.dataset['focus'];
    };
  });

  function loop() {
    elapsed = activeMs + activeNow() - segment;
    frame = requestAnimationFrame(loop);
  }

  async function start() {
    practice = !!earlier;
    const kept = readKept();
    hints = kept?.hints ?? 0;
    mistakes = kept?.mistakes ?? 0;
    resume = kept?.state;
    hintText = '';
    reveal = false;
    solvedNow = false;
    activeMs = kept?.ms ?? 0;
    segment = activeNow();
    phase = 'playing';
    loop();
    await tick();
    heading?.focus({ preventScroll: true });
  }

  let hintedOn = 0;
  function hint() {
    // The second tap of a double tap is not a second hint.
    if (!game || performance.now() - hintedOn < 600) return;
    hintedOn = performance.now();
    // Asking when nothing can be shown is not a hint.
    if (game.canHint?.() ?? true) hints += 1;
    hintText = game.hint();
  }

  async function end(solved: boolean) {
    cancelAnimationFrame(frame);
    activeMs += activeNow() - segment;
    elapsed = activeMs;
    solvedNow = solved;
    if (!solved) reveal = true;
    forget();
    begun = false;
    phase = 'done';
    if (!practice) {
      const payload = {
        d: day,
        k: puzzle.kind,
        ms: Math.round(activeMs),
        h: hints,
        m: mistakes,
        ok: solved,
      };
      try {
        const event = await recordPuzzle(payload);
        list = [...list, { id: event.id, ts: event.ts, day: event.day, p: payload }];
        void requestPersistence();
      } catch {
        // The result still shows; it is only not saved.
      }
    }
    await tick();
    heading?.focus({ preventScroll: true });
  }

  const shareText = $derived(
    t(hints ? 'puzzle.share.hints' : 'puzzle.share', {
      day,
      time: formatClock(elapsed),
      count: hints,
    }),
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(shareText);
      copied = true;
    } catch {
      copied = false;
    }
  }
</script>

<svelte:window onpagehide={keep} />
<svelte:document onvisibilitychange={() => document.hidden && keep()} />

{#if ready}
  {#if phase === 'ready'}
    <div class="ex-setup">
      <div class="ex-cover">
        <a class="ex-back" href={backHref}>
          <Icon name="chevron-left" />
          {t('game.back')}
        </a>
        <header class="ex-head">
          <span class="tile-icon" data-tone="memory"><Icon name="puzzle" /></span>
          <h1 class="page-title">{t('puzzle.title')}</h1>
        </header>
        <div class="pz-today">
          <p class="label">{asDate(day)}</p>
          <h2 id="pz-title" class="pz-kind">{kindName(puzzle)}</h2>
          <p class="ex-lede">{t(`puzzle.about.${puzzle.kind}` as MessageKey)}</p>
          {#if earlier}
            <p class="pz-earlier" data-earlier>
              {earlier.p.ok
                ? t('puzzle.solvedIn', { time: formatClock(earlier.p.ms) })
                : t('puzzle.shownAnswer')}
            </p>
          {/if}
        </div>
      </div>

      <div class="pz-side">
        <section class="ex-panel card" aria-label={kindName(puzzle)}>
          <button type="button" class="btn-primary ex-start" onclick={start}
            >{t(begun ? 'puzzle.resume' : earlier ? 'puzzle.again' : 'puzzle.start')}</button
          >
          {#if earlier}<p class="ex-note">{t('puzzle.again.note')}</p>{/if}
          <div class="pz-run">
            <h2 id="pz-run" class="label">{t('puzzle.run.title')}</h2>
            <p>{run ? t('puzzle.run', { count: run }) : t('puzzle.run.none')}</p>
          </div>
          <PaperRow exercise={forPuzzle(puzzle.kind)} />
        </section>

        <section class="ex-panel card" aria-labelledby="pz-archive">
          <h2 id="pz-archive" class="label">{t('puzzle.archive')}</h2>
          <ul class="pz-arch">
            {#each days as d (d)}
              {@const p = puzzleFor(d)}
              {@const f = finishes.get(d)}
              <li>
                <a href={href(d)} aria-current={d === day ? 'page' : undefined}>
                  <span>
                    <strong>{d === today ? t('puzzle.today') : asDate(d)}</strong>
                    <small>{kindName(p)}</small>
                  </span>
                  <span class={['pz-status', f?.p.ok && 'ok']}>
                    {#if f}
                      {#if f.p.ok}<Icon name="check" />{formatClock(f.p.ms)}{:else}{t(
                          'puzzle.shown.short',
                        )}{/if}
                    {:else}{t('puzzle.notYet')}{/if}
                  </span>
                </a>
              </li>
            {/each}
          </ul>
        </section>
      </div>
    </div>
  {:else if phase === 'playing'}
    <Run
      onquit={leave}
      quitBody={t('puzzle.quitBody')}
      icon="puzzle"
      title={t('puzzle.title')}
      tone="memory"
      label={kindName(puzzle)}
      clock={formatClock(elapsed)}
      fill
    >
      {#snippet head()}
        <div class="ex-q">
          <h2 id="pz-play" bind:this={heading} tabindex="-1" class="outline-none">
            {kindName(puzzle)}
          </h2>
        </div>
      {/snippet}
      <Game
        bind:this={game}
        {puzzle}
        {reveal}
        {resume}
        onSolved={() => end(true)}
        onMistake={() => (mistakes += 1)}
      />
      <div class="pz-actions">
        <button type="button" class="btn-secondary" onclick={hint}>{t('puzzle.hint')}</button>
        <button
          type="button"
          class="text-link min-h-12"
          onclick={() => {
            holdClock(true);
            asking = true;
          }}>{t('puzzle.showAnswer')}</button
        >
      </div>
      {#if hintText}<p class="pz-hint card" role="status">{hintText}</p>{/if}
      {#if !practice && hints >= HINTS_THAT_COUNT}
        <p class="ex-small" role="status">
          {t(hints > HINTS_THAT_COUNT ? 'puzzle.hints.over' : 'puzzle.hints.last')}
        </p>
      {/if}
    </Run>
  {:else}
    <Result
      icon="puzzle"
      title={t('puzzle.title')}
      tone="memory"
      quiet={!solvedNow}
      primary={{ label: t('puzzle.back'), onclick: () => (phase = 'ready') }}
    >
      {#snippet figure()}
        <h2 id="pz-play" bind:this={heading} tabindex="-1" class="ex-title">
          {solvedNow ? t('puzzle.solved') : t('puzzle.answer')}
        </h2>
        {#if solvedNow}
          <p class="ex-big" aria-hidden="true">{formatClock(elapsed)}</p>
        {/if}
        <p class="ex-detail">{t('puzzle.stats', { hints, mistakes })}</p>
      {/snippet}
      {#if !solvedNow}
        <p>{t(day === today ? 'puzzle.answer.note' : 'puzzle.answer.past')}</p>
        <Game {puzzle} reveal onSolved={() => {}} onMistake={() => {}} />
      {/if}
      {#if practice}<p class="ex-small">{t('puzzle.again.note')}</p>{/if}
      {#if !practice && solvedNow && hints > HINTS_THAT_COUNT}
        <p class="ex-small">{t('puzzle.hints.over')}</p>
      {/if}
      {#if solvedNow && !practice}
        <p class="pz-share" data-share>{shareText}</p>
        <button type="button" class="btn-secondary pz-copy" onclick={copy}
          >{copied ? t('puzzle.copied') : t('puzzle.copy')}</button
        >
      {/if}
    </Result>
  {/if}
{/if}

{#if asking}
  <Ask
    icon="lightbulb"
    title={t('puzzle.show.title')}
    body={t(practice ? 'puzzle.show.bodyAgain' : 'puzzle.show.body')}
    safe={t('puzzle.show.stay')}
    act={t('puzzle.showAnswer')}
    onsafe={() => answer(false)}
    onact={() => answer(true)}
  />
{/if}

<style>
  .pz-today {
    margin-top: 1.5rem;
  }
  .pz-kind {
    margin-top: 0.25rem;
    font-size: 1.75rem;
    line-height: 1.15;
    font-weight: 800;
    letter-spacing: -0.015em;
  }
  .pz-earlier {
    margin-top: 0.75rem;
    font-weight: 800;
  }
  .pz-side {
    display: grid;
    gap: 1rem;
  }
  .pz-run p {
    margin-top: 0.125rem;
    font-weight: 700;
  }
  .pz-arch {
    margin-top: -0.5rem;
  }
  .pz-arch li + li a {
    border-top: 1px solid var(--line);
  }
  .pz-arch a {
    display: flex;
    min-height: 3.5rem;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding-block: 0.625rem;
    text-decoration: none;
  }
  .pz-arch strong {
    display: block;
    font-weight: 800;
  }
  .pz-arch small {
    display: block;
    font-size: 0.875rem;
    color: var(--muted);
  }
  .pz-arch a[aria-current='page'] strong {
    color: var(--accent);
  }
  .pz-status {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    font-size: 0.9375rem;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    color: var(--muted);
  }
  .pz-status.ok {
    color: var(--ink);
  }
  .pz-status :global(.icon) {
    width: 1rem;
    height: 1rem;
    color: var(--accent);
  }
  .pz-hint {
    padding: 0.75rem 1rem;
    font-weight: 700;
  }
  .pz-actions {
    display: grid;
    justify-items: center;
    gap: 0.5rem;
  }
  .pz-actions .btn-secondary {
    width: 100%;
  }
  .pz-share {
    padding: 0.75rem 1rem;
    border-radius: 1rem;
    background: var(--surface-2);
    font-weight: 700;
  }
  .pz-copy {
    justify-self: start;
  }
</style>
