<script lang="ts">
  import { readSettings } from '../../data/settings.ts';
  import { weekStartFrom } from '../../lib/week.ts';
  import { downloadBackup, lastBackup } from '../../data/backup.ts';
  import { onMount } from 'svelte';
  import WeekRow from '../../components/WeekRow.svelte';
  import { gameName, games } from '../../config/games.ts';
  import { listActivity, type SessionPayload, type Stored } from '../../data/sessions.ts';
  import { GYM_MINUTES, MINUTES, planMinutes, type PlanSlot } from '../../engine/plan.ts';
  import Icon from '../../components/Icon.svelte';
  import type { IconName } from '../../lib/icons.ts';
  import { checkDue, localeWeekStart, weekOf } from '../../engine/sessions.ts';
  import { DEFAULT_THRESHOLD, streak as weekStreak } from '../../engine/streak.ts';
  import type { VacationPayload } from '../../data/sessions.ts';
  import { localDate } from '../../engine/time.ts';
  import { localePath } from '../../i18n/config.ts';
  import { useT, type MessageKey } from '../../i18n/index.ts';
  import { buildPlan, loadProgress } from './today.ts';
  import { firstFinishes, listPuzzles } from '../../data/puzzles.ts';
  import { puzzleFor } from '../../engine/puzzle/daily.ts';
  import { formatClock } from '../../engine/math/scoring.ts';

  const t = useT();
  const locale = document.documentElement.lang || 'en';
  const href = (path: string) => localePath(locale, path, import.meta.env.BASE_URL);
  const today = localDate(new Date());
  const todayPuzzle = puzzleFor(today);
  /** Today's puzzle: undefined while open, the time when solved, '' when the answer was shown. */
  let puzzleDone = $state<string | undefined>(undefined);
  let weekStart = $state(localeWeekStart(locale));
  const SNOOZE = 'mimynd:check-snooze';
  const BACKUP_SNOOZE = 'mimynd:backup-snooze';
  const DAY = 86_400_000;
  /** A saved copy older than this is stale. */
  const STALE_DAYS = 30;
  /** "Later" hides the backup reminder for this long. */
  const LATER_DAYS = 7;
  /** No reminder before there is something worth keeping. */
  const BACKUP_AFTER_SESSIONS = 3;

  let sessions = $state<Stored<SessionPayload>[]>([]);
  let checks = $state<number[]>([]);
  let vacations = $state<VacationPayload[]>([]);
  let slots = $state<PlanSlot[]>([]);
  let step = $state(0);
  let skipped = $state<number[]>([]);
  let snoozed = $state(false);
  let ready = $state(false);
  let backedUp = $state<number | undefined>();
  let backupLater = $state(false);

  const practiced = $derived(new Set(sessions.map((s) => s.day)));
  const doneToday = $derived(practiced.has(today));
  const week = $derived(weekOf(today, weekStart));
  const daysThisWeek = $derived(week.filter((d) => practiced.has(d)).length);
  const streak = $derived(weekStreak(practiced, today, weekStart, DEFAULT_THRESHOLD, vacations));
  const due = $derived(
    checkDue(
      sessions.map((s) => s.ts),
      checks,
    ) && !snoozed,
  );
  const detail = (id: string): MessageKey | undefined => games.find((g) => g.id === id)?.detail;
  const slotMinutes = (s: PlanSlot) => MINUTES[s.gameId]?.standard ?? GYM_MINUTES.standard;
  type RowState = 'done' | 'skipped' | 'next' | 'open';
  /** Once a plan was finished today, the list is what was played; until then, the plan. */
  const rows = $derived.by((): { slot: PlanSlot; state: RowState }[] => {
    const played = sessions.filter((s) => s.day === today).flatMap((s) => s.p.g);
    if (played.length)
      return [...new Set(played)].map((id) => ({
        slot: slots.find((s) => s.gameId === id) ?? { slot: 2, gameId: id },
        state: 'done',
      }));
    return slots.map((slot, i) => ({
      slot,
      state: i > step ? 'open' : i === step ? 'next' : skipped.includes(i) ? 'skipped' : 'done',
    }));
  });
  /** How many exercises of today's plan are done. */
  const done = $derived(rows.filter((r) => r.state === 'done').length);
  const leftMinutes = $derived(
    rows
      .filter((r) => r.state === 'next' || r.state === 'open')
      .reduce((sum, r) => sum + slotMinutes(r.slot), 0),
  );
  const gymDomain = $derived(doneToday ? undefined : slots.find((s) => s.domain)?.domain);
  /** One arc per exercise around the ring, with a small gap between them. */
  const arcs = $derived(
    rows.map((_, i) => ({
      rotate: -90 + (i * 360) / rows.length + 4,
      length: 100 / rows.length - 3,
    })),
  );

  onMount(async () => {
    weekStart = weekStartFrom((await readSettings()).weekStart, locale);
    const activity = await listActivity();
    void listPuzzles().then((l) => {
      const f = firstFinishes(l).get(today);
      puzzleDone = f ? (f.p.ok ? formatClock(f.p.ms) : '') : undefined;
    });
    sessions = activity.sessions;
    checks = activity.checks.map((c) => c.ts);
    vacations = activity.vacations;
    slots = buildPlan('standard', sessions, today);
    const saved = loadProgress(today, 'standard');
    step = saved?.step ?? 0;
    skipped = saved?.skipped ?? [];
    try {
      snoozed = localStorage.getItem(SNOOZE) === today;
    } catch {
      snoozed = false;
    }
    backedUp = lastBackup();
    try {
      backupLater = Number(localStorage.getItem(BACKUP_SNOOZE)) > Date.now() - LATER_DAYS * DAY;
    } catch {
      backupLater = false;
    }
    ready = true;
  });

  const backupDue = $derived(
    sessions.length >= BACKUP_AFTER_SESSIONS &&
      !backupLater &&
      (backedUp === undefined || Date.now() - backedUp > STALE_DAYS * DAY),
  );

  async function saveCopy() {
    await downloadBackup(today);
    backedUp = lastBackup();
  }

  function later() {
    backupLater = true;
    try {
      localStorage.setItem(BACKUP_SNOOZE, String(Date.now()));
    } catch {
      // Hidden for this visit only.
    }
  }

  function snooze() {
    snoozed = true;
    try {
      localStorage.setItem(SNOOZE, today);
    } catch {
      // Hidden for this visit only.
    }
  }
