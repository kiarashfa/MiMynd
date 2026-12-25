<script lang="ts">
  // One page of Speed Math on paper: a sheet of problems, or the answers to all sheets.
  import { columns, kindOf, type PaperOptions, type PaperSheet } from '../../engine/math/paper.ts';
  import type { Op } from '../../engine/math/problems.ts';
  import { num, useT } from '../../i18n/index.ts';
  import PaperBadge from './PaperBadge.svelte';
  import PaperFrame from './PaperFrame.svelte';
  import { sheetName } from './print.ts';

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
</script>

<PaperFrame
  title={t('game.speedMath')}
  what={sheet
    ? t('paper.what', { mix, count: sheet.problems.length })
    : t('paper.answers.for', { count: sheets.length })}
  number={sheet?.number}
  fields={['date', 'time', 'right']}
  count={sheet?.problems.length ?? 0}
  corner={t('paper.answers.key')}
  name={t('paper.answers.title')}
  {page}
  {pages}
>
  <div class={['work', kind, !sheet && 'key', dense && 'dense']}>
    {#if sheet}
      <div class="problems">
        {#each columns(sheet) as column, c (c)}
          {#if c && kind === 'fifty'}<i class="rule"></i>{/if}
          <div class="column">
            {#each column as { n, problem } (n)}
              <div class="row" data-problem={n}>
                <PaperBadge {n} />
                <!-- Sums run from left to right in every language. -->
                <span class="work-line" dir="ltr">
                  <span class="sum">
                    <span class="a">{num(problem.a)}</span><span class="sign"
                      >{SIGN[problem.op]}</span
                    ><span class="b">{num(problem.b)}</span><span class="sign equals">=</span>
                  </span>
                  <span class="box"></span>
                </span>
              </div>
            {/each}
          </div>
        {/each}
      </div>
    {:else}
      <div class="keys">
        {#each sheets as s (s.number)}
          <div data-key={s.number}>
            <div class="key-name">{t('paper.sheet', { number: sheetName(s.number) })}</div>
            <div class="key-columns">
              {#each columns(s) as column, c (c)}
                <div>
                  {#each column as { n, problem } (n)}
                    <div class="answer" data-answer={n}>
                      <span class="n">{num(n)}</span><em>{num(problem.answer)}</em>
                    </div>
                  {/each}
                </div>
              {/each}
            </div>
          </div>
        {/each}
      </div>
    {/if}
  </div>
</PaperFrame>

<style>
  .work {
    display: flex;
    min-height: 0;
    flex: 1;
    flex-direction: column;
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
  .work-line,
  .sum {
    display: flex;
    white-space: nowrap;
  }
  .row,
  .work-line {
    align-items: center;
  }
  .row {
    --badge-gap: 2.3mm;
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
  .b:lang(fa) {
    width: 1.25ch;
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
