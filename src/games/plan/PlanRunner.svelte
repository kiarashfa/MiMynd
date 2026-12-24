<script lang="ts">
  import { play } from '../../lib/sound/play.ts';
  import { readSettings } from '../../data/settings.ts';
  import { weekStartFrom } from '../../lib/week.ts';
  import { onMount, setContext, tick, type Component } from 'svelte';
  import Icon from '../../components/Icon.svelte';
  import WeekRow from '../../components/WeekRow.svelte';
  import { gameName } from '../../config/games.ts';
  import {
    listActivity,
    recordSession,
    type SessionMode,
    type SessionPayload,
    type Stored,
  } from '../../data/sessions.ts';
  import { removeEvents } from '../../data/events.ts';
  import type { PlanSlot } from '../../engine/plan.ts';
  import { checkDue, localeWeekStart, weekOf } from '../../engine/sessions.ts';
  import { localDate } from '../../engine/time.ts';
  import { localePath } from '../../i18n/config.ts';
  import { useT } from '../../i18n/index.ts';
  import { PLAN_KEY, type PlanInfo } from '../frame/plan.ts';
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
    'rule-switch': () => import('../rule-switch/RuleSwitch.svelte'),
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
  /** Every step was passed over: there is nothing to praise and no day to count. */
  let nothing = $state(false);
  let ready = $state(false);
  let doneHeading: HTMLElement | undefined = $state();

  // The exercises draw the three segments of the plan themselves (see src/games/frame).
  setContext<PlanInfo>(PLAN_KEY, {
    get names() {
      return slots.map((slot) => {
        const name = gameName(slot.gameId);
        return name ? t(name) : slot.gameId;
      });
    },
    get step() {
      return step;
    },
    reached,
    unreached,
    skip,
  });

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
    const saved = loadProgress(today, mode);
    step = saved ? Math.min(saved.step, slots.length - 1) : 0;
    skipped = saved?.skipped ?? [];
    ready = true;
  });

  let skipped: number[] = [];
  let recorded: Promise<string | undefined> | undefined;

  const keep = (at: number) => saveProgress({ day: today, mode, step: at, skipped });

  /** Records the finished plan, once. A plan with every step passed over is no practice. */
  function record() {
    return (recorded ??= (async () => {
      const done = slots.filter((_, i) => !skipped.includes(i)).map((s) => s.gameId);
      if (!done.length) return undefined;
      const payload: SessionPayload = { m: mode, g: done };
      try {
        const event = await recordSession(payload);
        sessions = [...sessions, { id: event.id, ts: event.ts, day: event.day, p: payload }];
        return event.id;
      } catch {
        // The day still shows as done here; it is only not saved.
        return undefined;
      }
    })());
  }

  function reached() {
    skipped = skipped.filter((i) => i !== step);
    if (step + 1 < slots.length) keep(step + 1);
    else
      void record().then(() => {
        clearProgress(mode);
      });
  }

  async function unreached() {
    const id = await recorded;
    recorded = undefined;
    if (id) {
      await removeEvents([id]);
      sessions = sessions.filter((s) => s.id !== id);
    }
    keep(step);
  }

  async function next() {
    if (step + 1 < slots.length) {
      step += 1;
      window.scrollTo({ top: 0 });
      return;
    }
    await record();
    clearProgress(mode);
    nothing = skipped.length >= slots.length;
    finished = true;
    if (!nothing) play('plan');
    window.scrollTo({ top: 0 });
    await tick();
    doneHeading?.focus();
  }

  function skip() {
    skipped = [...skipped, step];
    if (step + 1 < slots.length) keep(step + 1);
    void next();
  }
</script>

{#if ready}
  {#if finished}
    <div class="ex-result">
      <section class="ex-score card">
        {#if !nothing}<span class="ex-check"><Icon name="check" /></span>{/if}
        <h1 bind:this={doneHeading} tabindex="-1" class="ex-title mt-4">
          {t(nothing ? 'plan.nothing' : 'plan.finished')}
        </h1>
        <p class="ex-detail">{t(nothing ? 'plan.nothing.body' : 'plan.finished.body')}</p>
        <div class="ex-week">
          <p class="label">{t('home.week')}</p>
          <WeekRow days={weekOf(today, weekStart)} {practiced} {today} {locale} />
        </div>
      </section>
      <div class="ex-after">
        {#if due}
          <div class="ex-due">
            <div>
              <p class="font-bold">{t('home.check.title')}</p>
              <p class="ex-small">{t('home.check.body')}</p>
            </div>
            <a class="btn-secondary" href={href('games/self-check/')}>{t('home.check.go')}</a>
          </div>
        {/if}
        <div class="ex-actions">
          <a class="btn-primary" href={href('practice/')}>{t('plan.more')}</a>
          <a class="btn-secondary" href={href('')}>{t('plan.home')}</a>
        </div>
      </div>
    </div>
  {:else}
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
