<script lang="ts">
  import { readSettings } from '../../data/settings.ts';
  import { weekStartFrom } from '../../lib/week.ts';
  import { onMount, tick, type Component } from 'svelte';
  import WeekRow from '../../components/WeekRow.svelte';
  import { gameName } from '../../config/games.ts';
  import {
    listActivity,
    recordSession,
    type SessionMode,
    type SessionPayload,
    type Stored,
  } from '../../data/sessions.ts';
  import type { PlanSlot } from '../../engine/plan.ts';
  import { checkDue, localeWeekStart, weekOf } from '../../engine/sessions.ts';
  import { localDate } from '../../engine/time.ts';
  import { localePath } from '../../i18n/config.ts';
  import { useT } from '../../i18n/index.ts';
  import { buildPlan, clearProgress, loadProgress, saveProgress } from './today.ts';

  // Each exercise loads when its turn comes, so the plan opens quickly; the service worker keeps
  // all of them for offline use.
  type Game = Component<any>;
  const games: Record<string, () => Promise<{ default: Game }>> = {
    'speed-math': () => import('../speed-math/SpeedMath.svelte'),
    'read-aloud': () => import('../read-aloud/ReadAloud.svelte'),
    'n-back': () => import('../n-back/NBack.svelte'),
    'spatial-span': () => import('../spatial-span/SpatialSpan.svelte'),
    'word-list': () => import('../word-list/WordList.svelte'),
    'name-face': () => import('../name-face/NameFace.svelte'),
    'picture-recall': () => import('../picture-recall/PictureRecall.svelte'),
    'go-no-go': () => import('../go-no-go/GoNoGo.svelte'),
    'trail-making': () => import('../trail-making/TrailMaking.svelte'),
    'visual-search': () => import('../visual-search/VisualSearch.svelte'),
  };

  async function load(id: string | undefined): Promise<Game | undefined> {
    const loader = id ? games[id] : undefined;
    const game = loader ? (await loader()).default : undefined;
    // Fetch the next exercise in the background so the switch is instant.
    const nextId = slots[step + 1]?.gameId;
    if (nextId) void games[nextId]?.();
    return game;
  }

  /** The props each exercise takes inside the plan. */
  function propsFor(id: string): Record<string, unknown> {
    const quick = mode === 'quick';
    if (id === 'speed-math') return { mode: 'plan', planCount: quick ? 10 : 20, onDone: next };
    if (id === 'read-aloud')
      return { mode: 'plan', length: quick ? 'short' : 'medium', onDone: next };
    return { mode: 'plan', quick, onDone: next };
  }

  const t = useT();
  const locale = document.documentElement.lang || 'en';
  const href = (path: string) => localePath(locale, path, import.meta.env.BASE_URL);
  const mode: SessionMode =
    new URLSearchParams(location.search).get('mode') === 'quick' ? 'quick' : 'standard';
  const today = localDate(new Date());
  let weekStart = $state(localeWeekStart(locale));

  let slots = $state<PlanSlot[]>([]);
  let step = $state(0);
  let sessions = $state<Stored<SessionPayload>[]>([]);
  let checks = $state<number[]>([]);
  let finished = $state(false);
  let ready = $state(false);
  let doneHeading: HTMLElement | undefined = $state();

  const practiced = $derived(new Set(sessions.map((s) => s.day)));
  const due = $derived(
    checkDue(
      sessions.map((s) => s.ts),
      checks,
    ),
  );

  onMount(async () => {
    weekStart = weekStartFrom((await readSettings()).weekStart, locale);
    const activity = await listActivity();
    sessions = activity.sessions;
    checks = activity.checks.map((c) => c.ts);
    slots = buildPlan(mode, sessions, today);
    const saved = loadProgress(today);
    step = saved && saved.mode === mode ? Math.min(saved.step, slots.length - 1) : 0;
    ready = true;
  });

  async function next() {
    if (step + 1 < slots.length) {
      step += 1;
      saveProgress({ day: today, mode, step });
      window.scrollTo({ top: 0 });
      return;
    }
    const payload: SessionPayload = { m: mode, g: slots.map((s) => s.gameId) };
    try {
      const event = await recordSession(payload);
      sessions = [...sessions, { id: event.id, ts: event.ts, day: event.day, p: payload }];
    } catch {
      // The day still shows as done here; it is only not saved.
    }
    clearProgress();
    finished = true;
    window.scrollTo({ top: 0 });
    await tick();
    doneHeading?.focus();
  }
</script>

{#if ready}
  {#if finished}
    <section class="space-y-5">
      <h2 bind:this={doneHeading} tabindex="-1" class="text-[2rem] font-extrabold outline-none">
        {t('plan.finished')}
      </h2>
      <p class="text-lg text-muted">{t('plan.finished.body')}</p>
      <div class="card px-5 py-4">
        <p class="mb-3 text-sm font-bold text-muted">{t('home.week')}</p>
        <WeekRow days={weekOf(today, weekStart)} {practiced} {today} {locale} />
      </div>
      {#if due}
        <div class="card px-5 py-4">
          <p class="font-bold">{t('home.check.title')}</p>
          <p class="mt-1 text-muted">{t('home.check.body')}</p>
          <a class="btn-primary mt-4" href={href('games/self-check/')}>{t('home.check.go')}</a>
        </div>
      {/if}
      <div class="flex flex-col gap-3 sm:flex-row">
        <a class="btn-primary flex-1" href={href('practice/')}>{t('plan.more')}</a>
        <a
          class="flex min-h-12 flex-1 items-center justify-center rounded-[1.125rem] bg-surface-2 px-6 font-bold no-underline"
          href={href('')}>{t('plan.home')}</a
        >
      </div>
    </section>
  {:else}
    <ol class="focus-hide mb-6 flex flex-wrap gap-x-5 gap-y-2 text-sm" aria-label={t('plan.steps')}>
      {#each slots as slot, i (slot.gameId)}
        {@const name = gameName(slot.gameId)}
        <li
          class={['flex items-center gap-2', i === step ? 'font-bold text-ink' : 'text-muted']}
          aria-current={i === step ? 'step' : undefined}
        >
          <span
            class={[
              'grid size-7 place-items-center rounded-full text-xs font-bold',
              i < step
                ? 'bg-accent text-on-accent'
                : i === step
                  ? 'bg-tint text-accent ring-2 ring-accent'
                  : 'border border-line',
            ]}
            aria-hidden="true">{i < step ? '✓' : i + 1}</span
          >
          {name ? t(name) : slot.gameId}
        </li>
      {/each}
    </ol>
    {#key step}
      {@const id = slots[step]?.gameId}
      {#await load(id) then Game}
        {#if Game && id}
          <Game {...propsFor(id)} />
        {/if}
      {/await}
    {/key}
  {/if}
{/if}
