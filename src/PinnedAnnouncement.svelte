<script lang="ts">
  import { ChevronLeft, ChevronRight, Pin, Pause, Play, X } from '@lucide/svelte';
  import type { BoardPost, Lang } from './types';

  let {
    posts,
    lang,
    onClose,
    onRead,
  }: {
    posts: BoardPost[];
    lang: Lang;
    onClose: () => void;
    onRead: (post: BoardPost) => void;
  } = $props();

  let ref: HTMLDialogElement | undefined = $state();
  let index = $state(0);
  let paused = $state(false);
  let last = Date.now();
  let held = false;
  let start: { x: number; y: number; id: number } | null = null;

  const count = $derived(posts.length);
  const post = $derived(posts[index % Math.max(1, count)]);
  const th = $derived(lang === 'th');

  const activity = () => {
    last = Date.now();
  };
  const step = (delta: number) => {
    activity();
    index = (index + delta + count) % count;
  };

  $effect(() => {
    const d = ref;
    if (!d) return;
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (!d.open) d.showModal();
    return () => {
      if (d.open) d.close();
      document.body.style.overflow = old;
    };
  });

  $effect(() => {
    if (count < 2 || paused) return;
    let timer = 0;
    const tick = () => {
      if (document.hidden || held) {
        last = Date.now();
        timer = window.setTimeout(tick, 500);
        return;
      }
      const remaining = 2000 - (Date.now() - last);
      if (remaining <= 0) {
        last = Date.now();
        index = (index + 1) % count;
      }
      timer = window.setTimeout(tick, remaining <= 0 ? 2000 : Math.max(50, remaining));
    };
    activity();
    timer = window.setTimeout(tick, 2000);
    return () => clearTimeout(timer);
  });
</script>

{#if post}
  <dialog
    bind:this={ref}
    class="pinned-announcement"
    aria-label={th ? 'ประกาศปักหมุด' : 'Pinned announcements'}
    oncancel={(e) => {
      e.preventDefault();
      onClose();
    }}
    onclick={(e) => {
      if (e.target === ref) onClose();
    }}
    onpointermove={activity}
    onwheel={activity}
    onkeydown={(e) => {
      activity();
      if (count > 1 && e.key === 'ArrowLeft') {
        e.preventDefault();
        step(-1);
      }
      if (count > 1 && e.key === 'ArrowRight') {
        e.preventDefault();
        step(1);
      }
    }}
  >
    <div class="pinned-header">
      <span>
        <Pin size={17} />
        {th ? 'ประกาศปักหมุด' : 'Pinned announcements'}
      </span>
      <button
        type="button"
        class="pinned-icon"
        aria-label={th ? 'ปิดประกาศ' : 'Close announcements'}
        onclick={onClose}
      >
        <X size={22} />
      </button>
    </div>
    <div
      class="pinned-slide-area"
      onpointerdown={(e) => {
        held = true;
        activity();
        if ((e.target as HTMLElement).closest('button,a')) return;
        start = { x: e.clientX, y: e.clientY, id: e.pointerId };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }}
      onpointerup={(e) => {
        held = false;
        activity();
        const s = start;
        start = null;
        if (
          s?.id === e.pointerId &&
          Math.abs(e.clientX - s.x) > 45 &&
          Math.abs(e.clientX - s.x) > Math.abs(e.clientY - s.y)
        ) {
          step(e.clientX < s.x ? 1 : -1);
        }
      }}
      onpointercancel={() => {
        held = false;
        start = null;
        activity();
      }}
      onlostpointercapture={() => {
        held = false;
        start = null;
        activity();
      }}
    >
      {#key post.id}
        <article class="pinned-slide">
          {#if post.imageThumb || post.imageUrl}
            <img
              class="pinned-image"
              src={post.imageUrl || post.imageThumb}
              alt={post.title[lang]}
              decoding="async"
              draggable="false"
            />
          {/if}
          <div class="pinned-copy">
            <h2>{post.title[lang]}</h2>
            {#if post.body[lang]}
              <p>{post.body[lang]}</p>
            {/if}
          </div>
        </article>
      {/key}
    </div>
    {#if count > 1}
      <div class="pinned-navigation">
        <button
          type="button"
          class="pinned-icon"
          aria-label={th ? 'ประกาศก่อนหน้า' : 'Previous announcement'}
          onclick={() => step(-1)}
        >
          <ChevronLeft size={23} />
        </button>
        <div class="pinned-dots">
          {#each posts as p, i (p.id)}
            <button
              type="button"
              aria-label={(th ? 'ประกาศ ' : 'Announcement ') + (i + 1)}
              aria-current={i === index % count ? 'true' : undefined}
              onclick={() => {
                activity();
                index = i;
              }}
            ></button>
          {/each}
        </div>
        <span class="pinned-count">{(index % count) + 1}/{count}</span>
        <button
          type="button"
          class="pinned-icon"
          aria-label={th ? 'ประกาศถัดไป' : 'Next announcement'}
          onclick={() => step(1)}
        >
          <ChevronRight size={23} />
        </button>
        <button
          type="button"
          class="pinned-icon"
          aria-label={paused
            ? th
              ? 'เล่นอัตโนมัติ'
              : 'Resume autoplay'
            : th
              ? 'หยุดเลื่อนอัตโนมัติ'
              : 'Pause autoplay'}
          onclick={() => {
            activity();
            paused = !paused;
          }}
        >
          {#if paused}<Play size={17} />{:else}<Pause size={17} />{/if}
        </button>
      </div>
    {/if}
    <div class="pinned-actions">
      <button type="button" class="primary" onclick={() => onRead(post)}>
        {th ? 'อ่านรายละเอียด' : 'Read details'}
      </button>
    </div>
  </dialog>
{/if}
