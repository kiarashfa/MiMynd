<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { requestPersistence } from '../../data/persist.ts';
  import {
    listResults,
    recordResult,
    type SpeedMathResult,
    type StoredResult,
  } from '../../data/results.ts';
  import {
    answerLength,
    generateSheet,
    type Op,
    type Problem,
  } from '../../engine/math/problems.ts';
  import {
    formatClock,
    medalFor,
    summarizeRun,
    targetsFor,
    type AnswerRecord,
    type Format,
    type InputMethod,
    type Medal,
    type Pace,
    type RunSummary,
  } from '../../engine/math/scoring.ts';
  import { newSeed } from '../../engine/rng.ts';
  import { readSettings } from '../../data/settings.ts';
  import { useT, type MessageKey } from '../../i18n/index.ts';
  import {
    bestFor,
    goalFor,
    insightFor,
    levelFor,
    type Insight,
    type SheetKey,
  } from './history.ts';

  interface Props {
    /** `plan`: one worksheet of `planCount` problems inside the daily plan, then `onDone`. */
    mode?: 'free' | 'plan';
    planCount?: number;
    onDone?: () => void;
  }
  let { mode = 'free', planCount = 20, onDone }: Props = $props();

  const t = useT();
  const locale = document.documentElement.lang || 'en';
  const decimal = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const percent = new Intl.NumberFormat(locale, { style: 'percent' });
  const SYMBOL: Record<Op, string> = { '+': '+', '-': '−', x: '×', '/': '÷' };
  const WORD: Record<Op, MessageKey> = {
    '+': 'math.plus',
    '-': 'math.minus',
    x: 'math.times',
    '/': 'math.divided',
  };
  const LENGTHS = [10, 20, 50] as const;
  let likelyInput = $state<InputMethod>(
    matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard',
  );
  let pace = $state<Pace>('standard');
  let showKeypad = $state(true);

  type Phase = 'intro' | 'countdown' | 'running' | 'paused' | 'done';

  let phase = $state<Phase>('intro');
  let format = $state<Format>('sheet');
  // svelte-ignore state_referenced_locally
  let count = $state<number>(mode === 'plan' ? planCount : 20);
  let history = $state<StoredResult<SpeedMathResult>[]>([]);

  const level = $derived(levelFor(history));
  const introKey = $derived<SheetKey>({ format, count, input: likelyInput, pace });
  const best = $derived(bestFor(history, introKey));
  const goal = $derived(goalFor(history, introKey));

  // The run.
  let sheet = $state<Problem[]>([]);
  let index = $state(0);
  let typed = $state('');
  let wrongFlash = $state(false);
  let countdown = $state(3);
  let elapsed = $state(0);
  let announce = $state('');
  let runLevel = 1;
  let seed = '';
  let answers: AnswerRecord[] = [];
  let wrongHere = 0;
  let touchDigits = 0;
  let keyDigits = 0;
  let activeMs = 0;
  let segmentStart = 0;
  let pauses = 0;
  let frame = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  // The result.
  let summary = $state<RunSummary | null>(null);
  let medal = $state<Medal | null>(null);
  let isBest = $state(false);
  let insight = $state<Insight>({ kind: 'first' });
  let levelChange = $state<'up' | 'down' | null>(null);
  let resultTargets = $state({ gold: 0, silver: 0, bronze: 0 });

  let stage: HTMLElement | undefined = $state();
  let resultHeading: HTMLElement | undefined = $state();
  let pauseHeading: HTMLElement | undefined = $state();
  let grid: HTMLOListElement | undefined = $state();

  const current = $derived(sheet[index]);
  const spoken = (p: Problem) => `${p.a} ${t(WORD[p.op])} ${p.b}`;
  const mixLabel = (l: number) => t(`speed.mix.${l}` as MessageKey);

  onMount(() => {
    void listResults('speed-math').then((r) => (history = r));
    void readSettings().then((s) => {
      pace = s.pace;
      if (s.input !== 'auto') likelyInput = s.input;
      showKeypad = s.input !== 'keyboard';
    });
    const onVisibility = () => {
      if (document.hidden && phase === 'running') pause();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  });

  // Focus mode while a run is on: the page chrome hides (see global.css).
  $effect(() => {
    const on = phase === 'countdown' || phase === 'running' || phase === 'paused';
    if (on) document.body.dataset['focus'] = '';
    else delete document.body.dataset['focus'];
    return () => {
      delete document.body.dataset['focus'];
    };
  });

  // Keep the current problem in view on long worksheets.
  $effect(() => {
    if (phase !== 'running' || !grid) return;
    grid.querySelector('[aria-current="step"]')?.scrollIntoView({ block: 'nearest' });
  });

  function start() {
    seed = newSeed();
    runLevel = level;
    sheet = generateSheet(runLevel, count, seed);
    index = 0;
    typed = '';
    answers = [];
    wrongHere = touchDigits = keyDigits = 0;
    activeMs = elapsed = 0;
    pauses = 0;
    summary = null;
    countdown = 3;
    phase = 'countdown';
    const step = () => {
      countdown -= 1;
      if (countdown > 0) timer = setTimeout(step, 1000);
      else void begin();
    };
    timer = setTimeout(step, 1000);
  }

  async function begin() {
    phase = 'running';
    segmentStart = performance.now();
    tick_();
    await tick();
    stage?.focus();
    announce = current
      ? t('speed.problem', { n: 1, total: sheet.length, problem: spoken(current) })
      : '';
  }

  function tick_() {
    elapsed = activeMs + (performance.now() - segmentStart);
    frame = requestAnimationFrame(tick_);
  }

  async function pause() {
    if (phase !== 'running') return;
    cancelAnimationFrame(frame);
    activeMs += performance.now() - segmentStart;
    elapsed = activeMs;
    pauses += 1;
    phase = 'paused';
    await tick();
    pauseHeading?.focus();
  }

  async function resume() {
    if (phase !== 'paused') return;
    phase = 'running';
    segmentStart = performance.now();
    tick_();
    await tick();
    stage?.focus();
  }

  function stop() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    phase = 'intro';
  }

  function press(key: string, input: InputMethod) {
    if (phase !== 'running' || wrongFlash || !current) return;
    if (key === 'back') {
      typed = typed.slice(0, -1);
      return;
    }
    if (key === 'enter') {
      if (typed) check();
      return;
    }
    if (!/^\d$/.test(key) || typed.length >= 2) return;
    if (input === 'touch') touchDigits += 1;
    else keyDigits += 1;
    typed += key;
    if (typed.length >= answerLength(current)) check();
  }

  function check() {
    if (!current) return;
    if (Number(typed) !== current.answer) {
      wrongHere += 1;
      wrongFlash = true;
      announce = t('speed.wrong');
      timer = setTimeout(() => {
        wrongFlash = false;
        typed = '';
      }, 350);
      return;
    }
    answers.push({ wrong: wrongHere, input: touchDigits >= keyDigits ? 'touch' : 'keyboard' });
    wrongHere = touchDigits = keyDigits = 0;
    typed = '';
    index += 1;
    if (index >= sheet.length) {
      void finish();
      return;
    }
    const next = sheet[index];
    if (next)
      announce = t('speed.problem', { n: index + 1, total: sheet.length, problem: spoken(next) });
  }

  async function finish() {
    cancelAnimationFrame(frame);
    activeMs += performance.now() - segmentStart;
    elapsed = activeMs;
    const run = summarizeRun(answers, activeMs, pauses);
    const key: SheetKey = { format, count: sheet.length, input: run.input, pace };
    const earlier = history;
    const targets = targetsFor(format, run.input, pace);
    const previousBest = bestFor(earlier, key);
    summary = run;
    medal = run.valid ? medalFor(run.secondsPerProblem, targets) : null;
    isBest = run.valid && previousBest !== undefined && run.activeMs < previousBest;
    insight = insightFor(earlier, key, run.activeMs);
    resultTargets = {
      gold: targets.gold * sheet.length * 1000,
      silver: targets.silver * sheet.length * 1000,
      bronze: targets.bronze * sheet.length * 1000,
    };
    phase = 'done';

    const result: SpeedMathResult = {
      g: 'speed-math',
      c: { f: format, n: sheet.length, l: runLevel, s: seed },
      m: {
        ms: run.activeMs,
        ft: Math.round(run.firstTry * 1000) / 1000,
        w: run.wrong,
        pz: run.pauses,
        ...(medal ? { md: medal[0] as 'g' | 's' | 'b' } : {}),
      },
      im: run.input,
      pace,
      ok: run.valid,
    };
    try {
      const event = await recordResult(result);
      history = [...earlier, { id: event.id, ts: event.ts, day: event.day, r: result }];
      void requestPersistence();
    } catch {
      history = earlier;
    }
    const next = levelFor(history);
    levelChange = next > runLevel ? 'up' : next < runLevel ? 'down' : null;
    announce = `${medalText(medal)}. ${formatClock(run.activeMs)}.`;
    await tick();
    resultHeading?.focus();
  }

  function medalText(m: Medal | null) {
    return t(m ? (`speed.medal.${m}` as MessageKey) : 'speed.medal.none');
  }

  function insightText(i: Insight) {
    if (i.kind === 'faster' || i.kind === 'slower') {
      return t(`speed.insight.${i.kind}`, { seconds: decimal.format(i.diffMs / 1000) });
    }
    return t(`speed.insight.${i.kind}` as MessageKey);
  }

  function onKey(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (phase === 'paused' && event.key === 'Escape') {
      event.preventDefault();
      void resume();
      return;
    }
    if (phase !== 'running') return;
    const onButton = (event.target as HTMLElement | null)?.closest('button');
    if (event.key === 'Escape') {
      event.preventDefault();
      void pause();
    } else if (/^\d$/.test(event.key)) {
      event.preventDefault();
      press(event.key, 'keyboard');
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      press('back', 'keyboard');
    } else if (event.key === 'Enter' && !onButton) {
      event.preventDefault();
      press('enter', 'keyboard');
    }
  }
