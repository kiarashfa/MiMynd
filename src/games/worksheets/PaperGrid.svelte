<script lang="ts">
  // One Mini Sudoku on paper: thick lines around the boxes, thin lines inside. Drawn as lines, so
  // it prints the same whether or not the browser prints backgrounds.
  import { num } from '../../i18n/index.ts';
  import type { Size } from '../../engine/puzzle/sudoku.ts';

  interface Props {
    size: Size;
    /** Row by row; 0 is empty. */
    values: readonly number[];
    /** Cell size in mm and digits in points. */
    cell: number;
    type: number;
    /** On an answer: which digits were printed on the sheet. */
    given?: readonly number[];
  }
  let { size, values, cell, type, given }: Props = $props();

  const side = $derived(cell * size);
  const edge = $derived(cell > 6 ? 0.9 : 0.5);
  const thin = $derived(cell > 6 ? 0.3 : 0.15);
  const digit = $derived(type * 0.3528);
  const lines = $derived(
    Array.from({ length: size - 1 }, (_, i) => i + 1).flatMap((i) => [
      { d: `M${i * cell} 0V${side}`, thick: i % (size / 2) === 0 },
      { d: `M0 ${i * cell}H${side}`, thick: i % 2 === 0 },
    ]),
  );
</script>

<svg
  style:--side="{side + edge}mm"
  viewBox="{-edge / 2} {-edge / 2} {side + edge} {side + edge}"
  fill="none"
  data-grid={values.join('')}
>
  {#each [...lines].sort((a, b) => Number(a.thick) - Number(b.thick)) as line (line.d)}
    <path
      d={line.d}
      stroke={line.thick ? '#000' : '#777'}
      stroke-width={line.thick ? edge : thin}
    />
  {/each}
  <rect x="0" y="0" width={side} height={side} stroke="#000" stroke-width={edge} />
  <g fill="#000" text-anchor="middle" font-size={digit}>
    {#each values as v, i (i)}
      {#if v}
        <text
          x={((i % size) + 0.5) * cell}
          y={(Math.floor(i / size) + 0.5) * cell + digit * 0.355}
          font-weight={!given || given[i] ? 900 : 600}>{num(v)}</text
        >
      {/if}
    {/each}
  </g>
</svg>

<style>
  svg {
    display: block;
    width: min(var(--side), var(--most, 100mm));
    height: min(var(--side), var(--most, 100mm));
    overflow: visible;
    flex: none;
  }
</style>
