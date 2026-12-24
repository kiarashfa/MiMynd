<script lang="ts">
  import { readSettings } from '../../data/settings.ts';
  import { weekStartFrom } from '../../lib/week.ts';
  import { onMount } from 'svelte';
  import Radar from '../../components/Radar.svelte';
  import Sparkline from '../../components/Sparkline.svelte';
  import WeekRow from '../../components/WeekRow.svelte';
  import { badgeFrom, games } from '../../config/games.ts';
  import { listPuzzles, solves } from '../../data/puzzles.ts';
  import { solvedOnTheDay } from '../../engine/puzzle/streak.ts';
  import { listAllResults, type GameResult, type StoredResult } from '../../data/results.ts';
  import {
    listActivity,
    type SelfCheckPayload,
    type SessionPayload,
    type Stored,
    type VacationPayload,
  } from '../../data/sessions.ts';
  import { badges as computeBadges, type Badge } from '../../engine/badges.ts';
  import { formatClock } from '../../engine/math/scoring.ts';
  import { clampIndex, profile, type Axis } from '../../engine/profile.ts';
  import { localeWeekStart, weekOf } from '../../engine/sessions.ts';
  import { DEFAULT_THRESHOLD, streakTimeline } from '../../engine/streak.ts';
  import { localDate } from '../../engine/time.ts';
  import { localePath } from '../../i18n/config.ts';
  import { useT, type MessageKey } from '../../i18n/index.ts';
  import {
    bestEvents,
    FED_AXES,
    medalFacts,
    medalTally,
    personalBests,
    plateau,
    playedFacts,
    points,
    speedMathMedal,
  } from './feeds.ts';
  import { resultFormat } from './format.ts';

  const t = useT();
  const locale = document.documentElement.lang || 'en';
  const href = (path: string) => localePath(locale, path, import.meta.env.BASE_URL);
  const whole = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const shortDate = new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
  const asDate = (day: string) => shortDate.format(new Date(`${day}T00:00:00Z`));
  const today = localDate(new Date());
  let weekStart = $state(localeWeekStart(locale));

  let results = $state<StoredResult[]>([]);
  let sessions = $state<Stored<SessionPayload>[]>([]);
  let checks = $state<Stored<SelfCheckPayload>[]>([]);
  let vacations = $state<VacationPayload[]>([]);
  let puzzleDays = $state<string[]>([]);
  let ready = $state(false);

  onMount(async () => {
    weekStart = weekStartFrom((await readSettings()).weekStart, locale);
    const [r, a] = await Promise.all([listAllResults(), listActivity()]);
    results = r;
    sessions = a.sessions;
    checks = a.checks;
    vacations = a.vacations;
    puzzleDays = solvedOnTheDay(solves(await listPuzzles()));
    ready = true;
  });

  const axes = $derived(profile(points(results, checks), FED_AXES));
  const shown = $derived(axes.filter((a) => a.index !== undefined));
  const days = $derived(new Set(sessions.map((s) => s.day)));
  const timeline = $derived(streakTimeline(days, today, weekStart, DEFAULT_THRESHOLD, vacations));
  const streak = $derived(timeline.state);
  const earnedBadges = $derived(
    computeBadges({
      sessions,
      medals: medalFacts(results),
      bests: bestEvents(results),
      checks,
      streak: timeline.steps,
      played: playedFacts(results, checks),
      games: games.map((g) => g.id),
      gamesFrom: badgeFrom,
      puzzleDays,
    }),
  );
  const earned = $derived(
    earnedBadges
      .filter((b) => b.earned)
      .sort((a, b) => ((a.earned ?? '') < (b.earned ?? '') ? 1 : -1)),
  );
  const next = $derived(
    earnedBadges
      .filter((b) => !b.earned && b.have > 0)
      .sort((a, b) => b.have / b.need - a.have / a.need)
      .slice(0, 3),
  );
  const tally = $derived(medalTally(results));
  const bests = $derived(personalBests(results));
  const stalled = $derived(plateau(results));
  const week = $derived(weekOf(today, weekStart));
  const weekResults = $derived(results.filter((r) => week.includes(r.day)).length);
  const history = $derived(
    [
      ...results.map((r) => ({ ts: r.ts, day: r.day, kind: 'result' as const, r: r.r })),
      ...checks.map((c) => ({ ts: c.ts, day: c.day, kind: 'check' as const, c: c.p })),
    ]
      .sort((a, b) => b.ts - a.ts)
      .slice(0, 10),
  );

  const axisName = (a: Axis) => t(`profile.axis.${a}` as MessageKey);
  const shownIndex = (v: number) => whole.format(clampIndex(v));
  const summary = $derived(
    shown.map((a) => `${axisName(a.axis)} ${shownIndex(a.index ?? 100)}`).join(', '),
  );

  const { resultLabel, resultFigure } = resultFormat(t, locale);

  function badgeName(b: Badge) {
    return t(`badge.${b.id}` as MessageKey);
  }
