<script lang="ts">
  interface Props {
    days: string[];
    practiced: Set<string>;
    today: string;
    locale: string;
    /** Drawn on the page ground instead of a card. */
    onGround?: boolean;
  }
  let { days, practiced, today, locale, onGround = false }: Props = $props();
  const short = $derived(new Intl.DateTimeFormat(locale, { weekday: 'narrow', timeZone: 'UTC' }));
  const long = $derived(new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }));
  const label = (day: string) => new Date(`${day}T00:00:00Z`);
</script>

<ul class="flex justify-between gap-1">
  {#each days as day (day)}
    {@const done = practiced.has(day)}
    <li
      class={[
        // Seven across at any text size: a day shrinks before the row outgrows the page.
        'grid aspect-square min-w-0 max-w-10 flex-1 place-items-center rounded-full text-sm',
        done ? 'bg-accent font-bold text-on-accent' : 'border border-line text-muted',
        day === today &&
          (onGround
            ? 'ring-2 ring-memory ring-offset-2 ring-offset-ground'
            : 'ring-2 ring-memory ring-offset-2 ring-offset-surface'),
      ]}
    >
      <span aria-hidden="true">{short.format(label(day))}</span>
      <span class="sr-only">{long.format(label(day))}{done ? ' ✓' : ''}</span>
    </li>
  {/each}
</ul>
