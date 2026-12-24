<script lang="ts">
  // The line above the puzzles that says how, with room for an example beside it.
  import type { Snippet } from 'svelte';
  let {
    text,
    large = false,
    children,
  }: { text: string; large?: boolean; children?: Snippet } = $props();
</script>

<div class={['how', large && 'large']}>
  <p>{text}</p>
  {@render children?.()}
</div>

<style>
  .how {
    display: flex;
    min-height: 8mm;
    flex: none;
    align-items: center;
    justify-content: space-between;
    gap: 5mm;
    padding-bottom: 2.4mm;
    border-bottom: 0.5pt solid #999;
    color: #111;
    font-size: 10.5pt;
    font-weight: 600;
    line-height: 1.35;
  }
  .large {
    font-size: 15pt;
  }
  p {
    margin: 0;
    text-wrap: balance;
  }
</style>
