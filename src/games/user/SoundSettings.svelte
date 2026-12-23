<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '../../components/Icon.svelte';
  import { useT } from '../../i18n/index.ts';
  import type { Moment } from '../../lib/sound/moments.ts';
  import { preview } from '../../lib/sound/play.ts';
  import { THEME_IDS, type ThemeId } from '../../lib/sound/themes/index.ts';

  interface Props {
    sound: 'on' | 'off';
    theme: ThemeId;
    onsound: (value: 'on' | 'off') => void;
    ontheme: (value: ThemeId) => void;
  }
  let { sound, theme, onsound, ontheme }: Props = $props();

  const t = useT();

  // A short taste of a theme: the start, two taps, a right answer and the end of a round.
  const SAMPLE: [number, Moment][] = [
    [0, 'go'],
    [550, 'tap'],
    [750, 'tap'],
    [950, 'right'],
    [1500, 'done'],
  ];
  let timers: ReturnType<typeof setTimeout>[] = [];
  const stop = () => {
    timers.forEach(clearTimeout);
    timers = [];
  };
  onMount(() => stop);

  function hear(id: ThemeId) {
    stop();
    for (const [at, moment] of SAMPLE) timers.push(setTimeout(() => void preview(id, moment), at));
  }
</script>

<div class="setrow">
  <div>
    <p class="setrow-title" id="sound-title">{t('sound.title')}</p>
    <p class="setrow-help">{t('sound.help')}</p>
    <p class="setrow-help">{t('sound.iphone')}</p>
  </div>
  <input
    type="checkbox"
    role="switch"
    class="switch"
    aria-labelledby="sound-title"
    checked={sound === 'on'}
    onchange={(e) => onsound(e.currentTarget.checked ? 'on' : 'off')}
  />
</div>

{#if sound === 'on'}
  <fieldset class="themes">
    <legend class="setrow-title">{t('sound.theme')}</legend>
    <ul>
      {#each THEME_IDS as id (id)}
        <li>
          <label class={['theme', theme === id && 'on']}>
            <input
              type="radio"
              name="sound-theme"
              checked={theme === id}
              onchange={() => {
                ontheme(id);
                hear(id);
              }}
            />
            <span>
              <strong>{t(`sound.theme.${id}`)}</strong>
              <small>{t(`sound.theme.${id}.about`)}</small>
            </span>
          </label>
          <button
            type="button"
            class="hear"
            aria-label={t('sound.hear', { theme: t(`sound.theme.${id}`) })}
            onclick={() => hear(id)}
          >
            <Icon name="play" />
          </button>
        </li>
      {/each}
    </ul>
  </fieldset>
{:else}
  <p class="mt-5 text-muted">{t('sound.turnOn')}</p>
{/if}

<style>
  .themes {
    margin-top: 1.25rem;
  }
  .themes ul {
    display: grid;
    gap: 0.625rem;
    margin-top: 0.75rem;
  }
  .themes li {
    display: flex;
    align-items: center;
    gap: 0.625rem;
  }
  .theme {
    display: flex;
    min-width: 0;
    flex: 1;
    align-items: center;
    gap: 0.75rem;
    padding: 0.625rem 0.875rem;
    border-radius: var(--radius-control);
    background: var(--surface-2);
    cursor: pointer;
  }
  .theme.on {
    background: var(--tint);
    box-shadow: inset 0 0 0 2px var(--accent);
  }
  .theme input {
    width: 1.25rem;
    height: 1.25rem;
    flex: none;
    accent-color: var(--accent);
  }
  .theme span {
    min-width: 0;
  }
  .theme strong {
    display: block;
    font-weight: 800;
  }
  .theme small {
    display: block;
    color: var(--muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }
  .hear {
    display: grid;
    width: 3rem;
    height: 3rem;
    flex: none;
    place-items: center;
    border-radius: 50%;
    border: 1px solid var(--line);
  }
  .hear:hover {
    background: var(--surface-2);
  }
  .hear :global(.icon) {
    width: 1.25rem;
    height: 1.25rem;
  }
</style>
