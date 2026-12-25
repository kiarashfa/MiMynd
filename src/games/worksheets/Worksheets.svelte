<script lang="ts">
  // Exercises on paper: choose one and what to print, see the first sheet, print. Nothing is
  // stored; a sheet done on paper changes no record. The pages to print are always in the document
  // and only show on paper, so the browser's own Print command works too.
  import { onMount, type Snippet } from 'svelte';
  import Icon from '../../components/Icon.svelte';
  import { listResults } from '../../data/results.ts';
  import {
    LARGE_PROBLEMS,
    OPS,
    paperSheets,
    PROBLEMS,
    sheetNumbers,
    SHEETS,
    teensMatter,
    type PaperOptions,
  } from '../../engine/math/paper.ts';
  import { LEVEL_OPS, type Op } from '../../engine/math/problems.ts';
  import {
    leaves,
    PAPER_IDS,
    patternSheet,
    readingSheets,
    sudokuSheet,
    targetSheet,
    trailSheet,
    type PaperId,
  } from '../../engine/paper.ts';
  import type { Size } from '../../engine/puzzle/sudoku.ts';
  import { loadPassages, type PassageBank } from '../../content/bank.ts';
  import type { Passage, PassageLength } from '../../engine/reading.ts';
  import { type MessageKey, num, pageHref, useT } from '../../i18n/index.ts';
  import { levelFor } from '../speed-math/history.ts';
  import PaperLeaf from './PaperLeaf.svelte';
  import type { Print } from './print.ts';
  import { HOME, TITLE } from './titles.ts';

  const t = useT();
  // A start screen links here with its exercise; the way back leads there again.
  const asked = PAPER_IDS.find((id) => id === new URLSearchParams(location.search).get('exercise'));
  const home = asked ? HOME[asked] : { path: 'practice/', name: 'practice.title' as const };
  const back = pageHref(home.path);
  const SIGN: Record<Op, string> = { '+': '+', '-': '−', x: '×', '/': '÷' };
  const NAME: Record<Op, 'plus' | 'minus' | 'times' | 'divided'> = {
    '+': 'plus',
    '-': 'minus',
    x: 'times',
    '/': 'divided',
  };
  const SIZES: Size[] = [6, 4];
  const LENGTHS: PassageLength[] = ['short', 'medium', 'long'];
  const DIFFICULTIES = [0, 1, 2, 3] as const;

  const draw = () =>
    sheetNumbers(
      Math.max(...SHEETS),
      () => crypto.getRandomValues(new Uint16Array(1))[0] as number,
    );

  let id = $state<PaperId>(asked ?? 'speed-math');
  // Sheets, Large print and Answers are shared: they stay when another exercise is chosen.
  let options = $state<PaperOptions>({
    problems: 50,
    sheets: 1,
    ops: ['+', '-', 'x'],
    teens: false,
    large: false,
    answers: true,
  });
  let size = $state<Size>(6);
  let hard = $state(false);
  let length = $state<PassageLength>('medium');
  let difficulty = $state<0 | Passage['level']>(0);
  let numbers = $state(draw());
  let touched = false;

  // The passages are a large file, so they only load when Read Aloud is chosen.
  let bank = $state.raw<PassageBank>();
  $effect(() => {
    if (id === 'read-aloud' && !bank) void loadPassages().then(({ texts }) => (bank = texts));
  });

  const noTeens = $derived(!teensMatter(options.ops));
  /** Long passages do not fit on a page in large print. */
  const passageLength = $derived(options.large && length === 'long' ? 'medium' : length);

  const print = $derived.by((): Print | undefined => {
    const { sheets: count, large, answers } = options;
    const chosen = numbers.slice(0, count);
    if (id === 'speed-math') {
      const list = paperSheets(options, numbers);
      return { id, options, mix, leaves: leaves(list, answers, 1, list.length) };
    }
    if (id === 'sudoku')
      return {
        id,
        size,
        large,
        leaves: leaves(
          chosen.map((n) => sudokuSheet(n, size, large)),
          answers,
        ),
      };
    if (id === 'pattern')
      return {
        id,
        hard,
        large,
        leaves: leaves(
          chosen.map((n) => patternSheet(n, hard, large)),
          answers,
        ),
      };
    if (id === 'target')
      return {
        id,
        hard,
        large,
        leaves: leaves(
          chosen.map((n) => targetSheet(n, hard, large)),
          answers,
        ),
      };
    // Large print: a page for each of the two trails.
    if (id === 'trail-making')
      return { id, large, leaves: leaves(chosen.map(trailSheet), false, large ? 2 : 1) };
    if (!bank) return undefined;
    const list = readingSheets(chosen, bank.passages, passageLength, difficulty || undefined);
    return { id, large, books: bank.books, leaves: leaves(list, answers, 1, list.length) };
  });
  const pages = $derived(print?.leaves.length ?? 0);

  const pageLine = $derived.by(() => {
    // A length and difficulty can have fewer passages than the sheets asked for.
    const count = id === 'read-aloud' && print ? pages - (options.answers ? 1 : 0) : options.sheets;
    if (id === 'trail-making')
      return options.large
        ? t('paper.count.two', { pages: count * 2 })
        : t('paper.count.plain', { count });
    if (id === 'read-aloud')
      return options.answers
        ? t('paper.count.table', { count, pages: count + 1 })
        : t('paper.count.plain', { count });
    if (!options.answers) return t('paper.count', { count });
    return pages > count + 1
      ? t('paper.count.answers.more', { count, pages, answers: pages - count })
      : t('paper.count.answers', { count, pages });
  });

  // The paper in the preview: US Letter in North America, A4 elsewhere. The time zone tells more
  // than the language, which is English (US) in many browsers around the world.
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
  const paper = /^(America|US)\/|^Pacific\/Honolulu$/.test(zone)
    ? { name: 'Letter', width: 215.9, height: 279.4 }
    : { name: 'A4', width: 210, height: 297 };
  const MM = 96 / 25.4;
  let room = $state(0);

  onMount(() => {
    // Starts from the visitor's own mix.
    void listResults('speed-math').then((history) => {
      if (touched) return;
      const level = levelFor(history);
      if (!history.length) return;
      options.ops = [...(LEVEL_OPS[level] ?? ['+'])];
      options.teens = level >= 4;
    });
  });

  function toggleOp(op: Op) {
    touched = true;
    const next = options.ops.includes(op)
      ? options.ops.filter((o) => o !== op)
      : [...options.ops, op];
    // The last one stays.
    if (next.length) options.ops = OPS.filter((o) => next.includes(o));
  }

  /** What the sheets practice, in words: "Add, subtract and multiply, with teens". */
  const mix = $derived.by(() => {
    const names = options.ops.map((op) => NAME[op]);
    const first = names[0] ?? 'plus';
    const [, b, c] = names.map((n) => t(`paper.do.${n}`));
    const a = t(`paper.do.first.${first}`);
    const words =
      names.length === 1
        ? t(`paper.only.${first}`)
        : names.length === 2
          ? t('paper.mix.two', { a, b: b ?? '' })
          : names.length === 3
            ? t('paper.mix.three', { a, b: b ?? '', c: c ?? '' })
            : t('paper.mix.all');
    return options.teens && !noTeens ? t('paper.mix.teens', { mix: words }) : words;
  });
