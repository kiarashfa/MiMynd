<script lang="ts">
  // Trail Making on paper: join the shapes with one line. Both trails share a sheet, each with its
  // own time; in large print each has a page.
  import { trailMarks } from '../../engine/paper.ts';
  import type { Shape, Trail } from '../../engine/trails.ts';
  import { num, useT } from '../../i18n/index.ts';
  import PaperHow from './PaperHow.svelte';

  let { trails, large }: { trails: Trail[]; large: boolean } = $props();
  const t = useT();
  const EXAMPLE: Record<Trail['part'], [Shape, number][]> = {
    A: [
      ['circle', 1],
      ['circle', 2],
      ['circle', 3],
    ],
    B: [
      ['circle', 1],
      ['square', 1],
      ['circle', 2],
      ['square', 2],
    ],
  };
  /** Size of a shape and height of the board on the smaller paper, in mm. */
  const d = $derived(large ? 18 : 10.5);
  const height = $derived(large ? 190 : 84);
</script>

<div class={['trails', large && 'large']} style:--d="{d}mm">
  {#each trails as trail (trail.part)}
    <section data-trail={trail.part}>
      <PaperHow text={t(`paper.trail.how.${trail.part}`)} {large}>
        <span class="aside">
          <span class="example" dir="ltr">
            {#each EXAMPLE[trail.part] as [shape, n], i (i)}
              {#if i}<i></i>{/if}<span class={['small', shape]}>{num(n)}</span>
            {/each}
          </span>
          {#if trails.length > 1}
            <span class="time"><span>{t('paper.time')}</span></span>
          {/if}
        </span>
      </PaperHow>
      <div class="board">
        {#each trail.nodes as n (n.id)}
          <span class={['dot', n.shape]} style:left="{n.x}%" style:top="{n.y}%">{num(n.label)}</span
          >
        {/each}
        {#each trailMarks(trail, 189, height, d) as m (m.end)}
          <span class={['mark', m.side]} style:left="{m.x}%" style:top="{m.y}%"
            >{t(`paper.trail.${m.end}`)}</span
          >
        {/each}
      </div>
    </section>
  {/each}
</div>

<style>
  .trails {
    display: grid;
    min-height: 0;
    flex: 1;
    gap: 3mm;
    grid-auto-rows: minmax(0, 1fr);
  }
  section {
    display: flex;
    min-height: 0;
    flex-direction: column;
  }
  section + section {
    border-top: 1pt solid #444;
    padding-top: 3mm;
  }
  .aside,
  .example {
    display: flex;
    flex: none;
    align-items: center;
  }
  .aside {
    gap: 6mm;
  }
  i {
    width: 4mm;
    border-top: 0.45mm solid #000;
  }
  .time {
    width: 30mm;
    height: 11mm;
    box-sizing: border-box;
    padding: 0.9mm 2mm;
    border: 0.8pt solid #444;
    border-radius: 2mm;
  }
  .time span {
    display: block;
    color: #333;
    font-size: 8pt;
    font-weight: 800;
    letter-spacing: 0.09em;
    line-height: 1.2;
    text-transform: uppercase;
  }
  .small,
  .dot {
    display: flex;
    box-sizing: border-box;
    align-items: center;
    justify-content: center;
    border: 0.45mm solid #000;
    font-weight: 800;
    line-height: 1;
  }
  .circle {
    border-radius: 50%;
  }
  .square {
    border-radius: 0.8mm;
  }
  .small {
    width: 7.5mm;
    height: 7.5mm;
    border-width: 0.35mm;
    font-size: 9.5pt;
  }
  .large .small {
    width: 9.5mm;
    height: 9.5mm;
    font-size: 13pt;
  }
  .board {
    position: relative;
    min-height: 0;
    flex: 1;
  }
  .dot {
    position: absolute;
    width: var(--d);
    height: var(--d);
    font-size: calc(var(--d) * 0.44);
    translate: -50% -50%;
  }
  .dot.square {
    width: calc(var(--d) * 0.92);
    height: calc(var(--d) * 0.92);
  }
  .mark {
    position: absolute;
    font-size: 9.5pt;
    font-weight: 900;
    line-height: 1;
    white-space: nowrap;
  }
  .large .mark {
    font-size: 14pt;
  }
  .below {
    translate: -50% calc(var(--d) / 2 + 1.2mm);
  }
  .above {
    translate: -50% calc(-100% - var(--d) / 2 - 1.2mm);
  }
  .right {
    translate: calc(var(--d) / 2 + 1.5mm) -50%;
  }
  .left {
    translate: calc(-100% - var(--d) / 2 - 1.5mm) -50%;
  }
</style>
