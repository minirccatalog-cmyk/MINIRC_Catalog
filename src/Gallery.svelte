<script lang="ts">
  import {
    ArrowLeft,
    ArrowRight,
    Maximize2,
    Minimize2,
    Play,
    Pause,
    ZoomIn,
    ZoomOut,
  } from '@lucide/svelte';
  import type { Product, Lang } from './types';
  import { parseMediaUrl } from './mediaEmbed';
  import MediaEmbed from './MediaEmbed.svelte';
  import Pic from './Pic.svelte';
  import { variant } from './galleryUtils';

  const mediaLabels = {
    th: {
      prev: 'รูปก่อนหน้า',
      next: 'รูปถัดไป',
      full: 'ดูเต็มจอ',
      exit: 'ออกจากเต็มจอ',
      play: 'เล่นภาพอัตโนมัติ',
      pause: 'หยุดเล่นภาพ',
      zoom: 'ขยายภาพ',
      unzoom: 'ย่อภาพ',
      gallery: 'รูปสินค้า',
    },
    en: {
      prev: 'Previous photo',
      next: 'Next photo',
      full: 'Full screen',
      exit: 'Exit full screen',
      play: 'Auto play',
      pause: 'Pause',
      zoom: 'Zoom in',
      unzoom: 'Zoom out',
      gallery: 'Product photos',
    },
  };

  let {
    p,
    lang,
    full,
    onFullChange,
    initialIndex = 0,
    onIndexChange,
  }: {
    p: Product;
    lang: Lang;
    full: boolean;
    onFullChange: (full: boolean) => void;
    initialIndex?: number;
    onIndexChange?: (index: number) => void;
  } = $props();

  const w = $derived(mediaLabels[lang]);
  const hasVideo = $derived(Boolean(parseMediaUrl(p.videoUrl)));
  const offset = $derived(hasVideo ? 1 : 0);
  const n = $derived(Math.max(1, p.images.length + offset));

  let index = $state(0);
  $effect(() => {
    const start = Math.max(0, Math.min(n - 1, initialIndex));
    index = start;
    current = start;
  });
  let playing = $state(false);
  let videoPlaying = $state(false);
  let zoom = $state(1);
  let pan = $state({ x: 0, y: 0 });

  const isVideo = $derived(hasVideo && index === 0);
  const videoLabel = $derived(lang === 'th' ? 'วิดีโอ' : 'Video');

  let track: HTMLDivElement | undefined = $state();
  let raf = 0;
  let pointer: { id: number; x: number; y: number; ox: number; oy: number; scroll: number } | null =
    null;
  const touches = new Map<number, { x: number; y: number }>();
  let pinch: { distance: number; zoom: number } | null = null;
  let current = 0;
  let pending: { index: number; until: number } | null = null;
  let aligned = false;

  const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function resetZoom() {
    zoom = 1;
    pan = { x: 0, y: 0 };
  }
  function go(i: number, smooth = true) {
    const next = Math.max(0, Math.min(n - 1, i));
    current = next;
    index = next;
    onIndexChange?.(next);
    if (hasVideo && next === 0) playing = false;
    else videoPlaying = false;
    resetZoom();
    const el = track;
    if (el && el.clientWidth > 0) {
      pending = smooth && !reduce() ? { index: next, until: performance.now() + 900 } : null;
      el.scrollTo({
        left: next * el.clientWidth,
        behavior: smooth && !reduce() ? 'smooth' : ('instant' as ScrollBehavior),
      });
    }
  }
  function manual(i: number) {
    playing = false;
    go(i);
  }

  $effect(() => {
    const el = track;
    if (!el) return;
    const r = new ResizeObserver(() => {
      if (!el.clientWidth) return;
      el.scrollTo({ left: current * el.clientWidth, behavior: 'instant' as ScrollBehavior });
      aligned = true;
      pending = null;
    });
    r.observe(el);
    return () => {
      r.disconnect();
      cancelAnimationFrame(raf);
    };
  });

  $effect(() => {
    if (!playing || n < 2 || reduce()) return;
    const next = () => {
      if (!document.hidden) go((current + 1) % n);
    };
    const timer = window.setInterval(next, 4000);
    const visibility = () => {
      if (document.hidden) playing = false;
    };
    document.addEventListener('visibilitychange', visibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', visibility);
    };
  });

  $effect(() => {
    if (!full) {
      resetZoom();
      return;
    }
    track?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onFullChange(false);
        resetZoom();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  function onScroll() {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const el = track;
      if (aligned && el?.clientWidth) {
        const i = Math.max(0, Math.min(n - 1, Math.round(el.scrollLeft / el.clientWidth)));
        if (pending) {
          if (i === pending.index && Math.abs(el.scrollLeft - i * el.clientWidth) < 2) {
            pending = null;
          } else if (performance.now() < pending.until) return;
          else pending = null;
        }
        if (i !== current) {
          current = i;
          index = i;
          onIndexChange?.(i);
          if (hasVideo && i === 0) playing = false;
          else videoPlaying = false;
          resetZoom();
        }
      }
    });
  }

  function toggleZoom() {
    if (isVideo) return;
    playing = false;
    if (!full) onFullChange(true);
    zoom = zoom > 1 ? 1 : 2;
    pan = { x: 0, y: 0 };
  }

  function distance() {
    const [a, b] = [...touches.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section
  class={'gallery' + (full ? ' is-full' : '') + (zoom > 1 ? ' zoomed' : '')}
  aria-label={w.gallery}
  onmouseenter={() => (playing = false)}
  onfocuscapture={(e) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) playing = false;
  }}
  onkeydown={(e) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      manual(index + 1);
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      manual(index - 1);
    }
  }}
