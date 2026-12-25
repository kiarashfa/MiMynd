<script lang="ts">
  // Read Aloud on paper: one passage, set like a page of a book.
  import { readingType } from '../../engine/paper.ts';
  import type { Book, Passage } from '../../engine/reading.ts';
  import { useT } from '../../i18n/index.ts';

  let { passage, book, large }: { passage: Passage; book: Book; large: boolean } = $props();
  const t = useT();
</script>

<div class={['reading', large && 'large']} data-passage={passage.id}>
  <div class="column">
    <h2>{passage.title ?? book.title}</h2>
    <p class="by">
      {#if passage.title}{book.title}{t('app.dot')}{/if}{book.translator
        ? t('read.by.translated', { author: book.author, translator: book.translator })
        : book.author}
    </p>
    <div class="text" style:font-size="{readingType(passage.text, large)}pt">
      {#each passage.text.split('\n\n') as paragraph, i (i)}<p>{paragraph}</p>{/each}
    </div>
  </div>
  <p class="note">{t('paper.read.how')}</p>
</div>

<style>
  /* The chapter starts a little down the page when the passage is short, as in a book. */
  .reading {
    display: flex;
    min-height: 0;
    flex: 1;
    flex-direction: column;
  }
  .reading::before {
    flex: 1;
    content: '';
  }
  .column {
    width: 144mm;
    margin-inline: auto;
  }
  h2 {
    margin: 0;
    font-size: 16pt;
    font-weight: 900;
    line-height: 1.25;
  }
  p {
    margin: 0;
  }
  .by {
    padding-bottom: 2.5mm;
    border-bottom: 0.5pt solid #999;
    margin: 1.2mm 0 4mm;
    color: #222;
    font-size: 10pt;
    font-weight: 600;
    line-height: 1.4;
  }
  .text {
    font-weight: 500;
    line-height: 1.6;
  }
  .text p + p {
    text-indent: 1.4em;
  }
  .note {
    display: flex;
    flex: 3.2;
    align-items: flex-end;
    color: #222;
    font-size: 10pt;
    font-weight: 600;
    line-height: 1.4;
  }
  .large .column {
    width: 176mm;
  }
  .large h2 {
    font-size: 21pt;
  }
  .large .by,
  .large .note {
    font-size: 13pt;
  }
  .large .text {
    line-height: 1.45;
  }
</style>
