<script lang="ts">
  import { play } from '../../lib/sound/play.ts';
  import { createCustom } from '../frame/custom.svelte.ts';
  import { activeNow, later, type Later } from '../../lib/active-clock.ts';
  import { discardable, type Discard } from '../../data/discard.ts';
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
    LEVEL_OPS,
    type Mix,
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
  import { localePath } from '../../i18n/config.ts';
  import { useT, type MessageKey } from '../../i18n/index.ts';
  import Icon from '../../components/Icon.svelte';
  import BestChip from '../frame/BestChip.svelte';
  import Countdown from '../frame/Countdown.svelte';
  import Paused from '../frame/Paused.svelte';
  import Result from '../frame/Result.svelte';
  import Run from '../frame/Run.svelte';
  import Setup from '../frame/Setup.svelte';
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
  const worksheets = localePath('en', 'worksheets/', import.meta.env.BASE_URL);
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
  let discard = $state.raw<Discard | undefined>();
  /** Set while a practice round runs: the hand-set choices in words. */
  let practice = $state<string | undefined>();

  const OPS: Op[] = ['+', '-', 'x', '/'];
  const custom = createCustom(
    () => mode === 'plan',
    () => {
      const auto = LEVEL_OPS[level] ?? ['+'];
      const ticked = custom.raw<string[]>('ops') ?? auto;
      const noTeens = !ticked.includes('+') && !ticked.includes('-');
      return [
        {
          key: 'ops',
          label: t('opt.ops'),
          note: t('opt.ops.note'),
          many: true,
          auto,
          choices: OPS.map((op) => ({ value: op, label: SYMBOL[op] })),
          say: (v) =>
            t('opt.ops.say', {
              ops: OPS.filter((op) => (v as string[]).includes(op))
                .map((op) => SYMBOL[op])
                .join(' '),
            }),
        },
        {
          key: 'teens',
          label: t('opt.teens'),
          auto: level >= 4 ? 'on' : 'off',
          choices: [
            { value: 'off', label: t('opt.off') },
            { value: 'on', label: t('opt.on') },
          ],
          blocked: noTeens ? ['on', 'off'] : [],
          note: t('opt.teens.note'),
          say: (v) => t(v === 'on' ? 'opt.teens.on' : 'opt.teens.off'),
        },
      ];
    },
  );
  /** The hand-set mix, or nothing while the level decides. */
  function mix(): Mix | undefined {
    if (!custom.changed) return undefined;
    const ops = custom.value<string[]>('ops') as Op[] | undefined;
    return {
      ops: ops ?? LEVEL_OPS[level] ?? ['+'],
      teens: (custom.value('teens') ?? (level >= 4 ? 'on' : 'off')) === 'on',
    };
  }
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
  let timer: Later | undefined;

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
    void Promise.all([listResults('speed-math'), readSettings()]).then(([r, s]) => {
      history = r;
      pace = s.pace;
      // The setup shows the best for the way answers were last entered.
      likelyInput = s.input !== 'auto' ? s.input : (r.at(-1)?.r.im ?? likelyInput);
      // A touch screen keeps the keypad: without it a phone has no way to answer.
      showKeypad = s.input !== 'keyboard' || matchMedia('(pointer: coarse)').matches;
    });
    const onVisibility = () => {
      if (document.hidden && phase === 'running') pause();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      cancelAnimationFrame(frame);
      timer?.cancel();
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
    practice = custom.changed ? custom.summary : undefined;
    sheet = generateSheet(runLevel, count, seed, mix());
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
      if (countdown > 0) timer = later(step, 1000);
      else void begin();
    };
    timer = later(step, 1000);
  }

  async function begin() {
    phase = 'running';
    play('go');
    segmentStart = activeNow();
    tick_();
    await tick();
    stage?.focus();
    announce = current
      ? t('speed.problem', { n: 1, total: sheet.length, problem: spoken(current) })
      : '';
  }

  function tick_() {
    elapsed = activeMs + (activeNow() - segmentStart);
    frame = requestAnimationFrame(tick_);
  }

  async function pause() {
    if (phase !== 'running') return;
    cancelAnimationFrame(frame);
    activeMs += activeNow() - segmentStart;
    elapsed = activeMs;
    pauses += 1;
    phase = 'paused';
    await tick();
    pauseHeading?.focus();
  }

  async function resume() {
    if (phase !== 'paused') return;
    phase = 'running';
    segmentStart = activeNow();
    tick_();
    await tick();
    stage?.focus();
  }

  function stop() {
    cancelAnimationFrame(frame);
    timer?.cancel();
    phase = 'intro';
  }

  const holdFocus = (event: PointerEvent) => event.preventDefault();

  function press(key: string, input: InputMethod) {
    if (phase !== 'running' || !current) return;
    if (wrongFlash) {
      // The next try may start before the flash is over.
      timer?.cancel();
      wrongFlash = false;
      typed = '';
    }
    if (key === 'back') {
      typed = typed.slice(0, -1);
      play('tap');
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
    // The digit that completes an answer is heard as right or wrong, not as a tap.
    if (typed.length >= answerLength(current)) check();
    else play('tap');
  }

  function check() {
    if (!current) return;
    if (Number(typed) !== current.answer) {
      wrongHere += 1;
      wrongFlash = true;
      play('wrong');
      announce = t('speed.wrong');
      timer = later(() => {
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
    play('right');
    const next = sheet[index];
    if (next)
      announce = t('speed.problem', { n: index + 1, total: sheet.length, problem: spoken(next) });
  }

  async function finish() {
    cancelAnimationFrame(frame);
    activeMs += activeNow() - segmentStart;
    elapsed = activeMs;
    const run = summarizeRun(answers, activeMs, pauses);
    const key: SheetKey = { format, count: sheet.length, input: run.input, pace };
    const earlier = history;
    const targets = targetsFor(format, run.input, pace);
    const previousBest = bestFor(earlier, key);
    summary = run;
    const ok = run.valid && practice === undefined;
    medal = ok ? medalFor(run.secondsPerProblem, targets) : null;
    isBest = ok && previousBest !== undefined && run.activeMs < previousBest;
    insight = insightFor(earlier, key, run.activeMs);
    resultTargets = {
      gold: targets.gold * sheet.length * 1000,
      silver: targets.silver * sheet.length * 1000,
      bronze: targets.bronze * sheet.length * 1000,
    };
    phase = 'done';

    discard = undefined;
    const result: SpeedMathResult = {
      g: 'speed-math',
      c: {
        f: format,
        n: sheet.length,
        l: runLevel,
        s: seed,
        ...(practice !== undefined ? { cu: 1 as const } : {}),
      },
      m: {
        ms: run.activeMs,
        ft: Math.round(run.firstTry * 1000) / 1000,
        w: run.wrong,
        pz: run.pauses,
        ...(medal ? { md: medal[0] as 'g' | 's' | 'b' } : {}),
      },
      im: run.input,
      pace,
      ok,
    };
    try {
      const event = await recordResult(result);
      const kept = earlier;
      history = [...kept, { id: event.id, ts: event.ts, day: event.day, r: result }];
      discard = discardable(event, (now) => {
        history = now ? [...kept, { id: now.id, ts: now.ts, day: now.day, r: result }] : kept;
      });
      void requestPersistence();
    } catch {
      history = earlier;
    }
    const next = levelFor(history);
    levelChange = next > runLevel ? 'up' : next < runLevel ? 'down' : null;
    announce = `${medalText(medal)}. ${formatClock(run.activeMs)}.`;
    await tick();
    resultHeading?.focus({ preventScroll: true });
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
    if (phase !== 'running') return;
    const onButton = (event.target as HTMLElement | null)?.closest('button');
    if (/^\d$/.test(event.key)) {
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

<p class="sr-only" aria-live="polite">{announce}</p>

{#if phase === 'intro'}
  <Setup
    icon="speed-math"
    title={t('game.speedMath')}
    lede={t('speed.intro')}
    tips={[t('speed.tip.check'), t('speed.tip.wrong'), t('speed.tip.keys')]}
    back={mode === 'free'}
    startLabel={t('speed.start')}
    onstart={start}
    {custom}
  >
    {#if mode === 'free'}
      <fieldset class="ex-field">
        <legend class="label">{t('speed.format')}</legend>
        <div class="ex-choices" style:--n="2">
          {#each ['sheet', 'cards'] as const as f (f)}
            <label class="choice">
              <input type="radio" name="sm-format" value={f} bind:group={format} class="sr-only" />
              <span>{t(f === 'sheet' ? 'speed.format.sheet' : 'speed.format.cards')}</span>
            </label>
          {/each}
        </div>
      </fieldset>

      <fieldset class="ex-field">
        <legend class="label">{t('speed.length')}</legend>
        <div class="ex-choices" style:--n="3">
          {#each LENGTHS as n (n)}
            <label class="choice">
              <input type="radio" name="sm-length" value={n} bind:group={count} class="sr-only" />
              <span>{n}</span>
            </label>
          {/each}
        </div>
      </fieldset>
    {/if}

    {#if !custom.changed}
      <dl class="ex-facts">
        <div>
          <dt>{t('speed.mix')}</dt>
          <dd>{mixLabel(level)}</dd>
        </div>
        <div data-best>
          <dt>{t('speed.best')}</dt>
          <dd>{best === undefined ? t('speed.none') : formatClock(best)}</dd>
        </div>
        {#if goal !== undefined && best !== undefined && goal > best}
          <div data-best>
            <dt>{t('speed.goal')}</dt>
            <dd>{formatClock(goal)}</dd>
          </div>
        {/if}
      </dl>
    {/if}
    {#snippet after()}
      {#if mode === 'free'}
        <a class="ex-customize paper-row" href={worksheets}>
          <Icon name="printer" /><span>{t('paper.link')}</span><Icon name="chevron-right" />
        </a>
      {/if}
    {/snippet}
  </Setup>
{:else if phase === 'countdown'}
  <Countdown label={t('speed.ready')} n={countdown} onquit={stop} />
{:else if phase === 'running' || phase === 'paused'}
  <Run
    icon="speed-math"
    title={t('game.speedMath')}
    clock={pace === 'standard' ? formatClock(elapsed) : undefined}
    count={t('speed.progress', { n: Math.min(index + 1, sheet.length), total: sheet.length })}
    progress={index / sheet.length}
    onpause={phase === 'running' ? pause : resume}
    pauseLabel={phase === 'running' ? t('speed.pause') : t('speed.resume')}
    pauseIcon={phase === 'running' ? 'pause' : 'play'}
    onquit={stop}
    bind:root={stage}
  >
    {#snippet side()}
      {#if phase === 'running' && format === 'sheet'}
        <ol
          bind:this={grid}
          class={['sheet', sheet.length > 20 && 'long']}
          style:--rows-3={Math.ceil(sheet.length / 3)}
          style:--rows-5={Math.ceil(sheet.length / 5)}
          aria-hidden="true"
        >
          {#each sheet as p, i (i)}
            <li
              class:done={i < index}
              class:now={i === index}
              class:later={i > index}
              aria-current={i === index ? 'step' : undefined}
            >
              <span>{p.a} {SYMBOL[p.op]} {p.b}</span>
              {#if i < index}<b>{p.answer}</b>{/if}
            </li>
          {/each}
        </ol>
      {/if}
    {/snippet}
    {#if phase === 'paused'}
      <Paused body={t('speed.paused.body')} onresume={resume} bind:heading={pauseHeading} />
    {:else}
      {#if current}
        <div
          class={['problem', format === 'cards' && 'big']}
          data-current
          data-a={current.a}
          data-b={current.b}
          data-op={current.op}
        >
          <span>{current.a} {SYMBOL[current.op]} {current.b} =</span>
          <span class="answer" class:text-memory={wrongFlash}
            >{typed}<span class="caret" aria-hidden="true"></span></span
          >
        </div>
      {/if}

      {#if showKeypad}
        <div class="keypad" role="group" aria-label={t('speed.keypad')}>
          {#each ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as k (k)}
            <button
              type="button"
              class="ex-key"
              onpointerdown={holdFocus}
              onclick={() => press(k, 'touch')}>{k}</button
            >
          {/each}
          <button
            type="button"
            class="ex-key fn"
            onpointerdown={holdFocus}
            onclick={() => press('back', 'touch')}>{t('speed.delete')}</button
          >
          <button
            type="button"
            class="ex-key"
            onpointerdown={holdFocus}
            onclick={() => press('0', 'touch')}>0</button
          >
          <button
            type="button"
            class="ex-key go"
            onpointerdown={holdFocus}
            onclick={() => press('enter', 'touch')}>{t('speed.enter')}</button
          >
        </div>
      {/if}
    {/if}
  </Run>
{:else if phase === 'done' && summary}
  {@const run = summary}
  <Result
    uncounted={run.valid || practice !== undefined ? undefined : t('speed.invalid')}
    {practice}
    {discard}
    icon="speed-math"
    title={t('game.speedMath')}
    onplan={mode === 'plan' ? () => onDone?.() : undefined}
    again={{ label: t('speed.again'), onclick: start }}
    change={{ label: t('speed.change'), onclick: stop }}
  >
    {#snippet figure()}
      <p class="ex-kicker">
        {#if medal}<span class="ex-medal {medal}" aria-hidden="true"></span>{/if}
        {medalText(medal)}
      </p>
      <h2 id="sm-result" bind:this={resultHeading} tabindex="-1" class="ex-big">
        <span class="sr-only">{t('speed.result')}: </span>{formatClock(run.activeMs)}
      </h2>
      <p class="ex-detail">
        {t('speed.pace', { seconds: decimal.format(run.secondsPerProblem) })} ·
        {t('speed.accuracy', { percent: percent.format(run.firstTry) })}
      </p>
      {#if isBest}<BestChip />{/if}
    {/snippet}
    <p>{insightText(insight)}</p>
    {#if levelChange}
      <p>
        {t(levelChange === 'up' ? 'speed.levelUp' : 'speed.levelDown', {
          mix: mixLabel(levelFor(history)),
        })}
      </p>
    {/if}
    <p class="ex-small">
      {t('speed.targets', {
        gold: formatClock(resultTargets.gold),
        silver: formatClock(resultTargets.silver),
        bronze: formatClock(resultTargets.bronze),
      })}
    </p>
  </Result>
{/if}

<style>
  .paper-row {
    text-decoration: none;
  }
  .paper-row :global(.icon:last-child) {
    margin-inline-start: auto;
  }
  .sheet {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.375rem;
  }
  .sheet li {
    display: flex;
    height: 2.75rem;
    align-items: center;
    justify-content: space-between;
    gap: 0.25rem;
    padding-inline: 0.5rem;
    border-radius: 0.75rem;
    font-size: 0.9375rem;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .sheet b {
    font-weight: 700;
    color: var(--accent);
  }
  .sheet li.done {
    background: var(--surface);
  }
  .sheet li.now {
    background: var(--tint);
    box-shadow: inset 0 0 0 2px var(--accent);
    font-weight: 700;
  }
  .sheet li.later {
    color: var(--muted);
    box-shadow: inset 0 0 0 1px var(--line);
  }
  .problem {
    display: flex;
    align-items: baseline;
    justify-content: center;
    gap: 0.75rem;
    font-size: 2.25rem;
    line-height: 1.1;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .problem.big {
    padding-block: 2rem;
    font-size: 3.5rem;
  }
  .answer {
    min-width: 2ch;
    text-align: start;
  }
  .caret {
    display: inline-block;
    width: 2px;
    height: 0.9em;
    margin-inline-start: 0.1em;
    vertical-align: -0.1em;
    background: var(--accent);
  }
  .keypad {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.5rem;
  }
  @media (min-width: 48rem) {
    /* The whole sheet stays in view: rows take what height there is, so nothing has to be
       scrolled to while the clock runs. */
    .sheet {
      --rows: var(--rows-3);
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.25rem;
    }
    .sheet li {
      height: clamp(1.625rem, calc((100dvh - 19rem) / var(--rows) - 0.25rem), 2.75rem);
      border-radius: 0.625rem;
      font-size: 0.875rem;
    }
    .sheet li.done {
      background: var(--surface-2);
    }
    .problem {
      font-size: 3rem;
    }
    .problem.big {
      font-size: 4rem;
    }
    .keypad .ex-key {
      min-height: 4rem;
    }
    /* The problem reads like a display, with a slot where the answer goes; the keypad is its own
       panel, set apart from it. */
    .problem {
      padding-block: 2.5rem 2rem;
    }
    .answer {
      min-width: 3ch;
      padding-inline: 0.25em;
      border-bottom: 3px solid var(--line);
    }
    .keypad {
      width: 100%;
      max-width: 26rem;
      margin: 1.5rem auto 0;
      padding: 1rem;
      gap: 0.625rem;
      border-radius: var(--radius-card);
      background: var(--surface);
      box-shadow: var(--shadow-card);
    }
  }
  /* Fifty problems need more, narrower columns, and the panel widens for them. */
  @media (min-width: 64rem) {
    .sheet.long {
      --rows: var(--rows-5);
      grid-template-columns: repeat(5, minmax(0, 1fr));
    }
    .sheet.long li {
      padding-inline: 0.375rem;
      font-size: 0.8125rem;
    }
  }
</style>
