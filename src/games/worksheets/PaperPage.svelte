<script lang="ts">
  // One page of a print: a sheet of problems, or the answers to all sheets. Black on white in every
  // theme, and measured in millimeters and points, because it is made for paper.
  import type { Snippet } from 'svelte';
  import { columns, kindOf, type PaperOptions, type PaperSheet } from '../../engine/math/paper.ts';
  import type { Op } from '../../engine/math/problems.ts';
  import { useT } from '../../i18n/index.ts';
  import PaperMark from './PaperMark.svelte';

  interface Props {
    options: PaperOptions;
    /** The sheet on this page; without one, this is the page with the answers. */
    sheet?: PaperSheet | undefined;
    sheets: PaperSheet[];
    page: number;
    pages: number;
    /** What the sheet practices, in words. */
    mix: string;
  }
  let { options, sheet, sheets, page, pages, mix }: Props = $props();

  const t = useT();
  const SIGN: Record<Op, string> = { '+': '+', '-': '−', x: '×', '/': '÷' };
  const kind = $derived(kindOf(options));
  const dense = $derived(sheets.length > 6);
  const middle = $derived(
    sheet ? t('paper.sheet', { number: sheet.number }) : t('paper.answers.title'),
  );
</script>

{#snippet field(label: string, extra?: Snippet)}
  <div class="field"><span class="field-label">{label}</span>{@render extra?.()}</div>
{/snippet}

<div class={['paper', kind, !sheet && 'key', dense && 'dense']} data-sheet={sheet?.number}>
  <div class="top">
    <div class="brand"><PaperMark /><span>MiMynd</span></div>
    <div class="number">{sheet ? middle : t('paper.answers.key')}</div>
  </div>
  <div class="head">
    <div>
      <div class="name">{t('game.speedMath')}</div>
      <div class="what">
        {sheet
          ? t('paper.what', { mix, count: sheet.problems.length })
          : t('paper.answers.for', { count: sheets.length })}
      </div>
    </div>
    {#if sheet}
      <div class="fields">
        {@render field(t('paper.date'))}
        {@render field(t('paper.time'))}
        {#snippet of()}<span class="of">/ {sheet?.problems.length}</span>{/snippet}
        {@render field(t('paper.right'), of)}
      </div>
    {:else}
      <div class="fields title">{t('paper.answers.title')}</div>
    {/if}
  </div>

  {#if sheet}
    <div class="problems">
      {#each columns(sheet) as column, c (c)}
        {#if c && kind === 'fifty'}<i class="rule"></i>{/if}
        <div class="column">
          {#each column as { n, problem } (n)}
            <div class="row" data-problem={n}>
              <span class="badge"><b>{n}</b></span>
              <span class="sum">
                <span class="a">{problem.a}</span><span class="sign">{SIGN[problem.op]}</span><span
                  class="b">{problem.b}</span
                ><span class="sign equals">=</span>
              </span>
              <span class="box"></span>
            </div>
          {/each}
        </div>
      {/each}
    </div>
  {:else}
    <div class="keys">
      {#each sheets as s (s.number)}
        <div data-key={s.number}>
          <div class="key-name">{t('paper.sheet', { number: s.number })}</div>
          <div class="key-columns">
            {#each columns(s) as column, c (c)}
              <div>
                {#each column as { n, problem } (n)}
                  <div class="answer" data-answer={n}>
                    <span class="n">{n}</span><em>{problem.answer}</em>
                  </div>
                {/each}
              </div>
            {/each}
          </div>
        </div>
      {/each}
    </div>
  {/if}

  <div class="foot">
    <span>kiarashfa.github.io/MiMynd</span>
    <span>{middle}</span>
    <span>{t('paper.page', { page, pages })}</span>
  </div>
</div>

<style>
  .paper {
    display: flex;
    overflow: hidden;
    width: 100%;
    height: var(--paper-height);
    box-sizing: border-box;
    flex-direction: column;
    padding: 0 0.3mm;
    background: #fff;
    color: #000;
    font-family: 'Nunito Sans Variable', system-ui, sans-serif;
    font-size: 11pt;
    font-variant-numeric: tabular-nums lining-nums;
    line-height: 1.3;
    text-align: start;
  }

  /* Header and footer: two strong rules frame the problems. */
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 2mm;
    border-bottom: 0.5pt solid #777;
    font-weight: 800;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 1.8mm;
    letter-spacing: 0.01em;
  }
  .head {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 5mm;
    padding: 3.2mm 0;
    border-bottom: 1.8pt solid #000;
  }
  .name {
    font-size: 28pt;
    font-weight: 900;
    letter-spacing: -0.015em;
    line-height: 1;
  }
  .what {
    margin-top: 2mm;
    color: #222;
    font-size: 10.5pt;
    font-weight: 600;
    line-height: 1.2;
  }
  .fields {
    display: grid;
    height: 14.5mm;
    flex: none;
    border: 0.8pt solid #444;
    border-radius: 2mm;
    grid-template-columns: 33mm 25mm 27mm;
  }
  .fields.title {
    font-size: 17pt;
    font-weight: 900;
    grid-template-columns: 85.6mm;
    place-items: center;
  }
  .field {
    position: relative;
    padding: 1.2mm 2.2mm;
  }
  .field + .field {
    border-inline-start: 0.8pt solid #444;
  }
  .field-label {
    display: block;
    color: #333;
    font-size: 8pt;
    font-weight: 800;
    letter-spacing: 0.09em;
    line-height: 1.2;
    text-transform: uppercase;
  }
  .of {
    position: absolute;
    bottom: 1.4mm;
    color: #444;
    font-size: 12pt;
    font-weight: 600;
    inset-inline-end: 2.2mm;
    line-height: 1.2;
  }
  .foot {
    display: grid;
    align-items: center;
    padding-top: 2mm;
    border-top: 1.8pt solid #000;
    color: #222;
    font-size: 8.5pt;
    font-weight: 700;
    grid-template-columns: 1fr auto 1fr;
  }
  .foot span:last-child {
    text-align: end;
  }

  /* Problems, read down each column. */
  .problems,
  .keys {
    min-height: 0;
    flex: 1;
    margin: 3.5mm 0 2.5mm;
  }
  .problems {
    display: flex;
    justify-content: space-evenly;
  }
  .fifty .problems {
    justify-content: space-between;
  }
  .column {
    display: grid;
    min-height: 0;
    flex: none;
    align-items: center;
    grid-template-rows: repeat(10, minmax(0, 1fr));
  }
  .rule {
    width: 0;
    flex: none;
    margin: 1.5mm 0;
    border-inline-start: 0.5pt solid #bbb;
  }
  .row,
  .sum {
    display: flex;
    white-space: nowrap;
  }
  .row {
    --badge-gap: 2.3mm;
    align-items: center;
    font-size: var(--type);
  }
  .sum {
    align-items: baseline;
  }
  .a {
    width: 2ch;
    text-align: end;
  }
  .b {
    width: 1ch;
  }
  .sign {
    width: var(--sign);
    margin-inline-start: var(--space);
    text-align: center;
  }
  .sign:not(.equals) {
    margin-inline-end: var(--space);
  }
  .box {
    width: var(--box);
    height: var(--box-height);
    flex: none;
    border: 0.3mm solid #555;
    border-radius: 1.5mm;
    margin-inline-start: 2.6mm;
  }
  .fifty {
    --type: 11.7pt;
    --badge: 4.3mm;
    --badge-type: 7.5pt;
    --sign: 2.2mm;
    --space: 0.75mm;
    --box: 11.8mm;
    --box-height: 9mm;
  }
  .twenty {
    --type: 19pt;
    --badge: 6.4mm;
    --badge-type: 10.5pt;
    --sign: 4mm;
    --space: 1.5mm;
    --box: 25mm;
    --box-height: 12.5mm;
  }
  .large {
    --type: 24pt;
    --badge: 8mm;
    --badge-type: 12.5pt;
    --sign: 5mm;
    --space: 1.9mm;
    --box: 31mm;
    --box-height: 14.5mm;
  }
  .twenty .row,
  .large .row {
    --badge-gap: 3.8mm;
  }

  /* The number of a problem is a label, so it cannot be read as part of the problem. The dark
     shape is a thick border: browsers print that even when backgrounds are switched off. */
  .badge {
    position: relative;
    display: flex;
    width: var(--badge);
    height: calc(var(--badge) * 0.82);
    flex: none;
    align-items: center;
    justify-content: center;
    color: #fff;
    font-size: var(--badge-type);
    font-weight: 800;
    line-height: 1;
    margin-inline-end: var(--badge-gap);
    print-color-adjust: exact;
  }
  .badge::before {
    position: absolute;
    border-top: calc(var(--badge) * 0.82) solid #262626;
    border-radius: calc(var(--badge) * 0.22);
    content: '';
    inset: 0 0 auto;
  }
  .badge b {
    position: relative;
    font-weight: inherit;
  }

  /* Answers: one block per sheet, in the same columns as on the sheet. The numbers stand left of a
     thin line, like the margin of an account book, so the eye goes to the answers. */
  .keys {
    display: grid;
    align-content: start;
    gap: 4.5mm 8mm;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .key-name {
    padding-bottom: 0.7mm;
    border-bottom: 0.75pt solid #555;
    margin-bottom: 1.2mm;
    font-size: 10.5pt;
    font-weight: 900;
    line-height: 1.2;
  }
  .key-columns {
    display: grid;
    grid-auto-columns: minmax(0, 1fr);
    grid-auto-flow: column;
  }
  .answer {
    display: flex;
    height: var(--line);
    align-items: center;
    white-space: nowrap;
  }
  .n {
    display: flex;
    width: var(--margin);
    flex: none;
    align-items: center;
    align-self: stretch;
    justify-content: flex-end;
    border-inline-end: 0.6pt solid #555;
    margin-inline-end: 1mm;
    color: #333;
    font-size: var(--n);
    font-weight: 600;
    line-height: 1;
    padding-inline-end: 0.7mm;
  }
  .answer em {
    font-size: var(--answer);
    font-style: normal;
    font-weight: 900;
    line-height: 1;
  }
  .key {
    --margin: 4.4mm;
    --n: 8pt;
    --line: 5mm;
    --answer: 10pt;
  }
  /* Fifty answers a sheet: two blocks side by side leave air between the columns. */
  .key.fifty:not(.dense) .keys {
    gap: 5mm 14mm;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .key.dense {
    --margin: 4.1mm;
    --n: 7.5pt;
    --line: 4.3mm;
    --answer: 9pt;
  }
  .key.dense .keys {
    gap: 3mm 6mm;
  }
  .key.dense .key-name {
    margin-bottom: 0.8mm;
    font-size: 9.5pt;
  }
  .key.large {
    --margin: 5.6mm;
    --n: 10pt;
    --line: 6.2mm;
    --answer: 12.5pt;
  }
  .key.large.dense {
    --margin: 5mm;
    --n: 9pt;
    --line: 5.4mm;
    --answer: 11.5pt;
  }
  .key.twenty.dense .keys,
  .key.large.dense .keys {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
</style>
