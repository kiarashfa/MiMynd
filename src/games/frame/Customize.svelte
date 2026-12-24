<script lang="ts">
  import Icon from '../../components/Icon.svelte';
  import { useT } from '../../i18n/index.ts';
  import type { Custom } from './custom.svelte.ts';

  let { custom }: { custom: Custom } = $props();

  const t = useT();
  const id = $props.id();
  let dialog: HTMLDialogElement | undefined = $state();

  const picked = (value: string | number, current: string | number | string[]) =>
    Array.isArray(current) ? current.includes(String(value)) : current === value;

  // Long words need wider tiles, and four of those sit two by two.
  const tile = (choices: { label: string }[]) =>
    choices.some((c) => c.label.length > 12)
      ? '9rem'
      : !choices.some((c) => c.label.length > 5)
        ? '3.5rem'
        : choices.length === 4
          ? '7rem'
          : '6rem';
</script>

<button type="button" class="ex-customize" onclick={() => dialog?.showModal()}>
  <Icon name="sliders" />
  <span>{t('custom.title')}</span>
  <span class={['ex-customize-state', custom.changed && 'changed']}>
    {t(custom.changed ? 'custom.changed' : 'custom.automatic')}
  </span>
  <Icon name="chevron-right" />
</button>

<dialog bind:this={dialog} class="dialog ex-sheet" aria-labelledby="{id}-title">
  <div class="ex-sheet-body">
    <h2 id="{id}-title">{t('custom.title')}</h2>
    <p class="ex-small">{t('custom.lead')}</p>
    {#each custom.options as option (option.key)}
      <fieldset>
        <legend class="label">{option.label}</legend>
        <div class="ex-options" style:--tile={tile(option.choices)}>
          {#each option.choices as choice (choice.value)}
            {@const on = picked(choice.value, custom.current(option))}
            {@const no = option.blocked?.includes(choice.value)}
            <label class={['ex-option', on && 'on']}>
              <input
                type={option.many ? 'checkbox' : 'radio'}
                name="{id}-{option.key}"
                class="sr-only"
                checked={on}
                disabled={no}
                onclick={(e) => {
                  e.preventDefault();
                  custom.pick(option, choice.value);
                }}
              />
              <span
                >{#if on}<Icon name="check" />{/if}{choice.label}</span
              >
            </label>
          {/each}
        </div>
        {#if option.note}<p class="ex-small">{option.note}</p>{/if}
      </fieldset>
    {/each}
    <div class="dialog-actions">
      <button type="button" class="btn-primary" onclick={() => dialog?.close()}
        >{t('custom.done')}</button
      >
      <button type="button" class="ex-quiet" onclick={custom.reset} disabled={!custom.changed}
        >{t('custom.reset')}</button
      >
    </div>
  </div>
</dialog>
