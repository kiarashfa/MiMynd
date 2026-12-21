<script lang="ts">
  import { useT } from '../../i18n/index.ts';

  interface Props {
    body: string;
    onresume: () => void;
    onstop: () => void;
    /** The heading, for moving focus to it. */
    heading?: HTMLElement | undefined;
  }
  let { body, onresume, onstop, heading = $bindable() }: Props = $props();
  const t = useT();
</script>

<div class="ex-paused card">
  <h2 bind:this={heading} tabindex="-1" class="outline-none">{t('speed.paused')}</h2>
  <p>{body}</p>
  <div class="ex-paused-actions">
    <button type="button" class="btn-primary" onclick={onresume}>{t('speed.resume')}</button>
    <button type="button" class="text-link min-h-12" onclick={onstop}>{t('speed.stop')}</button>
  </div>
</div>
