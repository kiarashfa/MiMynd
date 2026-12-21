<script lang="ts">
  // The first visit to the You page: choose a picture and a name and start, or bring a save from
  // Google Drive, Dropbox or a file. After a save comes in, a short "welcome back" says what arrived.
  import { onMount } from 'svelte';
  import Avatar from '../../components/Avatar.svelte';
  import { importText } from '../../data/backup.ts';
  import { MARKS, MAX_NAME, type MarkId, type Picture } from '../../data/profile.ts';
  import { useT, type MessageKey } from '../../i18n/index.ts';
  import { cloudConfig } from '../../lib/cloud/config.ts';
  import { markChanged, PROVIDERS, type Provider } from '../../lib/cloud/state.ts';
  import type { SyncResult } from '../../lib/cloud/types.ts';

  export interface Stats {
    sessions: number;
    days: number;
    medals: number;
  }
  interface Props {
    /** Saves the first picture and name, then leaves for the plan. */
    start: (mark: MarkId, name: string) => Promise<void>;
    /** Reloads the page's data after a save came in and tells what is there now. */
    brought: () => Promise<Stats>;
    /** The picture the visitor has after a save came in. */
    picture: Picture;
    /** Closes the welcome and shows the profile. */
    profile: () => void;
    planHref: string;
  }
  let { start, brought, picture, profile, planHref }: Props = $props();

  type Cloud = typeof import('../../lib/cloud/index.ts');
  const t = useT();
  const available: Record<Provider, boolean> = {
    google: !!cloudConfig.googleClientId,
    dropbox: !!cloudConfig.dropboxAppKey,
  };
  const providers = (['google', 'dropbox'] as const).filter((p) => available[p]);
  const marks = MARKS.slice(0, 6);

  let cloud: Cloud | null = null;
  const load = async () => (cloud ??= await import('../../lib/cloud/index.ts'));
  // Google's sign-in window must open straight from a click, so its script loads on approach.
  const warm = () => {
    if (available.google)
      void load()
        .then((c) => c.loadGoogle())
        .catch(() => {});
  };

  let phase = $state<'start' | 'waiting' | 'done'>('start');
  let mark = $state<MarkId>('sprout');
  let name = $state('');
  let busy = $state(false);
  let message = $state('');
  let via = $state<Provider | null>(null);
  let empty = $state(false);
  let stats = $state<Stats>({ sessions: 0, days: 0, medals: 0 });
  let fileInput: HTMLInputElement | undefined = $state();

  const names = providers.map((p) => PROVIDERS[p]).join(' or ');

  function fail(error: unknown) {
    message = error instanceof Error ? error.message : t('cloud.failed');
  }

  async function begin(event: Event) {
    event.preventDefault();
    busy = true;
    try {
      await start(mark, name);
    } catch (error) {
      fail(error);
      busy = false;
    }
  }

  async function arrived(provider: Provider | null, result: SyncResult<number>) {
    via = provider;
    empty = !result.imported;
    stats = await brought();
    phase = 'done';
  }

  async function connect(provider: Provider) {
    busy = true;
    message = '';
    via = provider;
    phase = 'waiting';
    try {
      const c = await load();
      if (provider === 'google') await arrived(provider, await c.connectGoogle());
      else await c.connectDropbox();
    } catch (error) {
      phase = 'start';
      fail(error);
    } finally {
      busy = false;
    }
  }

  async function restore(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    message = '';
    const result = await importText(await file.text(), 'merge');
    if (!result.ok) {
      message = t(`user.import.error.${result.reason}` as MessageKey);
      return;
    }
    markChanged();
    await arrived(null, { imported: result.added });
  }

  onMount(() => {
    // Dropbox sends the visitor back to this page with ?code= and ?state=.
    if (!/[?&]code=/.test(location.search) || !/[?&]state=/.test(location.search)) return;
    void (async () => {
      const c = await load();
      if (!c.isDropboxReturn()) return;
      busy = true;
      via = 'dropbox';
      phase = 'waiting';
      try {
        await arrived('dropbox', await c.finishDropbox());
      } catch (error) {
        phase = 'start';
        fail(error);
      } finally {
        busy = false;
        history.replaceState(null, '', location.pathname);
      }
    })();
  });
</script>

