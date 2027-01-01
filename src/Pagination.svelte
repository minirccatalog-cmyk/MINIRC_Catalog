<script lang="ts">
  import {
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
  } from '@lucide/svelte';
  import type { Lang } from './types';
  import { getPaginationItems, parsePageInput } from './shared/pagination.js';

  let {
    page,
    totalPages,
    totalItems,
    loading = false,
    lang,
    onChange,
  }: {
    page: number;
    totalPages: number;
    totalItems: number;
    loading?: boolean;
    lang: Lang;
    onChange: (nextPage: number) => void;
  } = $props();

  let jumpValue = $state('');
  let mobileOpen = $state(false);
  let mobileWrap: HTMLDivElement | undefined = $state();
  let mobileInput: HTMLInputElement | undefined = $state();

  $effect(() => {
    jumpValue = String(page);
    void totalPages;
    mobileOpen = false;
  });

  $effect(() => {
    if (!mobileOpen) return;
    mobileInput?.focus();
    mobileInput?.select();
    const onDoc = (e: MouseEvent) => {
      if (mobileWrap && !mobileWrap.contains(e.target as Node)) mobileOpen = false;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') mobileOpen = false;
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  });

  const items = $derived(getPaginationItems(page, totalPages));
  const labels = $derived(
    lang === 'th'
      ? {
          nav: 'การแบ่งหน้าสินค้า',
          first: 'หน้าแรก',
          prev: 'ก่อนหน้า',
          next: 'ถัดไป',
          last: 'หน้าสุดท้าย',
          goTo: 'ไปหน้า',
          go: 'ไป',
          page: 'หน้า',
          items: 'รายการ',
        }
      : {
          nav: 'Product pagination',
          first: 'First page',
          prev: 'Previous page',
          next: 'Next page',
          last: 'Last page',
          goTo: 'Go to',
          go: 'Go',
          page: 'Page',
          items: 'items',
        }
  );

  function go(target: number) {
    const clamped = Math.max(1, Math.min(totalPages, Math.floor(target)));
    if (clamped !== page && !loading) onChange(clamped);
    mobileOpen = false;
  }

  function handleJump(e: SubmitEvent) {
    e.preventDefault();
    const parsed = parsePageInput(jumpValue, totalPages);
    if (parsed !== null) go(parsed);
  }
</script>

{#if totalPages > 1}
  <nav class="hybrid-pagination" aria-label={labels.nav} data-loading={loading || undefined}>
    <div class="hp-desktop">
      <span class="hp-summary">
        {labels.page} <strong>{page}</strong> / {totalPages} · {totalItems.toLocaleString()} {labels.items}
      </span>
      <div class="hp-controls">
        <button
          type="button"
          class="hp-btn hp-icon"
          disabled={page <= 1 || loading}
          onclick={() => go(1)}
          aria-label={labels.first}
          title={labels.first}
        >
          <ChevronsLeft size={16} />
        </button>
        <button
          type="button"
          class="hp-btn hp-prevnext"
          disabled={page <= 1 || loading}
          onclick={() => go(page - 1)}
          aria-label={labels.prev}
        >
          <ChevronLeft size={16} />
          <span>{labels.prev}</span>
        </button>

        <div class="hp-numbers">
          {#each items as item, idx (item === '...' ? 'e-' + idx : item)}
            {#if item === '...'}
              <span class="hp-ellipsis" aria-hidden="true">…</span>
            {:else}
              <button
                type="button"
                class={'hp-btn hp-num' + (item === page ? ' is-current' : '')}
                aria-current={item === page ? 'page' : undefined}
                disabled={loading}
                onclick={() => go(item as number)}
              >
                {item}
              </button>
            {/if}
          {/each}
        </div>

        <button
          type="button"
          class="hp-btn hp-prevnext"
          disabled={page >= totalPages || loading}
          onclick={() => go(page + 1)}
          aria-label={labels.next}
        >
          <span>{labels.next}</span>
          <ChevronRight size={16} />
        </button>
        <button
          type="button"
          class="hp-btn hp-icon"
          disabled={page >= totalPages || loading}
          onclick={() => go(totalPages)}
          aria-label={labels.last}
          title={labels.last}
        >
          <ChevronsRight size={16} />
        </button>
      </div>

      <form class="hp-jump" onsubmit={handleJump}>
        <label>
          <span>{labels.goTo}</span>
          <input
            type="text"
            inputmode="numeric"
            pattern="[0-9]*"
            value={jumpValue}
            oninput={(e) => (jumpValue = e.currentTarget.value.replace(/\D+/g, ''))}
            aria-label={labels.goTo}
            disabled={loading}
          />
        </label>
        <button type="submit" class="hp-btn hp-go" disabled={loading}>
          {labels.go}
        </button>
      </form>
    </div>

    <div class="hp-mobile" bind:this={mobileWrap}>
      <div class="hp-seg" role="group" aria-label={labels.nav}>
        <button
          type="button"
          disabled={page <= 1 || loading}
          onclick={() => go(1)}
          aria-label={labels.first}
        >
          <ChevronsLeft size={17} />
        </button>
        <button
          type="button"
          disabled={page <= 1 || loading}
          onclick={() => go(page - 1)}
          aria-label={labels.prev}
        >
          <ChevronLeft size={18} />
        </button>
        <button
          type="button"
          class={'hp-seg-mid' + (mobileOpen ? ' is-open' : '')}
          disabled={loading}
          aria-expanded={mobileOpen}
          onclick={() => (mobileOpen = !mobileOpen)}
        >
          <strong>{page}/{totalPages}</strong>
          <ChevronDown size={14} />
        </button>
        <button
          type="button"
          disabled={page >= totalPages || loading}
          onclick={() => go(page + 1)}
          aria-label={labels.next}
        >
          <ChevronRight size={18} />
        </button>
        <button
          type="button"
          disabled={page >= totalPages || loading}
          onclick={() => go(totalPages)}
          aria-label={labels.last}
        >
          <ChevronsRight size={17} />
        </button>
      </div>

      {#if mobileOpen}
        <form class="hp-mobile-pop" onsubmit={handleJump}>
          <span>{labels.goTo} (1–{totalPages})</span>
          <div class="hp-mobile-pop-row">
            <input
              bind:this={mobileInput}
              type="text"
              inputmode="numeric"
              pattern="[0-9]*"
              value={jumpValue}
              oninput={(e) => (jumpValue = e.currentTarget.value.replace(/\D+/g, ''))}
              aria-label={labels.goTo}
            />
            <button type="submit" class="hp-go-primary">{labels.go}</button>
          </div>
        </form>
      {/if}
    </div>
  </nav>
{/if}
