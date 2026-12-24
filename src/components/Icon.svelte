<script lang="ts">
  import { DIRECTIONAL, ICONS, type IconName } from '../lib/icons.ts';

  let { name, class: className = '' }: { name: IconName; class?: string } = $props();
</script>

<svg
  class={['icon', DIRECTIONAL.has(name) && 'turns', className]}
  viewBox="0 0 24 24"
  width="24"
  height="24"
  fill="none"
  stroke="currentColor"
  stroke-width="1.7"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true">{@html ICONS[name]}</svg
>
