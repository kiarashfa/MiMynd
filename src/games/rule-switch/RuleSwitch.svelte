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
    type RuleSwitchResult,
    type StoredResult,
  } from '../../data/results.ts';
  import { readSettings } from '../../data/settings.ts';
  import { switchCounts } from '../../engine/counts.ts';
  import type { InputMethod, Pace } from '../../engine/math/scoring.ts';
  import { newSeed } from '../../engine/rng.ts';
  import {
    colorKinds,
    holds,
    makeRound,
    MATERIALS,
    numberKinds,
    OPPOSITE,
    QUESTIONS,
    QUICK_QUESTIONS,
    scoreRound,
    suggestedLevel,
    type Answer,
    type Card,
    type ColorKind,
    type Material,
    type NumberKind,
    type Rule as RuleName,
    type SwitchLevel,
    type SwitchScore,
    type Trial,
  } from '../../engine/ruleswitch.ts';
  import { useDark, useMedia } from '../../lib/media.svelte.ts';
  import BestChip from '../frame/BestChip.svelte';
  import Countdown from '../frame/Countdown.svelte';
  import Paused from '../frame/Paused.svelte';
  import Result from '../frame/Result.svelte';
  import Run from '../frame/Run.svelte';
  import Setup from '../frame/Setup.svelte';
  import { formatLocale, type MessageKey, useT } from '../../i18n/index.ts';
  import { spoken } from './question.ts';
  import Rule from './Rule.svelte';

  interface Props {
    /** `plan`: one round inside the daily plan, then `onDone`. `quick` makes the round shorter. */
    mode?: 'free' | 'plan';
    quick?: boolean;
    onDone?: () => void;
  }
  let { mode = 'free', quick = false, onDone }: Props = $props();

  const t = useT();
  const locale = formatLocale();
  const whole = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const percent = new Intl.NumberFormat(locale, { style: 'percent' });
  const dark = useDark();
  /** The hint is about keys, so a phone does without it. */
  const fine = useMedia('(pointer: fine)');

  type Phase = 'intro' | 'countdown' | 'running' | 'paused' | 'done';
  let discard = $state.raw<Discard | undefined>();
  /** Set while a practice round runs: the hand-set choices in words. */
  let practice = $state<string | undefined>();
  let phase = $state<Phase>('intro');
  let pace = $state<Pace>('standard');
  let history = $state<StoredResult<RuleSwitchResult>[]>([]);
  let material = $state<Material>('num');
  let level = $state<SwitchLevel>(1);
  let trials = $state.raw<Trial[]>([]);
  let index = $state(0);
  let mark = $state<'right' | 'wrong' | undefined>();
  /** The card's tone, which swaps at every rule change. */
  let second = $state(false);
  let countdown = $state(3);
  let score = $state<SwitchScore | null>(null);
  let counted = $state(true);
  let isBest = $state(false);
  let announce = $state('');
  let answers: Answer[] = [];
  let shownAt = 0;
  let touches = 0;
  let keys = 0;
  let seed = '';
  let timers: Later[] = [];
  let stage: HTMLElement | undefined = $state();
  let heading: HTMLElement | undefined = $state();

  const suggested = $derived(
    quick
      ? 1
      : suggestedLevel(
          history
            .filter((h) => h.r.ok && h.r.c.w === material)
            .map((h) => ({ level: h.r.c.l, accuracy: h.r.m.acc })),
        ),
  );
  /** Times by finger and by key are not alike, so a best is shown for the way last used. */
  const input = $derived<InputMethod>(
    history.at(-1)?.r.im ?? (matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard'),
  );
  const best = $derived(bestAt(suggested, input));
  const trial = $derived(trials[index]);

  const kinds = <K extends string>(value: string | number | string[], all: readonly K[]) =>
    all
      .filter((k) => (value as string[]).includes(k))
      .map((k) => t(`opt.rs.${k}.say` as MessageKey))
      .join(' + ');
  const custom = createCustom(
    () => mode === 'plan',
    () => [
      ...(material === 'color'
        ? []
        : [
            {
              key: 'numbers',
              label: t('opt.rs.numbers'),
              auto: numberKinds(suggested) as string[],
              many: true,
              choices: (['size', 'parity'] as const).map((k) => ({
                value: k,
                label: t(`opt.rs.${k}`),
              })),
              say: (v: string | number | string[]) => kinds(v, ['size', 'parity']),
            },
          ]),
      ...(material === 'num'
        ? []
        : [
            {
              key: 'colors',
              label: t('opt.rs.colors'),
              auto: colorKinds(suggested) as string[],
              many: true,
              choices: (['part', 'match'] as const).map((k) => ({
                value: k,
                label: t(`opt.rs.${k}`),
              })),
              say: (v: string | number | string[]) => kinds(v, ['part', 'match']),
            },
          ]),
      {
        key: 'opposite',
        label: t('opt.rs.opposite'),
        auto: OPPOSITE[suggested],
        choices: [0, 30, 50, 100].map((n) => ({
          value: n,
          label: n === 0 ? t('opt.rs.none') : n === 100 ? t('opt.rs.all') : percent.format(n / 100),
        })),
        say: (v) =>
          v === 0
            ? t('opt.rs.opposite.none')
            : v === 100
              ? t('opt.rs.opposite.all')
              : t('opt.rs.opposite.say', { percent: percent.format(Number(v) / 100) }),
      },
    ],
  );

  /** Two examples: what the level, or the choices made by hand, bring in. */
  const examples = $derived.by(() => {
    const numbers = custom.value<NumberKind[]>('numbers') ?? numberKinds(suggested);
    const colors = custom.value<ColorKind[]>('colors') ?? colorKinds(suggested);
    const share = custom.value<number>('opposite') ?? OPPOSITE[suggested];
    const seven: Card = { n: 7, limit: 5 };
    const red: Card = { word: 0, ink: 1, asked: 1 };
    const num: [RuleName, Card][] = [
      ...(numbers.includes('size') ? [['bigger', seven] as [RuleName, Card]] : []),
      ...(numbers.includes('parity') ? [['even', { n: 8 }] as [RuleName, Card]] : []),
      ...(numbers.includes('size')
        ? [['smaller', { n: 3, limit: 6 }] as [RuleName, Card]]
        : [['odd', { n: 4 }] as [RuleName, Card]]),
    ];
    const color: [RuleName, Card][] = [
      ...(colors.includes('part') ? [['ink', red] as [RuleName, Card]] : []),
      ...(colors.includes('match') ? [['match', red] as [RuleName, Card]] : []),
      ...(colors.includes('part')
        ? [['word', red] as [RuleName, Card]]
        : [['match', { word: 2, ink: 2 }] as [RuleName, Card]]),
    ];
    const pair = material === 'both' ? [num[0], color[0]] : material === 'num' ? num : color;
    return pair.slice(0, 2).flatMap((x, i) => {
      if (!x) return [];
      const [rule, card] = x;
      const opposite = share === 100 || (share > 0 && i === 1);
      return [{ rule, card, opposite, yes: holds(rule, card) !== opposite }];
    });
  });

  onMount(() => {
    void listResults('rule-switch').then((r) => {
      history = r;
      const last = r.at(-1)?.r.c.w;
      if (mode === 'free') material = last ?? 'num';
      // The daily plan takes turns between numbers and colors.
      else material = r.findLast((h) => h.r.c.w !== 'both')?.r.c.w === 'num' ? 'color' : 'num';
    });
    void readSettings().then((s) => (pace = s.pace));
    const onVisibility = () => {
      if (document.hidden && phase === 'running') void pause();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      clearTimers();
    };
  });

  $effect(() => {
    const on = phase === 'countdown' || phase === 'running' || phase === 'paused';
    if (on) document.body.dataset['focus'] = '';
    else delete document.body.dataset['focus'];
    return () => {
      delete document.body.dataset['focus'];
    };
  });

  function bestAt(l: number, im: InputMethod) {
    const times = history
      .filter(
        ({ r }) => r.ok && r.c.w === material && r.c.l === l && r.im === im && r.pace === pace,
      )
      .map((h) => h.r.m.ms);
    return times.length ? Math.min(...times) : undefined;
  }

  function clearTimers() {
    for (const id of timers) id.cancel();
    timers = [];
  }

  function start() {
    seed = newSeed();
    practice = custom.changed ? custom.summary : undefined;
    level = suggested;
    const numbers = custom.value<NumberKind[]>('numbers');
    const colors = custom.value<ColorKind[]>('colors');
    const opposite = custom.value<number>('opposite');
    trials = makeRound(seed, {
      material,
      level,
      count: quick ? QUICK_QUESTIONS : QUESTIONS,
      ...(numbers ? { numbers } : {}),
      ...(colors ? { colors } : {}),
      ...(opposite !== undefined ? { opposite } : {}),
    });
    answers = [];
    index = 0;
    mark = undefined;
    second = false;
    touches = keys = 0;
    score = null;
    countdown = 3;
    phase = 'countdown';
    const step = () => {
      countdown -= 1;
      if (countdown > 0) timers.push(later(step, 1000));
      else void begin();
    };
    timers.push(later(step, 1000));
  }

  async function begin() {
    phase = 'running';
    play('go');
    show();
    await tick();
    stage?.focus();
  }

  function show() {
    mark = undefined;
    const now = trials[index];
    if (!now) return;
    announce = spoken(t, now.rule, now, now.opposite, dark.matches);
    shownAt = activeNow();
  }

  function answer(yes: boolean, by: InputMethod) {
    if (phase !== 'running' || mark || !trial) return;
    answers.push({ yes, ms: Math.round(activeNow() - shownAt) });
    if (by === 'touch') touches += 1;
    else keys += 1;
    const right = yes === trial.yes;
    mark = right ? 'right' : 'wrong';
    // Sounds only answer a press: a change of the rule itself stays silent.
    play(right ? 'right' : 'wrong');
    timers.push(later(advance, pace === 'relaxed' ? 600 : 350));
  }

  function advance() {
    if (index + 1 >= trials.length) {
      void finish();
      return;
    }
    index += 1;
    if (trials[index]?.change) second = !second;
    show();
  }

  async function pause() {
    if (phase !== 'running') return;
    clearTimers();
    // An answer already given stands; the question on screen starts over.
    if (mark) {
      advance();
      // The last answer was in: the round is over and there is nothing to pause.
      if (answers.length >= trials.length) return;
    }
    phase = 'paused';
    await tick();
    heading?.focus({ preventScroll: true });
  }

  async function resume() {
    if (phase !== 'paused') return;
    phase = 'running';
    show();
    await tick();
    stage?.focus();
  }

  function stop() {
    clearTimers();
    phase = 'intro';
  }

  async function finish() {
    clearTimers();
    const s = scoreRound(trials, answers);
    const im: InputMethod = touches > keys ? 'touch' : 'keyboard';
    const before = bestAt(level, im);
    const ms = s.changeMs ?? s.allMs;
    const ok = practice === undefined && switchCounts(s.accuracy, s.changeMs);
    score = s;
    counted = ok;
    isBest = ok && before !== undefined && ms < before;
    announce = '';
    discard = undefined;
    const result: RuleSwitchResult = {
      g: 'rule-switch',
      c: {
        w: material,
        l: level,
        n: trials.length,
        s: seed,
        ...(practice !== undefined ? { cu: 1 as const } : {}),
      },
      m: {
        ms,
        ...(s.sameMs !== undefined ? { sm: s.sameMs } : {}),
        acc: Math.round(s.accuracy * 1000) / 1000,
      },
      im,
      pace,
      ok,
    };
    phase = 'done';
    try {
      const event = await recordResult(result);
      const kept = history;
      history = [...kept, { id: event.id, ts: event.ts, day: event.day, r: result }];
      discard = discardable(event, (now) => {
        history = now ? [...kept, { id: now.id, ts: now.ts, day: now.day, r: result }] : kept;
      });
      void requestPersistence();
    } catch {
      // The result still shows; it is only not saved.
    }
    await tick();
    heading?.focus({ preventScroll: true });
  }

  const KEYS: Record<string, boolean> = { arrowleft: false, n: false, arrowright: true, y: true };

  function onKey(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || phase !== 'running') return;
    const yes = KEYS[event.key.toLowerCase()];
    // Not while the question about leaving is open.
    if (yes === undefined || document.querySelector('dialog[open]')) return;
    event.preventDefault();
    if (!event.repeat) answer(yes, 'keyboard');
  }
