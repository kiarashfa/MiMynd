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

/** Whether the page shows its dark theme now: the system's setting, or the visitor's choice. */
export function useDark() {
  const read = () => getComputedStyle(document.documentElement).colorScheme === 'dark';
  let dark = $state(read());
  onMount(() => {
    const update = () => (dark = read());
    update();
    const list = matchMedia('(prefers-color-scheme: light)');
    list.addEventListener('change', update);
    const choice = new MutationObserver(update);
    choice.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    return () => {
      list.removeEventListener('change', update);
      choice.disconnect();
    };
  });
  return {
    get matches() {
      return dark;
    },
  };
}
