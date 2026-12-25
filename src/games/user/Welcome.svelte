<script lang="ts">
  // The first visit to the You page: choose a picture and a name and start, or bring a save from
  // Google Drive, Dropbox or a file. After a save comes in, a short "welcome back" says what arrived.
  import { returnInThisLanguage } from '../../lib/language.ts';
  import { onMount } from 'svelte';
  import Avatar from '../../components/Avatar.svelte';
  import Icon from '../../components/Icon.svelte';
  import { importText } from '../../data/backup.ts';
  import { MARKS, MAX_NAME, type MarkId, type Picture } from '../../data/profile.ts';
  import { useT, type MessageKey } from '../../i18n/index.ts';
  import { cloudErrorText } from '../../lib/cloud-text.ts';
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

  const names = providers
    .map((p) => PROVIDERS[p])
    .reduce<string>((a, b) => (a ? t('app.or', { a, b }) : b), '');

  function fail(error: unknown) {
    message = cloudErrorText(t, error);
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
      else {
        returnInThisLanguage();
        await c.connectDropbox();
      }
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

{#if phase === 'start'}
  <section class="welcome" aria-labelledby="u-welcome">
    <div class="welcome-new">
      <p class="eyebrow">{t('user.welcome.eyebrow')}</p>
      <h1 id="u-welcome">{t('user.welcome.title')}</h1>
      <p class="lead">{t('user.welcome.lead')}</p>

      <form onsubmit={begin}>
        <fieldset class="picks">
          <legend class="label">{t('user.welcome.picture')}</legend>
          <div class="mark-wrap">
            <div class="mark-row">
              {#each marks as id (id)}
                <label class="mark">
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

        <label for="u-welcome-name" class="name-label">
          {t('user.welcome.name')}
          <span class="optional">{t('user.welcome.optional')}</span>
        </label>
        <input
          id="u-welcome-name"
          bind:value={name}
          maxlength={MAX_NAME}
          autocomplete="nickname"
          placeholder={t('user.welcome.namePlaceholder')}
          class="ex-input name-input"
        />
        <button type="submit" class="btn-primary start" disabled={busy}
          >{t('user.welcome.start')}</button
        >
      </form>
      {#if message}<p class="message" role="status">{message}</p>{/if}
    </div>

    <div class="welcome-back">
      <h2>{t('user.welcome.back')}</h2>
      <p class="back-lead">{t('user.welcome.back.lead')}</p>
      <div class="rows">
        {#each providers as p (p)}
          <button
            type="button"
            class="wrow"
            aria-label={t('user.welcome.open', { provider: PROVIDERS[p] })}
            disabled={busy}
            onpointerenter={p === 'google' ? warm : undefined}
            onfocus={p === 'google' ? warm : undefined}
            onclick={() => connect(p)}
          >
            <Icon name="cloud" />
            <span>{t('user.welcome.open', { provider: PROVIDERS[p] })}</span>
            <Icon name="chevron-right" class="go" />
          </button>
        {/each}
        <button
          type="button"
          class="wrow"
          aria-label={t('user.welcome.file.open')}
          disabled={busy}
          onclick={() => fileInput?.click()}
        >
          <Icon name="upload" />
          <span>{t('user.welcome.file.open')}</span>
          <Icon name="chevron-right" class="go" />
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
        <p class="trust">{t('user.welcome.trust', { provider: names })}</p>
      {/if}
    </div>
  </section>
{:else if phase === 'waiting'}
  <section class="card welcome-card" aria-labelledby="u-welcome">
    <p class="step">{t('user.welcome.waiting.step')}</p>
    <div class="waiting" aria-busy="true">
      <h1 id="u-welcome">
        {t('user.welcome.waiting.title', { provider: via ? PROVIDERS[via] : '' })}
      </h1>
      <p class="lead" role="status">{t('user.welcome.waiting.lead')}</p>
    </div>
  </section>
{:else}
  <section class="card welcome-card" aria-labelledby="u-welcome">
    <p class="step">{t('user.welcome.done.step')}</p>
    <div class="arrived">
      <span class="inline-flex"><Avatar {picture} size={72} /></span>
      <h1 id="u-welcome">
        {empty && via ? t('user.welcome.empty.title') : t('user.welcome.done.title')}
      </h1>
      <p class="lead" role="status">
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
      <dl class="stats">
        {#each [['user.stat.sessions', stats.sessions], ['user.stat.days', stats.days], ['user.stat.medals', stats.medals]] as const as [key, value] (key)}
          <div>
            <dt>{t(key)}</dt>
            <dd>{value}</dd>
          </div>
        {/each}
      </dl>
    {/if}
    <a class="btn-primary start" href={planHref}>{t('user.welcome.plan')}</a>
    <button type="button" class="btn-secondary start" onclick={profile}
      >{t('user.welcome.profile')}</button
    >
  </section>
{/if}

<style>
  /* The first visit is open ground: the way in is the hero; a quiet column holds the way back. */
  .welcome {
    display: grid;
    gap: 2rem;
    max-width: 30rem;
    margin-inline: auto;
  }
  @media (min-width: 64rem) {
    .welcome {
      grid-template-columns: minmax(0, 30rem) minmax(0, 22rem);
      max-width: none;
      justify-content: center;
      column-gap: 0;
      padding-top: 1rem;
    }
    .welcome-new {
      padding-inline-end: 3.5rem;
    }
    .welcome-back {
      padding-inline-start: 3.5rem;
      border-inline-start: 1px solid var(--line);
    }
  }
  @media (max-width: 63.99rem) {
    .welcome-back {
      padding-top: 1.5rem;
      border-top: 1px solid var(--line);
    }
  }
  .eyebrow {
    font-size: 0.875rem;
    font-weight: 800;
    color: var(--accent);
  }
  .welcome h1,
  .welcome-card h1 {
    margin-top: 0.25rem;
    font-size: 2rem;
    line-height: 1.12;
    font-weight: 800;
    letter-spacing: -0.015em;
    outline: none;
  }
  @media (min-width: 48rem) {
    .welcome h1 {
      font-size: 2.5rem;
    }
  }
  .lead {
    margin-top: 0.625rem;
    font-size: 1.0625rem;
    line-height: 1.55;
    color: var(--muted);
  }
  .picks {
    margin: 1.75rem 0 0;
    padding: 0;
    border: 0;
  }
  .picks legend {
    margin-bottom: 0.75rem;
    padding: 0;
  }
  .mark-wrap {
    container: marks / inline-size;
  }
  /* Two rows of three on a narrow screen, one row of six when there is room. */
  .mark-row {
    display: grid;
    grid-template-columns: repeat(3, 3.5rem);
    gap: 0.75rem 1rem;
  }
  @container marks (min-width: 24.75rem) {
    .mark-row {
      grid-template-columns: repeat(6, 3.5rem);
      gap: 0.75rem;
    }
  }
  .mark {
    display: grid;
    width: 3.5rem;
    height: 3.5rem;
    cursor: pointer;
    place-items: center;
    border-radius: 50%;
  }
  .mark:has(:checked) {
    outline: 2px solid var(--accent);
    outline-offset: 4px;
  }
  .mark:has(:focus-visible) {
    outline: 3px solid var(--accent);
    outline-offset: 4px;
  }
  .name-label {
    display: block;
    margin: 1.5rem 0 0.5rem;
    font-size: 0.875rem;
    font-weight: 700;
  }
  .optional {
    font-weight: 400;
    color: var(--muted);
  }
  .name-input {
    border-width: 2px;
    background: var(--ground);
  }
  .start {
    width: 100%;
    margin-top: 1rem;
    min-height: 3.5rem;
    font-size: 1.0625rem;
  }
  .message {
    margin-top: 1rem;
    font-size: 0.9375rem;
  }
  .welcome-back h2 {
    font-size: 1.25rem;
    font-weight: 800;
  }
  .back-lead {
    margin-top: 0.375rem;
    font-size: 0.9375rem;
    line-height: 1.5;
    color: var(--muted);
  }
  .rows {
    display: grid;
    gap: 0.5rem;
    margin-top: 1rem;
  }
  .wrow {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.875rem;
    min-height: 3.5rem;
    padding-inline: 1rem;
    border-radius: var(--radius-control);
    background: var(--surface-2);
    font-weight: 700;
    text-align: start;
    cursor: pointer;
  }
  .wrow:hover {
    background: color-mix(in srgb, var(--ink) 9%, var(--surface-2));
  }
  .wrow:disabled {
    opacity: 0.6;
  }
  .wrow :global(.icon) {
    color: var(--accent);
  }
  .wrow :global(.go) {
    width: 1.25rem;
    height: 1.25rem;
    color: var(--muted);
  }
  .trust {
    margin-top: 1rem;
    font-size: 0.875rem;
    line-height: 1.5;
    color: var(--muted);
  }
  .welcome-card {
    max-width: 34rem;
    margin-inline: auto;
    padding: 1.75rem 1.25rem;
    text-align: center;
  }
  @media (min-width: 48rem) {
    .welcome-card {
      padding: 2rem 2rem;
    }
  }
  .step {
    font-size: 0.875rem;
    font-weight: 700;
    color: var(--muted);
  }
  .waiting {
    padding-block: 1.5rem;
  }
  .arrived {
    margin-top: 0.75rem;
  }
  .stats {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.5rem;
    margin-top: 1.25rem;
  }
  .stats > div {
    display: flex;
    flex-direction: column-reverse;
    padding: 0.75rem 0.5rem;
    border-radius: 1rem;
    background: var(--surface-2);
  }
  .stats dt {
    font-size: 0.875rem;
    color: var(--muted);
  }
  .stats dd {
    font-size: 1.5rem;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    color: var(--accent);
  }
  .welcome-card .btn-secondary.start {
    margin-top: 0.75rem;
  }
</style>
