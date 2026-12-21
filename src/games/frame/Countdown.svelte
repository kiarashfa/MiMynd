<script lang="ts">
  let { label, n }: { label: string; n: number } = $props();
</script>

<section class="ex-countdown" aria-live="assertive">
  <div>
    <p>{label}</p>
    <p class="ex-countdown-n">{n}</p>
  </div>
</section>
