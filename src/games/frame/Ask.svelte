<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '../../components/Icon.svelte';
  import type { IconName } from '../../lib/icons.ts';

  interface Props {
    icon: IconName;
    title: string;
    body: string;
    /** The safe choice: the big button, and what Escape does. */
    safe: string;
    act: string;
    onsafe: () => void;
    onact: () => void;
  }
  let { icon, title, body, safe, act, onsafe, onact }: Props = $props();

  const id = $props.id();
  let dialog: HTMLDialogElement | undefined = $state();
  onMount(() => dialog?.showModal());

  function choose(then: () => void) {
    dialog?.close();
    then();
  }
</script>

<!-- Keys pressed here never reach the exercise behind. -->
<dialog
  bind:this={dialog}
  class="dialog"
  aria-labelledby="{id}-title"
  aria-describedby="{id}-body"
  onkeydown={(e) => e.stopPropagation()}
  oncancel={(e) => {
    e.preventDefault();
    choose(onsafe);
  }}
>
  <div class="dialog-body">
    <span class="dialog-icon"><Icon name={icon} /></span>
    <h2 id="{id}-title">{title}</h2>
    <p id="{id}-body">{body}</p>
    <div class="dialog-actions">
      <button type="button" class="btn-primary" onclick={() => choose(onsafe)}>{safe}</button>
      <button type="button" class="btn-secondary" onclick={() => choose(onact)}>{act}</button>
    </div>
  </div>
</dialog>
