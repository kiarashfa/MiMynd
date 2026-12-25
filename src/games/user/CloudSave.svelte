<script lang="ts">
  // Cloud save on the You page: connect Google Drive or Dropbox, see whether everything is saved,
  // save now, disconnect. The cloud code loads only when it is needed.
  import { returnInThisLanguage } from '../../lib/language.ts';
  import { onMount } from 'svelte';
  import Icon from '../../components/Icon.svelte';
  import { cloudErrorText } from '../../lib/cloud-text.ts';
  import { cloudConfig } from '../../lib/cloud/config.ts';
  import {
    cloudDot,
    cloudState,
    onCloudChange,
    PROVIDERS,
    type CloudDot,
    type CloudState,
    type Provider,
  } from '../../lib/cloud/state.ts';
  import type { SyncResult, SyncStatus } from '../../lib/cloud/types.ts';
  import { formatLocale, useT } from '../../i18n/index.ts';

  interface Props {
    /** Called when entries came in from the cloud, so the page can show them. */
    onsynced?: () => void;
  }
  let { onsynced }: Props = $props();

  type Cloud = typeof import('../../lib/cloud/index.ts');
  const t = useT();
  const time = new Intl.DateTimeFormat(formatLocale(), {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const available: Record<Provider, boolean> = {
    google: !!cloudConfig.googleClientId,
    dropbox: !!cloudConfig.dropboxAppKey,
  };

  let cloud: Cloud | null = null;
  const load = async () => (cloud ??= await import('../../lib/cloud/index.ts'));

  let current = $state<CloudState | null>(cloudState());
  let dot = $state<CloudDot>(cloudDot());
  let status = $state<SyncStatus>({ state: 'idle' });
  let message = $state('');
  let busy = $state(false);

  const savedAt = $derived(current?.syncedAt ?? current?.savedAt);

  function refresh() {
    current = cloudState();
    dot = cloudDot();
  }

  function report(result: SyncResult<number>) {
    if (result.imported) {
      message = t('cloud.imported', { count: result.imported });
      onsynced?.();
    } else message = t('cloud.nothingNew');
  }

  function fail(error: unknown) {
    message = cloudErrorText(t, error);
  }

  onMount(() => {
    const off = onCloudChange(refresh);
    const onStatus = (event: Event) => {
      const detail = (event as CustomEvent<SyncStatus>).detail;
      if (detail) status = detail;
      refresh();
    };
    addEventListener(cloudConfig.events.cloud, onStatus);
    const returning = /[?&]code=/.test(location.search) && /[?&]state=/.test(location.search);
    if (returning || current) {
      void (async () => {
        const c = await load();
        if (c.isDropboxReturn()) {
          busy = true;
          try {
            report(await c.finishDropbox());
          } catch (error) {
            fail(error);
          } finally {
            busy = false;
            history.replaceState(null, '', location.pathname);
            refresh();
          }
        } else if (current) c.startAutoSave();
      })();
    }
    return () => {
      off();
      removeEventListener(cloudConfig.events.cloud, onStatus);
    };
  });

  async function connect(provider: Provider) {
    busy = true;
    message = '';
    try {
      const c = await load();
      if (provider === 'google') report(await c.connectGoogle());
      else {
        returnInThisLanguage();
        await c.connectDropbox();
      }
    } catch (error) {
      fail(error);
    } finally {
      busy = false;
      refresh();
    }
  }

  async function saveNow() {
    busy = true;
    message = '';
    try {
      report(await (await load()).sync({ interactive: true }));
    } catch (error) {
      fail(error);
    } finally {
      busy = false;
      refresh();
    }
  }

  async function disconnect() {
    busy = true;
    try {
      await (await load()).disconnect();
      message = t('cloud.disconnected');
    } catch (error) {
      fail(error);
    } finally {
      busy = false;
      refresh();
    }
  }
</script>

{#if available.google || available.dropbox}
  <div class="rounded-[1.125rem] bg-surface-2 px-4 py-4" aria-busy={busy}>
    <h3 class="font-bold">{t('cloud.title')}</h3>
    {#if current}
      <p class="mt-1">
        {t('cloud.connected', {
          provider: PROVIDERS[current.provider],
        })}{#if current.account?.email}
          {' '}{t('cloud.account', { email: current.account.email })}{/if}
      </p>
      <p class="mt-1 text-[0.9375rem] text-muted">{t(`cloud.where.${current.provider}`)}</p>
      <p class="mt-2 flex items-center gap-2 text-[0.9375rem]" aria-live="polite">
        <span
          class={[
            'inline-block size-3 rounded-full',
            dot === 'saved' ? 'bg-accent' : dot === 'auth' ? 'bg-memory' : 'border-2 border-memory',
          ]}
          aria-hidden="true"
        ></span>
        {#if status.state === 'saving' || busy}
          {t('cloud.saving')}
        {:else if dot === 'auth'}
          {t('cloud.dot.auth')}
        {:else if dot === 'pending'}
          {t('cloud.dot.pending')}
        {:else}
          {t('cloud.dot.saved')}
          {#if savedAt}<span class="text-muted"
              >{t('cloud.last', { date: time.format(new Date(savedAt)) })}</span
            >{/if}
        {/if}
      </p>
      <div class="mt-4 flex flex-wrap gap-3">
        <button type="button" class="btn-primary" onclick={saveNow} disabled={busy}
          >{t('cloud.save')}</button
        >
        <button type="button" class="btn-secondary bg-surface" onclick={disconnect} disabled={busy}
          >{t('cloud.disconnect')}</button
        >
      </div>
    {:else}
      <p class="mt-1 text-[0.9375rem] text-muted">{t('cloud.lead')}</p>
      <div class="mt-4 flex flex-wrap gap-3">
        {#each ['google', 'dropbox'] as const as provider (provider)}
          {#if available[provider]}
            <button
              type="button"
              class="btn-secondary gap-2 bg-surface"
              onclick={() => connect(provider)}
              disabled={busy}
            >
              <Icon name="cloud" class="size-5" />
              {t('cloud.connect', { provider: PROVIDERS[provider] })}
            </button>
          {/if}
        {/each}
      </div>
    {/if}
    {#if message}<p class="mt-3 text-[0.9375rem]" role="status">{message}</p>{/if}
  </div>
{/if}
