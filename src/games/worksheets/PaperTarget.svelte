<script lang="ts">
  // Make the Target on paper: the numbers, a line to work on, and the target at its end. The answers
  // give one way for each.
  import type { Numbered, SolvedTarget } from '../../engine/paper.ts';
  import type { Op } from '../../engine/puzzle/target.ts';
  import { useT } from '../../i18n/index.ts';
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
        <span class="tiles">
          {#each p.numbers as v, k (k)}<span class="tile">{v}</span>{/each}
        </span>
        <span class="line"></span>
        <span class="goal">= <b>{p.target}</b></span>
      </div>
    {/each}
  </div>
{:else}
  <PaperKeys sheets={answers} {large} note={t('paper.target.way')}>
    {#snippet answer(p, wide)}
      <!-- A long way wraps between two steps, never inside one. -->
      <span class={['steps', wide && 'wide', large && 'large']}>
        {#each p.steps as s, k (k)}<span
            >{s.a} {SIGN[s.op]} {s.b} = {s.result}{k < p.steps.length - 1 ? ',' : ''}</span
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
  .row {
    display: flex;
    align-items: center;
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
  .large .row {
    display: grid;
    align-content: center;
    grid-template-columns: auto auto 1fr auto;
    row-gap: 3mm;
  }
  .large .tile {
    width: 15mm;
    height: 15mm;
    font-size: 22pt;
  }
  .large .line {
    height: 16mm;
    grid-column: 2 / 4;
    grid-row: 2;
    margin-inline: 0 3mm;
  }
  .large .goal {
    width: auto;
    align-self: end;
    font-size: 24pt;
    grid-column: 4;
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
    white-space: nowrap;
  }
  .steps.large,
  .steps.wide {
    font-size: 12pt;
  }
  .steps.large.wide {
    font-size: 15pt;
  }
</style>
