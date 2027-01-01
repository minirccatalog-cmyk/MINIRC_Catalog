<script lang="ts">
  import {
    ArrowRight,
    ChevronRight,
    Megaphone,
    Pin,
    Sparkles,
    Tag,
    Calendar,
    Maximize2,
    X,
    ZoomIn,
    ZoomOut,
    Package,
    PlayCircle,
    BookOpen,
    Wrench,
  } from '@lucide/svelte';
  import type { BoardPost, Lang, Product } from './types';
  import { loadCatalogSnapshot } from './catalogSnapshot';
  import { variant } from './galleryUtils';
  import MediaEmbed from './MediaEmbed.svelte';
  import Pic from './Pic.svelte';
  import ProductVideoBadge from './ProductVideoBadge.svelte';

  let {
    posts,
    products,
    lang,
    loading,
    skeletonVisible,
    productsLoading,
    productsSkeletonVisible,
    onBrowseAll,
    onSelectProduct,
    activePost,
    onActivePost,
    fullView,
    onFullView,
    onOpenSku,
    money,
    statusLabel,
  }: {
    posts: BoardPost[];
    products: Product[];
    lang: Lang;
    loading: boolean;
    skeletonVisible: boolean;
    productsLoading: boolean;
    productsSkeletonVisible: boolean;
    onBrowseAll: () => void;
    onSelectProduct: (product: Product) => void;
    activePost: BoardPost | null;
    onActivePost: (post: BoardPost | null) => void;
    fullView: boolean;
    onFullView: (full: boolean) => void;
    onOpenSku: (sku: string) => void;
    money: (p: Product) => string;
    statusLabel: (p: Product) => string;
  } = $props();

  const kindMeta = {
    announcement: { th: 'ประกาศ', en: 'Announcement', Icon: Megaphone },
    new_arrival: { th: 'สินค้าเข้าใหม่', en: 'New arrival', Icon: Sparkles },
    promo: { th: 'โปรโมชั่น', en: 'Promotion', Icon: Tag },
    video: { th: 'วิดีโอ', en: 'Videos', Icon: PlayCircle },
    tutorial: { th: 'บทเรียน', en: 'Tutorials', Icon: BookOpen },
    technical: { th: 'ความรู้และเทคนิค', en: 'Knowledge & tips', Icon: Wrench },
  };
  const kindOrder: BoardPost['kind'][] = [
    'announcement',
    'new_arrival',
    'promo',
    'video',
    'tutorial',
    'technical',
  ];

  function formatDate(iso: string | undefined, l: Lang) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat(l === 'th' ? 'th-TH' : 'en-GB', { dateStyle: 'medium' }).format(
      d
    );
  }

  let filter = $state<'all' | BoardPost['kind']>('all');
  let visibleCount = $state(12);
  let linkedProducts = $state<Product[]>([]);
  let modalRef: HTMLDialogElement | undefined = $state();
  let zoomed = $state(false);

  const hasLinks = $derived(posts.some((p) => p.linkSku));
  const filtered = $derived(filter === 'all' ? posts : posts.filter((p) => p.kind === filter));
  const featured = $derived(products.slice(0, 6));
  const bySku = $derived(
    new Map([...linkedProducts, ...products].map((p) => [p.sku.trim().toLowerCase(), p]))
  );

  const linked = (post: BoardPost) => bySku.get((post.linkSku || '').trim().toLowerCase());
  const openLinked = (post: BoardPost) => {
    const p = linked(post);
    if (p) onSelectProduct(p);
    else if (post.linkSku) onOpenSku(post.linkSku);
  };
  const chooseFilter = (kind: 'all' | BoardPost['kind']) => {
    filter = kind;
    visibleCount = 12;
  };

  $effect(() => {
    if (!hasLinks) return;
    let active = true;
    loadCatalogSnapshot().then((s) => {
      if (active && s) linkedProducts = s.products;
    });
    return () => {
      active = false;
    };
  });

  $effect(() => {
    if (!fullView) zoomed = false;
  });

  $effect(() => {
    const d = modalRef;
    if (!activePost || !d) return;
    if (!d.open) d.showModal();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onCancel = (e: Event) => {
      e.preventDefault();
      if (fullView) {
        onFullView(false);
        zoomed = false;
      } else {
        onActivePost(null);
      }
    };
    d.addEventListener('cancel', onCancel);
    return () => {
      document.body.style.overflow = prevOverflow;
      d.removeEventListener('cancel', onCancel);
      if (d.open) d.close();
    };
  });
</script>

