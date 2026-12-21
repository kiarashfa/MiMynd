<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from '../../components/Icon.svelte';
  import type { IconName } from '../../lib/icons.ts';

  interface Props {
    icon: IconName;
    tone?: 'memory';
    title: string;
    body: string;
    action: string;
    onaction: () => void;
    /** The heading, for moving focus to it. */
    heading?: HTMLElement | undefined;
    /** Something to show between the text and the button (an example). */
    children?: Snippet;
  }
  let {
    icon,
    tone,
    title,
    body,
    action,
    onaction,
    heading = $bindable(),
    children,
  }: Props = $props();
</script>

<section class="ex-interlude card">
  <span class="tile-icon" data-tone={tone}><Icon name={icon} /></span>
  <h1 bind:this={heading} tabindex="-1" class="outline-none">{title}</h1>
  <p>{body}</p>
  {@render children?.()}
  <button type="button" class="btn-primary ex-start" onclick={onaction}>{action}</button>
</section>
