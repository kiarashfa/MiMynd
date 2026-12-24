<script lang="ts">
  import { num } from '../../i18n/index.ts';
  import { play } from '../../lib/sound/play.ts';
  import Quit from './Quit.svelte';

  let { label, n, onquit }: { label: string; n: number; onquit: () => void } = $props();

  $effect(() => {
    if (n > 0) play('tick');
  });
</script>

<section class="ex-countdown">
  <Quit onleave={onquit} corner />
  <div aria-live="assertive">
    <p>{label}</p>
    <p class="ex-countdown-n">{num(n)}</p>
  </div>
</section>
