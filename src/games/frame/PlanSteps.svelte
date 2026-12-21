<script lang="ts">
  import { useT } from '../../i18n/index.ts';
  import type { PlanInfo } from './plan.ts';

  let { plan }: { plan: PlanInfo } = $props();
  const t = useT();
</script>

<div class="ex-plan">
  <p class="label">{t('plan.title')}</p>
  <ol class="ex-steps" aria-label={t('plan.steps')} style:--steps={plan.names.length}>
    {#each plan.names as name, i (i)}
      <li
        data-s={i < plan.step ? 'done' : i === plan.step ? 'now' : 'later'}
        aria-current={i === plan.step ? 'step' : undefined}
      >
        <i aria-hidden="true"></i>
        <span>{name}</span>
      </li>
    {/each}
  </ol>
</div>
