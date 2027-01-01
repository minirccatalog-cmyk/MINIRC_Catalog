<script lang="ts">
  import { Play } from '@lucide/svelte';
  import type { Product, Lang } from './types';
  import { parseMediaUrl } from './mediaEmbed';

  let { p, lang }: { p: Product; lang: Lang } = $props();
</script>

{#if parseMediaUrl(p.videoUrl)}
  <span class="product-video-tag">
    <Play size={12} fill="currentColor" aria-hidden="true" />
    {lang === 'th' ? 'วิดีโอ' : 'VIDEO'}
  </span>
{/if}
