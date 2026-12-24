<script lang="ts">
  // One page of a print, whatever the exercise.
  import { countWords } from '../../engine/reading.ts';
  import { useT, type MessageKey } from '../../i18n/index.ts';
  import PaperFrame from './PaperFrame.svelte';
  import PaperPage from './PaperPage.svelte';
  import PaperPattern from './PaperPattern.svelte';
  import PaperReading from './PaperReading.svelte';
  import PaperSudoku from './PaperSudoku.svelte';
  import PaperTarget from './PaperTarget.svelte';
  import PaperTimes from './PaperTimes.svelte';
  import PaperTrail from './PaperTrail.svelte';
  import { TITLE } from './titles.ts';
  import type { Print } from './print.ts';

  /** `index`: which page, from 0. */
  let { print, index }: { print: Print; index: number } = $props();
  const t = useT();

  const pages = $derived(print.leaves.length);
  const leaf = $derived(print.leaves[index]);
  const sheet = $derived(leaf && 'sheet' in leaf ? leaf.sheet : undefined);
  const part = $derived(leaf && 'sheet' in leaf ? leaf.part : undefined);

  const FIELDS = {
    'speed-math': ['date', 'time', 'right'],
    sudoku: ['date', 'time'],
    pattern: ['date', 'time', 'right'],
    target: ['date', 'time', 'right'],
    'trail-making': ['date', 'time'],
    'read-aloud': ['date', 'time', 'wpm'],
  } as const;
  // Two trails on a sheet: each has its own time, beside its board.
  const fields = $derived(
    print.id === 'trail-making' && part === undefined ? (['date'] as const) : FIELDS[print.id],
  );

  const what = $derived.by(() => {
    if (!leaf) return '';
    if (!('sheet' in leaf))
      return print.id === 'read-aloud'
        ? t('paper.table.what')
        : t('paper.answers.for', { count: leaf.answers.length });
    if (print.id === 'speed-math' || !('items' in leaf.sheet)) return '';
    const count = leaf.sheet.items.length;
    if (print.id === 'sudoku') return t('paper.sudoku.what', { n: print.size, count });
    if (print.id === 'trail-making')
      return t(
        part === undefined
          ? 'paper.trail.what'
          : part
            ? 'paper.trail.what.B'
            : 'paper.trail.what.A',
      );
    if (print.id === 'read-aloud') {
      const [passage] = leaf.sheet.items;
      if (!passage || !('text' in passage)) return '';
      return t(`paper.read.what.${passage.length}` as MessageKey, {
        count: countWords(passage.text),
      });
    }
    return t(`paper.${print.id}.what.${print.hard ? 'hard' : 'easy'}`, { count });
  });
  const name = $derived(t(print.id === 'read-aloud' ? 'paper.table' : 'paper.answers.title'));
</script>

{#if print.id === 'speed-math'}
  {@const l = print.leaves[index]}
  {#if l}
    <PaperPage
      options={print.options}
      sheet={'sheet' in l ? l.sheet : undefined}
      sheets={'answers' in l ? l.answers : []}
      page={index + 1}
      {pages}
      mix={print.mix}
    />
  {/if}
{:else if leaf}
  <PaperFrame
    title={t(TITLE[print.id])}
    {what}
    number={sheet?.number}
    {fields}
    count={sheet && 'items' in sheet ? sheet.items.length : 0}
    corner={print.id === 'read-aloud' ? name : t('paper.answers.key')}
    {name}
    page={index + 1}
    {pages}
  >
    <div class={['body', print.large && 'large']}>
      {#if print.id === 'sudoku'}
        {@const l = print.leaves[index]}
        <PaperSudoku
          size={print.size}
          large={print.large}
          sheet={l && 'sheet' in l ? l.sheet : undefined}
          answers={l && 'answers' in l ? l.answers : undefined}
        />
      {:else if print.id === 'pattern'}
        {@const l = print.leaves[index]}
        <PaperPattern
          large={print.large}
          sheet={l && 'sheet' in l ? l.sheet : undefined}
          answers={l && 'answers' in l ? l.answers : undefined}
        />
      {:else if print.id === 'target'}
        {@const l = print.leaves[index]}
        <PaperTarget
          large={print.large}
          sheet={l && 'sheet' in l ? l.sheet : undefined}
          answers={l && 'answers' in l ? l.answers : undefined}
        />
      {:else if print.id === 'trail-making'}
        {@const l = print.leaves[index]}
        {#if l && 'sheet' in l}
          <PaperTrail
            trails={l.part === undefined ? l.sheet.items : l.sheet.items.slice(l.part, l.part + 1)}
            large={print.large}
          />
        {/if}
      {:else}
        {@const l = print.leaves[index]}
        {#if l && 'sheet' in l}
          {#each l.sheet.items as passage (passage.id)}
            {@const book = print.books[passage.book]}
            {#if book}<PaperReading {passage} {book} large={print.large} />{/if}
          {/each}
        {:else}
          <PaperTimes />
        {/if}
      {/if}
    </div>
  </PaperFrame>
{/if}

<style>
  .body {
    --badge: 6.4mm;
    --badge-type: 10.5pt;
    display: flex;
    min-height: 0;
    flex: 1;
    flex-direction: column;
    margin: 3.5mm 0 2.5mm;
  }
  .large {
    --badge: 8mm;
    --badge-type: 12.5pt;
  }
</style>
