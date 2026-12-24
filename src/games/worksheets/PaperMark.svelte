<script lang="ts">
  // The app's mark in one ink. White edges keep the seven petals apart without their greens.
  const PETALS = Array.from({ length: 7 }, (_, i) => (360 / 7) * i);
</script>

<svg viewBox="0 0 32 32" aria-hidden="true">
  <g transform="translate(16 16) scale(1.152) translate(0 0.675)">
    {#each PETALS as turn (turn)}
      <g transform="rotate({turn})">
        <path
          d="M0 -1.6A7.07 7.07 0 0 1 0 -13.8A7.07 7.07 0 0 1 0 -1.6Z"
          fill="#222"
          stroke="#fff"
        />
        <path d="M0 -1.6A7.07 7.07 0 0 1 0 -13.8Z" fill="#666" />
      </g>
    {/each}
    <circle r="3.6" fill="#777" stroke="#fff" stroke-width="1.2" />
  </g>
</svg>

<style>
  svg {
    display: block;
    width: 6mm;
    height: 6mm;
  }
</style>
