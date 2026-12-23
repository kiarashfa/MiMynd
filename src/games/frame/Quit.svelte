<script lang="ts">
  import Mute from './Mute.svelte';
  import { onMount } from 'svelte';
  import Icon from '../../components/Icon.svelte';
  import { useT } from '../../i18n/index.ts';
  import { holdClock } from '../../lib/active-clock.ts';
  import Ask from './Ask.svelte';
  import { guardRun, markLeft } from './guard.ts';

  interface Props {
    onleave: () => void;
    /** What leaving costs, when it is not the whole run. */
    body?: string;
    /** In the corner of a screen without a run bar. */
    corner?: boolean;
    /** Nothing sounds here: no mute button beside it. */
    silent?: boolean;
  }
  let { onleave, body, corner = false, silent = false }: Props = $props();

  const t = useT();
  let asking = $state(false);

  function open() {
    if (asking) return;
    asking = true;
    holdClock(true);
  }

  function close() {
    asking = false;
    holdClock(false);
  }

  onMount(() => {
    const release = guardRun(open);
    return () => {
      release();
      if (asking) holdClock(false);
    };
  });

  function onKey(event: KeyboardEvent) {
    if (event.key !== 'Escape' || asking) return;
    event.preventDefault();
    open();
  }
</script>

<svelte:window onkeydown={onKey} />

{#if corner && !silent}<Mute corner />{/if}

<button
  type="button"
  class={['ex-quit', corner && 'corner']}
  aria-label={t('quit.label')}
  onclick={open}
>
  <Icon name="close" />
</button>

{#if asking}
  <Ask
    icon="close"
    title={t('quit.title')}
    body={body ?? t('quit.body')}
    safe={t('quit.stay')}
    act={t('quit.leave')}
    onsafe={close}
    onact={() => {
      close();
      markLeft();
      onleave();
    }}
  />
{/if}
