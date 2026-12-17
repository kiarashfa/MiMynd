<script lang="ts">
  import { readSettings } from '../../data/settings.ts';
  import { weekStartFrom } from '../../lib/week.ts';
  import { onMount, tick } from 'svelte';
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
  import GoNoGo from '../go-no-go/GoNoGo.svelte';
  import NameFace from '../name-face/NameFace.svelte';
  import TrailMaking from '../trail-making/TrailMaking.svelte';
  import VisualSearch from '../visual-search/VisualSearch.svelte';
  import NBack from '../n-back/NBack.svelte';
  import PictureRecall from '../picture-recall/PictureRecall.svelte';
  import ReadAloud from '../read-aloud/ReadAloud.svelte';
  import SpatialSpan from '../spatial-span/SpatialSpan.svelte';
  import WordList from '../word-list/WordList.svelte';
  import SpeedMath from '../speed-math/SpeedMath.svelte';
  import { buildPlan, clearProgress, loadProgress, saveProgress } from './today.ts';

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
      {#if slots[step]?.gameId === 'speed-math'}
        <SpeedMath mode="plan" planCount={mode === 'quick' ? 10 : 20} onDone={next} />
      {:else if slots[step]?.gameId === 'read-aloud'}
        <ReadAloud mode="plan" length={mode === 'quick' ? 'short' : 'medium'} onDone={next} />
      {:else if slots[step]?.gameId === 'n-back'}
        <NBack mode="plan" quick={mode === 'quick'} onDone={next} />
      {:else if slots[step]?.gameId === 'spatial-span'}
        <SpatialSpan mode="plan" quick={mode === 'quick'} onDone={next} />
      {:else if slots[step]?.gameId === 'word-list'}
        <WordList mode="plan" quick={mode === 'quick'} onDone={next} />
      {:else if slots[step]?.gameId === 'name-face'}
        <NameFace mode="plan" quick={mode === 'quick'} onDone={next} />
      {:else if slots[step]?.gameId === 'picture-recall'}
        <PictureRecall mode="plan" quick={mode === 'quick'} onDone={next} />
      {:else if slots[step]?.gameId === 'go-no-go'}
        <GoNoGo mode="plan" quick={mode === 'quick'} onDone={next} />
      {:else if slots[step]?.gameId === 'trail-making'}
        <TrailMaking mode="plan" quick={mode === 'quick'} onDone={next} />
      {:else if slots[step]?.gameId === 'visual-search'}
        <VisualSearch mode="plan" quick={mode === 'quick'} onDone={next} />
      {/if}
    {/key}
  {/if}
{/if}
