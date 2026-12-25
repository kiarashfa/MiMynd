<script lang="ts">
  // Number Pattern on paper: five numbers in a chain and a strong empty box for the next one. The
  // answers also say the rule.
  import type { Numbered } from '../../engine/paper.ts';
  import type { Sequence } from '../../engine/puzzle/pattern.ts';
  import { type MessageKey, num, useT } from '../../i18n/index.ts';
  import PaperBadge from './PaperBadge.svelte';
  import PaperHow from './PaperHow.svelte';
  import PaperKeys from './PaperKeys.svelte';

  interface Props {
    large: boolean;
    sheet?: Numbered<Sequence> | undefined;
    answers?: Numbered<Sequence>[] | undefined;
  }
  let { large, sheet, answers = [] }: Props = $props();
  const t = useT();
</script>

{#if sheet}
  <PaperHow text={t('paper.pattern.how')} {large} />
  <div class={['rows', large && 'large']}>
    {#each sheet.items as s, i (i)}
      <div class="chain" data-item={i + 1}>
        <PaperBadge n={i + 1} />
        <span class="numbers" dir="ltr">
          {#each s.shown as v, k (k)}<span class="node">{num(v)}</span><i></i>{/each}
          <span class="end"></span>
        </span>
      </div>
    {/each}
  </div>
{:else}
  <PaperKeys sheets={answers} {large}>
    {#snippet answer(s, wide)}
      <span class={['answer', wide && 'wide', large && 'large']}>
        <span class="row" dir={wide ? 'ltr' : undefined}>
          {#if wide}
            <span class="shown"
              >{#each s.shown as v, k (k)}<span>{num(v)}</span>{/each}</span
            >
          {/if}
          <em>{num(s.next)}</em>
        </span>
        <span class="rule">{t(`puzzle.pattern.rule.${s.rule}` as MessageKey)}</span>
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
  /* Rows of numbers run from left to right in every language. */
  .chain,
  .numbers {
    display: flex;
    align-items: center;
  }
  .numbers {
    flex: 1;
  }
  .node,
  .end {
    display: flex;
    height: 13mm;
    flex: none;
    align-items: center;
    justify-content: center;
    border-radius: 3.5mm;
  }
  .node {
    width: 23mm;
    border: 0.25mm solid #888;
    font-size: 17pt;
    font-weight: 700;
  }
  i {
    height: 0;
    min-width: 3mm;
    flex: 1;
    border-top: 0.35mm solid #777;
  }
  .end {
    width: 33mm;
    height: 17mm;
    border: 0.8mm solid #000;
  }
  .large .node {
    width: 22.5mm;
    height: 16mm;
    font-size: 22pt;
  }
  .large .end {
    height: 20mm;
  }

  .answer,
  .row {
    display: flex;
    align-items: center;
  }
  .row {
    flex: none;
  }
  em {
    width: 8.5mm;
    flex: none;
    font-size: 10.5pt;
    font-style: normal;
    font-weight: 900;
  }
  .rule {
    font-size: 8pt;
    font-weight: 600;
    line-height: 1.2;
  }
  /* The row of numbers ends beside the rule where text runs from the right. */
  :global([dir='rtl']) .answer.wide .rule {
    padding-inline-start: 4mm;
  }
  .answer.large em {
    width: 11mm;
    font-size: 13pt;
  }
  .answer.large .rule {
    font-size: 9pt;
    line-height: 1.1;
    text-wrap: balance;
  }
  .answer.large .rule:lang(fa) {
    font-size: 8.5pt;
  }
  .shown {
    display: flex;
    flex: none;
    font-size: 11pt;
    font-weight: 600;
  }
  .shown span {
    width: 11mm;
    text-align: center;
  }
  .answer.wide em {
    width: 15mm;
    box-sizing: content-box;
    border-inline-start: 0.6pt solid #555;
    margin-inline-start: 3mm;
    font-size: 13pt;
    padding-inline-start: 4mm;
  }
  .answer.wide .rule {
    font-size: 9.5pt;
  }
  .answer.large .shown {
    font-size: 13pt;
  }
  .answer.large.wide em {
    width: 18mm;
    font-size: 17pt;
  }
  .answer.large.wide .rule {
    font-size: 11pt;
  }
</style>
