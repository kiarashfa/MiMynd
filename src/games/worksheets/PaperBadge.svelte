<script lang="ts">
  // The number of a problem on paper. Size and gap come from the sheet: --badge, --badge-type,
  // --badge-gap.
  import { num } from '../../i18n/index.ts';
  let { n }: { n: number } = $props();
</script>

<span class="badge"><b>{num(n)}</b></span>

<style>
  /* The number of a problem is a label, so it cannot be read as part of the problem. The dark
     shape is a thick border: browsers print that even when backgrounds are switched off. */
  .badge {
    position: relative;
    display: flex;
    width: var(--badge);
    height: calc(var(--badge) * 0.82);
    flex: none;
    align-items: center;
    justify-content: center;
    color: #fff;
    font-size: var(--badge-type);
    font-weight: 800;
    line-height: 1;
    margin-inline-end: var(--badge-gap);
    print-color-adjust: exact;
  }
  .badge::before {
    position: absolute;
    border-top: calc(var(--badge) * 0.82) solid #262626;
    border-radius: calc(var(--badge) * 0.22);
    content: '';
    inset: 0 0 auto;
  }
  .badge b {
    position: relative;
    font-weight: inherit;
  }
</style>
