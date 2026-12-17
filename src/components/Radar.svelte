<script lang="ts">
  interface Props {
    axes: { label: string; index: number }[];
    summary: string;
  }
  let { axes, summary }: Props = $props();

  const C = 150;
  const R = 110;
  const MIN = 50;
  const max = $derived(Math.max(150, Math.ceil(Math.max(...axes.map((a) => a.index)) / 25) * 25));
  const r = (v: number) => ((Math.max(MIN, v) - MIN) / (max - MIN)) * R;
  const pt = (i: number, v: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / axes.length;
    return [C + r(v) * Math.cos(a), C + r(v) * Math.sin(a)] as const;
  };
  const poly = (values: number[]) =>
    values
      .map((v, i) =>
        pt(i, v)
          .map((n) => n.toFixed(1))
          .join(','),
      )
      .join(' ');
  const rings = $derived([75, 100, 125, 150, 175, 200].filter((v) => v <= max));
</script>

<svg
  viewBox="-70 -10 440 320"
  class="h-auto w-full overflow-visible"
  role="img"
  aria-label={summary}
>
  {#each rings as ring (ring)}
    <polygon points={poly(axes.map(() => ring))} fill="none" stroke="var(--line)" />
  {/each}
  {#each axes as _, i (i)}
    {@const [x, y] = pt(i, max)}
    <line x1={C} y1={C} x2={x} y2={y} stroke="var(--line)" />
  {/each}
  <polygon
    points={poly(axes.map(() => 100))}
    fill="none"
    stroke="var(--muted)"
    stroke-width="1.5"
    stroke-dasharray="3 5"
    stroke-linecap="round"
  />
  <polygon
    points={poly(axes.map((a) => a.index))}
    fill="var(--tint)"
    stroke="var(--accent)"
    stroke-width="2.5"
    stroke-linejoin="round"
  />
  {#each axes as a, i (a.label)}
    {@const [x, y] = pt(i, a.index)}
    {@const [lx, ly] = pt(i, max + (max - MIN) * 0.17)}
    <circle cx={x} cy={y} r="4" fill="var(--accent)" />
    <text
      x={lx}
      y={ly + 4}
      text-anchor={Math.abs(lx - C) < 4 ? 'middle' : lx > C ? 'start' : 'end'}
      fill="var(--muted)"
      font-size="14">{a.label}</text
    >
  {/each}
</svg>
