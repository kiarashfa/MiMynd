<script lang="ts">
  interface Props {
    points: { ts: number; index: number }[];
  }
  let { points }: Props = $props();
  const W = 120;
  const H = 32;
  const values = $derived(points.map((p) => p.index));
  const lo = $derived(Math.min(90, ...values));
  const hi = $derived(Math.max(110, ...values));
  const y = (v: number) => H - 3 - ((v - lo) / (hi - lo)) * (H - 6);
  const x = (i: number) => (points.length < 2 ? W / 2 : (i / (points.length - 1)) * W);
  const line = $derived(
    points.map((p, i) => `${x(i).toFixed(1)},${y(p.index).toFixed(1)}`).join(' '),
  );
</script>

<svg viewBox="0 0 {W} {H}" width={W} height={H} aria-hidden="true" class="overflow-visible">
  <line x1="0" x2={W} y1={y(100)} y2={y(100)} stroke="var(--muted)" stroke-dasharray="2 4" />
  <polyline
    points={line}
    fill="none"
    stroke="var(--accent)"
    stroke-width="2"
    stroke-linejoin="round"
    stroke-linecap="round"
  />
  {#if points.length}<circle
      cx={x(points.length - 1)}
      cy={y(values.at(-1) ?? 100)}
      r="3"
      fill="var(--accent)"
    />{/if}
</svg>