</script>

{#if ready}
  <div class="grid gap-6 md:grid-cols-2 lg:grid-cols-12">
    <section
      class="card grid gap-x-10 p-5 md:col-span-2 md:p-8 lg:col-span-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]"
      aria-labelledby="pr-profile"
    >
      <div>
        <h2 id="pr-profile" class="section-title md:text-[1.5rem]">{t('progress.profile')}</h2>
        {#if shown.length >= 3}
          <div class="mx-auto max-w-md">
            <Radar
              axes={shown.map((a) => ({
                label: axisName(a.axis),
                index: clampIndex(a.index ?? 100),
              }))}
              {summary}
            />
          </div>
          <p class="flex items-center justify-center gap-3 text-sm text-muted" aria-hidden="true">
            <span class="inline-block h-[3px] w-4 rounded bg-accent"></span>{t('progress.now')}
            <span class="ms-3 inline-block w-4 border-t-2 border-dotted border-muted"></span>{t(
              'progress.start',
            )}
          </p>
        {:else}
          <p class="mt-2">{t('progress.profile.soon')}</p>
        {/if}
      </div>
      <div class="lg:self-center">
        <ul class="mt-4 grid gap-x-6 sm:grid-cols-2 lg:grid-cols-1">
          {#each axes as a (a.axis)}
            <li class="flex items-center justify-between gap-3 border-b border-line py-2.5">
              <span>{axisName(a.axis)}</span>
              {#if a.index !== undefined}
                <span class="flex items-center gap-3">
                  <Sparkline points={a.trend} />
                  <b class="text-lg tabular-nums">{shownIndex(a.index)}</b>
                </span>
              {:else}
                <span class="text-sm text-muted">{t('progress.needed', { count: a.needed })}</span>
              {/if}
            </li>
          {/each}
        </ul>
        <p class="mt-3 text-sm text-muted">{t('progress.noisy')}</p>
      </div>
    </section>

    {#if stalled}
      <section class="card p-5 md:col-span-2 md:p-6 lg:col-span-12" aria-labelledby="pr-plateau">
        <h2 id="pr-plateau" class="section-title">{t('progress.plateau.title')}</h2>
        <p class="mt-1 text-muted">{t('progress.plateau.body')}</p>
      </section>
    {/if}

    <section class="card p-5 md:col-span-2 md:p-6 lg:col-span-5" aria-labelledby="pr-streak">
      <div class="mb-3 flex items-baseline justify-between gap-4">
        <h2 id="pr-streak" class="section-title">{t('home.week')}</h2>
        <p class="text-sm text-muted">
          {t('progress.week.days', { count: streak.thisWeek })},
          {t('progress.week.results', { count: weekResults })}
        </p>
      </div>
      <WeekRow days={week} practiced={days} {today} {locale} />
      <p class="mt-2 text-sm text-muted">{t('progress.week.note')}</p>
      <p class="mt-3 font-bold">
        {streak.current > 0
          ? t('streak.weeks', { count: streak.current })
          : t('streak.none', { count: DEFAULT_THRESHOLD })}
      </p>
      <p class="text-[0.9375rem] text-muted">
        {#if streak.onVacation}{t('streak.vacation')}{:else if streak.qualified}{t(
            'streak.done',
          )}{:else}{t('streak.needed', { count: streak.needed })}{/if}
        {#if streak.best > streak.current}{t('streak.best', { count: streak.best })}{/if}
      </p>
    </section>

    <section class="card p-5 md:p-6 lg:col-span-3" aria-labelledby="pr-medals">
      <h2 id="pr-medals" class="section-title">{t('progress.medals')}</h2>
      <ul class="mt-3 flex gap-5 text-xl font-bold tabular-nums">
        {#each ['gold', 'silver', 'bronze'] as const as m (m)}
          <li class="flex items-center gap-2">
            <span class="medal {m}" aria-hidden="true"></span>{tally[m]}<span class="sr-only">
              {t(`speed.medal.${m}`)}</span
            >
          </li>
        {/each}
      </ul>
    </section>
    <section class="card p-5 md:p-6 lg:col-span-4" aria-labelledby="pr-bests">
      <h2 id="pr-bests" class="section-title">{t('progress.bests')}</h2>
      {#if bests.length}
        <ul class="mt-2 divide-y divide-line">
          {#each bests as b (b.key)}
            <li class="flex justify-between gap-3 py-2 text-[0.9375rem]">
              <span>{resultLabel(b.result, b.key)}</span><b class="tabular-nums"
                >{resultFigure(b.result, b.key)}</b
              >
            </li>
          {/each}
        </ul>
      {:else}
        <p class="mt-2 text-muted">{t('progress.bests.none')}</p>
      {/if}
    </section>

    <section class="card p-5 md:col-span-2 md:p-6 lg:col-span-12" aria-labelledby="pr-badges">
      <h2 id="pr-badges" class="section-title">{t('progress.badges')}</h2>
      {#if earned.length}
        <ul class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {#each earned as b (b.id)}
            <li class="flex items-center gap-3">
              <span
                class="grid size-10 shrink-0 place-items-center rounded-full bg-tint-memory text-memory"
                aria-hidden="true">★</span
              >
              <span
                ><b class="block">{badgeName(b)}</b><span class="text-sm text-muted"
                  >{asDate(b.earned ?? today)}</span
                ></span
              >
            </li>
          {/each}
        </ul>
      {:else}
        <p class="mt-2 text-muted">{t('progress.badges.none')}</p>
      {/if}
      {#if next.length}
        <h3 class="mt-5 text-sm font-bold text-muted">{t('progress.badges.next')}</h3>
        <ul class="mt-2 space-y-2">
          {#each next as b (b.id)}
            <li class="flex items-center justify-between gap-3 text-[0.9375rem]">
              <span>{badgeName(b)}</span><span class="text-muted tabular-nums"
                >{t('progress.of', { have: b.have, need: b.need })}</span
              >
            </li>
          {/each}
        </ul>
      {/if}
    </section>

    <section
      class="card p-5 md:col-span-2 md:p-6 lg:col-span-6 lg:self-start"
      aria-labelledby="pr-checks"
    >
      <h2 id="pr-checks" class="section-title">{t('progress.checks')}</h2>
      {#if checks.length}
        <div class="mt-2 overflow-x-auto">
          <table class="w-full text-[0.9375rem] tabular-nums">
            <thead class="text-start text-sm text-muted">
              <tr>
                <th scope="col" class="py-2 text-start font-bold">{t('progress.date')}</th>
                <th scope="col" class="py-2 text-end font-bold">{t('check.count.name')}</th>
                <th scope="col" class="py-2 text-end font-bold">{t('check.stroop.name')}</th>
                <th scope="col" class="py-2 text-end font-bold">{t('check.recall.name')}</th>
              </tr>
            </thead>
            <tbody>
              {#each [...checks].reverse() as c (c.id)}
                <tr class="border-t border-line">
                  <th scope="row" class="py-2 text-start font-normal">{asDate(c.day)}</th>
                  <td class="py-2 text-end"
                    >{c.p.c !== undefined ? formatClock(c.p.c) : t('check.skipped')}</td
                  >
                  <td class="py-2 text-end"
                    >{c.p.sx !== undefined ? formatClock(c.p.sx) : t('check.skipped')}</td
                  >
                  <td class="py-2 text-end"
                    >{c.p.r !== undefined ? `${c.p.r}/30` : t('check.skipped')}</td
                  >
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {:else}
        <p class="mt-2 text-muted">
          {t('progress.checks.none')}
          <a class="text-link" href={href('games/self-check/')}>{t('home.check.go')}</a>
        </p>
      {/if}
    </section>

    <section class="card p-5 md:col-span-2 md:p-6 lg:col-span-6" aria-labelledby="pr-history">
      <h2 id="pr-history" class="section-title">{t('progress.history')}</h2>
      {#if history.length}
        <ul class="mt-2 divide-y divide-line">
          {#each history as h (h.ts)}
            <li class="flex items-center justify-between gap-3 py-2.5 text-[0.9375rem]">
              <span>
                <span class="block"
                  >{h.kind === 'result' ? resultLabel(h.r) : t('game.selfCheck')}</span
                >
                <span class="text-sm text-muted">{asDate(h.day)}</span>
              </span>
              {#if h.kind === 'result'}
                {@const medal = h.r.g === 'speed-math' ? speedMathMedal(h.r) : null}
                <b class="flex items-center gap-2 tabular-nums">
                  {#if medal}<span class="medal {medal}" aria-hidden="true"></span><span
                      class="sr-only">{t(`speed.medal.${medal}`)}</span
                    >{/if}
                  {h.r.ok ? resultFigure(h.r) : t(h.r.c.cu ? 'custom.chip' : 'progress.notCounted')}
                </b>
              {/if}
            </li>
          {/each}
        </ul>
      {:else}
        <p class="mt-2 text-muted">
          {t('progress.history.none')} <a class="text-link" href={href('')}>{t('home.start')}</a>
        </p>
      {/if}
    </section>
  </div>
{/if}

<style>
  .medal {
    display: inline-block;
    width: 0.875rem;
    height: 0.875rem;
    border-radius: 50%;
  }
  .medal.gold {
    background: #d4aa3f;
  }
  .medal.silver {
    background: #aeb3ba;
  }
  .medal.bronze {
    background: #c07b4e;
  }
</style>
