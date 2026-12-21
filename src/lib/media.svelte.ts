// A media query as reactive state, for the few places where the page must render different
// content (not only different styles) at different widths. Call it while a component starts.
import { onMount } from 'svelte';

export function useMedia(query: string) {
  let matches = $state(matchMedia(query).matches);
  onMount(() => {
    const list = matchMedia(query);
    const update = () => (matches = list.matches);
    update();
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  });
  return {
    get matches() {
      return matches;
    },
  };
}
