<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from '../../components/Icon.svelte';
  import type { ReviewGroup } from './review.ts';

  interface Props {
    title: string;
    groups: ReviewGroup[];
    /** The face, photo or picture of an item. Without one the list is compact, two to a row. */
    media?: Snippet<[string]>;
  }
  let { title, groups, media }: Props = $props();
</script>

<!-- What was what, so it sticks. Every outcome has a shape and a word, never color alone. -->
<section class="ex-review card" aria-label={title}>
  <h2>{title}</h2>
  {#each groups as group, g (g)}
    {#if group.items.length}
      {#if group.label}<h3 class="label">{group.label}</h3>{/if}
      <ul class={[media ? 'rows' : 'compact']}>
        {#each group.items as item (item.id)}
          <li data-state={item.state}>
            {#if media}{@render media(item.id)}{/if}
            <div>
              <p class="name">
                {#if !media}<span class="mark" aria-hidden="true"
                    ><Icon name={item.state === 'right' ? 'check' : 'close'} /></span
                  >{/if}{item.name}
              </p>
              {#if item.note}
                <p class="note">
                  <span class="mark" aria-hidden="true"
                    ><Icon name={item.state === 'right' ? 'check' : 'close'} /></span
                  >{item.note}
                </p>
              {/if}
            </div>
          </li>
        {/each}
      </ul>
    {/if}
  {/each}
</section>