</script>

<svelte:window onkeydown={onKey} />

<div class="mx-auto w-full max-w-xl">
  <p class="sr-only" aria-live="polite">{announce}</p>

  {#if phase === 'intro'}
    <section aria-labelledby="sm-intro" class="space-y-6">
      <h2 id="sm-intro" class="sr-only">{t('game.speedMath')}</h2>
      <p class="text-lg text-muted">{t('speed.intro')}</p>
      <ul class="card space-y-2 px-5 py-4 text-[0.9375rem]">
        <li>{t('speed.tip.check')}</li>
        <li>{t('speed.tip.wrong')}</li>
        <li>{t('speed.tip.keys')}</li>
      </ul>

      {#if mode === 'free'}
        <fieldset>
          <legend class="mb-2 text-sm font-bold text-muted">{t('speed.format')}</legend>
          <div class="grid grid-cols-2 gap-2">
            {#each ['sheet', 'cards'] as const as f (f)}
              <label class="choice">
                <input
                  type="radio"
                  name="sm-format"
                  value={f}
                  bind:group={format}
                  class="sr-only"
                />
                <span>{t(f === 'sheet' ? 'speed.format.sheet' : 'speed.format.cards')}</span>
              </label>
            {/each}
          </div>
        </fieldset>

        <fieldset>
          <legend class="mb-2 text-sm font-bold text-muted">{t('speed.length')}</legend>
          <div class="grid grid-cols-3 gap-2">
            {#each LENGTHS as n (n)}
              <label class="choice">
                <input type="radio" name="sm-length" value={n} bind:group={count} class="sr-only" />
                <span>{n}</span>
              </label>
            {/each}
          </div>
        </fieldset>
      {/if}

      <dl class="card divide-y divide-line px-5">
        <div class="flex justify-between gap-4 py-3">
          <dt class="text-muted">{t('speed.mix')}</dt>
          <dd class="text-end font-bold">{mixLabel(level)}</dd>
        </div>
        <div class="flex justify-between gap-4 py-3">
          <dt class="text-muted">{t('speed.best')}</dt>
          <dd class="font-bold tabular-nums">
            {best === undefined ? t('speed.none') : formatClock(best)}
          </dd>
        </div>
        {#if goal !== undefined && best !== undefined && goal > best}
          <div class="flex justify-between gap-4 py-3">
            <dt class="text-muted">{t('speed.goal')}</dt>
            <dd class="font-bold tabular-nums">{formatClock(goal)}</dd>
          </div>
        {/if}
      </dl>

      <button type="button" class="btn-primary w-full text-lg" onclick={start}
        >{t('speed.start')}</button
      >
    </section>
  {:else if phase === 'countdown'}
    <section class="grid min-h-[22rem] place-items-center text-center" aria-live="assertive">
      <div>
        <p class="text-muted">{t('speed.ready')}</p>
        <p class="text-[5rem] leading-none font-extrabold tabular-nums">{countdown}</p>
      </div>
    </section>
  {:else if phase === 'running' || phase === 'paused'}
    <section aria-label={t('game.speedMath')} bind:this={stage} tabindex="-1" class="outline-none">
      <div class="flex items-baseline gap-3">
        {#if pace === 'standard'}
          <span class="text-[2.75rem] leading-none font-bold tabular-nums" aria-hidden="true">
            {formatClock(elapsed)}
          </span>
        {/if}
        <span class="text-muted tabular-nums"
          >{t('speed.progress', {
            n: Math.min(index + 1, sheet.length),
            total: sheet.length,
          })}</span
        >
        <button
          type="button"
          class="ms-auto min-h-12 rounded-[0.875rem] bg-surface-2 px-4 font-bold"
          onclick={phase === 'running' ? pause : resume}
        >
          {phase === 'running' ? t('speed.pause') : t('speed.resume')}
        </button>
      </div>
      <div class="mt-3 h-1 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
        <div
          class="h-full rounded-full bg-accent"
          style:width="{(index / sheet.length) * 100}%"
        ></div>
      </div>

      {#if phase === 'paused'}
        <div class="card mt-6 px-6 py-8 text-center">
          <h2 bind:this={pauseHeading} tabindex="-1" class="text-2xl font-extrabold outline-none">
            {t('speed.paused')}
          </h2>
          <p class="mt-2 text-muted">{t('speed.paused.body')}</p>
          <div class="mt-6 flex flex-col gap-3">
            <button type="button" class="btn-primary" onclick={resume}>{t('speed.resume')}</button>
            <button type="button" class="text-link min-h-12" onclick={stop}
              >{t('speed.stop')}</button
            >
          </div>
        </div>
      {:else}
        {#if format === 'sheet'}
          <ol
            bind:this={grid}
            class="mt-4 grid max-h-[15.5rem] grid-cols-4 gap-1.5 overflow-y-auto"
            aria-hidden="true"
          >
            {#each sheet as p, i (i)}
              <li
                class="flex h-11 items-center justify-between rounded-[0.75rem] px-2 text-[0.9375rem] tabular-nums"
                class:done={i < index}
                class:now={i === index}
                class:later={i > index}
                aria-current={i === index ? 'step' : undefined}
              >
                <span>{p.a} {SYMBOL[p.op]} {p.b}</span>
                {#if i < index}<span class="font-bold text-accent">{p.answer}</span>{/if}
              </li>
            {/each}
          </ol>
        {/if}

        {#if current}
          <div
            class={[
              'mt-5 flex items-baseline justify-center gap-3 font-bold tabular-nums',
              format === 'sheet' ? 'text-[2.25rem]' : 'py-8 text-[3.5rem]',
            ]}
            data-current
            data-a={current.a}
            data-b={current.b}
            data-op={current.op}
          >
            <span>{current.a} {SYMBOL[current.op]} {current.b} =</span>
            <span class="min-w-[2ch] text-start" class:text-memory={wrongFlash}
              >{typed}<span class="caret" aria-hidden="true"></span></span
            >
          </div>
        {/if}

        {#if showKeypad}
          <div class="mt-5 grid grid-cols-3 gap-2" role="group" aria-label={t('speed.keypad')}>
            {#each ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as k (k)}
              <button type="button" class="key" onclick={() => press(k, 'touch')}>{k}</button>
            {/each}
            <button type="button" class="key fn" onclick={() => press('back', 'touch')}
              >{t('speed.delete')}</button
            >
            <button type="button" class="key" onclick={() => press('0', 'touch')}>0</button>
            <button type="button" class="key go" onclick={() => press('enter', 'touch')}
              >{t('speed.enter')}</button
            >
          </div>
        {/if}
      {/if}
    </section>
  {:else if phase === 'done' && summary}
    <section aria-labelledby="sm-result" class="space-y-5">
      <div class="card px-6 py-7 text-center">
        <p class="flex items-center justify-center gap-2 font-bold text-muted">
          {#if medal}<span class="medal {medal}" aria-hidden="true"></span>{/if}
          {medalText(medal)}
        </p>
        <h2
          id="sm-result"
          bind:this={resultHeading}
          tabindex="-1"
          class="mt-1 text-[3.5rem] leading-none font-extrabold tabular-nums outline-none"
        >
          <span class="sr-only">{t('speed.result')}: </span>{formatClock(summary.activeMs)}
        </h2>
        <p class="mt-3 text-muted">
          {t('speed.pace', { seconds: decimal.format(summary.secondsPerProblem) })} ·
          {t('speed.accuracy', { percent: percent.format(summary.firstTry) })}
        </p>
        {#if isBest}
          <p
            class="mt-4 inline-flex items-center gap-2 rounded-[0.875rem] bg-tint-memory px-4 py-2 font-bold text-memory"
          >
            {t('speed.newBest')}
          </p>
        {/if}
      </div>

      {#if summary.valid}
        <p>{insightText(insight)}</p>
      {:else}
        <p>{t('speed.invalid')}</p>
      {/if}
      {#if levelChange}
        <p>
          {t(levelChange === 'up' ? 'speed.levelUp' : 'speed.levelDown', {
            mix: mixLabel(levelFor(history)),
          })}
        </p>
      {/if}
      <p class="text-sm text-muted">
        {t('speed.targets', {
          gold: formatClock(resultTargets.gold),
          silver: formatClock(resultTargets.silver),
          bronze: formatClock(resultTargets.bronze),
        })}
      </p>

      {#if mode === 'plan'}
        <button type="button" class="btn-primary w-full" onclick={() => onDone?.()}
          >{t('plan.continue')}</button
        >
      {:else}
        <div class="flex flex-col gap-3 sm:flex-row">
          <button type="button" class="btn-primary flex-1" onclick={start}
            >{t('speed.again')}</button
          >
          <button
            type="button"
            class="min-h-12 flex-1 rounded-[1.125rem] bg-surface-2 px-6 font-bold"
            onclick={stop}
          >
            {t('speed.change')}
          </button>
        </div>
      {/if}
    </section>
  {/if}
</div>

<style>
  .choice {
    display: flex;
    min-height: 3rem;
    align-items: center;
    justify-content: center;
    border-radius: 0.875rem;
    background: var(--surface);
    box-shadow: var(--shadow);
    font-weight: 700;
    cursor: pointer;
  }
  .choice:has(input:checked) {
    background: var(--tint);
    color: var(--accent);
    box-shadow: inset 0 0 0 2px var(--accent);
  }
  .choice:has(input:focus-visible) {
    outline: 3px solid var(--accent);
    outline-offset: 3px;
  }
  li.done {
    background: var(--surface);
  }
  li.now {
    background: var(--tint);
    box-shadow: inset 0 0 0 2px var(--accent);
  }
  li.later {
    color: var(--muted);
    box-shadow: inset 0 0 0 1px var(--line);
  }
  .caret {
    display: inline-block;
    width: 2px;
    height: 0.9em;
    margin-inline-start: 0.1em;
    vertical-align: -0.1em;
    background: var(--accent);
  }
  .key {
    min-height: 3.5rem;
    border-radius: 1.125rem;
    background: var(--surface-2);
    font-size: 1.625rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    touch-action: manipulation;
  }
  .key:active {
    background: var(--line);
  }
  .key.fn {
    background: transparent;
    box-shadow: inset 0 0 0 1px var(--line);
    color: var(--muted);
    font-size: 1rem;
  }
  .key.go {
    background: var(--accent);
    color: var(--on-accent);
    font-size: 1rem;
  }
  .medal {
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
