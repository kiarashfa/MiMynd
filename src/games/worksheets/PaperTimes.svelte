<script lang="ts">
  // The time table of Read Aloud: one page that fits every passage, so it is printed once and kept.
  import { formatClock } from '../../engine/math/scoring.ts';
  import { tableValue, TIMES } from '../../engine/paper.ts';
  import type { PassageLength } from '../../engine/reading.ts';
  import { useT } from '../../i18n/index.ts';
  import PaperHow from './PaperHow.svelte';

  const t = useT();
  const LENGTHS: PassageLength[] = ['short', 'medium', 'long'];
</script>

<PaperHow text={t('paper.table.how')} />
<div class="tables">
  {#each LENGTHS as length (length)}
    {@const { words, seconds } = TIMES[length]}
    <table data-times={length}>
      <caption>{t(`paper.table.${length}`)}</caption>
      <thead>
        <tr>
          <th scope="col">{t('paper.table.words')}</th>
          {#each seconds as s (s)}<th scope="col">{formatClock(s * 1000)}</th>{/each}
        </tr>
      </thead>
      <tbody>
        {#each words as w (w)}
          <tr>
            <th scope="row">{w}</th>
            {#each seconds as s (s)}<td>{tableValue(w, s)}</td>{/each}
          </tr>
        {/each}
      </tbody>
    </table>
  {/each}
</div>

<style>
  .tables {
    display: flex;
    min-height: 0;
    flex: 1;
    flex-direction: column;
    justify-content: space-between;
    padding-top: 3.5mm;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12pt;
    table-layout: fixed;
  }
  caption {
    padding-bottom: 1.4mm;
    font-size: 12pt;
    font-weight: 900;
    line-height: 1.2;
    text-align: start;
  }
  th,
  td {
    height: 7mm;
    padding: 0;
    border-bottom: 0.4pt solid #bbb;
    font-weight: 700;
    line-height: 1;
    text-align: center;
  }
  thead th {
    border-top: 1.2pt solid #000;
    border-bottom: 0.8pt solid #444;
    font-weight: 900;
  }
  tbody tr:last-child > * {
    border-bottom: 0.8pt solid #444;
  }
  th:first-child {
    width: 24mm;
    border-inline-end: 0.8pt solid #444;
    font-weight: 900;
  }
</style>
