<script lang="ts">
  import { ImageOff } from '@lucide/svelte';
  import type { Product, Lang } from './types';
  import { variant, responsive } from './galleryUtils';

  let {
    p,
    index = 0,
    full = false,
    priority = false,
    lang = 'th',
    cardColumns,
  }: {
    p: Product;
    index?: number;
    full?: boolean;
    priority?: boolean;
    lang?: Lang;
    cardColumns?: 2 | 3 | 4;
  } = $props();

  let failed = $state(false);
  const image = $derived(p.images[index]);
  const source = $derived(image?.url);

  $effect(() => {
    void p.id;
    void index;
    void source;
    failed = false;
  });

  function markReady(node: HTMLImageElement) {
    if (node.complete && node.naturalWidth) node.classList.add('is-loaded');
  }
</script>

{#if image && !failed}
  <img
    class="product-photo motion-photo"
    src={full ? variant(image.url, 1000) : image.thumb || variant(image.url, 500)}
    srcset={responsive(image.url, full ? [500, 800, 1000, 1400] : [320, 500, 768])}
    sizes={full
      ? '(max-width:720px) 92vw, 45vw'
      : cardColumns
        ? `(max-width:720px) ${Math.floor(94 / cardColumns)}vw, (max-width:900px) 45vw, (max-width:1500px) 16vw, 15vw`
        : '(max-width:720px) 48vw, (max-width:1500px) 28vw, 23vw'}
    alt={image.alt?.[lang] || p.name[lang]}
    loading={priority || full ? 'eager' : 'lazy'}
    fetchpriority={priority ? 'high' : 'auto'}
    decoding="async"
    onload={(e) => e.currentTarget.classList.add('is-loaded')}
    use:markReady
    onerror={() => (failed = true)}
  />
{:else if p.demoTile !== undefined && !failed}
  <div
    class="demo-photo"
    role="img"
    aria-label={p.name[lang]}
    style={`background-position:${(p.demoTile % 3) * 50}% ${Math.floor(p.demoTile / 3) * 50}%`}
  ></div>
{:else}
  <div class="photo-empty"><ImageOff size={34} /></div>
{/if}
