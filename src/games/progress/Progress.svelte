<script lang="ts">
  import { readSettings } from '../../data/settings.ts';
  import { weekStartFrom } from '../../lib/week.ts';
  import { onMount } from 'svelte';
  import Radar from '../../components/Radar.svelte';
  import Sparkline from '../../components/Sparkline.svelte';
  import WeekRow from '../../components/WeekRow.svelte';
  import { games } from '../../config/games.ts';
  import { listPuzzles } from '../../data/puzzles.ts';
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
    puzzleDays = solvedOnTheDay(
      (await listPuzzles()).map((x) => ({ day: x.day, d: x.p.d, ok: x.p.ok })),
    );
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

  const percent = new Intl.NumberFormat(locale, { style: 'percent' });
  const relaxed = (r: GameResult) =>
    'pace' in r && r.pace === 'relaxed' ? ` · ${t('progress.relaxed')}` : '';
  /** The span direction a personal-best key is about, if any. */
  const keyDirection = (key?: string) =>
    key?.match(/^spatial-span:([fb]):/)?.[1] as 'f' | 'b' | undefined;

  function resultLabel(r: GameResult, key?: string): string {
    switch (r.g) {
      case 'speed-math': {
        const format = t(r.c.f === 'sheet' ? 'speed.format.sheet' : 'speed.format.cards');
        const input = t(r.im === 'touch' ? 'progress.input.touch' : 'progress.input.keyboard');
        return `${t('game.speedMath')} · ${format} · ${r.c.n} · ${input}${relaxed(r)}`;
      }
      case 'read-aloud':
        return `${t('game.readAloud')} · ${t(`read.length.${r.c.len}` as MessageKey)}`;
      case 'n-back':
        return `${t('game.nBack')}${relaxed(r)}`;
      case 'spatial-span': {
        const d = keyDirection(key);
        return `${t('game.spatialSpan')}${d ? ` · ${t(d === 'f' ? 'span.forward' : 'span.backward')}` : ''}${relaxed(r)}`;
      }
      case 'word-list':
        return `${t('game.wordList')} · ${t('words.size', { count: r.c.n })}${relaxed(r)}`;
      case 'name-face':
        return r.c.m === 'recall'
          ? `${t('game.nameFace')} · ${t('nf.famous.tier', { n: r.c.tr ?? 1 })}${relaxed(r)}`
          : `${t('game.nameFace')} · ${t('nf.pairs', { count: r.c.n })}${relaxed(r)}`;
      case 'picture-recall':
        return `${t('game.pictureRecall')} · ${t('pics.levelName', { n: r.c.l, count: r.m.k })}${relaxed(r)}`;
      case 'go-no-go':
        return `${t('game.goNoGo')} · ${t(r.im === 'touch' ? 'progress.input.touch' : 'progress.input.keyboard')}${relaxed(r)}`;
      case 'trail-making': {
        const p = key?.match(/^trail-making:([ab]):/)?.[1];
        return `${t('game.trailMaking')}${p ? ` · ${t(p === 'a' ? 'trail.partA' : 'trail.partB')}` : ''}${relaxed(r)}`;
      }
      case 'visual-search':
        return `${t('game.visualSearch')} · ${t('nback.level')} ${r.c.l}${relaxed(r)}`;
    }
  }

  function resultFigure(r: GameResult, key?: string): string {
    switch (r.g) {
      case 'speed-math':
        return formatClock(r.m.ms);
      case 'read-aloud':
        return t('read.wpm.short', { wpm: whole.format(r.m.wpm) });
      case 'n-back':
        return t('nback.figure', { n: r.c.n, percent: percent.format(r.m.acc) });
      case 'spatial-span': {
        const d = keyDirection(key);
        if (d) return t('span.blocks', { count: r.m[d] ?? 0 });
        return [
          r.m.f ? `${t('span.forward')} ${r.m.f}` : '',
          r.m.b ? `${t('span.backward')} ${r.m.b}` : '',
        ]
          .filter(Boolean)
          .join(' · ');
      }
      case 'word-list':
      case 'name-face':
        return t('words.score', { n: r.m.f, total: r.c.n });
      case 'picture-recall':
        return t('words.score', { n: Math.max(0, r.m.h - r.m.fa), total: r.m.k });
      case 'go-no-go':
        return t('gng.ms', { ms: whole.format(r.m.rt) });
      case 'trail-making': {
        const p = key?.match(/^trail-making:([ab]):/)?.[1] as 'a' | 'b' | undefined;
        if (p) return formatClock(r.m[p] ?? 0);
        return [r.m.a, r.m.b]
          .filter((v): v is number => !!v)
          .map(formatClock)
          .join(' · ');
      }
      case 'visual-search':
        return t('search.seconds', { s: (r.m.ms / 1000).toFixed(1) });
    }
  }

  function badgeName(b: Badge) {
    return t(`badge.${b.id}` as MessageKey);
  }
