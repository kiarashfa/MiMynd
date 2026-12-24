<script lang="ts">
  import SoundSettings from './SoundSettings.svelte';
  import { onMount } from 'svelte';
  import Avatar from '../../components/Avatar.svelte';
  import Icon from '../../components/Icon.svelte';
  import type { IconName } from '../../lib/icons.ts';
  import { PREFS_EVENT } from '../../lib/menu.ts';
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
  import { cloudErrorText } from '../../lib/cloud-text.ts';
  import { listAllResults } from '../../data/results.ts';
  import { listActivity, recordVacation } from '../../data/sessions.ts';
  import { listPuzzles, solves } from '../../data/puzzles.ts';
  import { solvedOnTheDay } from '../../engine/puzzle/streak.ts';
  import { DEFAULTS, readSettings, saveSetting, type Settings } from '../../data/settings.ts';
  import { localDate } from '../../engine/time.ts';
  import {
    digits,
    pageLocale,
    formatLocale,
    type MessageKey,
    num,
    pageHref,
    useT,
  } from '../../i18n/index.ts';
  import { prefsFrom, storePrefs, TEXT_SCALES } from '../../lib/prefs.ts';
  import { weekStartFrom } from '../../lib/week.ts';
  import { summarize, type Activity } from '../progress/summary.ts';

  const t = useT();
  const locale = formatLocale();
  const href = pageHref;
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
  // The welcome has its own heading, so the page title steps aside while it shows.
  $effect(() => {
    const title = document.querySelector<HTMLElement>('[data-page-title]');
    if (title) title.hidden = welcoming;
  });
  let profile = $state<Profile>({ name: '', picture: DEFAULT_PICTURE });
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
    settings = s;
    activity = {
      results,
      ...a,
      puzzleDays: solvedOnTheDay(solves(puzzles)),
    };
    backedUp = lastBackup();
    persisted = (await navigator.storage?.persisted?.()) ?? undefined;
    storePrefs(prefsFrom(s, p.name, p.picture));
  }

  type Section = 'profile' | 'appearance' | 'practice' | 'sound' | 'data' | 'account';
  const SECTIONS: { id: Section; title: MessageKey; hint: MessageKey; icon: IconName }[] = [
    { id: 'profile', title: 'user.profile', hint: 'user.section.profile', icon: 'you' },
    {
      id: 'appearance',
      title: 'user.appearance',
      hint: 'user.section.appearance',
      icon: 'palette',
    },
    { id: 'practice', title: 'user.practice', hint: 'user.section.practice', icon: 'sliders' },
    { id: 'sound', title: 'user.sound', hint: 'user.section.sound', icon: 'volume' },
    { id: 'data', title: 'user.data', hint: 'user.section.data', icon: 'cloud' },
    { id: 'account', title: 'user.account', hint: 'user.section.account', icon: 'shield' },
  ];
  const fromUrl = (): Section | null => {
    const q = new URLSearchParams(location.search);
    const s = q.get('section');
    if (SECTIONS.some((x) => x.id === s)) return s as Section;
    // Back from a cloud sign-in (Dropbox returns here with a code): show how the save is doing.
    return q.has('code') && q.has('state') ? 'data' : null;
  };
  // A phone shows the list of sections first and one section at a time; wider screens always
  // show one section next to the list.
  const narrow = matchMedia('(max-width: 47.99rem)');
  let phone = $state(narrow.matches);
  let chosen = $state<Section | null>(fromUrl());
  const section = $derived<Section | null>(chosen ?? (phone ? null : 'profile'));
  const sectionHref = (s: Section | null) => (s ? `?section=${s}` : location.pathname);

  function go(event: MouseEvent, s: Section | null) {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    history.pushState(null, '', sectionHref(s));
    chosen = s;
    savedMessage = '';
    if (phone) scrollTo({ top: 0 });
  }

  onMount(() => {
    void load().then(() => {
      welcoming = !profile.since && !cloudState();
      ready = true;
    });
    const onPop = () => (chosen = fromUrl());
    const onNarrow = () => (phone = narrow.matches);
    const onPrefs = async () => (settings = await readSettings());
    addEventListener('popstate', onPop);
    narrow.addEventListener('change', onNarrow);
    addEventListener(PREFS_EVENT, onPrefs);
    return () => {
      removeEventListener('popstate', onPop);
      narrow.removeEventListener('change', onNarrow);
      removeEventListener(PREFS_EVENT, onPrefs);
    };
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

  /** The picker closed: a new picture and/or name, saved there, now shown here. */
  async function pictureSaved(picture?: Picture, newName?: string) {
    picking = false;
    if (picture) {
      profile = { ...profile, picture };
      storePrefs({ picture });
    }
    if (newName !== undefined) {
      const clean = newName.trim().slice(0, MAX_NAME);
      if (clean !== profile.name) {
        await storeName(clean);
        profile = { ...profile, name: clean };
        storePrefs({ name: clean });
      }
    }
    if (picture || newName !== undefined) savedMessage = t('user.saved');
  }

  async function change<K extends keyof Settings>(k: K, v: Settings[K]) {
    settings = { ...settings, [k]: v };
    await saveSetting(k, v);
    storePrefs(prefsFrom(settings, profile.name, profile.picture));
    savedMessage = t('user.saved');
    // Every number on the page changes, also the ones that came with it.
    if (k === 'digits') location.reload();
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
            reason: cloudErrorText(t, error),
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
  /** A language with digits of its own can show 0 to 9 instead. */
  const ownDigits = digits('123', pageLocale());
  const hasOwnDigits = ownDigits !== '123';
  const look = [
    { key: 'theme', options: ['auto', 'light', 'dark'], label: label('user.theme') },
    { key: 'motion', options: ['auto', 'reduce'], label: label('user.motion') },
  ] as Choice<keyof Settings>[];
  const practice = [
    { key: 'pace', options: ['standard', 'relaxed'], label: label('user.pace') },
    { key: 'input', options: ['auto', 'touch', 'keyboard'], label: label('user.input') },
    { key: 'weekStart', options: ['auto', '0', '1', '6'], label: label('user.weekStart') },
    { key: 'bests', options: ['show', 'hide'], label: label('user.bests') },
    { key: 'advanced', options: ['off', 'on'], label: label('user.advanced') },
  ] as Choice<keyof Settings>[];
  const help: Partial<Record<keyof Settings, MessageKey>> = {
    pace: 'user.pace.help',
    bests: 'user.bests.help',
    advanced: 'user.advanced.help',
  };
  const themeIcon: Record<string, IconName> = { auto: 'auto', light: 'sun', dark: 'moon' };
</script>

{#snippet choiceRow(c: Choice<keyof Settings>)}
  <fieldset class="setrow">
    <div>
      <legend class="setrow-title">{t(`user.${c.key}` as MessageKey)}</legend>
      {#if help[c.key]}<p class="setrow-help">{t(help[c.key]!)}</p>{/if}
    </div>
    <div class="seg">
      {#each c.options as option (option)}
        <label>
          <input
            type="radio"
            name={`u-${c.key}`}
            checked={settings[c.key] === option}
            onchange={() => change(c.key, option)}
            class="sr-only"
          />
          {#if c.key === 'theme'}<Icon name={themeIcon[String(option)]!} />{/if}
          <span>{c.label(option)}</span>
        </label>
      {/each}
    </div>
  </fieldset>
{/snippet}

{#snippet appearance()}
  {@render choiceRow(look[0]!)}
  <fieldset class="setrow">
    <div>
      <legend class="setrow-title">{t('user.textSize')}</legend>
    </div>
    <div class="seg">
      {#each TEXT_SCALES as scale, i (scale)}
        <label>
          <input
            type="radio"
            name="u-text"
            checked={settings.textSize === i}
            onchange={() => change('textSize', i)}
            class="sr-only"
          />
          <span style:font-size={`${0.875 + i * 0.1875}rem`} aria-hidden="true"
            >{t('user.textSize.sample')}</span
          ><span class="sr-only">{num(scale)}</span>
        </label>
      {/each}
    </div>
  </fieldset>
  <label class="setrow cursor-pointer">
    <span class="setrow-title">{t('user.contrast')}</span>
    <input
      type="checkbox"
      role="switch"
      class="switch"
      checked={settings.contrast === 'more'}
      onchange={(e) => change('contrast', e.currentTarget.checked ? 'more' : 'normal')}
    />
  </label>
  {@render choiceRow(look[1]!)}
  {#if hasOwnDigits}
    {@render choiceRow({
      key: 'digits',
      options: ['own', 'latin'],
      label: (v) => (v === 'own' ? ownDigits : '123'),
    })}
  {/if}
{/snippet}

{#snippet practiceSettings()}
  {#each practice as c (c.key)}
    {@render choiceRow(c)}
  {/each}
  <div class="setrow">
    <div>
      <h3 class="setrow-title">{t('user.vacation')}</h3>
      <p class="setrow-help">
        {vacation
          ? t('user.vacation.on', { date: asDate(vacation.from) })
          : t('user.vacation.help')}
      </p>
    </div>
    <div>
      <button type="button" class="btn-secondary" onclick={toggleVacation}
        >{vacation ? t('user.vacation.end') : t('user.vacation.start')}</button
      >
    </div>
  </div>
{/snippet}

{#if ready}
  {#if welcoming}
    <div class="space-y-6">
      <Welcome
        start={begin}
        {brought}
        picture={profile.picture}
        profile={() => (welcoming = false)}
        planHref={href('')}
      />
      <section class="card pane" aria-labelledby="u-settings">
        <div class="pane-head">
          <h2 id="u-settings" class="section-title">{t('user.settings')}</h2>
          <p class="text-sm text-muted" aria-live="polite">{savedMessage}</p>
        </div>
        {@render appearance()}
        {@render practiceSettings()}
      </section>
    </div>
  {:else}
    <div class={['you', section ? 'has-section' : 'is-list']}>
      <nav class="you-nav" aria-label={t('user.sections')}>
        <div class="you-me">
          <Avatar picture={profile.picture} size={56} />
          <div class="min-w-0">
            <p class="truncate text-lg font-extrabold">{profile.name || t('user.noName')}</p>
            {#if profile.since}<p class="text-sm text-muted">
                {t('user.since', { date: asDate(profile.since) })}
              </p>{/if}
          </div>
        </div>
        <ul class="you-links">
          {#each SECTIONS as s (s.id)}
            <li>
              <a
                href={sectionHref(s.id)}
                aria-current={section === s.id ? 'page' : undefined}
                onclick={(e) => go(e, s.id)}
              >
                <span class="tile-icon"><Icon name={s.icon} /></span>
                <span class="min-w-0 flex-1">
                  <b>{t(s.title)}</b>
                  <span>{t(s.hint)}</span>
                </span>
                <Icon name="chevron-right" class="you-chev" />
              </a>
            </li>
          {/each}
        </ul>
        <ul class="you-links you-more">
          <li>
            <a href={href('progress/')}>
              <span class="tile-icon"><Icon name="progress" /></span>
              <span class="min-w-0 flex-1"><b>{t('user.progress')}</b></span>
              <Icon name="chevron-right" class="you-chev" />
            </a>
          </li>
          <li class="phone-only">
            <a href={href('learn/')}>
              <span class="tile-icon"><Icon name="learn" /></span>
              <span class="min-w-0 flex-1"><b>{t('nav.learn')}</b></span>
              <Icon name="chevron-right" class="you-chev" />
            </a>
          </li>
          <li class="phone-only">
            <a href={href('about/')}>
              <span class="tile-icon"><Icon name="about" /></span>
              <span class="min-w-0 flex-1"><b>{t('nav.about')}</b></span>
              <Icon name="chevron-right" class="you-chev" />
            </a>
          </li>
        </ul>
      </nav>

      {#if section}
        {@const meta = SECTIONS.find((s) => s.id === section)!}
        <section class="card pane" aria-labelledby={`u-${section}`}>
          <a class="you-back" href={sectionHref(null)} onclick={(e) => go(e, null)}>
            <Icon name="chevron-left" class="size-5" />{t('user.back')}
          </a>
          <div class="pane-head">
            <h2 id={`u-${section}`} class="section-title md:text-[1.5rem]">{t(meta.title)}</h2>
            <p class="text-sm text-muted" aria-live="polite">{savedMessage}</p>
          </div>

          {#if section === 'profile'}
            <div class="flex items-center gap-4">
              <button
                type="button"
                class="relative rounded-full"
                onclick={() => (picking = true)}
                aria-haspopup="dialog"
                aria-label={t('user.avatar.change')}
              >
                <Avatar picture={profile.picture} size={88} />
                <span
                  class="absolute -end-0.5 -bottom-0.5 grid size-8 place-items-center rounded-full bg-accent text-on-accent ring-[3px] ring-surface"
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
          {:else if section === 'appearance'}
            {@render appearance()}
          {:else if section === 'practice'}
            {@render practiceSettings()}
          {:else if section === 'sound'}
            <SoundSettings
              sound={settings.sound}
              theme={settings.soundTheme}
              onsound={(v) => change('sound', v)}
              ontheme={(v) => change('soundTheme', v)}
            />
          {:else if section === 'data'}
            <p class="text-muted">{t('user.data.lead')}</p>
            <div class="mt-5"><CloudSave onsynced={load} /></div>
            <div class="setrow">
              <div>
                <h3 class="setrow-title">{t('user.backup.save')}</h3>
                <p class="setrow-help">
                  {backedUp
                    ? t('user.backup.last', { date: dateTime.format(backedUp) })
                    : t('user.backup.never')}
                </p>
              </div>
              <div>
                <button type="button" class="btn-primary gap-2" onclick={save}
                  ><Icon name="download" class="size-5" />{t('user.backup.save')}</button
                >
              </div>
            </div>
            <div class="setrow block">
              <h3 class="setrow-title">{t('user.import')}</h3>
              <p class="setrow-help">{t('user.import.help')}</p>
              <fieldset class="mt-3">
                <legend class="sr-only">{t('user.import.mode')}</legend>
                <div class="seg max-w-md">
                  {#each ['merge', 'replace'] as const as m (m)}
                    <label>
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
              <label class="btn-secondary mt-3 cursor-pointer gap-2">
                <Icon name="upload" class="size-5" />
                {t('user.import.choose')}
                <input
                  type="file"
                  accept="application/json,.json"
                  class="sr-only"
                  onchange={restore}
                />
              </label>
              <p class="mt-2 text-[0.9375rem]" aria-live="polite">{importMessage}</p>
            </div>
            <div class="setrow">
              <div>
                <h3 class="setrow-title">{t('user.storage')}</h3>
                <p class="setrow-help">
                  {persisted ? t('user.storage.kept') : t('user.storage.maybe')}
                </p>
              </div>
              {#if !persisted}<div>
                  <button type="button" class="btn-secondary" onclick={keep}
                    >{t('user.storage.ask')}</button
                  >
                </div>{/if}
            </div>
          {:else if section === 'account'}
            <div class="setrow">
              <div>
                <h3 class="setrow-title">{t('user.signout')}</h3>
                <p class="setrow-help">{t('user.signout.help')}</p>
              </div>
              <div>
                <button type="button" class="btn-secondary gap-2" onclick={askSignOut}
                  ><Icon name="logout" class="size-5" />{t('user.signout.button')}</button
                >
              </div>
            </div>
            <div class="danger">
              <p class="text-sm font-extrabold text-danger">{t('user.danger')}</p>
              <div class="mt-3 flex flex-wrap items-center justify-between gap-4">
                <div class="min-w-0 flex-1 basis-64">
                  <h3 class="setrow-title">{t('user.delete')}</h3>
                  <p class="setrow-help">{t('user.delete.help')}</p>
                </div>
                <button type="button" class="btn-danger" onclick={() => confirmDelete?.showModal()}
                  ><Icon name="trash" class="size-5" />{t('user.delete.button')}</button
                >
              </div>
            </div>
          {/if}
        </section>
      {/if}
    </div>
  {/if}

  <dialog bind:this={confirmOut} aria-labelledby="u-out-title" class="dialog">
    <div class="dialog-body">
      <span class="dialog-icon"><Icon name="logout" /></span>
      <h2 id="u-out-title">{t('user.signout.confirm')}</h2>
      <p>
        {outWhere
          ? t('user.signout.body.cloud', { provider: outWhere })
          : t('user.signout.body.local')}
      </p>
      <p class="text-[0.9375rem]" role="status">
        {outBusy ? t('user.signout.busy') : outMessage}
      </p>
      <div class="dialog-actions">
        <button type="button" class="btn-primary" onclick={() => confirmOut?.close()}
          >{t('user.signout.keep')}</button
        >
        <button type="button" class="btn-secondary" onclick={signOut} disabled={outBusy}
          >{t('user.signout.yes')}</button
        >
      </div>
    </div>
  </dialog>

  <dialog bind:this={confirmDelete} aria-labelledby="u-delete-title" class="dialog">
    <div class="dialog-body">
      <span class="dialog-icon" data-tone="danger"><Icon name="trash" /></span>
      <h2 id="u-delete-title">{t('user.delete.confirm')}</h2>
      <p>{t('user.delete.confirm.body')}</p>
      <div class="dialog-actions">
        <button type="button" class="btn-primary" onclick={() => confirmDelete?.close()}
          >{t('user.delete.keep')}</button
        >
        <button type="button" class="btn-danger" onclick={wipe}
          ><Icon name="trash" />{t('user.delete.yes')}</button
        >
      </div>
    </div>
  </dialog>
{/if}

<style>
  .you {
    display: grid;
    gap: 1.5rem;
  }
  .you-me {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 1.25rem;
    border-radius: var(--radius-card);
    background: var(--surface);
  }
  .you-links {
    margin-top: 1rem;
    overflow: hidden;
    border-radius: var(--radius-card);
    background: var(--surface);
  }
  .you-links li + li a {
    border-top: 1px solid var(--line);
  }
  .you-links a {
    display: flex;
    align-items: center;
    gap: 1rem;
    min-height: 4rem;
    padding: 0.75rem 1rem;
    text-decoration: none;
  }
  .you-links a:hover {
    background: var(--surface-2);
  }
  .you-links b {
    display: block;
    font-weight: 800;
  }
  .you-links span span {
    display: block;
    font-size: 0.875rem;
    color: var(--muted);
  }
  .you-links .tile-icon {
    width: 2.5rem;
    height: 2.5rem;
  }
  :global(.you-chev) {
    width: 1.25rem;
    height: 1.25rem;
    color: var(--muted);
  }
  .you-back {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    min-height: 2.75rem;
    margin-bottom: 0.5rem;
    font-weight: 700;
    color: var(--accent);
    text-decoration: none;
  }
  .has-section .you-nav {
    display: none;
  }
  .is-list .pane {
    display: none;
  }
  .pane {
    padding: 1.25rem;
  }
  .pane-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.25rem 1rem;
    margin-bottom: 0.5rem;
  }
  :global(.setrow) {
    display: grid;
    gap: 0.75rem;
    padding-block: 1.25rem;
    border-top: 1px solid var(--line);
  }
  .pane-head + :global(.setrow),
  .pane-head + :global(div) + :global(.setrow) {
    border-top: 0;
  }
  :global(.setrow-title) {
    font-weight: 800;
  }
  :global(.setrow-help) {
    margin-top: 0.125rem;
    font-size: 0.9375rem;
    color: var(--muted);
  }
  label:global(.setrow) {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .danger {
    margin-top: 0.5rem;
    padding: 1.25rem;
    border-radius: 1.125rem;
    background: var(--tint-danger);
  }
  @media (min-width: 48rem) {
    .you {
      grid-template-columns: minmax(0, 1fr);
    }
    .has-section .you-nav {
      display: block;
    }
    .you-back {
      display: none;
    }
    .pane {
      padding: 2rem;
    }
    .phone-only {
      display: none;
    }
    .you-links :global(.you-chev) {
      display: none;
    }
  }
  /* Tablet: the sections as a row of pills above the open section. */
  @media (min-width: 48rem) and (max-width: 63.99rem) {
    .you-links {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin: 0;
      overflow: visible;
      background: transparent;
      border-radius: 0;
    }
    .you-links li + li a {
      border-top: 0;
    }
    .you-links a {
      min-height: 2.75rem;
      padding: 0.25rem 1rem 0.25rem 0.25rem;
      gap: 0.5rem;
      border-radius: 999px;
      background: var(--surface-2);
    }
    .you-links a span span,
    .you-links .tile-icon {
      display: none;
    }
    .you-links a {
      padding-inline: 1rem;
    }
    .you-links a[aria-current='page'] {
      background: var(--surface);
      color: var(--accent);
      box-shadow: inset 0 0 0 2px var(--accent);
    }
    .you-me,
    .you-more {
      display: none;
    }
  }
  /* Desktop: the sections in a column beside the open section, settings as label and control. */
  @media (min-width: 64rem) {
    .you {
      grid-template-columns: 18rem minmax(0, 1fr);
      gap: 2.5rem;
      align-items: start;
    }
    .you-links {
      background: transparent;
    }
    .you-links li + li a {
      border-top: 0;
    }
    .you-links a {
      border-radius: 1rem;
      padding-inline: 0.75rem;
    }
    .you-links a[aria-current='page'] {
      background: var(--surface);
      box-shadow: var(--shadow-card);
    }
    .you-links a[aria-current='page'] b {
      color: var(--accent);
    }
    .you-more {
      margin-top: 0.5rem;
      padding-top: 0.5rem;
      border-top: 1px solid var(--line);
      border-radius: 0;
    }
    .you-me {
      display: none;
    }
    .you-links {
      margin-top: 0;
    }
    :global(.setrow) {
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: center;
      column-gap: 2rem;
    }
    :global(.setrow .seg) {
      min-width: 20rem;
    }
  }
</style>
