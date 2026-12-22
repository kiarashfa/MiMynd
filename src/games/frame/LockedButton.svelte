<script lang="ts">
  import Icon from '../../components/Icon.svelte';

  interface Props {
    /** A believable time has passed. No countdown is shown on purpose: nothing here is running out. */
    open: boolean;
    label: string;
    /** Said only when the locked button is tapped. */
    why: string;
    onclick: () => void;
  }
  let { open, label, why, onclick }: Props = $props();
  let told = $state(false);
</script>

<button
  type="button"
  class={['btn-primary ex-action', !open && 'ex-locked']}
  aria-disabled={open ? undefined : 'true'}
  onclick={() => (open ? onclick() : (told = true))}
>
  {#if !open}<Icon name="lock" />{/if}{label}
</button>
{#if told && !open}<p class="ex-hint" role="status">{why}</p>{/if}
