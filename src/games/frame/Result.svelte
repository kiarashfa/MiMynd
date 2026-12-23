<script lang="ts">
  import { play } from '../../lib/sound/play.ts';
  import { onMount, tick, type Snippet } from 'svelte';
  import Icon from '../../components/Icon.svelte';
  import type { Discard } from '../../data/discard.ts';
  import { localePath } from '../../i18n/config.ts';
  import { useT } from '../../i18n/index.ts';
  import type { IconName } from '../../lib/icons.ts';
  import PlanSteps from './PlanSteps.svelte';
  import { usePlan } from './plan.ts';

  interface Props {
    icon: IconName;
    title: string;
    tone?: 'memory';
    /** Inside the daily plan: `onplan` continues to the next exercise. */
    onplan?: () => void;
    /** Play once more. */
    again?: { label: string; onclick: () => void };
    /** A plain primary button (no repeat icon). */
    primary?: { label: string; onclick: () => void };
    /** A link to somewhere else instead (the self-check goes back to Today). */
    link?: { label: string; href: string };
    change?: { label: string; onclick: () => void };
    /** The run was not really played: why, in place of the score. */
    uncounted?: string | undefined;
    /** A practice round set up by hand: the choices in words. It never counts. */
    practice?: string | undefined;
    /** Nothing to celebrate (the answer was shown): no sound. */
    quiet?: boolean;
    /** The saved run, when it can be left out after all. */
    discard?: Discard | undefined;
    /** The score card: kicker, the big figure, the detail. */
    figure: Snippet;
    /** What the result means. */
    children?: Snippet;
    /** What was remembered and what was not, under the buttons. */
    review?: Snippet;
  }
  let {
    icon,
    title,
    tone,
    onplan,
    again,
    primary,
    link,
    change,
    uncounted,
    practice,
    quiet = false,
    discard,
    figure,
    children,
    review,
  }: Props = $props();

  const t = useT();
  const plan = usePlan();
  const next = $derived(plan ? plan.names[plan.step + 1] : undefined);
  const exercises = localePath('en', 'practice/', import.meta.env.BASE_URL);

  let discarded = $state(false);
  let busy = $state(false);
  let notice: HTMLElement | undefined = $state();
  let screen: HTMLElement | undefined = $state();
  const out = $derived(discarded || uncounted !== undefined);

  onMount(() => {
    // A result opens at its top, whatever the run had scrolled to. One frame later, so the page
    // chrome is back and the browser does not move the view again.
    requestAnimationFrame(() => window.scrollTo({ top: 0 }));
    // A new best has its own sound, in place of the one for finishing.
    if (!quiet && uncounted === undefined)
      void tick().then(() => play(screen?.querySelector('.ex-chip-best') ? 'best' : 'done'));
    if (uncounted === undefined) plan?.reached();
    else void tick().then(() => notice?.focus({ preventScroll: true }));
  });

  async function toggle() {
    if (!discard || busy) return;
    busy = true;
    if (discarded) {
      await discard.restore();
      discarded = false;
      plan?.reached();
    } else {
      await discard.remove();
      discarded = true;
      plan?.unreached();
    }
    busy = false;
  }

  /** The plan goes on although this step has nothing to show. */
  function skipOn() {
    plan?.reached();
    onplan?.();
  }
</script>

<div class="ex-result" bind:this={screen}>
  {#if plan}
    <div class="ex-result-plan"><PlanSteps {plan} /></div>
  {/if}
  <section class="ex-score card" data-discarded={discarded ? '' : undefined}>
    <div class="ex-score-who">
      <span class="tile-icon sm" data-tone={tone}><Icon name={icon} /></span>
      <h1>{title}</h1>
    </div>
    {#if uncounted !== undefined}
      <h2 bind:this={notice} tabindex="-1" class="ex-title outline-none">{t('run.uncounted')}</h2>
      <p class="ex-detail" data-uncounted>{uncounted}</p>
    {:else}
      {#if discarded}<p class="ex-kicker">{t('run.discarded')}</p>{/if}
      {@render figure()}
      {#if practice !== undefined}
        <p class="ex-chip-practice"><Icon name="sliders" />{t('custom.chip')}</p>
        <p class="ex-detail">{practice}</p>
      {:else if discard}
        <div class="ex-discard">
          {#if discarded}<p role="status">{t('run.unchanged')}</p>{/if}
          <button type="button" class="text-link" onclick={toggle}>
            {discarded ? t('run.undo') : t('run.discard')}
          </button>
        </div>
      {/if}
    {/if}
  </section>
  <div class="ex-after">
    <div class="ex-insight">
      {#if uncounted !== undefined}
        <p>{t('run.unchanged')}</p>
      {:else if practice !== undefined}
        <p>{t('custom.result')}</p>
      {:else if !discarded}
        {@render children?.()}
      {/if}
    </div>
    <div class="ex-actions">
      {#if plan && onplan}
        {#if out && again}
          <button type="button" class="btn-primary" onclick={again.onclick}>
            <Icon name="repeat" />{t('run.tryAgain')}
          </button>
          <button type="button" class="ex-quiet" onclick={skipOn}>{t('run.continueWithout')}</button
          >
        {:else}
          <button type="button" class="btn-primary" onclick={onplan}>
            {#if next}{t('plan.continue')}<span class="ex-next">· {next}</span>{:else}{t(
                'plan.finish',
              )}{/if}
          </button>
          <a class="ex-quiet" href={exercises}>
            <Icon name="chevron-left" />{t('game.back')}
          </a>
        {/if}
      {:else}
        {#if primary}
          <button type="button" class="btn-primary" onclick={primary.onclick}
            >{primary.label}</button
          >
        {/if}
        {#if link}
          <a class="btn-primary" href={link.href}>{link.label}</a>
        {/if}
        {#if again}
          <button type="button" class="btn-primary" onclick={again.onclick}>
            <Icon name="repeat" />{out ? t('run.tryAgain') : again.label}
          </button>
        {/if}
        {#if change}
          <button type="button" class="btn-secondary" onclick={change.onclick}>
            {change.label}
          </button>
        {/if}
        <a class="ex-quiet" href={exercises}>
          <Icon name="chevron-left" />{t('game.back')}
        </a>
      {/if}
    </div>
  </div>
  {#if review && uncounted === undefined}{@render review()}{/if}
</div>