</script>

{#snippet choice(
  type: 'radio' | 'checkbox',
  name: string,
  text: string,
  on: boolean,
  pick: () => void,
  label?: string,
  off?: boolean,
)}
  <label class={['choice', off && 'off']}>
    <input
      {type}
      {name}
      checked={on}
      disabled={off}
      aria-label={label}
      class="sr-only"
      onchange={(e) => {
        pick();
        // The last operation cannot be unticked: it was refused, so its tick comes back.
        if (type === 'checkbox')
          e.currentTarget.checked = options.ops.some((op) => SIGN[op] === text);
      }}
    />
    <span>{text}</span>
  </label>
{/snippet}

{#snippet field(name: string, legend: string, n: number, choices: Snippet)}
  <fieldset class="ex-field">
    <legend class="label">{legend}</legend>
    <div class="ex-choices" style:--n={n} data-field={name}>{@render choices()}</div>
  </fieldset>
{/snippet}

{#snippet sheetsField()}
  {#snippet choices()}
    {#each SHEETS as n (n)}
      {@render choice(
        'radio',
        'ws-sheets',
        num(n),
        n === options.sheets,
        () => (options.sheets = n),
      )}
    {/each}
  {/snippet}
  {@render field('sheets', t('paper.sheets'), SHEETS.length, choices)}
{/snippet}

{#snippet toggle(key: 'teens' | 'large' | 'answers', label: string, off = false)}
  <div class="line" role="group" aria-labelledby="ws-{key}">
    <span id="ws-{key}">{label}</span>
    <div class="ex-choices">
      {#each [false, true] as value (value)}
        {@render choice(
          'radio',
          `ws-${key}`,
          t(value ? 'opt.on' : 'opt.off'),
          (options[key] && !off) === value,
          () => {
            if (key === 'teens') touched = true;
            options[key] = value;
          },
          undefined,
          off,
        )}
      {/each}
    </div>
  </div>
{/snippet}

<div class="screen">
  <div class="intro">
    <a class="ex-back" href={back}><Icon name="chevron-left" />{t(home.name)}</a>
    <h1 class="page-title">{t('paper.title')}</h1>
    <p class="page-lede">{t('paper.lede')}</p>
  </div>

  <section class="ex-panel card" aria-label={t('paper.options')}>
    <fieldset class="ex-field">
      <legend class="label">{t('paper.exercise')}</legend>
      <div class="exercises">
        {#each PAPER_IDS as x (x)}
          <label class="choice">
            <input type="radio" name="ws-exercise" value={x} bind:group={id} class="sr-only" />
            <Icon name={x} />
            <span>{t(TITLE[x])}</span>
          </label>
        {/each}
      </div>
    </fieldset>

    {#if id === 'speed-math'}
      <div class="pair">
        {#snippet problems()}
          {#each PROBLEMS as n (n)}
            {@const on = options.large ? n === LARGE_PROBLEMS : n === options.problems}
            {@render choice(
              'radio',
              'ws-problems',
              num(n),
              on,
              () => (options.problems = n),
              undefined,
              options.large && !on,
            )}
          {/each}
        {/snippet}
        {@render field('problems', t('speed.length'), PROBLEMS.length, problems)}
        {@render sheetsField()}
      </div>
      {#if options.large}
        <p class="ex-note">{t('paper.large.note', { count: LARGE_PROBLEMS })}</p>
      {/if}
      {#snippet ops()}
        {#each OPS as op (op)}
          {@render choice(
            'checkbox',
            'ws-ops',
            SIGN[op],
            options.ops.includes(op),
            () => toggleOp(op),
            t(`math.${NAME[op]}`),
          )}
        {/each}
      {/snippet}
      {@render field('ops', t('opt.ops'), OPS.length, ops)}
    {:else}
      {#if id === 'sudoku'}
        {#snippet sizes()}
          {#each SIZES as n (n)}
            {@render choice(
              'radio',
              'ws-size',
              t('paper.size.by', { n }),
              n === size,
              () => (size = n),
            )}
          {/each}
        {/snippet}
        {@render field('size', t('paper.size'), SIZES.length, sizes)}
      {:else if id === 'pattern' || id === 'target'}
        {#snippet levels()}
          {#each [false, true] as value (value)}
            {@render choice(
              'radio',
              'ws-level',
              t(value ? 'paper.hard' : 'paper.easy'),
              value === hard,
              () => (hard = value),
            )}
          {/each}
        {/snippet}
        {@render field('level', t('opt.level'), 2, levels)}
      {:else if id === 'read-aloud'}
        {#snippet lengths()}
          {#each LENGTHS as l (l)}
            {@render choice(
              'radio',
              'ws-length',
              t(`read.length.${l}` as MessageKey),
              l === passageLength,
              () => (length = l),
              undefined,
              options.large && l === 'long',
            )}
          {/each}
        {/snippet}
        {@render field('length', t('read.length'), LENGTHS.length, lengths)}
        {#if options.large}<p class="ex-note">{t('paper.large.passages')}</p>{/if}
        {#snippet difficulties()}
          {#each DIFFICULTIES as d (d)}
            {@render choice(
              'radio',
              'ws-difficulty',
              d ? num(d) : t('opt.any'),
              d === difficulty,
              () => (difficulty = d),
            )}
          {/each}
        {/snippet}
        {@render field('difficulty', t('opt.difficulty'), DIFFICULTIES.length, difficulties)}
      {/if}
      {@render sheetsField()}
    {/if}

    <div class="lines">
      {#if id === 'speed-math'}{@render toggle('teens', t('paper.teens'), noTeens)}{/if}
      {@render toggle('large', t('paper.large'))}
      {#if id !== 'trail-making'}
        {@render toggle('answers', t(id === 'read-aloud' ? 'paper.table' : 'paper.answers'))}
      {/if}
    </div>

    <div class="go">
      <p aria-live="polite">{pageLine}</p>
      <button
        type="button"
        class="btn-primary ex-start"
        disabled={!print}
        onclick={() => window.print()}
      >
        {t('paper.print')}
      </button>
      <p>{t('paper.pdf')}</p>
    </div>
  </section>

  <figure>
    <figcaption>
      <span class="label">
        {t(paper.name === 'A4' ? 'paper.preview.a4' : 'paper.preview.letter')}
      </span>
      <button type="button" class="text-link" onclick={() => (numbers = draw())}>
        {t('paper.new')}
      </button>
    </figcaption>
    <div
      class="preview"
      role="img"
      aria-label={t('paper.preview')}
      bind:clientWidth={room}
      style:aspect-ratio="{paper.width} / {paper.height}"
    >
      <div
        class="sheet"
        style:width="{paper.width}mm"
        style:height="{paper.height}mm"
        style:--paper-height="{paper.height - 22}mm"
        style:scale={room / (paper.width * MM)}
      >
        {#if print}<PaperLeaf {print} index={0} />{/if}
      </div>
    </div>
  </figure>
</div>

<div class="print">
  {#if print}
    {#each print.leaves as leaf, index (index)}
      <div class="print-page" data-answers={'answers' in leaf || undefined}>
        <PaperLeaf {print} {index} />
      </div>
    {/each}
  {/if}
</div>

<style>
  .screen {
    display: grid;
    max-width: 40rem;
    gap: 1.25rem;
    margin-inline: auto;
  }
  .pair {
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
    gap: 1rem;
  }
  .choice {
    padding-inline: 0.25rem;
  }
  /* The exercises: three by two, icon over name. */
  .exercises {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.5rem;
  }
  .exercises .choice {
    min-height: 5.5rem;
    flex-direction: column;
    padding: 0.625rem 0.25rem;
    font-size: 0.875rem;
    gap: 0.375rem;
    line-height: 1.2;
  }
  .choice.off {
    opacity: 0.45;
    cursor: default;
  }
  .ex-note {
    margin-top: -0.5rem;
  }
  .lines {
    display: grid;
    gap: 0.5rem;
  }
  /* The name beside its Off and On, or above them when the text is large. */
  .line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.25rem 0.75rem;
  }
  .line > span {
    font-weight: 700;
  }
  .line .ex-choices {
    flex: 0 1 10rem;
  }
  .go {
    display: grid;
    gap: 0.625rem;
  }
  .go p {
    margin: 0;
    color: var(--muted);
    font-size: 0.9375rem;
    text-align: center;
  }
  figure {
    display: grid;
    align-content: start;
    margin: 0;
    gap: 0.25rem;
  }
  figcaption {
    display: flex;
    min-height: 3rem;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
  }
  .preview {
    position: relative;
    overflow: hidden;
    width: 100%;
    background: #fff;
    box-shadow:
      0 2px 6px #0003,
      0 14px 34px #0004;
  }
  .sheet {
    position: absolute;
    top: 0;
    left: 0;
    padding: 10mm;
    background: #fff;
    transform-origin: 0 0;
  }
  .print {
    display: none;
  }
  @media (min-width: 56rem) {
    .screen {
      max-width: none;
      align-items: start;
      justify-content: center;
      column-gap: 3rem;
      grid-template-columns: minmax(0, 24rem) minmax(0, 32rem);
    }
    .screen {
      grid-template-rows: auto 1fr;
    }
    figure {
      grid-column: 2;
      grid-row: 1 / span 2;
    }
  }

  @media print {
    .screen {
      display: none;
    }
    .print {
      display: block;
      /* As high as the paper allows. The limits hold where a browser does not know the height. */
      --paper-height: clamp(225mm, calc(100vh - 2mm), 275mm);
    }
    .print-page {
      break-after: page;
      break-inside: avoid;
    }
    .print-page:last-child {
      break-after: auto;
    }
  }
</style>
