<script lang="ts">
  import { ArrowUpRight, Download, MapPin } from '@lucide/svelte';
  import type { Lang } from './types';

  export type ResourceView = 'downloads' | 'combos' | 'location';

  const labels = {
    th: { downloads: 'ศูนย์ดาวน์โหลด', location: 'แผนที่ร้าน' },
    en: { downloads: 'Download center', location: 'Shop location' },
  };

  let {
    lang,
    onOpen,
    current,
  }: { lang: Lang; onOpen: (v: ResourceView) => void; current?: ResourceView } = $props();

  const w = $derived(labels[lang]);
</script>

<nav class="resource-nav" aria-label={lang === 'th' ? 'บริการและข้อมูลร้าน' : 'Shop resources'}>
  <button
    type="button"
    aria-current={current === 'downloads' ? 'page' : undefined}
    class={current === 'downloads' ? 'is-active' : ''}
    onclick={() => onOpen('downloads')}
  >
    <Download size={20} />
    <span>{w.downloads}</span>
    <ArrowUpRight class="resource-nav-arrow" size={15} />
  </button>
  <button
    type="button"
    aria-current={current === 'location' ? 'page' : undefined}
    class={current === 'location' ? 'is-active' : ''}
    onclick={() => onOpen('location')}
  >
    <MapPin size={20} />
    <span>{w.location}</span>
    <ArrowUpRight class="resource-nav-arrow" size={15} />
  </button>
</nav>
