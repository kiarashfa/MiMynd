<script lang="ts">
  import { onMount } from 'svelte';
  import Avatar from '../../components/Avatar.svelte';
  import { deleteAllData, downloadBackup, importText, lastBackup } from '../../data/backup.ts';
  import { requestPersistence } from '../../data/persist.ts';
  import {
    DEFAULT_PICTURE,
    MAX_NAME,
    readProfile,
    saveName as storeName,
    savePicture,
    type MarkId,
    type Picture,
    type Profile,
  } from '../../data/profile.ts';
  import PicturePicker from './PicturePicker.svelte';
  import CloudSave from './CloudSave.svelte';
  import Welcome, { type Stats } from './Welcome.svelte';
  import { cloudState, markChanged, PROVIDERS, unsaved } from '../../lib/cloud/state.ts';
  import { listAllResults } from '../../data/results.ts';
  import { listActivity, recordVacation } from '../../data/sessions.ts';
  import { listPuzzles } from '../../data/puzzles.ts';
  import { solvedOnTheDay } from '../../engine/puzzle/streak.ts';
  import { DEFAULTS, readSettings, saveSetting, type Settings } from '../../data/settings.ts';
  import { localDate } from '../../engine/time.ts';
  import { localePath } from '../../i18n/config.ts';
  import { useT, type MessageKey } from '../../i18n/index.ts';
  import { prefsFrom, storePrefs, TEXT_SCALES } from '../../lib/prefs.ts';
  import { weekStartFrom } from '../../lib/week.ts';
  import { summarize, type Activity } from '../progress/summary.ts';

  const t = useT();
  const locale = document.documentElement.lang || 'en';
  const href = (path: string) => localePath(locale, path, import.meta.env.BASE_URL);
  const today = localDate(new Date());
  const longDate = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
  const asDate = (day: string) => longDate.format(new Date(`${day}T00:00:00Z`));
  const dateTime = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });

  let ready = $state(false);
  // A first visit (nothing recorded here and no cloud connected) opens with a welcome.
  let welcoming = $state(false);
  let profile = $state<Profile>({ name: '', picture: DEFAULT_PICTURE });
  let name = $state('');
  let picking = $state(false);
  let settings = $state<Settings>({ ...DEFAULTS });
  let activity = $state<Activity>({ results: [], sessions: [], checks: [], vacations: [] });
  let backedUp = $state<number | undefined>();
  let persisted = $state<boolean | undefined>();
  let importMode = $state<'merge' | 'replace'>('merge');
  let importMessage = $state('');
  let savedMessage = $state('');
  let confirmDelete: HTMLDialogElement | undefined = $state();
  let confirmOut: HTMLDialogElement | undefined = $state();
  let outBusy = $state(false);
  let outMessage = $state('');
  let outWhere = $state<string | null>(null);

  const summary = $derived(summarize(activity, today, weekStartFrom(settings.weekStart, locale)));
  const earned = $derived(
    summary.badges
      .filter((b) => b.earned)
      .sort((a, b) => ((a.earned ?? '') < (b.earned ?? '') ? 1 : -1)),
  );
  const medals = $derived(summary.tally.gold + summary.tally.silver + summary.tally.bronze);
  const vacation = $derived(
    activity.vacations.find((v) => v.from <= today && (v.to === undefined || v.to >= today)),
  );

  async function load() {
    const [p, s, results, a, puzzles] = await Promise.all([
      readProfile(),
      readSettings(),
      listAllResults(),
      listActivity(),
      listPuzzles(),
    ]);
    profile = p;
    name = p.name;
    settings = s;
    activity = {
      results,
      ...a,
      puzzleDays: solvedOnTheDay(puzzles.map((x) => ({ day: x.day, d: x.p.d, ok: x.p.ok }))),
    };
    backedUp = lastBackup();
    persisted = (await navigator.storage?.persisted?.()) ?? undefined;
    storePrefs(prefsFrom(s, p.name, p.picture));
  }

  onMount(async () => {
    await load();
    welcoming = !profile.since && !cloudState();
    ready = true;
  });

  /** The welcome's "Start practicing": the first picture and name, then on to today's plan. */
  async function begin(id: MarkId, first: string) {
    const picture: Picture = { kind: 'mark', id };
    await savePicture(picture);
    const clean = first.trim().slice(0, MAX_NAME);
    if (clean) await storeName(clean);
    storePrefs(clean ? { picture, name: clean } : { picture });
    markChanged();
    location.href = href('');
  }

  /** A save came in during the welcome: reload everything and say what is here now. */
  async function brought(): Promise<Stats> {
    await load();
    return { sessions: activity.sessions.length, days: summary.days.size, medals };
  }

  async function saveName() {
    const clean = name.trim().slice(0, MAX_NAME);
    if (clean === profile.name) return;
    await storeName(clean);
    profile = { ...profile, name: clean };
    storePrefs({ name: clean });
    savedMessage = t('user.saved');
  }

  function pictureSaved(picture?: Picture) {
    picking = false;
    if (!picture) return;
    profile = { ...profile, picture };
    storePrefs({ picture });
    savedMessage = t('user.saved');
  }

  async function change<K extends keyof Settings>(k: K, v: Settings[K]) {
    settings = { ...settings, [k]: v };
    await saveSetting(k, v);
    storePrefs(prefsFrom(settings, profile.name, profile.picture));
    savedMessage = t('user.saved');
  }

  async function toggleVacation() {
    if (vacation) await recordVacation({ from: vacation.from, to: today });
    else await recordVacation({ from: today });
    activity = { ...activity, ...(await listActivity()) };
  }

  async function save() {
    await downloadBackup(today);
    backedUp = lastBackup();
  }

  async function keep() {
    persisted = await requestPersistence();
  }

  async function restore(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    importMessage = '';
    const result = await importText(await file.text(), importMode);
    if (!result.ok) {
      importMessage = t(`user.import.error.${result.reason}` as MessageKey);
      return;
    }
    await load();
    markChanged();
    importMessage =
      importMode === 'merge'
        ? t('user.import.merged', { count: result.added, total: result.total })
        : t('user.import.replaced', { count: result.total });
  }

  function askSignOut() {
    const s = cloudState();
    outWhere = s ? PROVIDERS[s.provider] : null;
    outMessage = '';
    confirmOut?.showModal();
  }

  /** Takes this browser back to a first visit; the copy in the cloud stays. */
  async function signOut() {
    outBusy = true;
    outMessage = '';
    const s = cloudState();
    try {
      if (s) {
        const c = await import('../../lib/cloud/index.ts');
        try {
          if (unsaved(s)) await c.sync({ interactive: true });
        } catch (error) {
          outMessage = t('user.signout.failed', {
            provider: PROVIDERS[s.provider],
            reason: error instanceof Error ? error.message : '',
          });
          return;
        }
        await c.disconnect();
      }
      await deleteAllData();
      location.href = href('');
    } finally {
      outBusy = false;
    }
  }

  async function wipe() {
    confirmDelete?.close();
    await deleteAllData();
    location.href = href('');
  }

  type Choice<K extends keyof Settings> = {
    key: K;
    options: Settings[K][];
    label: (v: Settings[K]) => string;
  };
  const label = (prefix: string) => (v: unknown) => t(`${prefix}.${String(v)}` as MessageKey);
  const choices = [
    { key: 'theme', options: ['auto', 'light', 'dark'], label: label('user.theme') },
    { key: 'motion', options: ['auto', 'reduce'], label: label('user.motion') },
    { key: 'pace', options: ['standard', 'relaxed'], label: label('user.pace') },
    { key: 'input', options: ['auto', 'touch', 'keyboard'], label: label('user.input') },
    { key: 'weekStart', options: ['auto', '0', '1', '6'], label: label('user.weekStart') },
  ] as Choice<keyof Settings>[];