</script>

{#if ready}
  <div class="space-y-6">
    <section class="card px-5 py-5" aria-labelledby="pr-profile">
      <h2 id="pr-profile" class="text-sm font-bold text-muted">{t('progress.profile')}</h2>
      {#if shown.length >= 3}
        <Radar
          axes={shown.map((a) => ({ label: axisName(a.axis), index: clampIndex(a.index ?? 100) }))}
          {summary}
        />
        <p class="flex items-center justify-center gap-3 text-sm text-muted" aria-hidden="true">
          <span class="inline-block h-[3px] w-4 rounded bg-accent"></span>{t('progress.now')}
          <span class="ms-3 inline-block w-4 border-t-2 border-dotted border-muted"></span>{t(
            'progress.start',
          )}
        </p>
      {:else}
        <p class="mt-2">{t('progress.profile.soon')}</p>
      {/if}
      <ul class="mt-4 grid gap-x-6 sm:grid-cols-2">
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
    </section>

    {#if stalled}
      <section class="card px-5 py-4" aria-labelledby="pr-plateau">
        <h2 id="pr-plateau" class="font-bold">{t('progress.plateau.title')}</h2>
        <p class="mt-1 text-muted">{t('progress.plateau.body')}</p>
      </section>
    {/if}

    <section class="card px-5 py-4" aria-labelledby="pr-streak">
      <div class="mb-3 flex items-baseline justify-between gap-4">
        <h2 id="pr-streak" class="text-sm font-bold text-muted">{t('home.week')}</h2>
        <p class="text-sm text-muted">
          {t('progress.week.summary', { days: streak.thisWeek, results: weekResults })}
        </p>
      </div>
      <WeekRow days={week} practiced={days} {today} {locale} />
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

    <div class="grid gap-6 sm:grid-cols-2">
      <section class="card px-5 py-4" aria-labelledby="pr-medals">
        <h2 id="pr-medals" class="text-sm font-bold text-muted">{t('progress.medals')}</h2>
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
      <section class="card px-5 py-4" aria-labelledby="pr-bests">
        <h2 id="pr-bests" class="text-sm font-bold text-muted">{t('progress.bests')}</h2>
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
    </div>

    <section class="card px-5 py-4" aria-labelledby="pr-badges">
      <h2 id="pr-badges" class="text-sm font-bold text-muted">{t('progress.badges')}</h2>
      {#if earned.length}
        <ul class="mt-3 grid gap-3 sm:grid-cols-2">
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

    <section class="card px-5 py-4" aria-labelledby="pr-checks">
      <h2 id="pr-checks" class="text-sm font-bold text-muted">{t('progress.checks')}</h2>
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
                  <td class="py-2 text-end">{c.p.c !== undefined ? formatClock(c.p.c) : '·'}</td>
                  <td class="py-2 text-end">{c.p.sx !== undefined ? formatClock(c.p.sx) : '·'}</td>
                  <td class="py-2 text-end">{c.p.r !== undefined ? `${c.p.r}/30` : '·'}</td>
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

    <section class="card px-5 py-4" aria-labelledby="pr-history">
      <h2 id="pr-history" class="text-sm font-bold text-muted">{t('progress.history')}</h2>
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
                  {h.r.ok ? resultFigure(h.r) : t('progress.notCounted')}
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
