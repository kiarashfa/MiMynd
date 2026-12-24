<script lang="ts">
  // The quiet row on a start screen that leads to the exercise's worksheets.
  import Icon from '../../components/Icon.svelte';
  import type { PaperId } from '../../engine/paper.ts';
  import { localePath } from '../../i18n/config.ts';
  import { useT } from '../../i18n/index.ts';

  let { exercise }: { exercise: PaperId } = $props();
  const t = useT();
  const href = $derived(
    `${localePath('en', 'worksheets/', import.meta.env.BASE_URL)}?exercise=${exercise}`,
  );
</script>

<a class="ex-customize paper-row" {href}>
  <Icon name="printer" /><span>{t('paper.link')}</span><Icon name="chevron-right" />
</a>

<style>
  .paper-row {
    text-decoration: none;
  }
  .paper-row :global(.icon:last-child) {
    margin-inline-start: auto;
  }
</style>
