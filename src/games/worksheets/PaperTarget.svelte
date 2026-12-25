<script lang="ts">
  // Make the Target on paper: the numbers, a line to work on, and the target at its end. The answers
  // give one way for each.
  import type { Numbered, SolvedTarget } from '../../engine/paper.ts';
  import type { Op } from '../../engine/puzzle/target.ts';
  import { num, useT } from '../../i18n/index.ts';
  import PaperBadge from './PaperBadge.svelte';
  import PaperHow from './PaperHow.svelte';
  import PaperKeys from './PaperKeys.svelte';

  interface Props {
    large: boolean;
    sheet?: Numbered<SolvedTarget> | undefined;
    answers?: Numbered<SolvedTarget>[] | undefined;
  }
  let { large, sheet, answers = [] }: Props = $props();
  const t = useT();
  const SIGN: Record<Op, string> = { '+': '+', '-': '−', x: '×' };
</script>

{#if sheet}
  <PaperHow text={t('paper.target.how')} {large} />
  <div class={['rows', large && 'large']}>
    {#each sheet.items as p, i (i)}
      <div class="row" data-item={i + 1}>
        <PaperBadge n={i + 1} />
        <!-- Sums run from left to right in every language. -->
        <span class="work" dir="ltr">
          <span class="tiles">
            {#each p.numbers as v, k (k)}<span class="tile">{num(v)}</span>{/each}
          </span>
          <span class="line"></span>
          <span class="goal">= <b>{num(p.target)}</b></span>
        </span>
      </div>
    {/each}
  </div>
{:else}
  <PaperKeys sheets={answers} {large} note={t('paper.target.way')}>
    {#snippet answer(p, wide)}
      <!-- A long way wraps between two steps, never inside one. -->
      <span class={['steps', wide && 'wide', large && 'large']} dir="ltr">
        {#each p.steps as s, k (k)}<span
            >{num(s.a)}
            {SIGN[s.op]}
            {num(s.b)} = {num(s.result)}{k < p.steps.length - 1 ? t('app.comma').trim() : ''}</span
          >{' '}{/each}
      </span>
    {/snippet}
  </PaperKeys>
{/if}

<style>
  .rows {
    --badge-gap: 4mm;
    display: grid;
    min-height: 0;
    flex: 1;
    grid-auto-rows: minmax(0, 1fr);
  }
  .row,
  .work {
    display: flex;
    align-items: center;
  }
  .work {
    flex: 1;
  }
  .row {
    border-bottom: 0.4pt solid #ccc;
  }
  .row:last-child {
    border-bottom: 0;
  }
  .tiles {
    display: flex;
    flex: none;
    gap: 1.5mm;
  }
  .tile {
    display: flex;
    width: 10.5mm;
    height: 11.5mm;
    align-items: center;
    justify-content: center;
    border: 0.45mm solid #333;
    border-radius: 2.2mm;
    font-size: 15pt;
    font-weight: 800;
  }
  .line {
    height: 7mm;
    flex: 1;
    border-bottom: 0.3mm solid #555;
    margin-inline: 5mm 3mm;
  }
  .goal {
    width: 26mm;
    flex: none;
    font-size: 17pt;
    font-weight: 700;
    white-space: nowrap;
  }
  .goal b {
    font-size: 24pt;
    font-weight: 900;
  }
  /* Large print: the line has a row of its own under the numbers. */
  .large .work {
    display: grid;
    grid-template-columns: auto 1fr auto;
    row-gap: 3mm;
  }
  /* The number of the problem stands beside the tiles, not between the two rows. */
  .large .row > :global(.badge) {
    margin-bottom: 19mm;
  }
  .large .tile {
    width: 15mm;
    height: 15mm;
    font-size: 22pt;
  }
  .large .line {
    height: 16mm;
    grid-column: 1 / 3;
    grid-row: 2;
    margin-inline: 0 3mm;
  }
  .large .goal {
    width: auto;
    align-self: end;
    font-size: 24pt;
    grid-column: 3;
    grid-row: 2;
  }
  .large .goal b {
    font-size: 34pt;
  }

  .steps {
    font-size: 10pt;
    font-weight: 700;
    line-height: 1.25;
  }
  .steps span {
    /* A box of its own keeps the steps in order beside a Persian comma. */
    display: inline-block;
    white-space: nowrap;
  }
  .steps:lang(fa) span {
    margin-inline-end: 1.2mm;
  }
  .steps.large,
  .steps.wide {
    font-size: 12pt;
  }
  .steps.large.wide {
    font-size: 15pt;
  }
</style>
