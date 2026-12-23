<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '../../components/Icon.svelte';
  import { useT } from '../../i18n/index.ts';
  import { addWords } from '../../engine/recall.ts';

  interface Props {
    id: string;
    /** What is typed and not yet added. */
    entry: string;
    entries: string[];
    /** A word was added. */
    onadd?: () => void;
    /** The text field, for moving focus to it. */
    input?: HTMLInputElement | undefined;
  }
  let {
    id,
    entry = $bindable(),
    entries = $bindable(),
    input = $bindable(),
    onadd,
  }: Props = $props();

  const t = useT();
  onMount(() => input?.focus());

  function add(event: SubmitEvent) {
    event.preventDefault();
    const before = entries.length;
    entries = addWords(entries, entry);
    entry = '';
    if (entries.length > before) onadd?.();
  }

  function remove(word: string) {
    entries = entries.filter((e) => e !== word);
    input?.focus();
  }
</script>

<form class="ex-entry" onsubmit={add}>
  <label for={id} class="sr-only">{t('check.recall.word')}</label>
  <input
    {id}
    bind:this={input}
    bind:value={entry}
    autocomplete="off"
    autocapitalize="off"
    autocorrect="off"
    enterkeyhint="next"
    maxlength="200"
    spellcheck="false"
    class="ex-input"
  />
  <!-- Keeping focus in the field keeps a phone's keyboard open. -->
  <button type="submit" class="btn-primary" onpointerdown={(e) => e.preventDefault()}
    >{t('words.add')}</button
  >
</form>
{#if entries.length}
  <ul class="ex-wordlist">
    {#each entries as word (word)}
      <li>
        <button type="button" onclick={() => remove(word)}>
          <span class="sr-only">{t('words.remove')} </span>{word}<Icon name="close" />
        </button>
      </li>
    {/each}
  </ul>
{/if}
