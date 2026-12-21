<script lang="ts">
  import Icon from '../../components/Icon.svelte';
  import { useT } from '../../i18n/index.ts';

  const t = useT();
</script>

<p class="ex-chip-best"><Icon name="star" />{t('speed.newBest')}</p>
