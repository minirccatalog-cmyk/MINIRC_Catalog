<script lang="ts">
  import { Check, ChevronDown } from '@lucide/svelte';

  type Option = { value: string; label: string };
  let {
    label,
    value,
    options,
    onChange,
    inline = false,
    disabled = false,
  }: {
    label: string;
    value: string;
    options: Option[];
    onChange: (value: string) => void;
    inline?: boolean;
    disabled?: boolean;
  } = $props();

  const uid = 'as-' + Math.random().toString(36).slice(2, 9);
  let root: HTMLDivElement | undefined = $state();
  let trigger: HTMLButtonElement | undefined = $state();
  let list: HTMLDivElement | undefined = $state();
  let open = $state(false);
  let active = $state(0);
  let searchText = '';
  let searchTime = 0;

  const selected = $derived(options.findIndex((o) => o.value === value));
  const current = $derived(options[selected]);

  function show() {
    if (disabled || !options.length) return;
    trigger?.focus({ preventScroll: true });
    active = Math.max(0, selected);
    open = true;
  }
  function close() {
    open = false;
  }
  function choose(index: number) {
    const option = options[index];
    if (!option) return;
    onChange(option.value);
    close();
    trigger?.focus({ preventScroll: true });
  }

  $effect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!root?.contains(event.target as Node)) open = false;
    };
    const scroll = (event: Event) => {
      if (!inline && !root?.contains(event.target as Node)) open = false;
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside, true);
    window.addEventListener('wheel', scroll, { passive: true, capture: true });
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside, true);
      window.removeEventListener('wheel', scroll, true);
    };
  });

  $effect(() => {
    if (!open || !list) return;
    const option = list.children[active] as HTMLElement | undefined;
    if (!option) return;
    const y = option.offsetTop;
    const bottom = y + option.offsetHeight;
    if (y < list.scrollTop) list.scrollTop = y;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
  });

  function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }
    if (e.key === 'Tab') {
      close();
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      if (!open) {
        show();
        return;
      }
      active =
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? options.length - 1
            : Math.min(options.length - 1, Math.max(0, active + (e.key === 'ArrowDown' ? 1 : -1)));
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (open) choose(active);
      else show();
      return;
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const now = Date.now();
      const prefix = (now - searchTime < 700 ? searchText : '') + e.key.toLocaleLowerCase();
      searchText = prefix;
      searchTime = now;
      const i = options.findIndex((o) => o.label.toLocaleLowerCase().startsWith(prefix));
      if (i >= 0) {
        e.preventDefault();
        if (!open) open = true;
        active = i;
      }
    }
  }
</script>

<div
  class={'app-select' + (inline ? ' app-select-inline' : '') + (open ? ' is-open' : '')}
  bind:this={root}
>
  <button
    bind:this={trigger}
    class="app-select-trigger"
    type="button"
    role="combobox"
    aria-label={label}
    aria-expanded={open}
    aria-haspopup="listbox"
    aria-controls={open ? uid : undefined}
    aria-activedescendant={open ? uid + '-' + active : undefined}
    {disabled}
    onclick={() => (open ? close() : show())}
    onkeydown={onKey}
  >
    <span class="app-select-value">{current?.label || label}</span>
    <ChevronDown size={16} aria-hidden="true" />
  </button>
  {#if open}
    <div class="app-select-list" role="listbox" aria-label={label} id={uid} bind:this={list}>
      {#each options as option, i (option.value)}
        <div
          id={uid + '-' + i}
          role="option"
          tabindex="-1"
          aria-selected={option.value === value}
          class={'app-select-option' +
            (active === i ? ' is-active' : '') +
            (option.value === value ? ' is-selected' : '')}
          onclick={() => choose(i)}
          onkeydown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') choose(i);
          }}
          onmouseenter={() => (active = i)}
        >
          <span>{option.label}</span>
          {#if option.value === value}
            <Check size={16} aria-hidden="true" />
          {/if}
        </div>
      {/each}
    </div>
  {/if}
</div>