</script>

<svelte:window onkeydown={onKey} />

<div class="sr-only" aria-live="assertive">{announce}</div>

{#if phase === 'intro'}
  <div class="compact">
    <Setup
      icon="rule-switch"
      title={t('game.ruleSwitch')}
      lede={t('rs.intro')}
      tips={[t('rs.tip.opposite'), t('rs.tip.keys')]}
      back={mode === 'free'}
      startLabel={t('nback.start')}
      onstart={start}
      {custom}
    >
      <div class="ex-example examples">
        {#each examples as x, i (i)}
          <Rule
            rule={x.rule}
            card={x.card}
            opposite={x.opposite}
            dark={dark.matches}
            answer={t(x.yes ? 'rs.yes' : 'rs.no')}
          />
        {/each}
      </div>
      {#if mode === 'free'}
        <fieldset class="ex-field">
          <legend class="label">{t('rs.with')}</legend>
          <div class="ex-choices" style:--n="3">
            {#each MATERIALS as m (m)}
              <label class="choice">
                <input
                  type="radio"
                  name="rs-with"
                  value={m}
                  bind:group={material}
                  class="sr-only"
                />
                <span>{t(`rs.with.${m}`)}</span>
              </label>
            {/each}
          </div>
        </fieldset>
      {/if}
      <dl class="ex-facts" hidden={custom.changed}>
        <div>
          <dt>{t('nback.level')}</dt>
          <dd>
            {t('rs.levelName', {
              n: suggested,
              what: t(
                (suggested < 3
                  ? `rs.level.${material}.${suggested}`
                  : `rs.level.${suggested}`) as MessageKey,
              ),
            })}
          </dd>
        </div>
        <div data-best>
          <dt>{t('speed.best')}</dt>
          <dd>{best === undefined ? t('speed.none') : t('gng.ms', { ms: whole.format(best) })}</dd>
        </div>
      </dl>
    </Setup>
  </div>
{:else if phase === 'countdown'}
  <Countdown label={t('speed.ready')} n={countdown} onquit={stop} />
{:else if (phase === 'running' || phase === 'paused') && trial}
  <Run
    icon="rule-switch"
    title={t('game.ruleSwitch')}
    count={t('speed.progress', { n: index + 1, total: trials.length })}
    progress={index / trials.length}
    onpause={phase === 'running' ? pause : resume}
    pauseLabel={phase === 'running' ? t('speed.pause') : t('speed.resume')}
    pauseIcon={phase === 'running' ? 'pause' : 'play'}
    onquit={stop}
    hint={phase === 'running' && fine.matches ? t('rs.hint') : undefined}
    bind:root={stage}
  >
    {#if phase === 'paused'}
      <Paused body={t('rs.paused.body')} onresume={resume} bind:heading />
    {:else}
      <Rule
        rule={trial.rule}
        card={trial}
        opposite={trial.opposite}
        dark={dark.matches}
        {second}
        {mark}
      />
      <div class="answers" dir="ltr">
        {#each [false, true] as yes (yes)}
          <button
            type="button"
            data-answer={yes ? 'yes' : 'no'}
            onpointerdown={(e) => {
              if (e.button === 0) answer(yes, 'touch');
            }}
            onclick={(e) => {
              if (e.detail === 0) answer(yes, 'keyboard');
            }}
          >
            {t(yes ? 'rs.yes' : 'rs.no')}
          </button>
        {/each}
      </div>
    {/if}
  </Run>
{:else if phase === 'done' && score}
  {@const result = score}
  <Result
    uncounted={counted || practice !== undefined ? undefined : t('rs.invalid')}
    {practice}
    {discard}
    icon="rule-switch"
    title={t('game.ruleSwitch')}
    onplan={mode === 'plan' ? () => onDone?.() : undefined}
    again={{ label: t('nback.again'), onclick: start }}
    change={{ label: t('nback.back'), onclick: stop }}
  >
    {#snippet figure()}
      <p class="ex-kicker">
        {t(result.changeMs === undefined ? 'rs.result.all' : 'rs.result.change')}
      </p>
      <h2 id="rs-result" bind:this={heading} tabindex="-1" class="ex-big">
        {t('gng.ms', { ms: whole.format(result.changeMs ?? result.allMs) })}
      </h2>
      <p class="ex-detail">
        {result.changeMs === undefined || result.sameMs === undefined
          ? t('rs.right', { percent: percent.format(result.accuracy) })
          : t('rs.detail', {
              percent: percent.format(result.accuracy),
              ms: whole.format(result.sameMs),
            })}
      </p>
      {#if isBest}<BestChip />{/if}
    {/snippet}
    <p>{suggested > level ? t('rs.grow', { n: suggested }) : t('rs.explain')}</p>
  </Result>
{/if}

<style>
  .examples {
    display: grid;
    padding: 0.25rem;
    /* One under the other when the text is large. */
    grid-template-columns: repeat(auto-fit, minmax(8.25rem, 1fr));
    gap: 0.5rem;
  }
  /* Three choices side by side, also with the largest text. */
  .compact :global(.ex-choices .choice) {
    padding-inline: 0.25rem;
    font-size: min(1rem, 4.4vw);
  }
  .answers {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.75rem;
  }
  .answers button {
    min-height: 5rem;
    border-radius: var(--radius-control);
    background: var(--surface-2);
    font-size: 1.625rem;
    font-weight: 800;
    touch-action: manipulation;
    user-select: none;
  }
  .answers button:active {
    background: var(--line);
  }
  /* A little tighter than the other start screens, so Start shows on a small phone. */
  @media (max-width: 47.99rem) {
    .compact :global(.ex-lede) {
      margin-top: 0.5rem;
    }
    .compact :global(.ex-head) {
      margin-top: 0;
    }
    .compact :global(.ex-panel) {
      gap: 0.75rem;
      padding: 0.75rem 1rem 1rem;
    }
    .compact :global(.ex-facts > div) {
      padding: 0.375rem 0;
    }
    .compact :global(.ex-field legend) {
      margin-bottom: 0.25rem;
    }
  }
  @media (orientation: landscape) and (max-height: 30rem) {
    .answers button {
      min-height: 3.5rem;
      font-size: 1.25rem;
    }
  }
</style>
