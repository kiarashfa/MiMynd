<script lang="ts">
  // The visitor's picture: a mark, a monogram or a photo, with the same markup and styles as the
  // header circles that the base layout paints.
  import { DEFAULT_PICTURE, type Picture } from '../data/profile.ts';
  import { markSvg } from '../lib/avatar.ts';

  interface Props {
    picture?: Picture;
    size?: number;
  }
  let { picture = DEFAULT_PICTURE, size = 64 }: Props = $props();
</script>

<span
  class="avatar"
  style:--av="{size}px"
  data-kind={picture.kind}
  data-mono={picture.kind === 'mono' ? picture.color : undefined}
  aria-hidden="true"
>
  {#if picture.kind === 'photo'}
    <img src={picture.data} alt="" width={size} height={size} />
  {:else if picture.kind === 'mono'}
    <span>{picture.letters}</span>
  {:else}
    {@html markSvg(picture.id)}
  {/if}
</span>
