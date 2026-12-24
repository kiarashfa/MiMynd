<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import Icon from '../../components/Icon.svelte';
  import { localePath } from '../../i18n/config.ts';
  import { useT } from '../../i18n/index.ts';
  import type { IconName } from '../../lib/icons.ts';
  import { useMedia } from '../../lib/media.svelte.ts';
  import Customize from './Customize.svelte';
  import type { Custom } from './custom.svelte.ts';
  import { takeLeft } from './guard.ts';
  import PlanSteps from './PlanSteps.svelte';
  import { usePlan } from './plan.ts';

  interface Props {
    icon: IconName;
    title: string;
    lede: string;
    tips?: string[];
    /** Memory exercises and the daily puzzle use the memory color. */
    tone?: 'memory';
    /** Show "All exercises" above the title (not inside the daily plan). */
    back?: boolean;
    startLabel: string;
    onstart: () => void;
    startDisabled?: boolean;
    /** The advanced options of this exercise. */
    custom?: Custom;
    /** The options, the examples and the best rows; the Start button follows them. */
    children?: Snippet;
    /** A quiet row under the Start button. */
    after?: Snippet;
  }
  let {
    icon,
    title,
    lede,
    tips = [],
    tone,
    back = true,
    startLabel,
    onstart,
    startDisabled = false,
    custom,
    children,
    after,
  }: Props = $props();

  const t = useT();
  const plan = usePlan();
  const href = localePath('en', 'practice/', import.meta.env.BASE_URL);

  // The tips sit in the left column on a wide screen and in a closed disclosure below the card on
  // a narrower one; only one of them is in the page.
  const wide = useMedia('(min-width: 64rem)');

  let heading: HTMLElement | undefined = $state();
  onMount(() => {
    if (takeLeft()) heading?.focus();
  });
</script>

<div class="ex-setup">
  <div class="ex-cover">
    {#if plan}
      <PlanSteps {plan} />
    {:else if back}
      <a class="ex-back" {href}>
        <Icon name="chevron-left" />
        {t('game.back')}
      </a>
    {/if}
    <header class="ex-head">
      <span class="tile-icon" data-tone={tone}><Icon name={icon} /></span>
      <h1 bind:this={heading} tabindex="-1" class="page-title outline-none">{title}</h1>
    </header>
    <p class="ex-lede">{lede}</p>
    {#if tips.length && wide.matches}
      <div class="ex-tipwide">
        <p class="label">{t('game.tips')}</p>
        <ul class="ex-tips">
          {#each tips as tip (tip)}<li>{tip}</li>{/each}
        </ul>
      </div>
    {/if}
  </div>

  <section class="ex-panel card" aria-label={title}>
    {@render children?.()}
    {#if custom?.changed}
      <div class="ex-practice">
        <p>
          <b>{t('custom.note', { options: custom.summary })}</b>
          <span>{t('custom.uncounted')}</span>
        </p>
        <button type="button" class="text-link min-h-12" onclick={custom.reset}
          >{t('custom.reset')}</button
        >
      </div>
    {/if}
    <button type="button" class="btn-primary ex-start" onclick={onstart} disabled={startDisabled}>
      {custom?.changed ? t('custom.start') : startLabel}
    </button>
    {#if custom?.shown}<Customize {custom} />{/if}
    {@render after?.()}
    {#if plan}
      <button type="button" class="ex-quiet" onclick={() => plan.skip()}>{t('plan.skip')}</button>
    {/if}
  </section>

  {#if tips.length && !wide.matches}
    <details class="ex-tipbox">
      <summary><Icon name="chevron-right" />{t('game.tips')}</summary>
      <ul class="ex-tips">
        {#each tips as tip (tip)}<li>{tip}</li>{/each}
      </ul>
    </details>
  {/if}
</div>
