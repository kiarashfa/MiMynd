<script lang="ts">
  // One question of Rule Switch: the rule with its icon, and what stands on the card. The large
  // card of a round and the small examples on the start screen share it.
  import Icon from '../../components/Icon.svelte';
  import { DARK_INK, isColorRule, type Card, type Rule } from '../../engine/ruleswitch.ts';
  import { STROOP_COLORS, STROOP_INK } from '../../engine/stroop.ts';
  import { type MessageKey, num, useT } from '../../i18n/index.ts';
  import type { IconName } from '../../lib/icons.ts';
  import { colorAt, questionText } from './question.ts';

  interface Props {
    rule: Rule;
    card: Card;
    opposite: boolean;
    dark: boolean;
    /** The second tone, which takes turns with the first at every rule change. */
    second?: boolean;
    /** Right or wrong, for a moment after the answer. */
    mark?: 'right' | 'wrong' | undefined;
    /** A small example with this answer under it. */
    answer?: string;
  }
  let { rule, card, opposite, dark, second = false, mark, answer }: Props = $props();

  const t = useT();
  const turned = $derived(opposite && !mark);
  const ink = $derived(
    dark ? DARK_INK[card.ink ?? 0] : STROOP_INK[STROOP_COLORS[card.ink ?? 0] ?? 'black'],
  );
</script>

<div
  class={['rule-card', turned && 'turned', answer !== undefined && 'small']}
  data-tone={second ? 'memory' : undefined}
