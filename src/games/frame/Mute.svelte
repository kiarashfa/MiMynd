<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '../../components/Icon.svelte';
  import { useT } from '../../i18n/index.ts';
  import { setSound, watchSound } from '../../lib/sound/play.ts';

  /** `corner`: on a screen without a run bar, beside the way out. */
  let { corner = false }: { corner?: boolean } = $props();

  const t = useT();
  let on = $state(true);
  onMount(() => watchSound((value) => (on = value)));
</script>

<button
  type="button"
  class={['ex-quit ex-mute', corner && 'corner', !on && 'off']}
  aria-label={t('sound.mute')}
  aria-pressed={!on}
  onclick={() => setSound(!on)}
>
  <Icon name={on ? 'volume' : 'volume-off'} />
</button>
