<script lang="ts">
  import { ChevronsLeft, ChevronsRight, ChevronDown } from '@lucide/svelte';
  import type { Lang } from './types';
  import { parsePageInput } from './shared/pagination.js';

  let {
    page,
    totalPages,
    loading = false,
    lang,
    onChange,
  }: {
    page: number;
    totalPages: number;
    loading?: boolean;
    lang: Lang;
    onChange: (page: number) => void;
  } = $props();

  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mod = (n: number, m: number) => ((n % m) + m) % m;

  let root: HTMLElement | undefined = $state();
  let track: HTMLDivElement | undefined = $state();
  let input: HTMLInputElement | undefined = $state();
  let buttons: (HTMLButtonElement | null)[] = [];
  let step = 52;
  let frame = 0;
  let fallback: ReturnType<typeof setTimeout> | null = null;
  let lastPaint: number[] = [];
  let lastNear = -1;
  let pointer: { id: number; x: number; left: number; drag: boolean; touch: boolean } | null = null;
  let suppressClick = false;
  let jump = $state(false);
  let raw = $state('');

  const sideCopies = $derived(Math.max(2, Math.ceil(12 / Math.max(1, totalPages))));
  const center = $derived(sideCopies * totalPages);
  const count = $derived((2 * sideCopies + 1) * totalPages);
  const th = $derived(lang === 'th');
  const labels = $derived({
    first: th ? 'หน้าแรก' : 'First page',
    last: th ? 'หน้าสุดท้าย' : 'Last page',
    nav: th ? 'วงล้อเลือกหน้าสินค้า' : 'Product page wheel',
    go: th ? 'ไปหน้า' : 'Go to page',
    hint: th
      ? 'ปัดซ้ายหรือขวา แล้วแตะเลขหน้าเพื่อเปลี่ยนหน้า'
      : 'Swipe to browse, then tap a page number to change page',
  });

  const clamp = (n: number) => Math.max(1, Math.min(totalPages, n));
  const pageAt = (i: number) => mod(i, totalPages) + 1;
  const nearest = () =>
    Math.max(0, Math.min(count - 1, Math.round((track?.scrollLeft || 0) / step)));
  const clearTimer = () => {
    if (fallback !== null) {
      clearTimeout(fallback);
      fallback = null;
    }
  };

  function paint() {
    frame = 0;
    const el = track;
    if (!el) return;
    const pos = el.scrollLeft / step;
    const near = nearest();
    const radius = Math.ceil(el.clientWidth / step / 2) + 1;
    const next: number[] = [];
    for (let i = Math.max(0, near - radius); i <= Math.min(count - 1, near + radius); i++) {
      const b = buttons[i];
      if (!b) continue;
      const dist = i - pos;
      const d = Math.min(3, Math.abs(dist));
      b.style.transform = `perspective(420px) rotateY(${-dist * 8}deg) scale(${Math.max(0.74, 1 - d * 0.088)})`;
      b.style.opacity = String(Math.max(0.46, 1 - d * 0.17));
      next.push(i);
    }
    for (const i of lastPaint) {
      if (!next.includes(i)) {
        const b = buttons[i];
        if (b) {
          b.style.opacity = '0.46';
          b.style.transform = 'scale(.74)';
        }
      }
    }
    lastPaint = next;
    if (lastNear !== near) {
      const old = buttons[lastNear];
      old?.removeAttribute('data-near');
      if (old) old.tabIndex = -1;
      const current = buttons[near];
      current?.setAttribute('data-near', '');
      if (current) current.tabIndex = 0;
      lastNear = near;
    }
  }

  function alignIndex(i: number) {
    const el = track;
    if (!el) return;
    clearTimer();
    el.scrollTo({ left: i * step, behavior: 'instant' as ScrollBehavior });
    paint();
  }

  function alignPage(n: number) {
    step = buttons[0] ? parseFloat(getComputedStyle(buttons[0]).width) || 52 : 52;
    alignIndex(center + clamp(n) - 1);
  }

  function commit(n: number) {
    const target = clamp(n);
    if (loading) return;
    alignPage(target);
    if (target !== page) onChange(target);
  }

  function finish() {
    if (pointer) return;
    const el = track;
    if (!el) return;
    const i = nearest();
    const canonical = center + pageAt(i) - 1;
    clearTimer();
    if (i !== canonical || Math.abs(el.scrollLeft - i * step) > 1) alignIndex(canonical);
    else paint();
  }

  function browseIndex(i: number) {
    const el = track;
    if (!el || loading) return;
    const target = Math.max(0, Math.min(count - 1, i));
    if (reduced()) alignIndex(target);
    else el.scrollTo({ left: target * step, behavior: 'smooth' });
  }

  function scheduleFinish() {
    clearTimer();
    fallback = setTimeout(finish, 180);
  }

  $effect(() => {
    const p = page;
    void totalPages;
    queueMicrotask(() => {
      const old = buttons[lastNear];
      old?.removeAttribute('data-near');
      if (old) old.tabIndex = -1;
      lastNear = -1;
      lastPaint = [];
      alignPage(p);
    });
    raw = String(p);
    jump = false;
  });

  $effect(() => {
    const el = track;
    if (!el) return;
    let width = el.clientWidth;
    const resize = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      alignPage(pageAt(nearest()));
    });
    resize.observe(el);
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(paint);
      scheduleFinish();
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    el.addEventListener('scrollend', finish);
    return () => {
      resize.disconnect();
      el.removeEventListener('scroll', onScroll);
      el.removeEventListener('scrollend', finish);
      clearTimer();
      cancelAnimationFrame(frame);
      frame = 0;
    };
  });

  $effect(() => {
    if (!jump) return;
    input?.focus({ preventScroll: true });
    input?.select();
    const close = (e: PointerEvent) => {
      if (!root?.contains(e.target as Node)) jump = false;
    };
    document.addEventListener('pointerdown', close, true);
    return () => document.removeEventListener('pointerdown', close, true);
  });

  function down(e: PointerEvent) {
    if (loading || (e.button !== 0 && e.pointerType !== 'touch')) return;
    clearTimer();
    suppressClick = false;
    const el = e.currentTarget as HTMLDivElement;
    pointer = {
      id: e.pointerId,
      x: e.clientX,
      left: el.scrollLeft,
      drag: false,
      touch: e.pointerType === 'touch',
    };
  }
  function move(e: PointerEvent) {
    const p = pointer;
    if (!p || p.id !== e.pointerId) return;
    const el = e.currentTarget as HTMLDivElement;
    const dx = e.clientX - p.x;
    if (!p.drag && Math.abs(dx) > 6) {
      p.drag = true;
      suppressClick = true;
      if (!p.touch) {
        el.setPointerCapture(e.pointerId);
        el.dataset.dragging = 'true';
      }
    }
    if (p.drag && !p.touch) {
      e.preventDefault();
      el.scrollLeft = p.left - dx;
    }
  }
  function up(e: PointerEvent) {
    const p = pointer;
    if (!p || p.id !== e.pointerId) return;
    pointer = null;
    delete (e.currentTarget as HTMLDivElement).dataset.dragging;
    if (p.drag && !p.touch) browseIndex(nearest());
    scheduleFinish();
  }
  function cancel(e: PointerEvent) {
    const p = pointer;
    pointer = null;
    delete (e.currentTarget as HTMLDivElement).dataset.dragging;
    suppressClick = true;
    if (p?.drag && !p.touch) browseIndex(nearest());
    scheduleFinish();
  }
  function submit(e: SubmitEvent) {
    e.preventDefault();
    const n = parsePageInput(raw, totalPages);
    if (n !== null) {
      jump = false;
      commit(n);
    }
  }
