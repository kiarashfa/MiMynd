<script lang="ts" generics="T">
  // Answers to a few sheets: one block for each, numbered like the sheet. The numbers stand before
  // a thin line, as on the answers page of Speed Math.
  import type { Snippet } from 'svelte';
  import type { Numbered } from '../../engine/paper.ts';
  import { num, useT } from '../../i18n/index.ts';
  import { sheetName } from './print.ts';

  interface Props {
    sheets: Numbered<T>[];
    large: boolean;
    /** Above the blocks. */
    note?: string;
    answer: Snippet<[T, boolean]>;
  }
  let { sheets, large, note, answer }: Props = $props();
  const t = useT();
  /** One sheet has the width of the page, and room for more on every line. */
  const wide = $derived(sheets.length === 1);
</script>

{#if note}<p class="note">{note}</p>{/if}
<div class={['keys', wide && 'wide', large && 'large']} style:--rows={Math.ceil(sheets.length / 2)}>
  {#each sheets as s (s.number)}
    <div data-key={s.number}>
      <div class="key-name">{t('paper.sheet', { number: sheetName(s.number) })}</div>
      {#each s.items as item, i (i)}
        <div class="line" data-answer={i + 1}>
          <span class="n">{num(i + 1)}</span>
          {@render answer(item, wide)}
        </div>
      {/each}
    </div>
  {/each}
</div>

<style>
  .note {
    margin: 0;
    padding-bottom: 3mm;
    font-size: 10.5pt;
    font-weight: 600;
  }
  .keys {
    --margin: 4.8mm;
    --n: 8pt;
    --least: 4.6mm;
    display: grid;
    align-content: start;
    gap: 4.5mm 9mm;
    grid-auto-flow: column;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: repeat(var(--rows), auto);
  }
  .large {
    --margin: 6mm;
    --n: 10pt;
    --least: 7mm;
    row-gap: 3mm;
  }
  .wide {
    --margin: 7mm;
    --n: 10pt;
    --least: 9mm;
    grid-template-columns: minmax(0, 1fr);
  }
  .large.wide {
    --n: 12pt;
    --least: 13mm;
  }
  .key-name {
    padding-bottom: 0.7mm;
    border-bottom: 0.75pt solid #555;
    margin-bottom: 1.2mm;
    font-size: 10.5pt;
    font-weight: 900;
    line-height: 1.2;
  }
  .line {
    display: flex;
    min-height: var(--least);
    align-items: center;
  }
  .wide .line {
    border-bottom: 0.4pt solid #ccc;
  }
  .n {
    display: flex;
    width: var(--margin);
    flex: none;
    align-items: center;
    align-self: stretch;
    justify-content: flex-end;
    border-inline-end: 0.6pt solid #555;
    margin-inline-end: 1.6mm;
    color: #333;
    font-size: var(--n);
    font-weight: 600;
    line-height: 1;
    padding-inline-end: 0.7mm;
  }
  .wide .n {
    margin-inline-end: 3mm;
  }
</style>
