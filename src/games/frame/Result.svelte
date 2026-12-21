<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from '../../components/Icon.svelte';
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
    /** On its own: the primary and the secondary button. */
    again?: { label: string; onclick: () => void };
    /** A plain primary button (no repeat icon). */
    primary?: { label: string; onclick: () => void };
    /** A link to somewhere else instead (the self-check goes back to Today). */
    link?: { label: string; href: string };
    change?: { label: string; onclick: () => void };
    /** The score card: kicker, the big figure, the detail. */
    figure: Snippet;
    /** What the result means. */
    children?: Snippet;
  }
  let { icon, title, tone, onplan, again, primary, link, change, figure, children }: Props =
    $props();

  const t = useT();
  const plan = usePlan();
  const next = $derived(plan ? plan.names[plan.step + 1] : undefined);
</script>

<div class="ex-result">
  {#if plan}
    <div class="ex-result-plan"><PlanSteps {plan} /></div>
  {/if}
  <section class="ex-score card">
    <div class="ex-score-who">
      <span class="tile-icon sm" data-tone={tone}><Icon name={icon} /></span>
      <h1>{title}</h1>
    </div>
    {@render figure()}
  </section>
  <div class="ex-after">
    <div class="ex-insight">{@render children?.()}</div>
    <div class="ex-actions">
      {#if plan && onplan}
        <button type="button" class="btn-primary" onclick={onplan}>
          {t('plan.continue')}{#if next}<span class="ex-next">· {next}</span>{/if}
        </button>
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
            <Icon name="repeat" />{again.label}
          </button>
        {/if}
        {#if change}
          <button type="button" class="btn-secondary" onclick={change.onclick}>
            {change.label}
          </button>
        {/if}
      {/if}
    </div>
  </div>
</div>