</script>

{#if totalPages > 1}
  <nav class="wheel-pagination" bind:this={root} aria-label={labels.nav}>
    <div class="wheel-row">
      <button
        class="wheel-edge"
        type="button"
        disabled={page === 1 || loading}
        aria-label={labels.first}
        title={labels.first}
        onclick={() => commit(1)}
      >
        <ChevronsLeft size={20} />
      </button>
      <div class="wheel-shell">
        <div
          class="wheel-track"
          bind:this={track}
          role="group"
          aria-label={labels.hint}
          tabindex="0"
          onpointerdown={down}
          onpointermove={move}
          onpointerup={up}
          onpointercancel={cancel}
          onclickcapture={(e) => {
            if (suppressClick && e.detail !== 0) {
              e.preventDefault();
              e.stopPropagation();
              suppressClick = false;
            }
          }}
          onkeydown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) {
              e.preventDefault();
              commit(pageAt(nearest()));
              return;
            }
            const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End', 'PageUp', 'PageDown'];
            if (!keys.includes(e.key)) return;
            e.preventDefault();
            const i =
              e.key === 'Home'
                ? center
                : e.key === 'End'
                  ? center + totalPages - 1
                  : nearest() +
                    (e.key === 'ArrowRight'
                      ? 1
                      : e.key === 'ArrowLeft'
                        ? -1
                        : e.key === 'PageDown'
                          ? 5
                          : -5);
            (e.currentTarget as HTMLElement).focus({ preventScroll: true });
            browseIndex(i);
          }}
        >
          {#each Array.from({ length: count }, (_, i) => i) as i (i)}
            {@const n = (i % totalPages) + 1}
            <button
              bind:this={buttons[i]}
              type="button"
              class="wheel-number"
              tabindex={i === center + page - 1 ? 0 : -1}
              aria-label={(th ? 'หน้า ' : 'Page ') + n}
              aria-current={i === center + page - 1 ? 'page' : undefined}
              data-current={n === page ? '' : undefined}
              data-page={n}
              disabled={loading}
              onclick={() => commit(n)}
            >
              {n}
            </button>
          {/each}
        </div>
      </div>
      <button
        class="wheel-edge"
        type="button"
        disabled={page === totalPages || loading}
        aria-label={labels.last}
        title={labels.last}
        onclick={() => commit(totalPages)}
      >
        <ChevronsRight size={20} />
      </button>
    </div>
    <button
      type="button"
      class="wheel-count"
      aria-expanded={jump}
      aria-label={labels.go}
      disabled={loading}
      onclick={() => {
        raw = String(page);
        jump = !jump;
      }}
    >
      <span>{page} / {totalPages}</span>
      <ChevronDown size={13} />
    </button>
    {#if jump}
      <form
        class="wheel-jump"
        onsubmit={submit}
        onkeydown={(e) => {
          if (e.key === 'Escape') jump = false;
        }}
      >
        <input
          bind:this={input}
          inputmode="numeric"
          type="text"
          value={raw}
          aria-label={labels.go}
          oninput={(e) => (raw = e.currentTarget.value.replace(/\D/g, ''))}
        />
        <button class="primary" type="submit">{th ? 'ไป' : 'Go'}</button>
      </form>
    {/if}
  </nav>
{/if}