>
  <p class="opposite" aria-hidden={!turned}><Icon name="rule-switch" />{t('rs.opposite')}</p>
  <p class="question">
    <Icon name={`rule-${rule}` as IconName} /><span>{questionText(t, rule, card, dark)}</span>
  </p>
  <div class="stage">
    {#if mark}
      <span class={['noted', mark]} data-mark={mark}>
        <Icon name={mark === 'right' ? 'check' : 'close'} />
      </span>
    {:else if isColorRule(rule)}
      <span class="plate">
        <span class="word" style:color={ink}>
          {t(`color.${colorAt(card.word ?? 0, dark)}` as MessageKey)}
        </span>
      </span>
    {:else}
      <span class="number">{num(card.n ?? 0)}</span>
    {/if}
  </div>
  {#if answer !== undefined}<p class="answer">{answer}</p>{/if}
</div>

<style>
  .rule-card {
    --tone: var(--accent);
    position: relative;
    display: grid;
    width: 100%;
    height: clamp(15rem, calc(100dvh - 21rem), 27rem);
    min-height: 0;
    grid-template-rows: auto auto minmax(0, 1fr);
    gap: 0.375rem;
    padding: 0.75rem;
    border: 3px solid var(--tone);
    border-radius: var(--radius-card);
    background: var(--surface);
    box-shadow: var(--shadow-card);
    color: var(--ink);
  }
  .rule-card[data-tone='memory'] {
    --tone: var(--memory);
  }
  /* An opposite question: the card is filled and has a dashed edge, so color is not the only sign. */
  .rule-card.turned {
    --tone: var(--on-turned);
    border-color: var(--turned);
    background: var(--turned);
    color: var(--on-turned);
  }
  .rule-card.turned::before {
    position: absolute;
    border: 5px dashed var(--on-turned);
    border-radius: calc(var(--radius-card) - 0.3rem);
    content: '';
    inset: 0.2rem;
    pointer-events: none;
  }
  .opposite,
  .question {
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 0;
    font-weight: 800;
    line-height: 1.25;
    text-align: center;
  }
  /* Its line is always there, so nothing moves when a card turns. */
  .opposite {
    min-height: 1.75rem;
    gap: 0.5rem;
    font-size: 1.375rem;
    visibility: hidden;
  }
  .turned .opposite {
    visibility: visible;
  }
  .opposite :global(.icon) {
    width: 1.5rem;
    height: 1.5rem;
    stroke-width: 2.2;
  }
  .question {
    min-height: 3.75rem;
    gap: 0.625rem;
    font-size: 1.5rem;
  }
  .question span {
    text-wrap: balance;
  }
  .question :global(.icon) {
    width: 2.25rem;
    height: 2.25rem;
    flex: none;
    color: var(--tone);
  }
  .stage {
    display: grid;
    min-height: 0;
    margin: 0 0.375rem 0.375rem;
    container-type: size;
    place-items: center;
  }
  .number {
    font-size: min(84cqh, 52cqw, 11rem);
    font-variant-numeric: tabular-nums;
    font-weight: 800;
    line-height: 1;
  }
  .plate {
    display: grid;
    width: 100%;
    height: 100%;
    min-height: 0;
    border-radius: 1.25rem;
    place-items: center;
  }
  /* The inks are chosen for the plain card, so a turned card keeps a plate of it behind the word. */
  .turned .plate {
    background: var(--surface);
    box-shadow: 0 0 0 2px var(--on-turned);
  }
  .word {
    font-size: min(44cqh, 17cqw, 5rem);
    font-weight: 800;
    letter-spacing: 0.025em;
    line-height: 1.1;
    text-transform: uppercase;
  }
  .noted {
    display: grid;
    width: min(62cqh, 34cqw, 7rem);
    aspect-ratio: 1;
    border-radius: 50%;
    box-shadow: inset 0 0 0 4px var(--line);
    place-items: center;
  }
  .noted :global(.icon) {
    width: 56%;
    height: 56%;
  }
  .noted.right {
    color: var(--accent);
  }
  .noted.wrong {
    background: var(--tint-danger);
    color: var(--danger);
  }

  /* A small example on the start screen: what stands there, the question, the answer. */
  .small {
    height: auto;
    grid-template-rows: 1.125rem 2.25rem 2rem auto;
    justify-items: center;
    gap: 0.125rem;
    padding: 0.5rem;
    border: 0;
    border-radius: 0.875rem;
    background: none;
    box-shadow: none;
  }
  .small.turned::before {
    border-width: 3px;
    border-radius: 0.7rem;
  }
  .small .opposite {
    min-height: 0;
    gap: 0.25rem;
    font-size: 0.875rem;
  }
  .small .opposite :global(.icon) {
    width: 1rem;
    height: 1rem;
  }
  .small .question {
    min-height: 0;
    gap: 0.25rem;
    grid-row: 3;
    font-size: 0.8125rem;
    line-height: 1.2;
  }
  .small .question :global(.icon) {
    width: 1.25rem;
    height: 1.25rem;
  }
  .small .stage {
    width: 5.5rem;
    height: 2.25rem;
    margin: 0;
    grid-row: 2;
  }
  .small .plate {
    border-radius: 0.625rem;
  }
  .small .number {
    font-size: 1.875rem;
  }
  .small .word {
    font-size: 1.25rem;
  }
  .small .answer {
    min-width: 3.5rem;
    margin: 0;
    border-radius: 0.625rem;
    background: var(--surface-2);
    color: var(--ink);
    font-size: 0.9375rem;
    font-weight: 800;
    line-height: 1.5;
    text-align: center;
  }

  @media (orientation: landscape) and (max-height: 30rem) {
    .rule-card:not(.small) {
      height: calc(100dvh - 10.5rem);
      min-height: 11rem;
      gap: 0.125rem;
      padding: 0.375rem;
    }
    .rule-card:not(.small) .question {
      min-height: 2.25rem;
      font-size: 1.125rem;
    }
    .rule-card:not(.small) .question :global(.icon) {
      width: 1.5rem;
      height: 1.5rem;
    }
    .rule-card:not(.small) .stage {
      margin: 0 0.625rem 0.625rem;
    }
    .rule-card:not(.small) .opposite {
      min-height: 1.25rem;
      font-size: 1rem;
    }
  }
</style>
