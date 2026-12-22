<script lang="ts">
  import Quit from './Quit.svelte';

  let { label, n, onquit }: { label: string; n: number; onquit: () => void } = $props();
</script>

<section class="ex-countdown">
  <Quit onleave={onquit} corner />
  <div aria-live="assertive">
    <p>{label}</p>
    <p class="ex-countdown-n">{n}</p>
  </div>
</section>
