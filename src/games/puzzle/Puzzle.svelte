<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { requestPersistence } from '../../data/persist.ts';
  import {
    firstFinishes,
    listPuzzles,
    recordPuzzle,
    type StoredPuzzle,
  } from '../../data/puzzles.ts';
  import { formatClock } from '../../engine/math/scoring.ts';
  import { puzzleFor, recentDays, type DailyPuzzle } from '../../engine/puzzle/daily.ts';
  import { puzzleRun, solvedOnTheDay } from '../../engine/puzzle/streak.ts';
  import { localDate } from '../../engine/time.ts';
  import { useT, type MessageKey } from '../../i18n/index.ts';
  import PathGame from './PathGame.svelte';
  import PatternGame from './PatternGame.svelte';
  import SudokuGame from './SudokuGame.svelte';
  import TargetGame from './TargetGame.svelte';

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
  let game: { hint: () => string } | undefined = $state();
  let heading: HTMLElement | undefined = $state();
  let activeMs = 0;
  let segment = 0;
  let frame = 0;

  const finishes = $derived(firstFinishes(list));
  const earlier = $derived(finishes.get(day));
  const run = $derived(
    puzzleRun(solvedOnTheDay(list.map((x) => ({ day: x.day, d: x.p.d, ok: x.p.ok }))), today),
  );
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
        activeMs += performance.now() - segment;
        cancelAnimationFrame(frame);
      } else {
        segment = performance.now();
        loop();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      cancelAnimationFrame(frame);
    };
  });

  function loop() {
    elapsed = activeMs + performance.now() - segment;
    frame = requestAnimationFrame(loop);
  }

  async function start() {
    practice = !!earlier;
    hints = mistakes = 0;
    hintText = '';
    reveal = false;
    solvedNow = false;
    activeMs = 0;
    segment = performance.now();
    phase = 'playing';
    loop();
    await tick();
    heading?.focus();
  }

  function hint() {
    if (!game) return;
    hints += 1;
    hintText = game.hint();
  }

  async function end(solved: boolean) {
    cancelAnimationFrame(frame);
    activeMs += performance.now() - segment;
    elapsed = activeMs;
    solvedNow = solved;
    if (!solved) reveal = true;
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
    heading?.focus();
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

{#if ready}
  <div class="mx-auto w-full max-w-xl space-y-6">
    {#if phase === 'ready'}
      <section aria-labelledby="pz-title" class="space-y-5">
        <div class="card px-5 py-5">
          <p class="text-sm font-bold text-muted">{asDate(day)}</p>
          <h2 id="pz-title" class="mt-1 text-2xl font-extrabold">{kindName(puzzle)}</h2>
          <p class="mt-2 text-muted">{t(`puzzle.about.${puzzle.kind}` as MessageKey)}</p>
          {#if earlier}
            <p class="mt-3 font-bold" data-earlier>
              {earlier.p.ok
                ? t('puzzle.solvedIn', { time: formatClock(earlier.p.ms) })
                : t('puzzle.shownAnswer')}
            </p>
          {/if}
        </div>
        <button type="button" class="btn-primary w-full text-lg" onclick={start}
          >{earlier ? t('puzzle.again') : t('puzzle.start')}</button
        >
        {#if earlier}<p class="text-sm text-muted">{t('puzzle.again.note')}</p>{/if}
      </section>
    {:else}
      <section aria-labelledby="pz-play" class="space-y-5">
        <div class="flex items-baseline gap-3">
          <h2
            id="pz-play"
            bind:this={heading}
            tabindex="-1"
            class="text-xl font-extrabold outline-none"
          >
            {phase === 'done'
              ? solvedNow
                ? t('puzzle.solved')
                : t('puzzle.answer')
              : kindName(puzzle)}
          </h2>
          <span class="ms-auto text-lg font-bold tabular-nums" aria-hidden="true"
            >{formatClock(elapsed)}</span
          >
        </div>
        <Game
          bind:this={game}
          {puzzle}
          {reveal}
          onSolved={() => end(true)}
          onMistake={() => (mistakes += 1)}
        />
        {#if phase === 'playing'}
          {#if hintText}<p class="card px-5 py-3 font-bold" role="status">{hintText}</p>{/if}
          <div class="flex flex-col gap-3 sm:flex-row">
            <button type="button" class="btn-secondary flex-1" onclick={hint}
              >{t('puzzle.hint')}</button
            >
            <button type="button" class="text-link min-h-12 flex-1" onclick={() => end(false)}
              >{t('puzzle.showAnswer')}</button
            >
          </div>
        {:else}
          <div class="card space-y-3 px-5 py-5">
            <p class="text-lg font-bold">
              {solvedNow
                ? t('puzzle.solvedIn', { time: formatClock(elapsed) })
                : t('puzzle.answer.note')}
            </p>
            <p class="text-muted">
              {t('puzzle.stats', { hints, mistakes })}
            </p>
            {#if practice}<p class="text-sm text-muted">{t('puzzle.again.note')}</p>{/if}
            {#if solvedNow && !practice}
              <p class="rounded-[1rem] bg-surface-2 px-4 py-3 font-bold" data-share>{shareText}</p>
              <button type="button" class="btn-secondary w-full" onclick={copy}
                >{copied ? t('puzzle.copied') : t('puzzle.copy')}</button
              >
            {/if}
          </div>
          <button type="button" class="btn-primary w-full" onclick={() => (phase = 'ready')}
            >{t('puzzle.back')}</button
          >
        {/if}
      </section>
    {/if}

    {#if phase !== 'playing'}
      <section class="card px-5 py-4" aria-labelledby="pz-run">
        <h2 id="pz-run" class="text-sm font-bold text-muted">{t('puzzle.run.title')}</h2>
        <p class="mt-1 font-bold">
          {run ? t('puzzle.run', { count: run }) : t('puzzle.run.none')}
        </p>
      </section>
      <section class="card px-5 py-4" aria-labelledby="pz-archive">
        <h2 id="pz-archive" class="text-sm font-bold text-muted">{t('puzzle.archive')}</h2>
        <ul class="mt-2 divide-y divide-line">
          {#each days as d (d)}
            {@const p = puzzleFor(d)}
            {@const f = finishes.get(d)}
            <li>
              <a
                class="flex items-center justify-between gap-3 py-2.5 no-underline"
                href={href(d)}
                aria-current={d === day ? 'page' : undefined}
              >
                <span>
                  <span class="block font-bold">{d === today ? t('puzzle.today') : asDate(d)}</span>
                  <span class="text-sm text-muted">{kindName(p)}</span>
                </span>
                <span class="text-sm tabular-nums">
                  {f
                    ? f.p.ok
                      ? `✓ ${formatClock(f.p.ms)}`
                      : t('puzzle.shown.short')
                    : t('puzzle.notYet')}
                </span>
              </a>
            </li>
          {/each}
        </ul>
      </section>
    {/if}
  </div>
{/if}