</script>

{#if ready}
  <div class="space-y-6">
    {#if welcoming}
      <Welcome
        start={begin}
        {brought}
        picture={profile.picture}
        profile={() => (welcoming = false)}
        planHref={href('')}
      />
    {:else}
      <section class="card px-5 py-5" aria-labelledby="u-profile">
        <h2 id="u-profile" class="sr-only">{t('user.profile')}</h2>
        <div class="flex items-center gap-4">
          <button
            type="button"
            class="relative rounded-full"
            onclick={() => (picking = true)}
            aria-haspopup="dialog"
            aria-label={t('user.avatar.change')}
          >
            <Avatar picture={profile.picture} size={72} />
            <span
              class="absolute -right-0.5 -bottom-0.5 grid size-7 place-items-center rounded-full bg-accent text-on-accent ring-[3px] ring-surface"
              aria-hidden="true"
              ><svg viewBox="0 0 24 24" class="size-4" fill="currentColor"
                ><path
                  d="M3 17.25V21h3.75L17.8 9.94l-3.75-3.75zM20.7 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75z"
                /></svg
              ></span
            >
          </button>
          <div class="min-w-0">
            <p class="truncate text-2xl font-extrabold">{profile.name || t('user.noName')}</p>
            {#if profile.since}<p class="text-sm text-muted">
                {t('user.since', { date: asDate(profile.since) })}
              </p>{/if}
          </div>
        </div>
        {#if picking}
          <PicturePicker picture={profile.picture} name={profile.name} onclose={pictureSaved} />
        {/if}
        <form
          class="mt-5"
          onsubmit={(e) => {
            e.preventDefault();
            void saveName();
          }}
        >
          <label for="u-name" class="mb-2 block text-sm font-bold text-muted"
            >{t('user.name')}</label
          >
          <div class="flex gap-2">
            <input
              id="u-name"
              bind:value={name}
              maxlength={MAX_NAME}
              autocomplete="nickname"
              onblur={saveName}
              class="min-h-12 min-w-0 flex-1 rounded-[1.125rem] border border-line bg-surface px-4 text-lg"
            />
            <button type="submit" class="btn-secondary">{t('user.save')}</button>
          </div>
        </form>
        <dl class="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {#each [['user.stat.sessions', activity.sessions.length], ['user.stat.days', summary.days.size], ['user.stat.streak', summary.streak.best], ['user.stat.medals', medals]] as const as [key, value] (key)}
            <div class="rounded-[1rem] bg-surface-2 px-4 py-3">
              <dt class="text-sm text-muted">{t(key)}</dt>
              <dd class="text-2xl font-extrabold tabular-nums">{value}</dd>
            </div>
          {/each}
        </dl>
      </section>

      <section class="card px-5 py-4" aria-labelledby="u-badges">
        <div class="flex items-baseline justify-between gap-4">
          <h2 id="u-badges" class="text-sm font-bold text-muted">{t('progress.badges')}</h2>
          <a class="text-link text-sm" href={href('progress/')}>{t('user.badges.more')}</a>
        </div>
        {#if earned.length}
          <ul class="mt-3 flex flex-wrap gap-2">
            {#each earned as b (b.id)}
              <li
                class="rounded-[0.875rem] bg-tint-memory px-3 py-1.5 text-sm font-bold text-memory"
              >
                {t(`badge.${b.id}` as MessageKey)}
              </li>
            {/each}
          </ul>
        {:else}
          <p class="mt-2 text-muted">{t('progress.badges.none')}</p>
        {/if}
      </section>
    {/if}

    <section class="card space-y-6 px-5 py-5" aria-labelledby="u-settings">
      <div class="flex items-baseline justify-between gap-4">
        <h2 id="u-settings" class="text-xl font-extrabold">{t('user.settings')}</h2>
        <p class="text-sm text-muted" aria-live="polite">{savedMessage}</p>
      </div>

      <fieldset>
        <legend class="mb-2 text-sm font-bold text-muted">{t('user.textSize')}</legend>
        <div class="grid grid-cols-4 gap-2">
          {#each TEXT_SCALES as scale, i (scale)}
            <label class="choice">
              <input
                type="radio"
                name="u-text"
                checked={settings.textSize === i}
                onchange={() => change('textSize', i)}
                class="sr-only"
              />
              <span style:font-size={`${0.875 + i * 0.1875}rem`} aria-hidden="true">A</span><span
                class="sr-only">{scale}</span
              >
            </label>
          {/each}
        </div>
      </fieldset>

      <label class="choice justify-start">
        <input
          type="checkbox"
          checked={settings.contrast === 'more'}
          onchange={(e) => change('contrast', e.currentTarget.checked ? 'more' : 'normal')}
          class="size-5 accent-[var(--accent)]"
        />
        <span>{t('user.contrast')}</span>
      </label>

      {#each choices as c (c.key)}
        <fieldset>
          <legend class="mb-2 text-sm font-bold text-muted"
            >{t(`user.${c.key}` as MessageKey)}</legend
          >
          <div
            class={[
              'grid gap-2',
              c.options.length === 4
                ? 'grid-cols-2 sm:grid-cols-4'
                : c.options.length === 3
                  ? 'grid-cols-3'
                  : 'grid-cols-2',
            ]}
          >
            {#each c.options as option (option)}
              <label class="choice">
                <input
                  type="radio"
                  name={`u-${c.key}`}
                  checked={settings[c.key] === option}
                  onchange={() => change(c.key, option)}
                  class="sr-only"
                />
                <span>{c.label(option)}</span>
              </label>
            {/each}
          </div>
          {#if c.key === 'pace'}<p class="mt-2 text-sm text-muted">{t('user.pace.help')}</p>{/if}
        </fieldset>
      {/each}

      <div>
        <h3 class="mb-1 text-sm font-bold text-muted">{t('user.vacation')}</h3>
        <p class="mb-3">
          {vacation
            ? t('user.vacation.on', { date: asDate(vacation.from) })
            : t('user.vacation.help')}
        </p>
        <button type="button" class="btn-secondary" onclick={toggleVacation}
          >{vacation ? t('user.vacation.end') : t('user.vacation.start')}</button
        >
      </div>
    </section>

    {#if !welcoming}
      <section id="data" class="card space-y-5 px-5 py-5" aria-labelledby="u-data">
        <h2 id="u-data" class="text-xl font-extrabold">{t('user.data')}</h2>
        <p>{t('user.data.lead')}</p>
        <CloudSave onsynced={load} />
        <div>
          <p class="font-bold">
            {backedUp
              ? t('user.backup.last', { date: dateTime.format(backedUp) })
              : t('user.backup.never')}
          </p>
          <button type="button" class="btn-primary mt-3" onclick={save}
            >{t('user.backup.save')}</button
          >
        </div>
        <div>
          <h3 class="font-bold">{t('user.import')}</h3>
          <p class="mt-1 text-[0.9375rem] text-muted">{t('user.import.help')}</p>
          <fieldset class="mt-3">
            <legend class="sr-only">{t('user.import.mode')}</legend>
            <div class="grid grid-cols-2 gap-2">
              {#each ['merge', 'replace'] as const as m (m)}
                <label class="choice">
                  <input
                    type="radio"
                    name="u-import"
                    value={m}
                    bind:group={importMode}
                    class="sr-only"
                  />
                  <span>{t(`user.import.${m}`)}</span>
                </label>
              {/each}
            </div>
          </fieldset>
          <label class="btn-secondary mt-3 cursor-pointer">
            {t('user.import.choose')}
            <input type="file" accept="application/json,.json" class="sr-only" onchange={restore} />
          </label>
          <p class="mt-2 text-[0.9375rem]" aria-live="polite">{importMessage}</p>
        </div>
        <div>
          <h3 class="font-bold">{t('user.storage')}</h3>
          <p class="mt-1 text-[0.9375rem] text-muted">
            {persisted ? t('user.storage.kept') : t('user.storage.maybe')}
          </p>
          {#if !persisted}<button type="button" class="btn-secondary mt-3" onclick={keep}
              >{t('user.storage.ask')}</button
            >{/if}
        </div>
        <div>
          <h3 class="font-bold">{t('user.signout')}</h3>
          <p class="mt-1 text-[0.9375rem] text-muted">{t('user.signout.help')}</p>
          <button type="button" class="btn-secondary mt-3" onclick={askSignOut}
            >{t('user.signout.button')}</button
          >
        </div>
        <div class="border-t border-line pt-5">
          <h3 class="font-bold">{t('user.delete')}</h3>
          <p class="mt-1 text-[0.9375rem] text-muted">{t('user.delete.help')}</p>
          <button
            type="button"
            class="btn-secondary mt-3"
            onclick={() => confirmDelete?.showModal()}>{t('user.delete.button')}</button
          >
        </div>
      </section>
    {/if}
  </div>

  <dialog
    bind:this={confirmOut}
    aria-labelledby="u-out-title"
    class="m-auto max-w-md rounded-[1.5rem] bg-surface p-6 text-ink backdrop:bg-black/60"
  >
    <h2 id="u-out-title" class="text-xl font-extrabold">{t('user.signout.confirm')}</h2>
    <p class="mt-2">
      {outWhere
        ? t('user.signout.body.cloud', { provider: outWhere })
        : t('user.signout.body.local')}
    </p>
    <p class="mt-2 text-[0.9375rem]" role="status">
      {outBusy ? t('user.signout.busy') : outMessage}
    </p>
    <div class="mt-5 flex flex-col gap-3">
      <button type="button" class="btn-secondary" onclick={() => confirmOut?.close()}
        >{t('user.signout.keep')}</button
      >
      <button type="button" class="btn-primary" onclick={signOut} disabled={outBusy}
        >{t('user.signout.yes')}</button
      >
    </div>
  </dialog>

  <dialog
    bind:this={confirmDelete}
    aria-labelledby="u-delete-title"
    class="m-auto max-w-md rounded-[1.5rem] bg-surface p-6 text-ink backdrop:bg-black/60"
  >
    <h2 id="u-delete-title" class="text-xl font-extrabold">{t('user.delete.confirm')}</h2>
    <p class="mt-2">{t('user.delete.confirm.body')}</p>
    <div class="mt-5 flex flex-col gap-3">
      <button type="button" class="btn-secondary" onclick={() => confirmDelete?.close()}
        >{t('user.delete.keep')}</button
      >
      <button type="button" class="btn-primary" onclick={wipe}>{t('user.delete.yes')}</button>
    </div>
  </dialog>
{/if}
