<script lang="ts">
  // Speed Math on paper: choose what to print, see the first sheet, print. Nothing is stored; a
  // sheet done on paper changes no record. The pages to print are always in the document and only
  // show on paper, so the browser's own Print command works too.
  import { onMount } from 'svelte';
  import Icon from '../../components/Icon.svelte';
  import { listResults } from '../../data/results.ts';
  import {
    LARGE_PROBLEMS,
    OPS,
    pageCount,
    paperSheets,
    PROBLEMS,
    sheetNumbers,
    SHEETS,
    teensMatter,
    type PaperOptions,
  } from '../../engine/math/paper.ts';
  import { LEVEL_OPS, type Op } from '../../engine/math/problems.ts';
  import { localePath } from '../../i18n/config.ts';
  import { useT, type MessageKey } from '../../i18n/index.ts';
  import { levelFor } from '../speed-math/history.ts';
  import PaperPage from './PaperPage.svelte';

  const t = useT();
  const back = localePath('en', 'games/speed-math/', import.meta.env.BASE_URL);
  const SIGN: Record<Op, string> = { '+': '+', '-': '−', x: '×', '/': '÷' };
  const NAME: Record<Op, 'plus' | 'minus' | 'times' | 'divided'> = {
    '+': 'plus',
    '-': 'minus',
    x: 'times',
    '/': 'divided',
  };
  const SWITCHES = ['teens', 'large', 'answers'] as const;

  const draw = () =>
    sheetNumbers(
      Math.max(...SHEETS),
      () => crypto.getRandomValues(new Uint16Array(1))[0] as number,
    );

  let options = $state<PaperOptions>({
    problems: 50,
    sheets: 1,
    ops: ['+', '-', 'x'],
    teens: false,
    large: false,
    answers: true,
  });
  let numbers = $state(draw());
  let touched = false;

  const sheets = $derived(paperSheets(options, numbers));
  const pages = $derived(pageCount(options));
  const noTeens = $derived(!teensMatter(options.ops));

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

<div class="screen">
  <div class="intro">
    <a class="ex-back" href={back}><Icon name="chevron-left" />{t('game.speedMath')}</a>
    <h1 class="page-title">{t('paper.title')}</h1>
    <p class="page-lede">{t('paper.lede')}</p>
  </div>

  <section class="ex-panel card" aria-label={t('paper.options')}>
    <div class="pair">
      <fieldset class="ex-field">
        <legend class="label">{t('speed.length')}</legend>
        <div class="ex-choices">
          {#each PROBLEMS as n (n)}
            {@const on = options.large ? n === LARGE_PROBLEMS : n === options.problems}
            {@render choice(
              'radio',
              'ws-problems',
              String(n),
              on,
              () => (options.problems = n),
              undefined,
              options.large && !on,
            )}
          {/each}
        </div>
      </fieldset>
      <fieldset class="ex-field">
        <legend class="label">{t('paper.sheets')}</legend>
        <div class="ex-choices" style:--n="3">
          {#each SHEETS as n (n)}
            {@render choice(
              'radio',
              'ws-sheets',
              String(n),
              n === options.sheets,
              () => (options.sheets = n),
            )}
          {/each}
        </div>
      </fieldset>
    </div>
    {#if options.large}
      <p class="ex-note">{t('paper.large.note', { count: LARGE_PROBLEMS })}</p>
    {/if}

    <fieldset class="ex-field">
      <legend class="label">{t('opt.ops')}</legend>
      <div class="ex-choices" style:--n="4">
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
      </div>
    </fieldset>

    <div class="lines">
      {#each SWITCHES as key (key)}
        {@const off = key === 'teens' && noTeens}
        <div class="line" role="group" aria-labelledby="ws-{key}">
          <span id="ws-{key}">{t(`paper.${key}` as MessageKey)}</span>
          <div class="ex-choices">
            {#each [false, true] as value (value)}
              {@render choice(
                'radio',
                `ws-${key}`,
                t(value ? 'opt.on' : 'opt.off'),
                (options[key] && !off) === value,
                () => {
                  touched = true;
                  options[key] = value;
                },
                undefined,
                off,
              )}
            {/each}
          </div>
        </div>
      {/each}
    </div>

    <div class="go">
      <p aria-live="polite">
        {options.answers
          ? t('paper.count.answers', { count: options.sheets, pages })
          : t('paper.count', { count: options.sheets })}
      </p>
      <button type="button" class="btn-primary ex-start" onclick={() => window.print()}>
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
        {#if sheets[0]}
          <PaperPage {options} sheet={sheets[0]} {sheets} page={1} {pages} {mix} />
        {/if}
      </div>
    </div>
  </figure>
</div>

<div class="print">
  {#each sheets as sheet, i (sheet.number)}
    <div class="print-page">
      <PaperPage {options} {sheet} {sheets} page={i + 1} {pages} {mix} />
    </div>
  {/each}
  {#if options.answers}
    <div class="print-page">
      <PaperPage {options} {sheets} page={pages} {pages} {mix} />
    </div>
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
