<script lang="ts">
  import { X, ChevronRight } from '@lucide/svelte';
  import type { BoardPost, Lang } from './types';
  import type { SeasonalPreset } from './seasonal';

  let {
    preset,
    text,
    post,
    lang,
    isPreview = false,
    onOpenPost,
  }: {
    preset: SeasonalPreset | null;
    text: string;
    post: BoardPost | null;
    lang: Lang;
    isPreview?: boolean;
    onOpenPost: (p: BoardPost) => void;
  } = $props();

  let dismissed = $state(false);
</script>

{#if !dismissed && text}
  <div
    class={'seasonal-strip' + (preset ? ` is-${preset.id}` : ' is-default')}
    role="region"
    aria-label={lang === 'th' ? 'ประกาศร้าน' : 'Shop notice'}
  >
    <div class="seasonal-strip-inner">
      {#if post}
        <button type="button" class="seasonal-strip-msg" onclick={() => onOpenPost(post)}>
          {#if preset?.emoji}<span class="seasonal-emoji" aria-hidden="true">{preset.emoji}</span>{/if}
          {#if isPreview}<span class="seasonal-preview-badge">PREVIEW</span>{/if}
          <span class="seasonal-text">{text}</span>
          <ChevronRight size={14} class="seasonal-arrow" aria-hidden="true" />
        </button>
      {:else}
        <div class="seasonal-strip-msg is-static">
          {#if preset?.emoji}<span class="seasonal-emoji" aria-hidden="true">{preset.emoji}</span>{/if}
          {#if isPreview}<span class="seasonal-preview-badge">PREVIEW</span>{/if}
          <span class="seasonal-text">{text}</span>
        </div>
      {/if}
      <button
        type="button"
        class="seasonal-close"
        onclick={() => (dismissed = true)}
        aria-label={lang === 'th' ? 'ปิดแถบประกาศ' : 'Dismiss notice'}
      >
        <X size={14} />
      </button>
    </div>
  </div>
{/if}