</script>

{#if ready}
  <div
    class="mt-6 grid grid-cols-[minmax(0,1fr)] gap-8 md:mt-8 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-12"
  >
    <section class="card plan" aria-labelledby="today-plan">
      <div class="plan-status">
        <div class="plan-ring">
          <svg
            viewBox="0 0 120 120"
            role="img"
            aria-label={t('home.plan.ring', { done, total: rows.length })}
          >
            {#each arcs as arc, i (i)}
              <circle
                cx="60"
                cy="60"
                r="52"
                pathLength="100"
                transform={`rotate(${arc.rotate} 60 60)`}
                stroke-dasharray={`${arc.length} ${100 - arc.length}`}
                class={rows[i]?.state === 'done' ? 'arc-done' : 'arc-open'}
              />
            {/each}
          </svg>
          <div class="plan-ring-text" aria-hidden="true">
            <b>{done}</b><span>{t('home.plan.of', { total: rows.length })}</span>
          </div>
        </div>
        <div>
          <h2 id="today-plan" class="section-title md:text-[1.5rem]">{t('home.plan')}</h2>
          {#if gymDomain}<p class="mt-1 text-muted">
              {t('home.plan.lead', { domain: t(`plan.domain.${gymDomain}`) })}
            </p>{/if}
          <p class="mt-2 flex items-center gap-2 text-[0.9375rem] font-bold text-muted">
            <Icon name="clock" class="size-5" />
            {done > 0 && !doneToday
              ? t('home.minutesLeft', { count: leftMinutes })
              : t('home.minutes', { count: planMinutes(slots, 'standard') })}
          </p>
        </div>
      </div>

      <div class="plan-main">
        <ol class="plan-list">
          {#each rows as { slot, state } (slot.gameId)}
            {@const name = gameName(slot.gameId)}
            {@const more = detail(slot.gameId)}
            {@const isNext = state === 'next'}
            {@const isDone = state === 'done'}
            <li class={['plan-row', isNext && 'is-next', isDone && 'is-done']}>
              <span
                class="tile-icon"
                data-tone={slot.slot === 2 && !isNext && !isDone ? 'memory' : undefined}
              >
                <Icon name={isDone ? 'check' : (slot.gameId as IconName)} />
              </span>
              <div class="min-w-0 flex-1">
                {#if isNext}<p class="text-sm font-extrabold text-accent">
                    {t('home.plan.next')}
                  </p>{:else if isDone}<p class="sr-only">
                    {t('home.plan.done')}
                  </p>{:else if state === 'skipped'}<p class="text-sm font-extrabold text-muted">
                    {t('home.plan.skipped')}
                  </p>{/if}
                <h3 class="plan-name">{name ? t(name) : slot.gameId}</h3>
                {#if slot.reason && slot.domain}
                  <p class="text-[0.9375rem] text-muted">
                    {t(`plan.why.${slot.reason}`, { domain: t(`plan.domain.${slot.domain}`) })}
                  </p>
                {:else if isNext && more}<p class="text-[0.9375rem] text-muted">{t(more)}</p>{/if}
              </div>
              <span class="hidden shrink-0 text-sm font-bold text-muted sm:block">
                {t('home.minutes', { count: slotMinutes(slot) })}
              </span>
            </li>
          {/each}
        </ol>
        {#if doneToday}
          <p class="mt-5 font-bold">{t('home.doneToday')}</p>
          <a class="btn-primary mt-4 w-full text-lg" href={href('practice/')}>{t('plan.more')}</a>
        {:else}
          <a class="btn-primary mt-5 w-full gap-2 text-lg" href={href('play/')}>
            <Icon name="play" class="size-5" />
            {step > 0 ? t('home.continue') : t('home.start')}
          </a>
          <p class="mt-3 text-center text-[0.9375rem] text-muted">
            {t('home.quick.lead')}
            <a class="text-link" href={href('play/?mode=quick')}>{t('home.quick')}</a>
          </p>
        {/if}
      </div>
    </section>

    <div class="side-col">
      {#if due}
        <section aria-labelledby="today-check">
          <h2 id="today-check" class="text-[1.0625rem] font-extrabold">{t('home.check.title')}</h2>
          <p class="mt-1 text-muted">{t('home.check.body')}</p>
          <div class="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
            <a class="btn-primary" href={href('games/self-check/')}>{t('home.check.go')}</a>
            <button type="button" class="text-link min-h-12" onclick={snooze}
              >{t('home.check.later')}</button
            >
          </div>
        </section>
      {/if}

      <section aria-labelledby="today-week">
        <div class="mb-3 flex items-baseline justify-between gap-4">
          <h2 id="today-week" class="text-[1.0625rem] font-extrabold">{t('home.week')}</h2>
          <p class="text-sm text-muted">{t('home.week.days', { count: daysThisWeek })}</p>
        </div>
        <WeekRow days={week} {practiced} {today} {locale} onGround />
        {#if streak.current > 0 || streak.best > 0}
          <p class="mt-3 text-[0.9375rem]">
            <b
              >{streak.current > 0
                ? t('streak.weeks', { count: streak.current })
                : t('streak.none', { count: DEFAULT_THRESHOLD })}</b
            >
            <span class="block text-muted">
              {#if streak.onVacation}{t('streak.vacation')}{:else if streak.qualified}{t(
                  'streak.done',
                )}{:else}{t('streak.needed', { count: streak.needed })}{/if}
            </span>
          </p>
        {/if}
      </section>

      <a class="puzzle-link" href={href('puzzle/')} data-puzzle-card>
        <span class="tile-icon" data-tone="memory">
          <Icon name={puzzleDone === undefined ? 'puzzle' : 'check'} />
        </span>
        <span class="min-w-0">
          <strong class="block text-[1.0625rem] font-extrabold"
            >{t('home.puzzle', {
              kind: t(`puzzle.kind.${todayPuzzle.kind}` as MessageKey),
            })}</strong
          >
          <span class="block text-[0.9375rem] text-muted">
            {puzzleDone === undefined
              ? t('home.puzzle.open')
              : puzzleDone
                ? t('puzzle.solvedIn', { time: puzzleDone })
                : t('puzzle.shownAnswer')}
          </span>
          {#if puzzleDone === undefined}<span
              class="mt-1 inline-flex items-center gap-1 font-bold text-memory"
              >{t('home.puzzle.play')}<Icon name="arrow-right" class="size-4" /></span
            >{/if}
        </span>
      </a>

      {#if backupDue}
        <section class="flex gap-3" aria-labelledby="today-backup">
          <Icon name="cloud" class="mt-0.5 text-muted" />
          <div>
            <h2 id="today-backup" class="font-bold">{t('home.backup.title')}</h2>
            <p class="mt-0.5 text-[0.9375rem] text-muted">
              {backedUp ? t('home.backup.stale') : t('home.backup.body')}
            </p>
            <div class="mt-1 flex flex-wrap items-center gap-x-6">
              <button type="button" class="text-link min-h-12" onclick={saveCopy}
                >{t('home.backup.save')}</button
              >
              <button
                type="button"
                class="min-h-12 font-bold text-muted hover:text-ink"
                onclick={later}>{t('home.backup.later')}</button
              >
            </div>
          </div>
        </section>
      {/if}
    </div>
  </div>
{/if}

<style>
  .plan {
    display: grid;
    gap: 1.25rem;
    padding: 1.25rem;
  }
  .plan-status {
    display: flex;
    align-items: center;
    gap: 1.25rem;
  }
  .plan-ring {
    position: relative;
    width: 5.5rem;
    flex: none;
  }
  .plan-ring svg {
    display: block;
    width: 100%;
    fill: none;
    stroke-width: 9;
    stroke-linecap: round;
  }
  .arc-done {
    stroke: var(--accent);
  }
  .arc-open {
    stroke: color-mix(in srgb, var(--ink) 14%, transparent);
  }
  .plan-ring-text {
    position: absolute;
    inset: 0;
    display: grid;
    place-content: center;
    text-align: center;
    line-height: 1;
  }
  .plan-ring-text b {
    font-size: 1.75rem;
    font-weight: 800;
  }
  .plan-ring-text span {
    margin-top: 0.25rem;
    font-size: 0.8125rem;
    font-weight: 700;
    color: var(--muted);
  }
  .plan-list {
    display: grid;
  }
  /* Large text on a small phone: the ring goes above its words. */
  .plan-status {
    flex-wrap: wrap;
  }
  .plan-status > div:last-child {
    min-width: min(100%, 10rem);
    flex: 1;
  }
  .plan-row {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding-block: 0.875rem;
    border-top: 1px solid var(--line);
  }
  .plan-row:first-child {
    border-top: 0;
    padding-top: 0;
  }
  .plan-row .tile-icon {
    width: 2.5rem;
    height: 2.5rem;
    background: var(--surface-2);
    color: var(--muted);
  }
  .plan-name {
    font-size: 1.0625rem;
    font-weight: 700;
  }
  .is-next .tile-icon {
    width: 3.25rem;
    height: 3.25rem;
    background: var(--accent);
    color: var(--on-accent);
  }
  .is-next .plan-name {
    font-size: 1.375rem;
    font-weight: 800;
  }
  .is-done .tile-icon {
    background: var(--tint);
    color: var(--accent);
  }
  .is-done .plan-name {
    color: var(--muted);
  }
  .side-col {
    display: grid;
    align-content: start;
    gap: 1.5rem;
  }
  .side-col > * + * {
    padding-top: 1.5rem;
    border-top: 1px solid var(--line);
  }
  .puzzle-link {
    display: flex;
    gap: 1rem;
    text-decoration: none;
  }
  .puzzle-link:hover strong {
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }
  @media (min-width: 48rem) {
    .plan {
      grid-template-columns: 13rem minmax(0, 1fr);
      gap: 2.5rem;
      padding: 2.25rem;
    }
    .plan-status {
      flex-direction: column;
      align-items: flex-start;
      padding-inline-end: 2.5rem;
      border-inline-end: 1px solid var(--line);
    }
    .plan-ring {
      width: 9rem;
    }
    .plan-ring-text b {
      font-size: 2.75rem;
    }
    .plan-ring-text span {
      font-size: 0.9375rem;
    }
  }
  @media (min-width: 48rem) and (max-width: 63.99rem) {
    .side-col {
      grid-template-columns: 1fr 1fr;
      column-gap: 2.5rem;
    }
    .side-col > * + * {
      padding-top: 0;
      border-top: 0;
    }
  }
</style>
