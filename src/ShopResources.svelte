<script lang="ts">
  import {
    ArrowUpRight,
    BookOpen,
    Check,
    Copy,
    MapPin,
    MessageCircle,
    Navigation,
    Package,
    Plane,
    Search,
  } from '@lucide/svelte';
  import type { Lang, ShopInfo } from './types';
  import {
    combos as defaultCombos,
    downloads as defaultDownloads,
    SHOP_ADDRESS,
    SHOP_DIRECTIONS_URL,
    SHOP_MAP_EMBED,
    SHOP_MAP_URL,
  } from './shopResourceData';
  import { resolveShopPoint } from './shopMapLocation';
  import ResourceNav, { type ResourceView } from './ResourceNav.svelte';

  const labels = {
    th: {
      downloads: 'ศูนย์ดาวน์โหลด',
      combos: 'ชุดสินค้า Combo Set',
      location: 'แผนที่ร้าน',
      simulator: 'โปรแกรมจำลองการบิน',
      manual: 'คู่มือและไฟล์ผู้ผลิต',
      all: 'ทั้งหมด',
      official: 'เปิดเว็บไซต์ทางการ',
      search: 'ค้นหาไฟล์และโปรแกรม',
      empty: 'ไม่พบรายการ',
      inquire: 'สอบถามราคาชุด / สต็อก',
      copy: 'คัดลอกรายการ',
      copied: 'คัดลอกแล้ว',
      browse: 'ค้นหาสินค้า',
      openMap: 'เปิด Google Maps',
      directions: 'นำทางไปยังร้าน',
      showMap: 'แสดงแผนที่',
      mapNote: 'แนะนำโทรหรือแชทกับร้านก่อนเดินทาง',
      comboNote:
        'ชุดอ้างอิงจากรายการเดิมของร้าน กรุณายืนยันราคา สต็อก และความเหมาะสมก่อนสั่งซื้อ',
      downloadNote: 'ดาวน์โหลดจากผู้ผลิตโดยตรง บางโปรแกรมต้องมีสิทธิ์ใช้งาน',
    },
    en: {
      downloads: 'Download center',
      combos: 'Combo sets',
      location: 'Shop location',
      simulator: 'Flight simulators',
      manual: 'Manuals & manufacturer files',
      all: 'All',
      official: 'Official website',
      search: 'Search downloads',
      empty: 'No resources found',
      inquire: 'Ask for current price / stock',
      copy: 'Copy set',
      copied: 'Copied',
      browse: 'Browse products',
      openMap: 'Open Google Maps',
      directions: 'Get directions',
      showMap: 'Show map',
      mapNote: 'Please contact the shop before visiting',
      comboNote:
        'Sets from the previous catalogue. Confirm price, availability and suitability with the shop before ordering.',
      downloadNote: 'Manufacturer sources. Some software requires a license.',
    },
  };

  let {
    view,
    lang,
    lineUrl,
    shopInfo,
    theme,
    onOpen,
    onSearch,
  }: {
    view: ResourceView;
    lang: Lang;
    lineUrl: string;
    shopInfo?: ShopInfo;
    theme: 'liquidglass' | 'obsidian' | 'nord' | 'sunset';
    onOpen: (v: ResourceView) => void;
    onSearch: (v: string) => void;
  } = $props();

  const w = $derived(labels[lang]);
  let filter = $state<'all' | 'simulator' | 'manual'>('all');
  let query = $state('');
  let copied = $state('');
  let mapVisible = $state(false);
  let copyText = $state('');
  let copyDialog: HTMLDialogElement | undefined = $state();

  const activeDownloads = $derived(
    Array.isArray(shopInfo?.downloads) ? shopInfo!.downloads! : defaultDownloads
  );
  const activeCombos = $derived(
    Array.isArray(shopInfo?.combos) ? shopInfo!.combos! : defaultCombos
  );
  const loc = $derived(shopInfo?.location);
  const mapName = $derived(loc?.shopName || 'MINI RC Shop');
  const mapAddr = $derived(loc?.address?.[lang] || SHOP_ADDRESS[lang]);
  const mapNote = $derived(loc?.note?.[lang] || w.mapNote);
  const mapUrl = $derived(loc?.mapUrl || SHOP_MAP_URL);
  const dirUrl = $derived(loc?.directionsUrl || SHOP_DIRECTIONS_URL);
  const mapEmbed = $derived(loc?.mapEmbed || SHOP_MAP_EMBED);
  const point = $derived(resolveShopPoint(loc));
  const resources = $derived(
    activeDownloads.filter(
      (d) =>
        (filter === 'all' || d.kind === filter) &&
        [d.name, d.provider, d.description[lang]]
          .join(' ')
          .toLowerCase()
          .includes(query.trim().toLowerCase())
    )
  );

  $effect(() => {
    if (!copyDialog) return;
    if (copyText) copyDialog.showModal();
    else copyDialog.close();
  });

  async function copy(id: string, message: string) {
    try {
      await navigator.clipboard.writeText(message);
      copied = id;
    } catch {
      copied = '';
      copyText = message;
    }
  }
</script>

