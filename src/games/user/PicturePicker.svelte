<script lang="ts">
  // The picture picker, a modal dialog: a photo cut to a circle (drag to place; slider, wheel or
  // + and - to zoom; arrow keys to move), a monogram, or one of the marks. A photo is stored as
  // one 256 px image, so the save file grows by a few KB, not by the photo.
  import { onMount, untrack } from 'svelte';
  import Avatar from '../../components/Avatar.svelte';
  import {
    initials,
    MARKS,
    MONO_COLORS,
    PICTURE_MAX,
    PICTURE_SIZE,
    savePicture,
    DEFAULT_PICTURE,
    type MonoColor,
    type Picture,
  } from '../../data/profile.ts';
  import { useT, type MessageKey } from '../../i18n/index.ts';

  interface Props {
    picture: Picture;
    name: string;
    onclose: (saved?: Picture) => void;
  }
  let { picture, name, onclose }: Props = $props();

  const t = useT();
  const initial = untrack(() => picture);
  const CROP = 220;
  const MAX_ZOOM = 4;

  type Tab = 'photo' | 'mono' | 'mark';
  let dialog: HTMLDialogElement | undefined = $state();
  let tab = $state<Tab>(
    initial.kind === 'photo' ? 'photo' : initial.kind === 'mono' ? 'mono' : 'mark',
  );
  let error = $state('');

  // Photo cropper: the image, its cover scale, zoom and offset in CSS px.
  let src = $state('');
  let img: HTMLImageElement | undefined = $state();
  let natural = $state<{ w: number; h: number } | null>(null);
  let zoom = $state(1);
  let x = $state(0);
  let y = $state(0);
  let photo = $state<string | null>(initial.kind === 'photo' ? initial.data : null);
  let bytes = $state(0);

  // Monogram and mark.
  let letters = $state(initial.kind === 'mono' ? initial.letters : initials(untrack(() => name)));
  let color = $state<MonoColor>(initial.kind === 'mono' ? initial.color : 'accent');
  let mark = $state(initial.kind === 'mark' ? initial.id : 'sprout');

  const base = $derived(natural ? Math.max(CROP / natural.w, CROP / natural.h) : 1);
  const transform = $derived(
    natural
      ? `translate(${x - (natural.w * base * zoom) / 2}px, ${y - (natural.h * base * zoom) / 2}px) scale(${base * zoom})`
      : '',
  );
  const cleanLetters = $derived(letters.trim().toUpperCase().slice(0, 2));
  const preview = $derived<Picture | null>(
    tab === 'photo'
      ? photo
        ? { kind: 'photo', data: photo }
        : null
      : tab === 'mono'
        ? cleanLetters
          ? { kind: 'mono', letters: cleanLetters, color }
          : null
        : { kind: 'mark', id: mark },
  );

  onMount(() => {
    dialog?.showModal();
    return () => {
      if (src.startsWith('blob:')) URL.revokeObjectURL(src);
    };
  });

  function clamp() {
    if (!natural) return;
    const k = base * zoom;
    const mx = Math.max(0, (natural.w * k - CROP) / 2);
    const my = Math.max(0, (natural.h * k - CROP) / 2);
    x = Math.min(mx, Math.max(-mx, x));
    y = Math.min(my, Math.max(-my, y));
  }

  function onFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      error = t('picture.error.type');
      return;
    }
    error = '';
    if (src.startsWith('blob:')) URL.revokeObjectURL(src);
    natural = null;
    photo = null;
    zoom = 1;
    x = y = 0;
    src = URL.createObjectURL(file);
  }

  function onLoad() {
    if (!img) return;
    natural = { w: img.naturalWidth, h: img.naturalHeight };
    clamp();
    schedule();
  }

  let drag: { x: number; y: number } | null = null;
  function down(e: PointerEvent) {
    if (!natural) return;
    drag = { x: e.clientX - x, y: e.clientY - y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (!drag) return;
    x = e.clientX - drag.x;
    y = e.clientY - drag.y;
    clamp();
  }
  function up() {
    if (!drag) return;
    drag = null;
    schedule();
  }
  function setZoom(z: number) {
    zoom = Math.min(MAX_ZOOM, Math.max(1, z));
    clamp();
    schedule();
  }
  function wheel(e: WheelEvent) {
    if (!natural) return;
    e.preventDefault();
    setZoom(zoom * (e.deltaY < 0 ? 1.08 : 0.93));
  }
  function key(e: KeyboardEvent) {
    if (!natural) return;
    const step = e.shiftKey ? 20 : 6;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    const m = moves[e.key];
    if (m) {
      e.preventDefault();
      x += m[0];
      y += m[1];
      clamp();
      schedule();
    } else if (e.key === '+' || e.key === '=') setZoom(zoom * 1.1);
    else if (e.key === '-') setZoom(zoom / 1.1);
  }

  /** What the circle shows, at PICTURE_SIZE, as WebP where the browser can encode it, else JPEG. */
  function render(): string | null {
    if (!img || !natural) return null;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = PICTURE_SIZE;
    const g = canvas.getContext('2d');
    if (!g) return null;
    const r = PICTURE_SIZE / CROP;
    const k = base * zoom * r;
    g.imageSmoothingQuality = 'high';
    g.drawImage(
      img,
      PICTURE_SIZE / 2 + x * r - (natural.w * k) / 2,
      PICTURE_SIZE / 2 + y * r - (natural.h * k) / 2,
      natural.w * k,
      natural.h * k,
    );
    const webp = canvas.toDataURL('image/webp', 0.82);
    return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.85);
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const data = render();
      if (!data || data.length > PICTURE_MAX) {
        error = t('picture.error.read');
        return;
      }
      photo = data;
      bytes = Math.max(1, Math.round((data.length * 3) / 4 / 1024));
    }, 120);
  }

  async function use() {
    if (!preview) return;
    await savePicture(preview);
    onclose(preview);
    dialog?.close();
  }

  async function reset() {
    await savePicture(DEFAULT_PICTURE);
    onclose(DEFAULT_PICTURE);
    dialog?.close();
  }

  const tabs: [Tab, MessageKey][] = [
    ['photo', 'picture.tab.photo'],
    ['mono', 'picture.tab.mono'],
    ['mark', 'picture.tab.mark'],
  ];