<section class="board-wrap" aria-label={lang === 'th' ? 'กระดานอัปเดต' : 'Update board'}>
  <div class="board-head">
    <div>
      <h1 class="board-title">{lang === 'th' ? 'กระดานอัปเดต' : 'Update board'}<i></i></h1>
      <p class="board-sub">
        {lang === 'th'
          ? 'ข่าวสาร สินค้าเข้าใหม่ โปรโมชั่น วิดีโอ บทเรียน และเทคนิคจาก MINI RC'
          : 'Updates, arrivals, promotions, videos, tutorials and tips from MINI RC'}
      </p>
    </div>
    <button type="button" class="board-cta-link" onclick={onBrowseAll}>
      <span>{lang === 'th' ? 'ดูสินค้าทั้งหมด' : 'Browse all products'}</span>
      <ArrowRight size={17} />
    </button>
  </div>

  <div class="board-filters" role="tablist" aria-label={lang === 'th' ? 'ประเภทประกาศ' : 'Post categories'}>
    <button
      type="button"
      role="tab"
      aria-selected={filter === 'all'}
      class={filter === 'all' ? 'is-active' : ''}
      onclick={() => chooseFilter('all')}
    >
      {lang === 'th' ? 'ทั้งหมด' : 'All'} <span>{posts.length}</span>
    </button>
    {#each kindOrder as k (k)}
      {@const m = kindMeta[k]}
      {@const count = posts.filter((p) => p.kind === k).length}
      <button
        type="button"
        role="tab"
        aria-selected={filter === k}
        class={filter === k ? 'is-active' : ''}
        onclick={() => chooseFilter(k)}
      >
        {m[lang]} <span>{count}</span>
      </button>
    {/each}
  </div>

  {#if loading}
    <div
      class={'board-grid' + (!skeletonVisible ? ' skeleton-quiet' : '')}
      role="status"
      aria-label={lang === 'th' ? 'กำลังโหลดประกาศ' : 'Loading updates'}
    >
      {#each [0, 1, 2] as i (i)}
        <div class="board-skeleton"><span></span><span></span><span></span></div>
      {/each}
    </div>
  {:else if filtered.length === 0}
    <div class="board-empty">
      <Megaphone size={34} />
      <h2>{lang === 'th' ? 'ยังไม่มีเนื้อหาในหมวดนี้' : 'No updates in this category yet'}</h2>
      <p>
        {lang === 'th'
          ? 'เลือกดูสินค้าทั้งหมดในแคตตาล็อกได้เลยครับ'
          : 'Browse our full product catalogue instead.'}
      </p>
      <button type="button" class="primary" onclick={onBrowseAll}>
        {lang === 'th' ? 'ไปหน้าแคตตาล็อกสินค้า' : 'Open catalogue'}
      </button>
    </div>
  {:else}
    <div class="board-grid board-reveal">
      {#each filtered.slice(0, visibleCount) as post (post.id)}
        {@const meta = kindMeta[post.kind] || kindMeta.announcement}
        {@const Icon = meta.Icon}
        {@const dateStr = formatDate(post.updatedAt || post.createdAt, lang)}
        {@const expStr = post.expiresAt ? formatDate(post.expiresAt, lang) : ''}
        {@const prod = post.linkSku ? linked(post) : undefined}
        <article class={'board-card kind-' + post.kind + (post.pinned ? ' is-pinned' : '')}>
          {#if post.mediaUrl}
            <div class="board-card-media-slot">
              <MediaEmbed url={post.mediaUrl} title={post.title[lang]} {lang} />
            </div>
          {:else if post.imageThumb || post.imageUrl}
            <button
              type="button"
              class="board-card-media is-zoomable"
              onclick={() => onActivePost(post)}
              aria-label={(lang === 'th' ? 'ขยายดูประกาศ ' : 'Expand post ') + post.title[lang]}
            >
              <img src={post.imageThumb || post.imageUrl} alt={post.title[lang]} loading="lazy" />
              <span class="board-zoom-badge" aria-hidden="true"><Maximize2 size={14} /></span>
            </button>
          {/if}
          <div class="board-card-body">
            <div class="board-card-meta">
              <span class={'board-kind kind-' + post.kind}><Icon size={13} />{meta[lang]}</span>
              {#if post.pinned}
                <span class="board-pin"><Pin size={12} />{lang === 'th' ? 'ปักหมุด' : 'Pinned'}</span>
              {/if}
              {#if expStr}
                <span class="board-expiry">{lang === 'th' ? 'ถึง ' : 'Until '}{expStr}</span>
              {/if}
              {#if dateStr}
                <time datetime={post.updatedAt || post.createdAt}><Calendar size={12} />{dateStr}</time>
              {/if}
            </div>
            <!-- svelte-ignore a11y_click_events_have_key_events -->
            <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
            <h2 class="board-card-title-btn" onclick={() => onActivePost(post)}>{post.title[lang]}</h2>
            {#if post.body[lang]}
              <!-- svelte-ignore a11y_click_events_have_key_events -->
              <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
              <p class="board-card-excerpt" onclick={() => onActivePost(post)}>{post.body[lang]}</p>
            {/if}
            <div class="board-card-foot">
              <button type="button" class="board-expand-btn" onclick={() => onActivePost(post)}>
                <Maximize2 size={14} />
                <span>{lang === 'th' ? 'ขยายดูเต็ม' : 'View full post'}</span>
              </button>
              {#if post.linkSku}
                <button
                  type="button"
                  class="board-sku-btn board-related-product"
                  onclick={() => openLinked(post)}
                >
                  <span class="board-related-thumb">
                    {#if prod?.images[0]?.url}
                      <img src={variant(prod.images[0].url, 160)} alt="" loading="lazy" decoding="async" />
                    {:else}
                      <Package size={23} aria-hidden="true" />
                    {/if}
                  </span>
                  <span class="board-related-copy">
                    <small>{lang === 'th' ? 'สินค้าที่เกี่ยวข้อง' : 'Related product'}</small>
                    <strong>
                      {prod ? prod.name[lang] || prod.name.th || prod.name.en : lang === 'th' ? 'ดูสินค้า' : 'View product'}
                    </strong>
                    {#if prod}
                      <span class="board-related-price">{money(prod)}</span>
                    {/if}
                  </span>
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              {/if}
            </div>
          </div>
        </article>
      {/each}
    </div>
  {/if}

  {#if !loading && filtered.length > visibleCount}
    <div class="board-bottom-cta">
      <button type="button" class="board-big-btn" onclick={() => (visibleCount += 12)}>
        {lang === 'th' ? 'ดูเพิ่มเติม' : 'Show more'} ({filtered.length - visibleCount})
      </button>
    </div>
  {/if}

  {#if activePost}
    {@const meta = kindMeta[activePost.kind] || kindMeta.announcement}
    {@const Icon = meta.Icon}
    {@const dateStr = formatDate(activePost.updatedAt || activePost.createdAt, lang)}
    {@const expStr = activePost.expiresAt ? formatDate(activePost.expiresAt, lang) : ''}
    {@const fullImg = activePost.imageUrl || activePost.imageThumb || ''}
    {@const prod = activePost.linkSku ? linked(activePost) : undefined}
    <dialog
      bind:this={modalRef}
      class="board-modal"
      aria-label={activePost.title[lang]}
      onclick={(e) => {
        if (e.target === modalRef && !fullView) onActivePost(null);
      }}
    >
      <div class="board-modal-shell">
        <button
          type="button"
          class="board-modal-close"
          onclick={() => onActivePost(null)}
          aria-label={lang === 'th' ? 'ปิดหน้าต่าง' : 'Close'}
        >
          <X size={20} />
        </button>

        {#if activePost.mediaUrl}
          <div class="board-modal-media">
            <MediaEmbed url={activePost.mediaUrl} title={activePost.title[lang]} {lang} expanded />
          </div>
        {:else if fullImg}
          <div
            class="board-modal-media is-image"
            onclick={() => onFullView(true)}
            role="button"
            tabindex="0"
            aria-label={lang === 'th' ? 'เปิดรูปเต็มจอ' : 'View image fullscreen'}
            onkeydown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onFullView(true);
              }
            }}
          >
            <img src={fullImg} alt={activePost.title[lang]} />
            <button
              type="button"
              class="board-modal-raw"
              onclick={(e) => {
                e.stopPropagation();
                onFullView(true);
              }}
              aria-label={lang === 'th' ? 'ดูรูปเต็มจอ' : 'View image fullscreen'}
            >
              <ZoomIn size={14} />
              <span>{lang === 'th' ? 'ดูรูปเต็มจอ' : 'Fullscreen'}</span>
            </button>
          </div>
        {/if}

        <div class="board-modal-body">
          <div class="board-card-meta">
            <span class={'board-kind kind-' + activePost.kind}><Icon size={13} />{meta[lang]}</span>
            {#if activePost.pinned}
              <span class="board-pin"><Pin size={12} />{lang === 'th' ? 'ปักหมุด' : 'Pinned'}</span>
            {/if}
            {#if expStr}
              <span class="board-expiry">{lang === 'th' ? 'ถึง ' : 'Until '}{expStr}</span>
            {/if}
            {#if dateStr}
              <time datetime={activePost.updatedAt || activePost.createdAt}>
                <Calendar size={12} />{dateStr}
              </time>
            {/if}
          </div>
          <h2>{activePost.title[lang]}</h2>
          {#if activePost.body[lang]}
            <p class="board-modal-text">{activePost.body[lang]}</p>
          {/if}
          {#if activePost.linkSku || activePost.mediaUrl}
            <div class="board-modal-actions">
              {#if activePost.linkSku}
                <button
                  type="button"
                  class="board-sku-btn board-related-product board-modal-sku"
                  onclick={() => openLinked(activePost)}
                >
                  <span class="board-related-thumb">
                    {#if prod?.images[0]?.url}
                      <img src={variant(prod.images[0].url, 160)} alt="" loading="lazy" decoding="async" />
                    {:else}
                      <Package size={23} aria-hidden="true" />
                    {/if}
                  </span>
                  <span class="board-related-copy">
                    <small>{lang === 'th' ? 'สินค้าที่เกี่ยวข้อง' : 'Related product'}</small>
                    <strong>
                      {prod ? prod.name[lang] || prod.name.th || prod.name.en : lang === 'th' ? 'ดูสินค้า' : 'View product'}
                    </strong>
                    {#if prod}
                      <span class="board-related-price">{money(prod)}</span>
                    {/if}
                  </span>
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              {/if}
              <button type="button" class="board-modal-btn-close" onclick={() => onActivePost(null)}>
                {lang === 'th' ? 'ปิด' : 'Close'}
              </button>
            </div>
          {/if}
        </div>
      </div>

      {#if fullView && fullImg}
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
        <div
          class={'board-lightbox' + (zoomed ? ' is-zoomed' : '')}
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'th' ? 'รูปประกาศขนาดเต็ม' : 'Full announcement image'}
          onclick={() => {
            onFullView(false);
            zoomed = false;
          }}
        >
          <!-- svelte-ignore a11y_click_events_have_key_events -->
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class="board-lightbox-bar" onclick={(e) => e.stopPropagation()}>
            <button
              type="button"
              class="board-lightbox-btn"
              onclick={() => (zoomed = !zoomed)}
              aria-label={zoomed ? (lang === 'th' ? 'ย่อรูป' : 'Zoom out') : lang === 'th' ? 'ซูมรูป' : 'Zoom in'}
            >
              {#if zoomed}<ZoomOut size={18} />{:else}<ZoomIn size={18} />{/if}
              <span>{zoomed ? (lang === 'th' ? 'ย่อ' : 'Fit') : lang === 'th' ? 'ซูม' : 'Zoom'}</span>
            </button>
            <button
              type="button"
              class="board-lightbox-btn is-close"
              onclick={() => {
                onFullView(false);
                zoomed = false;
              }}
              aria-label={lang === 'th' ? 'ปิดรูปเต็มจอ' : 'Close fullscreen'}
            >
              <X size={20} />
            </button>
          </div>
          <div class="board-lightbox-stage">
            <!-- svelte-ignore a11y_click_events_have_key_events -->
            <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
            <img
              src={fullImg}
              alt={activePost.title[lang]}
              onclick={(e) => {
                e.stopPropagation();
                zoomed = !zoomed;
              }}
            />
          </div>
        </div>
      {/if}
    </dialog>
  {/if}

  {#if featured.length > 0 || productsLoading}
    <div class="board-featured">
      <div class="board-featured-head">
        <h2>{lang === 'th' ? 'สินค้าแนะนำล่าสุด' : 'Latest products'}</h2>
        <button type="button" class="board-cta-link" onclick={onBrowseAll}>
          <span>{lang === 'th' ? 'ดูแคตตาล็อกทั้งหมด' : 'View full catalogue'}</span>
          <ArrowRight size={16} />
        </button>
      </div>
      <div
        class={'grid' +
          (productsLoading && !productsSkeletonVisible ? ' skeleton-quiet' : ' board-featured-reveal')}
        aria-busy={productsLoading}
      >
        {#if productsLoading}
          {#each [0, 1, 2, 3, 4, 5] as i (i)}
            <div class="skeleton-card" aria-hidden="true"><div></div><span></span><span></span><span></span></div>
          {/each}
        {:else}
          {#each featured as p, i (p.id)}
            <button class="card" type="button" onclick={() => onSelectProduct(p)}>
              <div class="media">
                <Pic {p} priority={i === 0} {lang} />
                <span class={'status ' + p.availability}>{statusLabel(p)}</span>
                <ProductVideoBadge {p} {lang} />
              </div>
              <div class="card-body">
                <div class="sku">{p.sku}</div>
                <h2 title={p.name[lang]}>{p.name[lang]}</h2>
                <div class="card-bottom">
                  <strong>{money(p)}</strong>
                  <span class="details-arrow"><ChevronRight size={18} /></span>
                </div>
              </div>
            </button>
          {/each}
        {/if}
      </div>
      <div class="board-bottom-cta">
        <button type="button" class="primary board-big-btn" onclick={onBrowseAll}>
          <span>{lang === 'th' ? 'ดูสินค้าทั้งหมดในร้าน' : 'Browse all products'}</span>
          <ArrowRight size={18} />
        </button>
      </div>
    </div>
  {/if}
</section>