<section class="resource-page">
  <dialog
    bind:this={copyDialog}
    class="resource-copy-dialog"
    oncancel={(e) => {
      e.preventDefault();
      copyText = '';
    }}
    onclick={(e) => {
      if (e.target === copyDialog) copyText = '';
    }}
  >
    <div class="resource-copy-body">
      <h2>{w.copy}</h2>
      <p>
        {lang === 'th' ? 'แตะค้างหรือเลือกข้อความเพื่อคัดลอก' : 'Select the text to copy it.'}
      </p>
      <textarea
        readonly
        value={copyText}
        aria-label={w.copy}
        onfocus={(e) => e.currentTarget.select()}
      ></textarea>
      <button type="button" class="primary" onclick={() => (copyText = '')}>
        {lang === 'th' ? 'ปิด' : 'Close'}
      </button>
    </div>
  </dialog>

  <ResourceNav {lang} {onOpen} current={view} />
  <h1>{w[view]}</h1>

  {#if view === 'downloads'}
    <p class="resource-note">{w.downloadNote}</p>
    <div class="resource-filters">
      <label>
        <Search size={17} />
        <input aria-label={w.search} placeholder={w.search} bind:value={query} />
      </label>
      <div class="resource-tabs">
        {#each ['all', 'simulator', 'manual'] as const as k (k)}
          <button type="button" aria-pressed={filter === k} onclick={() => (filter = k)}>
            {w[k]}
          </button>
        {/each}
      </div>
    </div>
    <div class="resource-grid">
      {#each resources as d, i (d.name + '-' + i)}
        <article class="resource-card download-card">
          <div class="resource-symbol">
            {#if d.kind === 'simulator'}<Plane />{:else}<BookOpen />{/if}
          </div>
          <div>
            <small>{d.provider} · {w[d.kind]}</small>
            <h2>{d.name}</h2>
            <p>{d.description[lang]}</p>
          </div>
          <a class="resource-action" href={d.url} target="_blank" rel="noopener noreferrer">
            {w.official}
            <ArrowUpRight size={16} />
          </a>
        </article>
      {/each}
    </div>
    {#if resources.length === 0}
      <p role="status">{w.empty}</p>
    {/if}
  {:else if view === 'combos'}
    <p class="resource-note">{w.comboNote}</p>
    <div class="resource-grid">
      {#each activeCombos as c (c.id)}
        {@const text = [c.name, ...c.parts.map((p) => p[lang]), w.inquire].join('\n')}
        <article class="resource-card combo-card">
          <div class="resource-symbol"><Package /></div>
          <div>
            <small>COMBO SET</small>
            <h2>{c.name}</h2>
            <ul>
              {#each c.parts as part, i (i)}
                <li>
                  <span>{part[lang]}</span>
                  <button
                    type="button"
                    onclick={() => onSearch(c.searchTerms[i] || part[lang])}
                    aria-label={w.browse + ' ' + part[lang]}
                  >
                    <Search size={16} />
                  </button>
                </li>
              {/each}
            </ul>
          </div>
          <div class="resource-actions">
            <button
              class="resource-action secondary"
              type="button"
              onclick={() => copy(c.id, text)}
            >
              {#if copied === c.id}<Check size={17} />{:else}<Copy size={17} />{/if}
              {copied === c.id ? w.copied : w.copy}
            </button>
            <a class="resource-action" href={lineUrl} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={17} />{w.inquire}
            </a>
          </div>
        </article>
      {/each}
    </div>
    {#if activeCombos.length === 0}
      <p role="status">{w.empty}</p>
    {/if}
  {:else if view === 'location'}
    <article class="resource-card location-card">
      <div class="location-copy">
        <div class="resource-symbol"><MapPin /></div>
        <div>
          <h2>{mapName}</h2>
          <p>{mapAddr}</p>
          <p class="resource-note">{mapNote}</p>
        </div>
      </div>
      {#if point && !mapVisible}
        {#await import('./ShopMap.svelte')}
          <div class="shop-map-placeholder" role="status">
            <MapPin size={28} />
            {lang === 'th' ? 'กำลังโหลดแผนที่' : 'Loading map'}
          </div>
        {:then { default: ShopMap }}
          <ShopMap
            {lang}
            {point}
            name={mapName}
            address={mapAddr}
            directionsUrl={dirUrl}
            {theme}
            onFallback={() => (mapVisible = true)}
          />
        {/await}
      {:else if mapVisible}
        <iframe
          class="shop-map-frame"
          title={w.location}
          src={mapEmbed}
          loading="lazy"
          referrerpolicy="no-referrer-when-downgrade"
          allowfullscreen
        ></iframe>
      {:else}
        <button type="button" class="shop-map-placeholder" onclick={() => (mapVisible = true)}>
          <MapPin size={34} />
          <strong>{w.showMap}</strong>
        </button>
      {/if}
      {#if point && !mapVisible}
        <p class="resource-note shop-route-hint">
          {lang === 'th'
            ? 'กดตำแหน่งของฉันบนแผนที่เพื่อคำนวณเส้นทางผ่าน Geoapify'
            : 'Use My location to calculate directions via Geoapify.'}
        </p>
      {/if}
      <div class="resource-actions">
        <a class="resource-action secondary" href={mapUrl} target="_blank" rel="noopener noreferrer">
          <MapPin size={17} />{w.openMap}
        </a>
        <a class="resource-action" href={dirUrl} target="_blank" rel="noopener noreferrer">
          <Navigation size={17} />{w.directions}
        </a>
      </div>
    </article>
  {/if}
</section>
