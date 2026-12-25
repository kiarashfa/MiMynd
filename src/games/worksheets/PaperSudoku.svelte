<script lang="ts">
  // Mini Sudoku on paper: four to a sheet with room for notes, two in large print. The answers to a
  // single sheet stand where its puzzles stood; those to several sheets are small, a row a sheet.
  import type { Numbered } from '../../engine/paper.ts';
  import type { Size, Sudoku } from '../../engine/puzzle/sudoku.ts';
  import { num, useT } from '../../i18n/index.ts';
  import PaperBadge from './PaperBadge.svelte';
  import PaperGrid from './PaperGrid.svelte';
  import PaperHow from './PaperHow.svelte';
  import { sheetName } from './print.ts';

  interface Props {
    size: Size;
    large: boolean;
    sheet?: Numbered<Sudoku> | undefined;
    answers?: Numbered<Sudoku>[] | undefined;
  }
  let { size, large, sheet, answers = [] }: Props = $props();
  const t = useT();
  const CELL = { normal: { 6: 14, 4: 19 }, large: { 6: 14.5, 4: 21 } } as const;
  const TYPE = { normal: { 6: 23, 4: 28 }, large: { 6: 27, 4: 34 } } as const;
  const SMALL = { normal: { 6: 5.1, 4: 7.4 }, large: { 6: 5.3, 4: 7.8 } } as const;
  const look = $derived(large ? 'large' : 'normal');
  const small = $derived(SMALL[look][size]);
  /** One sheet: its puzzles, or their solutions in the same places. */
  const one = $derived(sheet ?? (answers.length === 1 ? answers[0] : undefined));
</script>

{#if sheet}<PaperHow text={t('paper.sudoku.how', { n: size })} {large} />{/if}
{#if one}
  <div class={['puzzles', large && 'large']} data-key={sheet ? undefined : one.number}>
    {#each one.items as s, i (i)}
      <div class="puzzle" data-item={sheet ? i + 1 : undefined}>
        <div class="with-number" data-answer={sheet ? undefined : i + 1}>
          <PaperBadge n={i + 1} />
          <PaperGrid
            {size}
            values={sheet ? s.puzzle : s.solution}
            given={s.puzzle}
            cell={CELL[look][size] * (sheet ? 1 : 0.9)}
            type={TYPE[look][size] * (sheet ? 1 : 0.85)}
          />
        </div>
      </div>
    {/each}
  </div>
{:else}
  <div class={['keys', large && 'half']}>
    {#each answers as s (s.number)}
      <div data-key={s.number}>
        <div class="key-name">{t('paper.sheet', { number: sheetName(s.number) })}</div>
        <div class="grids">
          {#each s.items as q, i (i)}
            <span class="small" data-answer={i + 1}>
              <span class="n">{num(i + 1)}</span>
              <PaperGrid
                {size}
                values={q.solution}
                given={q.puzzle}
                cell={small}
                type={Math.min(16, Math.round(small * 1.9))}
              />
            </span>
          {/each}
        </div>
      </div>
    {/each}
  </div>
{/if}

<style>
  /* Half the free height for a grid and its number, should a browser give a shorter page. */
  .puzzles {
    container-type: size;
    display: grid;
    min-height: 0;
    flex: 1;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: repeat(2, minmax(0, 1fr));
  }
  .puzzles.large {
    grid-template-columns: minmax(0, 1fr);
  }
  .puzzle {
    --most: calc(50cqh - 10.5mm);
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .with-number {
    display: grid;
    gap: 1.8mm;
    justify-items: start;
  }
  .keys {
    display: grid;
    align-content: start;
    gap: 4.5mm 9mm;
  }
  .keys.half {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .key-name {
    padding-bottom: 0.7mm;
    border-bottom: 0.75pt solid #555;
    margin-bottom: 1.2mm;
    font-size: 10.5pt;
    font-weight: 900;
    line-height: 1.2;
  }
  .grids {
    display: flex;
    justify-content: space-between;
  }
  .small {
    display: flex;
    align-items: flex-start;
    gap: 0.8mm;
  }
  .n {
    color: #333;
    font-size: 8pt;
    font-weight: 800;
    line-height: 1;
  }
  .half .n {
    font-size: 10pt;
  }
</style>
