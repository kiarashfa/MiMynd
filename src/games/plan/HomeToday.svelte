<script lang="ts">
  import { readSettings } from '../../data/settings.ts';
  import { weekStartFrom } from '../../lib/week.ts';
  import { downloadBackup, lastBackup } from '../../data/backup.ts';
  import { onMount } from 'svelte';
  import WeekRow from '../../components/WeekRow.svelte';
  import { gameName, games } from '../../config/games.ts';
  import { listActivity, type SessionPayload, type Stored } from '../../data/sessions.ts';
  import { planMinutes, type PlanSlot } from '../../engine/plan.ts';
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
    const saved = loadProgress(today);
    step = saved?.mode === 'standard' ? saved.step : 0;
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
  {#if backupDue}
    <section class="card mt-8 px-5 py-4" aria-labelledby="today-backup">
      <h2 id="today-backup" class="font-bold">{t('home.backup.title')}</h2>
      <p class="mt-1 text-muted">{backedUp ? t('home.backup.stale') : t('home.backup.body')}</p>
      <div class="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <button type="button" class="btn-primary" onclick={saveCopy}>{t('home.backup.save')}</button
        >
        <button type="button" class="text-link min-h-12" onclick={later}
          >{t('home.backup.later')}</button
        >
      </div>
    </section>
  {/if}
  <section class="card mt-8 px-5 pt-2 pb-5" aria-labelledby="today-plan">
    <div class="flex items-baseline justify-between gap-4 pt-4 pb-1">
      <h2 id="today-plan" class="text-sm font-bold text-muted">{t('home.plan')}</h2>
      <p class="text-sm text-muted">
        {t('home.minutes', { count: planMinutes(slots, 'standard') })}
      </p>
    </div>
    <ol>
      {#each slots as slot, i (slot.gameId)}
        {@const name = gameName(slot.gameId)}
        {@const more = detail(slot.gameId)}
        <li class="flex items-center gap-4 border-b border-line py-3.5 last:border-b-0">
          <span
            class={[
              'grid size-10 shrink-0 place-items-center rounded-[0.875rem] font-bold',
              doneToday || i < step
                ? 'bg-accent text-on-accent'
                : slot.slot === 2
                  ? 'bg-tint-memory text-memory'
                  : 'bg-tint text-accent',
            ]}
            aria-hidden="true">{doneToday || i < step ? '✓' : i + 1}</span
          >
          <span>
            <strong class="block text-[1.0625rem] font-bold">{name ? t(name) : slot.gameId}</strong>
            {#if slot.reason && slot.domain}
              <span class="text-[0.9375rem] text-muted"
                >{t(`plan.why.${slot.reason}`, {
                  domain: t(`plan.domain.${slot.domain}`),
                })}</span
              >
            {:else if more}<span class="text-[0.9375rem] text-muted">{t(more)}</span>{/if}
          </span>
        </li>
      {/each}
    </ol>
    {#if doneToday}
      <p class="mt-3 font-bold">{t('home.doneToday')}</p>
      <a class="btn-primary mt-4 w-full" href={href('practice/')}>{t('plan.more')}</a>
    {:else}
      <a class="btn-primary mt-3 w-full text-lg" href={href('play/')}
        >{step > 0 ? t('home.continue') : t('home.start')}</a
      >
    {/if}
  </section>
  {#if !doneToday}
    <p class="mt-3 text-center text-[0.9375rem] text-muted">
      {t('home.quick.lead')}
      <a class="text-link" href={href('play/?mode=quick')}>{t('home.quick')}</a>
    </p>
  {/if}

  <a
    class="card mt-4 flex items-center gap-4 px-5 py-4 no-underline hover:bg-surface-2"
    href={href('puzzle/')}
    data-puzzle-card
  >
    <span
      class="grid size-10 shrink-0 place-items-center rounded-[0.875rem] bg-tint-memory font-bold text-memory"
      aria-hidden="true">{puzzleDone === undefined ? '?' : '✓'}</span
    >
    <span>
      <strong class="block text-[1.0625rem] font-bold"
        >{t('home.puzzle', { kind: t(`puzzle.kind.${todayPuzzle.kind}` as MessageKey) })}</strong
      >
      <span class="text-[0.9375rem] text-muted">
        {puzzleDone === undefined
          ? t('home.puzzle.open')
          : puzzleDone
            ? t('puzzle.solvedIn', { time: puzzleDone })
            : t('puzzle.shownAnswer')}
      </span>
    </span>
  </a>

  <section class="card mt-4 px-5 py-4" aria-labelledby="today-week">
    <div class="mb-3 flex items-baseline justify-between gap-4">
      <h2 id="today-week" class="text-sm font-bold text-muted">{t('home.week')}</h2>
      <p class="text-sm text-muted">{t('home.week.days', { count: daysThisWeek })}</p>
    </div>
    <WeekRow days={week} {practiced} {today} {locale} />
    {#if streak.current > 0 || streak.best > 0}
      <p class="mt-3 text-[0.9375rem]">
        <b
          >{streak.current > 0
            ? t('streak.weeks', { count: streak.current })
            : t('streak.none', { count: DEFAULT_THRESHOLD })}</b
        >
        <span class="text-muted">
          {#if streak.onVacation}{t('streak.vacation')}{:else if streak.qualified}{t(
              'streak.done',
            )}{:else}{t('streak.needed', {
              count: streak.needed,
            })}{/if}
        </span>
      </p>
    {/if}
  </section>

  {#if due}
    <section class="card mt-4 px-5 py-4" aria-labelledby="today-check">
      <h2 id="today-check" class="font-bold">{t('home.check.title')}</h2>
      <p class="mt-1 text-muted">{t('home.check.body')}</p>
      <div class="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <a class="btn-primary" href={href('games/self-check/')}>{t('home.check.go')}</a>
        <button type="button" class="text-link min-h-12" onclick={snooze}
          >{t('home.check.later')}</button
        >
      </div>
    </section>
  {/if}
{/if}