<section class="card mx-auto w-full max-w-[34rem] px-5 py-7 sm:px-7" aria-labelledby="u-welcome">
  {#if phase === 'start'}
    <div class="text-center">
      <p class="text-sm font-extrabold tracking-wider text-accent uppercase">
        {t('user.welcome.eyebrow')}
      </p>
      <h2 id="u-welcome" class="mt-1 text-3xl font-extrabold">{t('user.welcome.title')}</h2>
      <p class="mt-2 text-muted">{t('user.welcome.lead')}</p>
    </div>

    <form onsubmit={begin}>
      <fieldset class="mt-5">
        <legend class="sr-only">{t('user.welcome.picture')}</legend>
        <div class="@container">
          <div class="mx-auto grid max-w-fit grid-cols-3 gap-x-4 gap-y-3 @min-[27rem]:grid-cols-6">
            {#each marks as id (id)}
              <label
                class="grid size-14 cursor-pointer place-items-center rounded-full has-[:checked]:ring-2 has-[:checked]:ring-accent has-[:checked]:ring-offset-4 has-[:checked]:ring-offset-surface has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-accent"
              >
                <input
                  type="radio"
                  name="u-welcome-mark"
                  value={id}
                  bind:group={mark}
                  class="sr-only"
                />
                <Avatar picture={{ kind: 'mark', id }} size={56} />
                <span class="sr-only">{t(`user.avatar.${id}` as MessageKey)}</span>
              </label>
            {/each}
          </div>
        </div>
      </fieldset>

      <label for="u-welcome-name" class="mt-5 mb-2 block text-sm font-bold">
        {t('user.welcome.name')}
        <span class="font-normal text-muted">{t('user.welcome.optional')}</span>
      </label>
      <input
        id="u-welcome-name"
        bind:value={name}
        maxlength={MAX_NAME}
        autocomplete="nickname"
        placeholder={t('user.welcome.namePlaceholder')}
        class="min-h-12 w-full rounded-[1.125rem] border-2 border-line bg-ground px-4 text-lg"
      />
      <button type="submit" class="btn-primary mt-4 w-full" disabled={busy}
        >{t('user.welcome.start')}</button
      >
    </form>

    <div class="mt-6 rounded-[1.25rem] bg-surface-2 p-5">
      <h3 class="font-extrabold">{t('user.welcome.back')}</h3>
      <p class="mt-1 mb-4 text-[0.9375rem] text-muted">{t('user.welcome.back.lead')}</p>
      <div class="grid gap-2.5">
        {#each providers as p (p)}
          <button
            type="button"
            class="btn-secondary w-full justify-start gap-3 bg-surface"
            aria-label={t('user.welcome.open', { provider: PROVIDERS[p] })}
            disabled={busy}
            onpointerenter={p === 'google' ? warm : undefined}
            onfocus={p === 'google' ? warm : undefined}
            onclick={() => connect(p)}
          >
            <span>{PROVIDERS[p]}</span>
          </button>
        {/each}
        <button
          type="button"
          class="btn-secondary w-full justify-start gap-3 bg-surface"
          aria-label={t('user.welcome.file.open')}
          disabled={busy}
          onclick={() => fileInput?.click()}
        >
          <span>{t('user.welcome.file')}</span>
        </button>
        <input
          type="file"
          accept="application/json,.json"
          class="sr-only"
          tabindex="-1"
          aria-hidden="true"
          bind:this={fileInput}
          onchange={restore}
        />
      </div>
      {#if providers.length}
        <p class="mt-4 text-sm text-muted">{t('user.welcome.trust', { provider: names })}</p>
      {/if}
    </div>
    {#if message}<p class="mt-4 text-[0.9375rem]" role="status">{message}</p>{/if}
  {:else if phase === 'waiting'}
    <p class="text-center text-sm font-bold text-muted">{t('user.welcome.waiting.step')}</p>
    <div class="py-6 text-center" aria-busy="true">
      <h2 id="u-welcome" class="text-2xl font-extrabold">
        {t('user.welcome.waiting.title', { provider: via ? PROVIDERS[via] : '' })}
      </h2>
      <p class="mt-2 text-muted" role="status">{t('user.welcome.waiting.lead')}</p>
    </div>
  {:else}
    <p class="text-center text-sm font-bold text-muted">{t('user.welcome.done.step')}</p>
    <div class="mt-3 text-center">
      <span class="inline-flex"><Avatar {picture} size={72} /></span>
      <h2 id="u-welcome" class="mt-3 text-3xl font-extrabold">
        {empty && via ? t('user.welcome.empty.title') : t('user.welcome.done.title')}
      </h2>
      <p class="mt-2 text-muted" role="status">
        {#if via && empty}
          {t('user.welcome.empty.lead', { provider: PROVIDERS[via] })}
        {:else if via}
          {t('user.welcome.done.cloud', { provider: PROVIDERS[via] })}
        {:else}
          {t('user.welcome.done.file')}
        {/if}
      </p>
    </div>
    {#if !(empty && via)}
      <dl class="mt-5 grid grid-cols-3 gap-2 text-center">
        {#each [['user.stat.sessions', stats.sessions], ['user.stat.days', stats.days], ['user.stat.medals', stats.medals]] as const as [key, value] (key)}
          <div class="flex flex-col-reverse rounded-[1rem] bg-surface-2 px-2 py-3">
            <dt class="text-sm text-muted">{t(key)}</dt>
            <dd class="text-2xl font-extrabold tabular-nums text-accent">{value}</dd>
          </div>
        {/each}
      </dl>
    {/if}
    <a class="btn-primary mt-5 w-full" href={planHref}>{t('user.welcome.plan')}</a>
    <button type="button" class="btn-secondary mt-3 w-full" onclick={profile}
      >{t('user.welcome.profile')}</button
    >
  {/if}
</section>