>
  <div class={'gallery-stage' + (isVideo ? ' is-video' : '')}>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      class="gallery-track"
      bind:this={track}
      tabindex="0"
      onscroll={onScroll}
      ondblclick={toggleZoom}
      onpointerdown={(e) => {
        pending = null;
        playing = false;
        const el = track;
        if (!el) return;
        if ((e.target as HTMLElement).closest('button,a,iframe')) return;
        if (full) {
          touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          if (touches.size === 2 && !isVideo) {
            pinch = { distance: distance(), zoom };
            pointer = null;
            return;
          }
          pointer = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            ox: pan.x,
            oy: pan.y,
            scroll: el.scrollLeft,
          };
        } else if (e.pointerType === 'mouse' && e.button === 0) {
          pointer = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            ox: 0,
            oy: 0,
            scroll: el.scrollLeft,
          };
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        }
      }}
      onpointermove={(e) => {
        const el = track;
        const d = pointer;
        if (full && touches.has(e.pointerId)) {
          touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (pinch && touches.size === 2) {
            const ratio = distance() / Math.max(1, pinch.distance);
            const next = Math.max(1, Math.min(4, pinch.zoom * ratio));
            zoom = next;
            if (next <= 1) pan = { x: 0, y: 0 };
            return;
          }
        }
        if (!d || d.id !== e.pointerId || !el) return;
        const dx = e.clientX - d.x;
        const dy = e.clientY - d.y;
        if (full && zoom > 1) {
          const limit = (Math.max(el.clientWidth, el.clientHeight) * (zoom - 1)) / 2;
          pan = {
            x: Math.max(-limit, Math.min(limit, d.ox + dx)),
            y: Math.max(-limit, Math.min(limit, d.oy + dy)),
          };
        } else if (!full && e.pointerType === 'mouse') {
          el.scrollLeft = d.scroll - dx;
        }
      }}
      onpointerup={(e) => {
        const d = pointer;
        touches.delete(e.pointerId);
        if (touches.size < 2) pinch = null;
        pointer = null;
        if (!d || d.id !== e.pointerId) return;
        const dx = e.clientX - d.x;
        if (zoom <= 1 && Math.abs(dx) > 45) {
          manual(Math.round(d.scroll / (track?.clientWidth || 1)) + (dx < 0 ? 1 : -1));
        } else if (!full && e.pointerType === 'mouse') {
          go(current);
        }
      }}
      onpointercancel={() => {
        pointer = null;
        touches.clear();
        pinch = null;
      }}
    >
      {#each Array.from({ length: n }, (_, i) => i) as i (hasVideo && i === 0 ? 'video' : i - offset)}
        {#if hasVideo && i === 0}
          <div class="gallery-slide gallery-video-slide" aria-hidden={i !== index}>
            {#if isVideo && videoPlaying}
              <div class="gallery-video-player">
                <MediaEmbed url={p.videoUrl!} title={p.name[lang]} {lang} expanded />
                <button
                  type="button"
                  class="gallery-video-stop"
                  onclick={() => (videoPlaying = false)}
                  aria-label={lang === 'th' ? 'หยุดวิดีโอ' : 'Stop video'}
                >
                  <Pause size={16} />{lang === 'th' ? 'หยุด' : 'Stop'}
                </button>
              </div>
            {:else}
              <div class="gallery-video-poster">
                <Pic {p} {full} {lang} priority={isVideo} />
                <span class="gallery-video-label">
                  <Play size={12} fill="currentColor" />{videoLabel}
                </span>
                <button
                  type="button"
                  class="gallery-video-play"
                  tabindex={isVideo ? 0 : -1}
                  aria-label={(lang === 'th' ? 'เล่นวิดีโอ ' : 'Play video ') + p.name[lang]}
                  onclick={() => {
                    playing = false;
                    videoPlaying = true;
                  }}
                >
                  <Play size={29} fill="currentColor" />
                </button>
              </div>
            {/if}
          </div>
        {:else}
          <div class="gallery-slide" aria-hidden={i !== index}>
            <div
              class="gallery-photo"
              style={full && i === index
                ? `transform:translate3d(${pan.x}px,${pan.y}px,0) scale(${zoom})`
                : undefined}
            >
              {#if Math.abs(i - index) <= 1}
                <Pic {p} index={i - offset} full {lang} priority={i === index} />
              {:else}
                <div class="photo-empty"></div>
              {/if}
            </div>
          </div>
        {/if}
      {/each}
    </div>

    {#if n > 1}
      <button
        type="button"
        class="gallery-arrow left"
        aria-label={w.prev}
        disabled={index === 0}
        onclick={() => manual(index - 1)}
      >
        <ArrowLeft size={21} />
      </button>
      <button
        type="button"
        class="gallery-arrow right"
        aria-label={w.next}
        disabled={index === n - 1}
        onclick={() => manual(index + 1)}
      >
        <ArrowRight size={21} />
      </button>
    {/if}

    <div class="gallery-tools">
      <span class="photo-count" aria-live="polite">{index + 1} / {n}</span>
      <div>
        {#if n > 1 && !isVideo && !reduce()}
          <button
            type="button"
            title={playing ? w.pause : w.play}
            aria-label={playing ? w.pause : w.play}
            onclick={() => (playing = !playing)}
          >
            {#if playing}<Pause size={17} />{:else}<Play size={17} />{/if}
          </button>
        {/if}
        {#if !isVideo}
          <button
            type="button"
            aria-label={zoom > 1 ? w.unzoom : w.zoom}
            onclick={toggleZoom}
          >
            {#if zoom > 1}<ZoomOut size={19} />{:else}<ZoomIn size={19} />{/if}
          </button>
        {/if}
        <button
          type="button"
          aria-label={full ? w.exit : w.full}
          onclick={() => {
            playing = false;
            onFullChange(!full);
            resetZoom();
          }}
        >
          {#if full}<Minimize2 size={19} />{:else}<Maximize2 size={19} />{/if}
        </button>
      </div>
    </div>

    {#if playing}
      {#key index}
        <div class="gallery-progress"><i></i></div>
      {/key}
    {/if}
  </div>

  {#if n > 1}
    <div class="gallery-thumbs">
      {#if hasVideo}
        <button
          type="button"
          aria-label={videoLabel}
          aria-current={isVideo ? 'true' : undefined}
          class={'gallery-video-thumb' + (isVideo ? ' current' : '')}
          onclick={() => manual(0)}
        >
          {#if p.images[0]}
            <img src={variant(p.images[0].url, 120)} alt="" loading="lazy" decoding="async" />
          {/if}
          <span><Play size={17} fill="currentColor" /></span>
        </button>
      {/if}
      {#each p.images as img, i (i)}
        <button
          type="button"
          aria-label={(lang === 'th' ? 'รูป ' : 'Photo ') + (i + 1)}
          aria-current={i + offset === index ? 'true' : undefined}
          class={i + offset === index ? 'current' : ''}
          onclick={() => manual(i + offset)}
        >
          <img src={variant(img.url, 120)} alt="" loading="lazy" decoding="async" />
        </button>
      {/each}
    </div>
  {/if}
</section>