</script>

<dialog
  bind:this={dialog}
  onclose={() => onclose()}
  aria-labelledby="pp-title"
  class="m-auto flex max-h-[calc(100dvh-2rem)] w-[min(42rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-[1.5rem] bg-surface p-0 text-ink backdrop:bg-black/60"
>
  <header class="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
    <h2 id="pp-title" class="text-xl font-extrabold">{t('picture.title')}</h2>
    <button type="button" class="btn-secondary px-4" onclick={() => dialog?.close()}
      >{t('picture.close')}</button
    >
  </header>

  <div class="overflow-y-auto px-5 py-5">
    <div class="grid grid-cols-3 gap-2" role="tablist" aria-label={t('picture.kind')}>
      {#each tabs as [id, label] (id)}
        <button
          type="button"
          role="tab"
          aria-selected={tab === id}
          class={[
            'min-h-12 rounded-[0.875rem] font-bold',
            tab === id ? 'bg-tint text-accent ring-2 ring-accent' : 'bg-surface-2',
          ]}
          onclick={() => {
            tab = id;
            error = '';
          }}>{t(label)}</button
        >
      {/each}
    </div>

    <div class="mt-5 grid items-start gap-6 sm:grid-cols-[1fr_auto]">
      <div>
        {#if tab === 'photo'}
          <label
            class="flex min-h-32 cursor-pointer flex-col items-center justify-center gap-1 rounded-[1.125rem] border-2 border-dashed border-line px-4 py-5 text-center"
            ondragover={(e) => e.preventDefault()}
            ondrop={(e) => {
              e.preventDefault();
              onFile(e.dataTransfer?.files?.[0]);
            }}
          >
            <span
              >{t('picture.drop')} <b class="text-accent underline">{t('picture.choose')}</b></span
            >
            <span class="text-sm text-muted">{t('picture.private', { size: PICTURE_SIZE })}</span>
            <input
              type="file"
              accept="image/*"
              class="sr-only"
              onchange={(e) => onFile(e.currentTarget.files?.[0])}
            />
          </label>
        {:else if tab === 'mono'}
          <label for="pp-letters" class="mb-2 block text-sm font-bold text-muted"
            >{t('picture.letters')}</label
          >
          <input
            id="pp-letters"
            bind:value={letters}
            maxlength="2"
            autocomplete="off"
            spellcheck="false"
            class="min-h-12 w-28 rounded-[1.125rem] border border-line bg-surface px-4 text-center text-2xl font-extrabold uppercase"
          />
          <p id="pp-color" class="mt-5 mb-2 text-sm font-bold text-muted">{t('picture.color')}</p>
          <div class="flex gap-3" role="radiogroup" aria-labelledby="pp-color">
            {#each MONO_COLORS as c (c)}
              <button
                type="button"
                role="radio"
                aria-checked={color === c}
                aria-label={t(`picture.color.${c}` as MessageKey)}
                class={['rounded-full p-1', color === c && 'ring-2 ring-accent']}
                onclick={() => (color = c)}
              >
                <Avatar
                  picture={{ kind: 'mono', letters: cleanLetters || 'A', color: c }}
                  size={44}
                />
              </button>
            {/each}
          </div>
        {:else}
          <div class="grid grid-cols-4 gap-2" role="radiogroup" aria-label={t('picture.tab.mark')}>
            {#each MARKS as id (id)}
              <button
                type="button"
                role="radio"
                aria-checked={mark === id}
                aria-label={t(`user.avatar.${id}` as MessageKey)}
                class={[
                  'grid place-items-center rounded-[0.875rem] py-2',
                  mark === id ? 'bg-tint ring-2 ring-accent' : 'bg-surface-2',
                ]}
                onclick={() => (mark = id)}
              >
                <Avatar picture={{ kind: 'mark', id }} size={44} />
              </button>
            {/each}
          </div>
        {/if}
        {#if error}<p class="mt-3 font-bold text-memory" role="alert">{error}</p>{/if}
      </div>

      <div class="flex flex-col items-center gap-3">
        {#if tab === 'photo' && src}
          <div
            class="crop relative overflow-hidden rounded-full bg-surface-2 outline-none focus-visible:ring-4 focus-visible:ring-accent"
            style:--d="{CROP}px"
            role="slider"
            tabindex="0"
            aria-label={t('picture.crop')}
            aria-valuemin={1}
            aria-valuemax={MAX_ZOOM}
            aria-valuenow={Math.round(zoom * 100) / 100}
            onpointerdown={down}
            onpointermove={move}
            onpointerup={up}
            onpointercancel={up}
            onwheel={wheel}
            onkeydown={key}
          >
            {#key src}
              <img
                bind:this={img}
                {src}
                alt=""
                style:transform
                onload={onLoad}
                onerror={() => (error = t('picture.error.read'))}
                draggable="false"
              />
            {/key}
          </div>
          <label class="flex w-full items-center gap-2">
            <span aria-hidden="true">−</span>
            <input
              type="range"
              min="1"
              max={MAX_ZOOM}
              step="0.01"
              value={zoom}
              oninput={(e) => setZoom(Number(e.currentTarget.value))}
              aria-label={t('picture.zoom')}
              disabled={!natural}
              class="flex-1 accent-[var(--accent)]"
            />
            <span aria-hidden="true">+</span>
          </label>
        {:else if preview}
          <Avatar picture={preview} size={CROP * 0.6} />
        {/if}
        {#if preview}
          <div class="flex items-center gap-3">
            <Avatar picture={preview} size={40} />
            <Avatar picture={preview} size={28} />
            {#if tab === 'photo' && bytes}<span class="text-sm text-muted">{bytes} KB</span>{/if}
          </div>
        {/if}
      </div>
    </div>
  </div>

  <footer class="flex flex-wrap items-center justify-end gap-3 border-t border-line px-5 py-4">
    <span class="me-auto text-sm text-muted">{t('picture.kept')}</span>
    {#if initial.kind !== 'mark' || initial.id !== 'sprout'}
      <button type="button" class="btn-secondary" onclick={reset}>{t('picture.remove')}</button>
    {/if}
    <button type="button" class="btn-primary" disabled={!preview} onclick={use}
      >{t('picture.use')}</button
    >
  </footer>
</dialog>

<style>
  .crop {
    width: var(--d);
    height: var(--d);
    touch-action: none;
    cursor: grab;
  }
  .crop img {
    position: absolute;
    top: 50%;
    left: 50%;
    max-width: none;
    transform-origin: 0 0;
    user-select: none;
  }
  button:disabled {
    opacity: 0.5;
  }
</style>
