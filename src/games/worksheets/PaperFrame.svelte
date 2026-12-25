<script lang="ts">
  // The frame of every printed page: header, the fields to fill in, footer. Black on white in every
  // theme, and measured in millimeters and points, because it is made for paper.
  import type { Snippet } from 'svelte';
  import { num, pageHref, useT } from '../../i18n/index.ts';
  import PaperMark from './PaperMark.svelte';
  import { sheetName } from './print.ts';

  type Field = 'date' | 'time' | 'right' | 'wpm';
  interface Props {
    /** The exercise. */
    title: string;
    /** What the page holds, in one line. */
    what: string;
    /** The number of the sheet; without one, the page belongs to the whole print. */
    number?: string | undefined;
    /** What stands to be filled in on a sheet. */
    fields?: readonly Field[];
    /** For "Right": out of how many. */
    count?: number;
    /** A page without a number: its name in the corner, and large in the header. */
    corner?: string;
    name?: string;
    page: number;
    pages: number;
    children: Snippet;
  }
  let {
    title,
    what,
    number,
    fields = [],
    count = 0,
    corner = '',
    name = '',
    page,
    pages,
    children,
  }: Props = $props();

  const t = useT();
  const WIDTH: Record<Field, number> = { date: 33, time: 25, right: 27, wpm: 45 };
  /** Where the sheets come from, in the language of the page. */
  const address = `kiarashfa.github.io${pageHref('').replace(/\/$/, '')}`;
  const middle = $derived(number ? t('paper.sheet', { number: sheetName(number) }) : name);
</script>

<div class="paper" data-sheet={number}>
  <div class="top">
    <div class="brand"><PaperMark /><span>{t('app.name')}</span></div>
    <div class="number">{number ? middle : corner}</div>
  </div>
  <div class="head">
    <div>
      <div class="name">{title}</div>
      <div class="what">{what}</div>
    </div>
    {#if number}
      <div
        class="fields"
        style:grid-template-columns={fields.map((f) => `${WIDTH[f]}mm`).join(' ')}
      >
        {#each fields as f (f)}
          <div class="field">
            <span class="field-label">{t(`paper.${f}`)}</span>
            {#if f === 'right'}<span class="of">/ {num(count)}</span>{/if}
          </div>
        {/each}
      </div>
    {:else}
      <div class="fields title">{name}</div>
    {/if}
  </div>
  {@render children()}
  <div class="foot">
    <span><bdi dir="ltr">{address}</bdi></span>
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
    font-family: inherit;
    font-size: 11pt;
    font-variant-numeric: tabular-nums lining-nums;
    line-height: 1.3;
    text-align: start;
  }

  /* At one width each, the Persian digits and the signs between them stand far apart. */
  .paper:lang(fa) {
    font-variant-numeric: normal;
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
  /* The Persian name has a font of its own, with one weight (see Wordmark.astro). */
  .brand span:lang(fa) {
    font-family: 'Lalezar', 'Estedad Variable', sans-serif;
    font-size: 14pt;
    font-weight: 400;
    line-height: 1.3;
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
  /* The longest Persian name still fits beside the fields. */
  .name:lang(fa) {
    font-size: 25pt;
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
</style>
