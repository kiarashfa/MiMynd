<script lang="ts">
  import type { Snippet } from 'svelte';
  import { onMount } from 'svelte';
  import Icon from '../../components/Icon.svelte';
  import { num, useT } from '../../i18n/index.ts';
  import type { IconName } from '../../lib/icons.ts';
  import { useMedia } from '../../lib/media.svelte.ts';
  import { usePlan } from './plan.ts';
  import Mute from './Mute.svelte';
  import Quit from './Quit.svelte';

  interface Props {
    icon: IconName;
    title: string;
    /** What part or level is running ("1-back", "Part A"). */
    label?: string;
    tone?: 'memory';
    /** The running clock, as text; shown big beside the board. */
    clock?: string;
    /** "7 of 20": its own text, nothing else in the element. */
    count?: string;
    /** From 0 to 1; left out for no bar. */
    progress?: number;
    /** The Pause or Resume button; left out when the exercise has no pause. */
    onpause?: () => void;
    pauseLabel?: string;
    pauseIcon?: IconName;
    /** `split`: numbers in a side card beside the board. `single`: a strip above the board.
     *  `center`: a strip above a wide board (a passage). */
    layout?: 'split' | 'single' | 'center';
    /** Leaving the run, after it is asked. */
    onquit: () => void;
    /** What leaving costs, when it is not the whole run. */
    quitBody?: string;
    /** Nothing sounds on this screen (reading aloud, the self-check): no mute button. */
    silent?: boolean;
    /** The section element, for moving focus into it when a run starts. */
    root?: HTMLElement | undefined;
    /** Buttons before Pause (text size). */
    tools?: Snippet;
    /** The worksheet: shown under the numbers in the side card. */
    side?: Snippet;
    /** A line of help under the numbers (wide screens) or under the board (phone). */
    hint?: string;
    /** A question above the board. */
    head?: Snippet;
    /** The board and what goes with it. */
    children: Snippet;
    /** A full width button under the board. */
    action?: Snippet;
    /** The board is a long text that scrolls inside its own area. */
    fill?: boolean;
  }
  let {
    icon,
    title,
    label,
    tone,
    clock,
    count,
    progress,
    onpause,
    pauseLabel,
    pauseIcon = 'pause',
    onquit,
    quitBody,
    silent = false,
    layout = 'split',
    root = $bindable(),
    tools,
    side,
    hint,
    head,
    children,
    action,
    fill = false,
  }: Props = $props();

  const t = useT();
  // A run starts at the top, not wherever the setup screen was scrolled to.
  onMount(() => window.scrollTo({ top: 0 }));
  const plan = usePlan();
  const wide = useMedia('(min-width: 48rem)');
  const hasStats = $derived(clock !== undefined || count !== undefined);
  // Nothing to put beside the board: the board takes the middle on its own.
  const bare = $derived(!hasStats && progress === undefined && !side && !hint);
</script>

<section
  class="ex-run"
  aria-label={title}
  bind:this={root}
  tabindex="-1"
  data-clock={clock !== undefined ? '' : undefined}
  data-bare={bare ? '' : undefined}
  data-tone={tone}
  data-layout={layout}
>
  <div class="ex-bar">
    <span class="ex-who">
      <span class="tile-icon sm" data-tone={tone}><Icon name={icon} /></span>
      <h1>{title}</h1>
      {#if label}<span class="ex-sep">{label}</span>{/if}
      {#if plan}
        <span class="ex-sep">{t('plan.title')} {num(plan.step + 1)} / {num(plan.names.length)}</span
        >
      {/if}
    </span>
    <div class="ex-tools">
      {#if !silent}<Mute />{/if}
      {@render tools?.()}
      {#if onpause}
        <button type="button" class="ex-pause" onclick={onpause}>
          <Icon name={pauseIcon} /><span class="ex-pause-label"
            >{pauseLabel ?? t('speed.pause')}</span
          >
        </button>
      {/if}
      <Quit onleave={onquit} body={quitBody} />
    </div>
  </div>
  <div class="ex-body">
    <div class="ex-side">
      {#if hasStats}
        <div class="ex-stats">
          {#if clock !== undefined}
            <span class="ex-clock tabular-nums" aria-hidden="true">{clock}</span>
          {/if}
          {#if count !== undefined}<span class="ex-count tabular-nums">{count}</span>{/if}
        </div>
      {/if}
      {#if progress !== undefined}
        <div class="ex-prog" aria-hidden="true">
          <i style:width="{Math.round(progress * 100)}%"></i>
        </div>
      {/if}
      {#if side}<div class="ex-sidecontent">{@render side()}</div>{/if}
      {#if hint && wide.matches}<p class="ex-hint ex-hint-side">{hint}</p>{/if}
    </div>
    <div class={['ex-main', fill && 'fill']}>
      {@render head?.()}
      {@render children()}
      {@render action?.()}
      {#if hint && !wide.matches}<p class="ex-hint ex-hint-main">{hint}</p>{/if}
    </div>
  </div>
</section>
