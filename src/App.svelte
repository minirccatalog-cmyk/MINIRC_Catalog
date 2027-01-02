<script lang="ts">
  import { tick, untrack } from 'svelte';
  import {
    Search,
    SlidersHorizontal,
    Menu,
    X,
    ChevronDown,
    ChevronRight,
    Sun,
    Moon,
    Grid3X3,
    Package,
    Plane,
    Battery,
    Radio,
    Car,
    Settings,
    Wind,
    ArrowRight,
    Info,
    Check,
    MessageCircle,
    MoreVertical,
    Globe,
    Camera,
    Home,
    LayoutGrid,
    Flame,
    Clock,
    Download,
    MapPin,
  } from '@lucide/svelte';
  import type { BoardData, Catalog, Lang, Localized, Product } from './types';
  import { defaultSite, demo, demoBoard } from './demo';
  import Gallery from './Gallery.svelte';
  import Pic from './Pic.svelte';
  import ProductVideoBadge from './ProductVideoBadge.svelte';
  import Board from './Board.svelte';
  import PinnedAnnouncement from './PinnedAnnouncement.svelte';
  import SeasonalNotice from './SeasonalNotice.svelte';
  import { resolveSeasonalBanner } from './seasonal';
  import ShareCard from './ShareCard.svelte';
  import Pagination from './Pagination.svelte';
  import AppSelect from './AppSelect.svelte';
  import WheelPagination from './WheelPagination.svelte';
  import ShopResources from './ShopResources.svelte';
  import ResourceNav, { type ResourceView } from './ResourceNav.svelte';
  import ContactLinks from './ContactLinks.svelte';
  import HeroArtwork from './HeroArtwork.svelte';
  import { createShopHistory } from './shopHistory.svelte';
  import { readShopSession, writeShopSession, DEFAULT_FILTERS, type ShopSession } from './shopSession';
  import { getCachedCatalogSnapshot, loadCatalogSnapshot, snapshotPage } from './catalogSnapshot';
  import { loadFuzzyWasm, loadSearchIndex, runFuzzySearch, type SearchHit, type SearchItem } from './fuzzySearch';

  type Theme = 'liquidglass' | 'obsidian';
  const THEME_ORDER: Theme[] = ['liquidglass', 'obsidian'];
  const nextTheme = (t: Theme) => THEME_ORDER[(THEME_ORDER.indexOf(t) + 1) % THEME_ORDER.length];
  type GridCols = 2 | 3 | 4;
  type Sort = 'featured' | 'price-asc' | 'price-desc' | 'name';
  type Data = Catalog & {
    source?: string;
    pageSize?: number;
    total?: number;
    brands?: string[];
    categoryBrands?: Record<string, string[]>;
    facets?: { label: Localized; values: Localized[] }[];
  };
  type LoadMotion = 'initial' | 'filter' | 'search' | 'next' | 'prev' | 'refresh';

  const PAGE = 12;
  const CACHE_TTL = 120000;
  const CACHE_MAX = 40;
  const SHEET_FALLBACK_URL =
    (import.meta.env.VITE_SHEET_FALLBACK_URL as string | undefined) ||
    'https://script.google.com/macros/s/AKfycbwUud5FstMpJzBdB3E1cixY4MaY4t7wQtXe-6F75y5Hcr16vsuXA_cvvI5E4nOyToDP/exec';
  const SHOP_LINE_URL = 'https://line.me/R/ti/p/@kcv3426r';
  const SHOP_LINE_ID = '@MINIRC1';
  const SHOP_TEL = '085-9001129';
  const SHOP_FB_URL = 'https://www.facebook.com/minirc.kai.sonthaya.thongdee/';
  const SHOP_HOURS = {
    th: 'จ.–ศ. 09:00–17:00 · ส. 09:00–15:00 · หยุดวันอาทิตย์',
    en: 'Mon–Fri 09:00–17:00 · Sat 09:00–15:00 · Closed Sun',
  };
  const SHOP_HOURS_NOTE = {
    th: 'นอกเวลาทำการสามารถฝากข้อความไว้ได้ ทางร้านจะตอบกลับในเวลาทำการ',
    en: 'Feel free to leave a message anytime — we will reply during business hours.',
  };

  const words = {
    th: {
      catalog: 'แคตตาล็อกสินค้า',
      products: 'สินค้า',
      all: 'สินค้าทั้งหมด',
      categories: 'หมวดหมู่',
      filters: 'ตัวกรอง',
      search: 'ค้นหาชื่อสินค้า รุ่น หรือรหัส...',
      clear: 'ล้างตัวกรอง',
      brand: 'แบรนด์',
      stock: 'เฉพาะสินค้าพร้อมจำหน่าย',
      max: 'ราคาสูงสุด (บาท)',
      sort: 'จัดเรียง',
      featured: 'แนะนำ',
      priceAsc: 'ราคาต่ำ – สูง',
      priceDesc: 'ราคาสูง – ต่ำ',
      name: 'ชื่อสินค้า',
      count: 'รายการ',
      in_stock: 'พร้อมจำหน่าย',
      out_of_stock: 'สินค้าหมด',
      preorder: 'สั่งจอง',
      unknown: 'สอบถามสถานะ',
      contact: 'สอบถามราคา',
      details: 'รายละเอียด',
      specs: 'ข้อมูลทางเทคนิค',
      close: 'ปิด',
      empty: 'ไม่พบสินค้า',
      emptySub: 'ลองเปลี่ยนคำค้นหาหรือตัวกรอง',
      noInventory: 'ยังไม่มีสินค้าเผยแพร่',
      noInventorySub: 'รายการสินค้าจะปรากฏเมื่อได้รับการเผยแพร่',
      error: 'โหลดข้อมูลไม่สำเร็จ',
      retry: 'ลองอีกครั้ง',
      demo: 'ข้อมูลและราคาสาธิต',
      page: 'หน้า',
      next: 'ถัดไป',
      prev: 'ก่อนหน้า',
      apply: 'แสดงสินค้า',
      theme: 'เปลี่ยนธีม',
      language: 'ภาษา',
      view: 'ดูรายละเอียด',
      loading: 'กำลังโหลดสินค้า',
      home: 'หน้าแรก',
      capture: 'แคปภาพส่ง LINE / บันทึกภาพ',
      share: 'แชร์ลิงก์สินค้า',
    },
    en: {
      catalog: 'Product catalogue',
      products: 'Products',
      all: 'All RC products',
      categories: 'Categories',
      filters: 'Filters',
      search: 'Search products, models or SKU…',
      clear: 'Clear filters',
      brand: 'Brand',
      stock: 'In stock only',
      max: 'Maximum price (THB)',
      sort: 'Sort by',
      featured: 'Featured',
      priceAsc: 'Price: low to high',
      priceDesc: 'Price: high to low',
      name: 'Product name',
      count: 'products',
      in_stock: 'In stock',
      out_of_stock: 'Out of stock',
      preorder: 'Preorder',
      unknown: 'Check availability',
      contact: 'Contact for price',
      details: 'Details',
      specs: 'Technical specifications',
      close: 'Close',
      empty: 'No products found',
      emptySub: 'Try another search or adjust the filters',
      noInventory: 'No products published yet',
      noInventorySub: 'Products will appear once published',
      error: 'Unable to load catalogue',
      retry: 'Retry',
      demo: 'Demo products and prices',
      page: 'Page',
      next: 'Next',
      prev: 'Previous',
      apply: 'Show products',
      theme: 'Change theme',
      language: 'Language',
      view: 'View details',
      loading: 'Loading products',
      home: 'Home',
      capture: 'Capture for LINE / Save PNG',
      share: 'Share product link',
    },
  };

  const localGet = (key: string) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const localSet = (key: string, value: string) => {
    try {
      localStorage.setItem(key, value);
    } catch {}
  };
  const icons: Record<string, typeof Package> = {
    aircraft: Plane,
    motor: Settings,
    engine: Flame,
    propeller: Wind,
    servo: Settings,
    radio: Radio,
    battery: Battery,
    esc: Settings,
    cars: Car,
    fpv: Wind,
  };
  const extractSpecPrices = (p: Product): number[] => {
    const nums: number[] = [];
    const specs = p.specs || [];
    for (const s of specs) {
      const txt = `${s.value?.th || ''} ${s.value?.en || ''}`;
      for (const m of txt.matchAll(/฿\s*([0-9][0-9,]*(?:\.[0-9]+)?)/g)) {
        const n = Number(m[1].replace(/,/g, ''));
        if (Number.isFinite(n) && n > 0) nums.push(n);
      }
    }
    if (nums.length >= 2) return nums;
    // Google Sheet strips the "฿" symbol on plain numeric cells (e.g. "฿60" -> "60").
    if (specs.length >= 2 && /฿/.test(`${p.description?.th || ''} ${p.description?.en || ''}`)) {
      const plainNums: number[] = [];
      for (const s of specs) {
        const th = String(s.value?.th || '').trim();
        const m = th.match(/^([0-9][0-9,]*(?:\.[0-9]+)?)(?:\s*\([^)]*\))?$/);
        if (m) {
          const n = Number(m[1].replace(/,/g, ''));
          if (Number.isFinite(n) && n > 0) plainNums.push(n);
        }
      }
      if (plainNums.length >= 2) return plainNums;
    }
    return nums;
  };
  const money = (p: Product, l: Lang, contact: string) => {
    const fmt = (val: number) =>
      new Intl.NumberFormat(l === 'th' ? 'th-TH' : 'en-TH', {
        style: 'currency',
        currency: p.currency || 'THB',
        maximumFractionDigits: val % 1 ? 2 : 0,
      }).format(val);
    const specPrices = extractSpecPrices(p);
    if (specPrices.length >= 2) {
      const min = Math.min(...specPrices);
      const maxVal = Math.max(...specPrices);
      if (maxVal > min) return `${fmt(min)} – ${fmt(maxVal)}`;
      return fmt(min);
    }
    return p.price === null ? contact : fmt(p.price);
  };

  const initialLang: Lang =
    localGet('minirc-lang') === 'en'
      ? 'en'
      : localGet('minirc-lang') === 'th'
        ? 'th'
        : navigator.language.toLowerCase().startsWith('en')
          ? 'en'
          : 'th';
  const savedTheme = localGet('minirc-theme');
  const initialTheme: Theme =
    savedTheme === 'obsidian' || savedTheme === 'performance' ? 'obsidian' : 'liquidglass';
  const savedCols = localGet('minirc-mobile-cols');
  const initialCols: GridCols = savedCols === '2' ? 2 : savedCols === '4' ? 4 : 3;

  let deepLink = new URLSearchParams(location.search).get('product');
  const resume = deepLink ? null : readShopSession();
  const base = resume?.filters || DEFAULT_FILTERS;

  let lang = $state<Lang>(initialLang);
  let theme = $state<Theme>(initialTheme);
  let gridCols = $state<GridCols>(initialCols);
  let q = $state(deepLink || base.q);
  let category = $state(base.category);
  let brand = $state(base.brand);
  let stock = $state(base.stock);
  let hasVideo = $state(base.hasVideo);
  let max = $state(base.max);
  let sort = $state<Sort>(base.sort);
  let spec = $state(base.spec);

  const nav = createShopHistory(
    deepLink ? 'catalog' : resume?.view || 'home',
    resume?.page || 1,
    { q, category, brand, stock, hasVideo, max, spec, sort },
    (f) => {
      deepLink = null;
      fuzzyOpen = false;
      q = f.q;
      category = f.category;
      brand = f.brand;
      stock = f.stock;
      hasVideo = !!f.hasVideo;
      max = f.max;
      spec = f.spec;
      sort = f.sort;
    }
  );

  const view = $derived(nav.state.view);
  const page = $derived(nav.state.page);
  const drawer = $derived(nav.state.drawer);
  const drawerMode = $derived(nav.state.drawerMode);
  const active = $derived(nav.state.active);
  const captureProduct = $derived(nav.state.captureProduct);
  const boardPost = $derived(nav.state.boardPost);
  const galleryFull = $derived(nav.state.galleryFull);
  const boardFull = $derived(nav.state.boardFull);

  let shareStatus = $state('');
  let restored = $state(!resume);
  let galleryState = $state({ sku: resume?.productSku || '', index: resume?.galleryIndex || 0 });
  let pinnedOpen = $state(false);
  let announcedOnce = false;
  let persistTimer: ReturnType<typeof setTimeout> | null = null;

  let mobileWheel = $state(window.matchMedia('(max-width:720px)').matches);
  let snapshotPageSize = $state(window.matchMedia('(min-width:901px)').matches ? 35 : 36);
  let loadedPage = $state(resume?.page || 1);

  let data = $state<Data>(
    import.meta.env.DEV ? demo : { revision: 0, products: [], categories: [] }
  );
  let board = $state<BoardData>(
    import.meta.env.DEV ? demoBoard : { site: defaultSite, posts: [] }
  );
  let boardLoading = $state(!import.meta.env.DEV);
  let boardReady = $state(import.meta.env.DEV);
  let loading = $state(!import.meta.env.DEV);
  let error = $state(false);
  let retry = $state(0);
  let hasLoaded = $state(import.meta.env.DEV);
  let search = $state({ q: deepLink || base.q, max: base.max });
  let pendingMotion = $state<LoadMotion>('initial');
  let motionSeq = 0;
  let motion = $state<{ id: number; kind: LoadMotion }>({ id: 0, kind: 'initial' });
  let showSkeleton = $state(false);
  let showBoardSkeleton = $state(false);

  const cache = new Map<string, { time: number; data: Data }>();
  let cacheRevision: string | null = null;
  let retrySeen = 0;
  let presented: { filters: string; q: string; page: number } | null = null;

  let expandedCat = $state<string | null>(null);
  let scrolled = $state(false);
  let heroProgress = $state(0);
  let fuzzyOpen = $state(false);
  let showSearchFab = $state(false);
  let searchFocused = $state(false);
  let searchReturnPhase = $state<'idle' | 'scrolling' | 'opening'>('idle');
  let searchReturnCancel: (() => void) | null = null;
  let searchInputRef: HTMLInputElement | undefined = $state();
  let searchWrapRef: HTMLDivElement | undefined = $state();
  let catalogTopRef: HTMLDivElement | undefined = $state();
  let sidebarRef: HTMLElement | undefined = $state();
  let dialogRef: HTMLDialogElement | undefined = $state();
  let utilityMenuRef: HTMLDetailsElement | undefined = $state();
  let contactMenuRef: HTMLDetailsElement | undefined = $state();
  let wheelScroll: number | null = null;
  let sheetDrag: { id: number; y: number } | null = null;

  let fuzzyMeta = $state<{ ms: number; engine: 'wasm' | 'js' }>({ ms: 0, engine: 'wasm' });
  let fuzzyHits = $state<SearchHit[]>([]);
  let searchWasm: Awaited<ReturnType<typeof loadFuzzyWasm>> | null = null;
  let searchItems: SearchItem[] = [];

  const w = $derived(words[lang]);
  const boardInitial = $derived(boardLoading && !boardReady);

  const topCategories = $derived(data.categories.filter((c) => !c.parent));
  const childCategories = $derived.by(() => {
    const map: Record<string, typeof data.categories> = {};
    for (const c of data.categories) {
      if (!c.parent) continue;
      if (!map[c.parent]) map[c.parent] = [];
      map[c.parent].push(c);
    }
    return map;
  });
  const categoryName = (id: string) => data.categories.find((c) => c.id === id)?.name[lang] || id;
  const status = (p: Product) =>
    w[p.availability as 'in_stock' | 'out_of_stock' | 'preorder'] || w.unknown;

  const demoFiltered = $derived.by(() => {
    const term = q.trim().toLocaleLowerCase();
    const list = data.products.filter(
      (x) =>
        (!category || x.category === category) &&
        (!brand || x.brand === brand) &&
        (!stock || x.availability === 'in_stock') &&
        (!hasVideo || !!x.videoUrl?.trim()) &&
        (!max || (x.price !== null && x.price <= Number(max))) &&
        (!spec || x.specs.some((s) => s.label.en + '|||' + s.value.en === spec)) &&
        (!term ||
          [x.name.th, x.name.en, x.sku, x.brand, ...x.specs.flatMap((s) => [s.value.th, s.value.en])]
            .join(' ')
            .toLocaleLowerCase()
            .includes(term))
    );
    if (sort === 'price-asc') list.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
    if (sort === 'price-desc') list.sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
    if (sort === 'name') list.sort((a, b) => a.name[lang].localeCompare(b.name[lang], lang));
    return list;
  });

  const total = $derived(import.meta.env.DEV ? demoFiltered.length : (data.total ?? data.products.length));
  const products = $derived(
    import.meta.env.DEV ? demoFiltered.slice((page - 1) * PAGE, page * PAGE) : data.products
  );
  const pageSize = $derived(data.pageSize ?? PAGE);
  const pages = $derived(Math.max(1, Math.ceil(total / pageSize)));
  const changingPage = $derived(!import.meta.env.DEV && hasLoaded && loadedPage !== page);
  const skeletonCount = $derived(
    changingPage
      ? Math.max(1, Math.min(pageSize, total - (page - 1) * pageSize))
      : hasLoaded
        ? Math.min(pageSize, Math.max(1, products.length || 6))
        : 6
  );
  const brands = $derived(data.brands || [...new Set(data.products.map((p) => p.brand))].filter(Boolean));
  const categoryBrands = $derived.by(() => {
    if (data.categoryBrands) return data.categoryBrands;
    const map: Record<string, string[]> = {};
    for (const p of data.products) {
      if (!p.brand) continue;
      if (!map[p.category]) map[p.category] = [];
      if (!map[p.category].includes(p.brand)) map[p.category].push(p.brand);
    }
    for (const key of Object.keys(map)) map[key].sort((a, b) => a.localeCompare(b));
    return map;
  });
  const facets = $derived.by(() => {
    if (data.facets) return data.facets;
    const m = new Map<string, { label: Localized; values: Localized[] }>();
    if (!category) return [];
    for (const p of data.products.filter((x) => x.category === category)) {
      for (const s of p.specs) {
        let g = m.get(s.label.en);
        if (!g) {
          g = { label: s.label, values: [] };
          m.set(s.label.en, g);
        }
        if (!g.values.some((v) => v.en === s.value.en)) g.values.push(s.value);
      }
    }
    return [...m.values()];
  });

  const pinnedPosts = $derived(
    board.posts.filter(
      (p) =>
        p.pinned &&
        (!p.status || p.status === 'published') &&
        (!p.expiresAt || Date.parse(p.expiresAt) > Date.now())
    )
  );
  const seasonal = $derived(resolveSeasonalBanner(pinnedPosts, lang));
  const any = $derived(Boolean(q || category || brand || stock || hasVideo || max || spec));
  const chips = $derived.by(() => {
    const out: [string, () => void][] = [];
    if (category) out.push([categoryName(category), () => choose('')]);
    if (brand) out.push([brand, () => (brand = '')]);
    if (stock) out.push([w.stock, () => (stock = false)]);
    if (hasVideo) out.push([lang === 'th' ? 'มีวิดีโอ' : 'Has video', () => (hasVideo = false)]);
    if (max) out.push(['≤ ฿' + max, () => (max = '')]);
    if (spec) out.push([spec.split('|||')[1], () => (spec = '')]);
    return out;
  });

  const dataSourceMode = $derived<'auto' | 'd1' | 'sheet'>(
    board.shopInfo?.dataSourceMode === 'd1' || board.shopInfo?.dataSourceMode === 'sheet'
      ? board.shopInfo.dataSourceMode
      : 'auto'
  );
  const shopContact = $derived(board.shopInfo?.contact);
  const shopLineId = $derived(shopContact?.lineId || SHOP_LINE_ID);
  const shopLineUrl = $derived(shopContact?.lineUrl || SHOP_LINE_URL);
  const shopFacebookName = $derived(shopContact?.facebookName || 'MINI RC');
  const shopFacebookUrl = $derived(shopContact?.facebookUrl || SHOP_FB_URL);
  const shopPhone = $derived(shopContact?.phonePrimary ?? SHOP_TEL);
  const shopHours = $derived(board.shopInfo?.hours);
  const weekdayHours = $derived(shopHours?.weekdays?.[lang] || '09:00–17:00');
  const saturdayHours = $derived(shopHours?.saturday?.[lang] || '09:00–15:00');
  const sundayHours = $derived(
    shopHours?.sunday?.[lang] || (lang === 'th' ? 'หยุดทำการ' : 'Closed')
  );
  const hoursSummary = $derived(
    shopHours
      ? lang === 'th'
        ? `จ.–ศ. ${weekdayHours} · ส. ${saturdayHours} · อา. ${sundayHours}`
        : `Mon–Fri ${weekdayHours} · Sat ${saturdayHours} · Sun ${sundayHours}`
      : SHOP_HOURS[lang]
  );
  const heroSrc = $derived(board.site.heroImageUrl || '/hero-banner.jpg');
  const heroMobileSrc = $derived(
    board.site.heroImageKey && board.site.heroImageUrl
      ? board.site.heroImageUrl
      : '/hero-banner-mobile.jpg'
  );
  const heroStyle = $derived(
    `--hero-img:url("${heroSrc}");--hero-shift:${Math.round(heroProgress * 26)}px;--hero-opacity:${Math.max(0.25, 1 - heroProgress * 0.85)}`
  );

  // Init history & cleanup
  $effect(() => nav.init());
  $effect(() => {
    try {
      sessionStorage.removeItem('minirc-catalog-page');
    } catch {}
  });

  // Sync theme/lang/mobile-cols to DOM + localStorage
  $effect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name=theme-color]')
      ?.setAttribute('content', theme === 'liquidglass' ? '#f5f7fa' : '#222629');
    document.documentElement.dataset.mobileCols = String(gridCols);
    localSet('minirc-lang', lang);
    localSet('minirc-theme', theme);
    localSet('minirc-mobile-cols', String(gridCols));
  });

  // Sync filters into history
  $effect(() => {
    const f = { q, category, brand, stock, hasVideo, max, spec, sort };
    untrack(() => nav.syncFilters(f));
  });

  // Session persistence
  $effect(() => {
    if (!restored) return;
    const snap: ShopSession = {
      view,
      filters: { q, category, brand, stock, hasVideo, max, spec, sort },
      page,
      scrollY: 0,
      productSku: active?.sku || '',
      postId: boardPost?.id || '',
      galleryIndex: active?.sku === galleryState.sku ? galleryState.index : 0,
    };
    const flush = () => {
      if (persistTimer !== null) {
        clearTimeout(persistTimer);
        persistTimer = null;
      }
      writeShopSession({ ...snap, scrollY: window.scrollY || 0 });
    };
    const schedule = () => {
      if (persistTimer !== null) return;
      persistTimer = setTimeout(flush, 200);
    };
    const visibility = () => {
      if (document.hidden) flush();
    };
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', visibility);
      if (persistTimer !== null) {
        clearTimeout(persistTimer);
        persistTimer = null;
      }
    };
  });

  // Media queries
  $effect(() => {
    const mq = window.matchMedia('(max-width:720px)');
    const update = () => (mobileWheel = mq.matches);
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  });
  $effect(() => {
    const mq = window.matchMedia('(min-width:901px)');
    const change = () => {
      snapshotPageSize = mq.matches ? 35 : 36;
      nav.setPage(1);
    };
    mq.addEventListener?.('change', change);
    return () => mq.removeEventListener?.('change', change);
  });

  // Delayed skeletons
  $effect(() => {
    if (!loading) {
      showSkeleton = false;
      return;
    }
    const t = setTimeout(() => (showSkeleton = true), 200);
    return () => clearTimeout(t);
  });
  $effect(() => {
    if (!boardInitial) {
      showBoardSkeleton = false;
      return;
    }
    const t = setTimeout(() => (showBoardSkeleton = true), 200);
    return () => clearTimeout(t);
  });

  // Render profile
  $effect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const n = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    };
    const update = () => {
      document.documentElement.dataset.renderProfile =
        mq.matches ||
        n.connection?.saveData ||
        (n.deviceMemory ?? Infinity) <= 4 ||
        (n.hardwareConcurrency || Infinity) <= 4
          ? 'lite'
          : 'standard';
    };
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  });

  // Dismiss <details> menus on outside click / scroll
  $effect(() => {
    const dismiss = (event: Event) => {
      for (const menu of [utilityMenuRef, contactMenuRef]) {
        if (menu?.open && !(event.target instanceof Node && menu.contains(event.target))) {
          menu.open = false;
        }
      }
    };
    document.addEventListener('pointerdown', dismiss, true);
    document.addEventListener('focusin', dismiss, true);
    window.addEventListener('scroll', dismiss, { capture: true, passive: true });
    return () => {
      document.removeEventListener('pointerdown', dismiss, true);
      document.removeEventListener('focusin', dismiss, true);
      window.removeEventListener('scroll', dismiss, true);
    };
  });

  // Scroll state + hero parallax + FAB visibility
  $effect(() => {
    let raf = 0;
    let lastScrolled: boolean | undefined;
    const v = view;
    const update = () => {
      raf = 0;
      const y = window.scrollY || 0;
      const next = y > 12;
      if (next !== lastScrolled) {
        lastScrolled = next;
        scrolled = next;
      }
      showSearchFab = y > 90;
      if (v === 'home') heroProgress = Math.min(1, Math.max(0, y / 220));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  });

  // Debounced search query
  $effect(() => {
    const curQ = q;
    const curMax = max;
    const t = setTimeout(() => {
      if (search.q !== curQ || search.max !== curMax) search = { q: curQ, max: curMax };
    }, 220);
    return () => clearTimeout(t);
  });

  // Fuzzy search
  function primeSearch() {
    if (!searchWasm) {
      loadFuzzyWasm()
        .then((mod) => (searchWasm = mod))
        .catch(() => {});
    }
    if (!searchItems.length) {
      loadCatalogSnapshot()
        .then((s) => loadSearchIndex(import.meta.env.DEV ? demo.products : s?.products))
        .then((items) => {
          searchItems = items;
          if (q.trim()) {
            const res = runFuzzySearch(q, items, searchWasm, 8);
            fuzzyHits = res.hits;
            fuzzyMeta = { ms: res.ms, engine: res.engine };
          }
        })
        .catch(() => {});
    }
  }
  $effect(() => {
    const term = q.trim();
    if (!term) {
      fuzzyHits = [];
      return;
    }
    if (searchItems.length) {
      const res = runFuzzySearch(term, searchItems, searchWasm, 8);
      fuzzyHits = res.hits;
      fuzzyMeta = { ms: res.ms, engine: res.engine };
    } else {
      primeSearch();
    }
  });
  $effect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchWrapRef && !searchWrapRef.contains(e.target as Node)) fuzzyOpen = false;
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  });

  // Drawer focus trap
  $effect(() => {
    if (!drawer) {
      sheetDrag = null;
      sidebarRef?.classList.remove('is-dragging');
      sidebarRef?.style.removeProperty('transform');
      return;
    }
    if (!window.matchMedia('(max-width:720px)').matches) return;
    const previous = document.activeElement as HTMLElement | null;
    const panel = sidebarRef;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel?.querySelector<HTMLElement>('.drawer-close')?.focus({ preventScroll: true });
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault();
        nav.closeDrawer();
      }
      if (e.key === 'Tab' && panel) {
        const items = [
          ...panel.querySelectorAll<HTMLElement>(
            'button:not(:disabled),input:not(:disabled),select:not(:disabled),a[href]'
          ),
        ].filter((n) => n.getClientRects().length);
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    }
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
      document.body.style.overflow = oldOverflow;
      previous?.focus({ preventScroll: true });
    };
  });

  // Fetch board
  $effect(() => {
    void retry;
    if (import.meta.env.DEV) return;
    const c = new AbortController();
    boardLoading = true;
    (async () => {
      try {
        let json: BoardData | undefined;
        for (const path of ['/api/snapshot/board.json', '/api/board']) {
          try {
            const r = await fetch(path, {
              signal: AbortSignal.any([c.signal, AbortSignal.timeout(8000)]),
            });
            if (r.ok) {
              const candidate = await r.json();
              if (candidate?.site && Array.isArray(candidate.posts)) {
                json = candidate;
                break;
              }
            }
          } catch {}
        }
        if (json && !c.signal.aborted) {
          board = { site: json.site, shopInfo: json.shopInfo, posts: json.posts };
          boardReady = true;
          return;
        }
        throw Error('board unavailable');
      } catch {
        if (c.signal.aborted) return;
        try {
          const fb = await fetch(SHEET_FALLBACK_URL + '?action=board', { signal: c.signal });
          if (!fb.ok) throw Error('board fallback');
          const fbJson = await fb.json();
          if (!c.signal.aborted && fbJson?.site && Array.isArray(fbJson.posts)) {
            board = { site: fbJson.site, shopInfo: fbJson.shopInfo, posts: fbJson.posts };
            boardReady = true;
          }
        } catch {}
      } finally {
        if (!c.signal.aborted) boardLoading = false;
      }
    })();
    return () => c.abort();
  });

  // Fetch catalog (Snapshot -> D1 API -> Google Sheet fallback)
  $effect(() => {
    const sq = search.q;
    const smax = search.max;
    const cat = category;
    const br = brand;
    const st = stock;
    const hv = hasVideo;
    const srt = sort;
    const sp = spec;
    const pg = page;
    const l = lang;
    const ps = snapshotPageSize;
    const rt = retry;
    const mode = dataSourceMode;
    if (import.meta.env.DEV || sq !== q || smax !== max) return;

    const c = new AbortController();
    const params = new URLSearchParams({
      q: sq,
      category: cat,
      brand: br,
      stock: st ? '1' : '0',
      video: hv ? '1' : '0',
      max: smax,
      sort: srt,
      spec: sp,
      page: String(pg),
      lang: l,
    });
    const key = params.toString();
    const cacheKey = `${mode}:${key}&snapshotSize=${ps}`;
    const hit = cache.get(cacheKey);
    const filters = JSON.stringify([cat, br, st, hv, smax, srt, sp, l]);
    const previous = presented;
    const kind: LoadMotion = !previous
      ? 'initial'
      : previous.q !== sq
        ? 'search'
        : previous.filters !== filters
          ? 'filter'
          : previous.page !== pg
            ? pg > previous.page
              ? 'next'
              : 'prev'
            : 'refresh';
    pendingMotion = kind;
    const present = (result: Data & { source?: string }) => {
      presented = { filters, q: sq, page: pg };
      data = result;
      loadedPage = pg;
      hasLoaded = true;
      motionSeq += 1;
      motion = { id: motionSeq, kind };
    };
    const force = retrySeen !== rt;
    retrySeen = rt;
    error = false;
    if (hit && Date.now() - hit.time < CACHE_TTL && !force) {
      cache.delete(cacheKey);
      cache.set(cacheKey, hit);
      present(hit.data);
      loading = false;
      return;
    }
    const remember = (result: Data) => {
      const identity = (result.source || 'd1') + ':' + result.revision;
      if (cacheRevision !== identity) {
        cache.clear();
        cacheRevision = identity;
      }
      cache.set(cacheKey, { time: Date.now(), data: result });
      if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!);
      present(result);
    };
    const local = force || mode !== 'auto' ? null : getCachedCatalogSnapshot();
    if (local) {
      remember(
        snapshotPage(
          local,
          { q: sq, category: cat, brand: br, stock: st, video: hv, max: smax, sort: srt, spec: sp, page: pg, lang: l },
          ps
        )
      );
      loading = false;
      return;
    }
    loading = true;
    (async () => {
      let result: (Data & { source?: string }) | null = null;
      if (mode === 'sheet') {
        try {
          const fbRes = await fetch(SHEET_FALLBACK_URL + '?action=catalog&' + key, { signal: c.signal });
          if (!fbRes.ok) throw Error('sheet ' + fbRes.status);
          const fbJson = await fbRes.json();
          if (!Array.isArray(fbJson.products) || !Array.isArray(fbJson.categories)) throw Error('sheet shape');
          result = { ...fbJson, source: 'sheet' };
        } catch {
          if (!c.signal.aborted) error = true;
          return;
        }
      } else {
        if (mode === 'auto') {
          const snapshot = await loadCatalogSnapshot(force);
          if (c.signal.aborted) return;
          if (snapshot) {
            result = snapshotPage(
              snapshot,
              { q: sq, category: cat, brand: br, stock: st, video: hv, max: smax, sort: srt, spec: sp, page: pg, lang: l },
              ps
            );
          }
        }
        if (!result) {
          try {
            const response = await fetch('/api/catalog?' + key, { signal: c.signal });
            if (!response.ok) throw Error('API ' + response.status);
            const json = await response.json();
            if (!Array.isArray(json.products) || !Array.isArray(json.categories)) throw Error('shape');
            result = json;
          } catch {
            if (c.signal.aborted || mode === 'd1') {
              if (!c.signal.aborted) error = true;
              return;
            }
            try {
              const fbRes = await fetch(SHEET_FALLBACK_URL + '?action=catalog&' + key, { signal: c.signal });
              if (!fbRes.ok) throw Error('fallback ' + fbRes.status);
              const fbJson = await fbRes.json();
              if (!Array.isArray(fbJson.products) || !Array.isArray(fbJson.categories)) throw Error('fallback shape');
              result = { ...fbJson, source: 'sheet' };
            } catch {
              if (!c.signal.aborted) error = true;
              return;
            }
          }
        }
      }
      if (!result || c.signal.aborted) return;
      remember(result);
    })().finally(() => {
      if (!c.signal.aborted) loading = false;
    });
    return () => c.abort();
  });

  // Scroll to top of catalog on page change
  $effect(() => {
    const pg = page;
    if (wheelScroll !== pg) return;
    wheelScroll = null;
    const top = catalogTopRef;
    if (!top) return;
    const offset = (document.querySelector('.topbar')?.getBoundingClientRect().height ?? 74) + 10;
    window.scrollTo({
      top: Math.max(0, window.scrollY + top.getBoundingClientRect().top - offset),
      behavior: 'auto',
    });
  });

  // Clamp page if exceeds pages
  $effect(() => {
    if (hasLoaded && !loading && page > pages) nav.setPage(pages);
  });

  // Deep link SKU
  $effect(() => {
    if (!deepLink) return;
    const product = data.products.find((p) => p.sku === deepLink);
    if (product) {
      deepLink = null;
      nav.setView('catalog');
      nav.setActive(product);
    }
  });

  // Restore session
  $effect(() => {
    if (restored || !resume) return;
    if (view !== resume.view) {
      restored = true;
      return;
    }
    if (
      view === 'catalog' &&
      (loading || (!hasLoaded && !error) || (loadedPage !== page && !error) || (page > pages && !error))
    ) {
      return;
    }
    if (view !== 'catalog' && (boardLoading || (view === 'home' && loading))) return;
    const frame = requestAnimationFrame(() => {
      const oldScrollRestoration = history.scrollRestoration;
      history.scrollRestoration = 'manual';
      window.scrollTo({ top: resume.scrollY, behavior: 'instant' as ScrollBehavior });
      if (resume.productSku && !active) {
        const source = getCachedCatalogSnapshot()?.products || data.products;
        const product = source.find((p) => p.sku === resume.productSku);
        if (product) nav.restoreActive(product);
      } else if (resume.postId && view === 'home' && !boardPost) {
        const post = board.posts.find((p) => p.id === resume.postId);
        if (post) nav.restorePost(post);
      }
      if (view === 'home' && (resume.productSku || resume.postId)) announcedOnce = true;
      restored = true;
      history.scrollRestoration = oldScrollRestoration;
    });
    return () => cancelAnimationFrame(frame);
  });

  // Show pinned announcement once per page load
  $effect(() => {
    if (view !== 'home') {
      pinnedOpen = false;
      return;
    }
    if (!restored || !boardReady || !pinnedPosts.length || active || boardPost || drawer || announcedOnce) return;
    announcedOnce = true;
    pinnedOpen = true;
  });

  // Detail dialog open/close
  $effect(() => {
    const d = dialogRef;
    if (!d) return;
    if (active) {
      shareStatus = '';
      if (!d.open) d.showModal();
    } else if (d.open) {
      d.close();
    }
  });

  // Clean up search return animation on view change
  $effect(() => {
    void view;
    return () => searchReturnCancel?.();
  });

  function openTopSearch() {
    if (searchReturnCancel) return;
    const input = searchInputRef;
    const wrap = searchWrapRef;
    if (!input || !wrap) return;
    const finish = async () => {
      searchReturnPhase = 'idle';
      searchFocused = true;
      scrolled = false;
      heroProgress = 0;
      showSearchFab = false;
      fuzzyOpen = true;
      await tick();
      input.focus({ preventScroll: true });
    };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      void finish();
      return;
    }
    searchReturnPhase = 'scrolling';
    fuzzyOpen = false;
    let raf = 0;
    let topFrames = 0;
    let openingAt = 0;
    const started = performance.now();
    const interrupts = ['pointerdown', 'touchstart', 'wheel', 'keydown'] as const;
    const cleanup = () => {
      if (raf) cancelAnimationFrame(raf);
      for (const ev of interrupts) window.removeEventListener(ev, cancel, true);
      searchReturnCancel = null;
    };
    const cancel = () => {
      cleanup();
      searchReturnPhase = 'idle';
    };
    searchReturnCancel = cancel;
    for (const ev of interrupts) window.addEventListener(ev, cancel, { capture: true, passive: true });
    const step = (now: number) => {
      if (!input.isConnected || !wrap.isConnected) {
        cancel();
        return;
      }
      if (!openingAt) {
        topFrames = window.scrollY <= 1 ? topFrames + 1 : 0;
        if (topFrames >= 2) {
          openingAt = now;
          scrolled = false;
          heroProgress = 0;
          searchReturnPhase = 'opening';
        } else if (now - started > 2500) {
          cancel();
          return;
        }
      } else {
        const css = getComputedStyle(wrap);
        if (
          Number(css.opacity) >= 0.999 &&
          parseFloat(css.maxHeight) >= 59.5 &&
          wrap.getBoundingClientRect().height > 20
        ) {
          cleanup();
          void finish();
          return;
        }
        if (now - openingAt > 800) {
          cancel();
          return;
        }
      }
      raf = requestAnimationFrame(step);
    };
    window.scrollTo({ top: 0, behavior: 'smooth' });
    raf = requestAnimationFrame(step);
  }

  function goHome() {
    nav.setView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function goCatalog() {
    nav.setView('catalog');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function goResources(v: ResourceView) {
    nav.setView(v);
    fuzzyOpen = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function searchResourceProduct(term: string) {
    q = term;
    category = '';
    brand = '';
    stock = false;
    hasVideo = false;
    max = '';
    spec = '';
    nav.setPage(1);
    fuzzyOpen = false;
    goCatalog();
  }
  function openSku(sku: string) {
    const hit = data.products.find((p) => p.sku.toLowerCase() === sku.toLowerCase());
    if (hit) {
      nav.setActive(hit);
      return;
    }
    q = sku;
    category = '';
    brand = '';
    stock = false;
    hasVideo = false;
    max = '';
    spec = '';
    nav.setPage(1);
    deepLink = sku;
    nav.setView('catalog');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  async function shareProduct(p: Product) {
    const url = new URL(location.href);
    url.search = '';
    url.searchParams.set('product', p.sku);
    url.hash = '';
    try {
      if (navigator.share) {
        await navigator.share({ title: p.name[lang], url: url.href });
        return;
      }
      await navigator.clipboard.writeText(url.href);
      shareStatus = lang === 'th' ? 'คัดลอกลิงก์แล้ว' : 'Link copied';
    } catch (e) {
      if ((e as Error).name !== 'AbortError') shareStatus = url.href;
    }
  }
  function choose(id: string, selectedBrand = '') {
    nav.setPage(1);
    category = id;
    brand = selectedBrand;
    spec = '';
    nav.setView('catalog');
    if (!id) expandedCat = null;
  }
  function toggleCategory(id: string, hasBrands: boolean) {
    if (!hasBrands) {
      expandedCat = null;
      choose(id, '');
      return;
    }
    const isSame = category === id;
    nav.setPage(1);
    category = id;
    brand = '';
    spec = '';
    nav.setView('catalog', true);
    expandedCat = isSame && expandedCat === id ? null : id;
  }
  function clear() {
    deepLink = null;
    const u = new URL(location.href);
    if (u.searchParams.has('product')) {
      u.searchParams.delete('product');
      history.replaceState(history.state, '', u);
    }
    q = '';
    category = '';
    brand = '';
    stock = false;
    hasVideo = false;
    max = '';
    spec = '';
    sort = 'featured';
    nav.setPage(1);
  }
</script>

<div class="app">
  {#if seasonal}
    <SeasonalNotice
      preset={seasonal.preset}
      text={seasonal.text}
      post={seasonal.post}
      {lang}
      isPreview={seasonal.isPreview}
      onOpenPost={(p) => {
        nav.setView('home');
        nav.setActivePost(p);
      }}
    />
  {/if}
  <header
    class={'topbar is-slim' +
      (scrolled ? ' is-scrolled' : '') +
      (searchFocused ? ' is-search-active' : '') +
      (searchReturnPhase === 'scrolling'
        ? ' is-search-returning'
        : searchReturnPhase === 'opening'
          ? ' is-search-opening'
          : '')}
  >
    <div class="top-inner">
      <button
        class="icon-button mobile-menu"
        onclick={() => nav.openDrawer('categories')}
        aria-controls="catalog-sidebar"
        aria-expanded={drawer && drawerMode === 'categories'}
        aria-label={w.categories}
      >
        <Menu />
      </button>
      <a
        class="brandmark"
        href="/"
        onclick={(e) => {
          e.preventDefault();
          goHome();
        }}
        aria-label="MINI RC home"
      >
        MINI <span>RC</span>
      </a>
      <nav class="top-nav" aria-label={lang === 'th' ? 'เมนูหลัก' : 'Main navigation'}>
        <button type="button" class={view === 'home' ? 'is-active' : ''} onclick={goHome}>
          <Home size={15} /><span>{w.home}</span>
        </button>
        <button
          type="button"
          class={view === 'catalog' || view === 'combos' ? 'is-active' : ''}
          onclick={goCatalog}
        >
          <LayoutGrid size={15} /><span>{w.products}</span>
        </button>
      </nav>
      <div class="search-wrap" bind:this={searchWrapRef}>
        <label class="search">
          <Search size={19} />
          <input
            bind:this={searchInputRef}
            value={q}
            onfocus={() => {
              searchFocused = true;
              primeSearch();
              fuzzyOpen = true;
            }}
            onblur={() => (searchFocused = false)}
            onkeydown={(e) => {
              if (e.key === 'Escape') fuzzyOpen = false;
              if (e.key === 'Enter') {
                fuzzyOpen = false;
                if (q.trim()) nav.setView('catalog');
              }
            }}
            oninput={(e) => {
              nav.setPage(1);
              q = e.currentTarget.value;
              fuzzyOpen = true;
              if (q.trim() && view !== 'catalog') nav.setView('catalog');
            }}
            placeholder={w.search}
            aria-label={w.search}
          />
          {#if q}
            <button
              class="icon-button"
              onclick={() => {
                nav.setPage(1);
                q = '';
                fuzzyHits = [];
                fuzzyOpen = false;
              }}
              aria-label={w.clear}
            >
              <X size={17} />
            </button>
          {/if}
        </label>
        {#if fuzzyOpen && q.trim() && fuzzyHits.length > 0}
          <div
            class="fuzzy-dropdown"
            role="listbox"
            aria-label={lang === 'th' ? 'ผลลัพธ์แนะนำ' : 'Suggested products'}
          >
            <div class="fuzzy-head">
              <span>{lang === 'th' ? 'ค้นหาด่วน (พิมพ์ผิดได้)' : 'Instant fuzzy search'}</span>
              <small>{fuzzyMeta.engine === 'wasm' ? 'Rust/WASM' : 'JS'} · {fuzzyMeta.ms} ms</small>
            </div>
            {#each fuzzyHits as hit (hit.id)}
              <button
                type="button"
                role="option"
                aria-selected="false"
                class="fuzzy-item"
                onclick={() => {
                  fuzzyOpen = false;
                  openSku(hit.sku);
                }}
              >
                <div class="fuzzy-thumb">
                  {#if hit.thumb}
                    <img src={hit.thumb} alt="" loading="lazy" />
                  {:else}
                    <Package size={16} />
                  {/if}
                </div>
                <div class="fuzzy-info">
                  <strong>{hit.name[lang]}</strong>
                  <small>{hit.sku}{hit.brand ? ' · ' + hit.brand : ''}</small>
                </div>
                <span class="fuzzy-price">
                  {hit.price === null
                    ? w.contact
                    : '฿' +
                      new Intl.NumberFormat('th-TH', {
                        maximumFractionDigits: hit.price % 1 ? 2 : 0,
                      }).format(hit.price)}
                </span>
              </button>
            {/each}
          </div>
        {/if}
      </div>
      <div class="header-actions">
        {#if view !== 'home'}
          <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
          <details
            bind:this={contactMenuRef}
            class="contact-menu"
            onkeydown={(e) => {
              if (e.key === 'Escape') {
                e.currentTarget.open = false;
                e.currentTarget.querySelector('summary')?.focus();
              }
            }}
          >
            <summary
              aria-label={lang === 'th' ? 'ติดต่อร้าน' : 'Contact shop'}
              title={lang === 'th' ? 'ติดต่อร้าน' : 'Contact shop'}
            >
              <MessageCircle size={21} aria-hidden="true" />
              <span>{lang === 'th' ? 'ติดต่อร้าน' : 'Contact shop'}</span>
            </summary>
            <div class="contact-popover"><ContactLinks {lang} info={shopContact} /></div>
          </details>
        {/if}
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
        <details
          bind:this={utilityMenuRef}
          class="utility-menu"
          onkeydown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              e.currentTarget.open = false;
              e.currentTarget.querySelector('summary')?.focus();
            }
          }}
        >
          <summary
            aria-label={lang === 'th' ? 'การตั้งค่า' : 'Settings'}
            title={lang === 'th' ? 'การตั้งค่า' : 'Settings'}
          >
            <MoreVertical size={22} />
          </summary>
          <div class="utility-popover">
            <button
              onclick={() => {
                nav.setPage(1);
                lang = lang === 'th' ? 'en' : 'th';
              }}
              aria-label={w.language}
            >
              <Globe size={19} />
              <span>{w.language}</span>
              <strong>{lang === 'th' ? 'TH' : 'EN'}</strong>
              <ChevronRight size={15} />
            </button>
            <div
              class="utility-cols"
              role="group"
              aria-label={lang === 'th' ? 'จำนวนคอลัมน์บนมือถือ' : 'Mobile grid columns'}
            >
              <div class="utility-cols-label">
                <Grid3X3 size={18} />
                <span>{lang === 'th' ? 'คอลัมน์ (มือถือ)' : 'Grid (mobile)'}</span>
              </div>
              <div class="utility-cols-options">
                {#each [2, 3, 4] as GridCols[] as n (n)}
                  <button
                    type="button"
                    class={gridCols === n ? 'is-active' : ''}
                    aria-pressed={gridCols === n}
                    onclick={() => (gridCols = n)}
                  >
                    {n}
                  </button>
                {/each}
              </div>
            </div>
            <button type="button" onclick={() => (theme = nextTheme(theme))} aria-label={w.theme}>
              {#if theme === 'liquidglass'}<Moon size={19} />{:else}<Sun size={19} />{/if}
              <span>{lang === 'th' ? 'ธีม' : 'Theme'}</span>
              <strong>
                {theme === 'liquidglass'
                  ? lang === 'th'
                    ? 'สว่าง'
                    : 'Light'
                  : lang === 'th'
                    ? 'มืด'
                    : 'Dark'}
              </strong>
              <ChevronRight size={15} />
            </button>
          </div>
        </details>
      </div>
    </div>
  </header>

  {#if view === 'home'}
    <section class="hero-banner" style={heroStyle} aria-label={board.site.heroTitle[lang]}>
      {#if seasonal?.preset && seasonal.preset.particles > 0}
        <div class={'seasonal-fx-layer is-' + seasonal.preset.id} aria-hidden="true">
          {#each Array.from({ length: seasonal.preset.particles }, (_, i) => i) as i (i)}
            <span
              class="seasonal-particle"
              style={`--x:${((i * 37 + 5) % 94) + 3}%;--s:${9 + (i % 4) * 3}px;--d:${4.2 + (i % 5) * 0.9}s;--delay:-${(i * 0.55).toFixed(2)}s;--drift:${(i % 2 === 0 ? 1 : -1) * (16 + (i % 3) * 14)}px`}
            ></span>
          {/each}
        </div>
      {/if}
      {#key heroSrc + '|' + heroMobileSrc + '|' + (board.site.heroImageKey || '') + '|' + (boardInitial ? 'pending' : 'ready')}
        <HeroArtwork
          pending={boardInitial}
          src={heroSrc}
          mobileSrc={heroMobileSrc}
          alt={board.site.heroTitle[lang]}
        />
      {/key}
      <div class="hero-bar">
        <div class="hero-bar-inner">
          <div class="hero-bar-copy">
            <p class="hero-bar-sub">{board.site.heroSubtitle[lang]}</p>
            <p class="hero-bar-hours">
              <Clock size={13} aria-hidden="true" />
              <span>{lang === 'th' ? 'เปิดทำการ: ' : 'Hours: '}{hoursSummary}</span>
            </p>
          </div>
          <div class="hero-ctas">
            <button type="button" class="primary hero-btn-primary" onclick={goCatalog}>
              <span>{lang === 'th' ? 'ดูแคตตาล็อกสินค้า' : 'Browse catalogue'}</span>
              <ArrowRight size={17} />
            </button>
            <a class="hero-btn-line" href={shopLineUrl} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={17} />
              <span>{lang === 'th' ? 'แชท LINE' : 'LINE'} {shopLineId}</span>
            </a>
            <a
              class="hero-btn-fb"
              href={shopFacebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={'Facebook ' + shopFacebookName}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path
                  d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.78-3.91 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.77-1.63 1.56v1.89h2.78l-.44 2.91h-2.34V22c4.78-.76 8.43-4.92 8.43-9.94z"
                />
              </svg>
              <span>Facebook</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  {/if}

  <div class={'shell' + (view !== 'catalog' && view !== 'combos' ? ' is-home' : '')}>
    {#key drawerMode}
      <aside
        bind:this={sidebarRef}
        id="catalog-sidebar"
        class={'sidebar drawer-' + drawerMode + (drawer ? ' is-open' : '')}
        aria-label={drawer && drawerMode === 'categories' ? w.categories : w.filters}
        role={drawer && mobileWheel ? 'dialog' : undefined}
        aria-modal={drawer && mobileWheel ? true : undefined}
      >
        <div
          class="filter-sheet-grip"
          aria-hidden="true"
          onpointerdown={(e) => {
            if (!drawer || drawerMode !== 'filters') return;
            sheetDrag = { id: e.pointerId, y: e.clientY };
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            sidebarRef?.classList.add('is-dragging');
          }}
          onpointermove={(e) => {
            if (sheetDrag?.id === e.pointerId && sidebarRef) {
              sidebarRef.style.transform = `translateY(${Math.max(0, e.clientY - sheetDrag.y)}px)`;
            }
          }}
          onpointerup={(e) => {
            const drag = sheetDrag;
            sheetDrag = null;
            sidebarRef?.classList.remove('is-dragging');
            if (drag?.id === e.pointerId && e.clientY - drag.y > 55) nav.closeDrawer();
            else sidebarRef?.style.removeProperty('transform');
          }}
          onpointercancel={() => {
            sheetDrag = null;
            sidebarRef?.classList.remove('is-dragging');
            sidebarRef?.style.removeProperty('transform');
          }}
        ></div>
        <div class="sidebar-head">
          <Menu class="drawer-category-icon" size={19} />
          <SlidersHorizontal class="drawer-filter-icon" size={19} />
          <strong class="drawer-category-label">{w.categories}</strong>
          <strong class="drawer-filter-label">{w.filters}</strong>
          <button
            class="icon-button drawer-close"
            onclick={() => nav.closeDrawer()}
            aria-label={w.close}
          >
            <X size={19} />
          </button>
        </div>
        <nav class="categories">
          <button class={'category ' + (view === 'home' ? 'selected' : '')} onclick={goHome}>
            <Home size={19} /><span>{w.home}</span><ChevronRight size={16} />
          </button>
          <button
            class={'category ' + (view === 'catalog' && !category ? 'selected' : '')}
            onclick={() => choose('')}
          >
            <Grid3X3 size={19} /><span>{w.all}</span><ChevronRight size={16} />
          </button>
          <button
            type="button"
            class={'category category-combos ' + (view === 'combos' ? 'selected' : '')}
            aria-current={view === 'combos' ? 'page' : undefined}
            onclick={() => goResources('combos')}
          >
            <Package size={19} />
            <span>{lang === 'th' ? 'ชุดสินค้า Combo Set' : 'Combo sets'}</span>
            <ChevronRight size={16} />
          </button>
          {#each topCategories as c (c.id)}
            {@const Icon = icons[c.id] || Package}
            {@const subCats = childCategories[c.id] || []}
            {@const subBrands = categoryBrands[c.id] || []}
            {@const hasSub = subCats.length > 0 || subBrands.length > 0}
            {@const isChildActive = subCats.some((sc) => sc.id === category)}
            {@const isOpen = hasSub && (expandedCat === c.id || isChildActive)}
            <div class={'category-group' + (isOpen ? ' is-open' : '')}>
              <button
                type="button"
                class={'category ' +
                  (view === 'catalog' && (category === c.id || isChildActive) ? 'selected' : '')}
                aria-expanded={hasSub ? isOpen : undefined}
                onclick={() => toggleCategory(c.id, hasSub)}
              >
                <Icon size={19} />
                <span>{c.name[lang]}</span>
                {#if hasSub}
                  <ChevronDown size={16} class="cat-chevron" />
                {:else}
                  <ChevronRight size={15} />
                {/if}
              </button>
              {#if isOpen}
                <div class="category-sub" role="group" aria-label={c.name[lang]}>
                  <button
                    type="button"
                    class={category === c.id && !brand ? 'selected' : ''}
                    onclick={() => choose(c.id, '')}
                  >
                    {lang === 'th' ? 'ทั้งหมดในหมวดนี้' : 'All in category'}
                  </button>
                  {#each subCats as sc (sc.id)}
                    <button
                      type="button"
                      class={category === sc.id ? 'selected' : ''}
                      onclick={() => choose(sc.id, '')}
                    >
                      {sc.name[lang]}
                    </button>
                  {/each}
                  {#each subBrands as b (b)}
                    <button
                      type="button"
                      class={category === c.id && brand === b ? 'selected' : ''}
                      onclick={() => choose(c.id, b)}
                    >
                      {b}
                    </button>
                  {/each}
                </div>
              {/if}
            </div>
          {/each}
        </nav>
        {#if view === 'catalog'}
          <div class="filter-content">
            <div class="filter-head">
              <SlidersHorizontal size={19} />
              <strong>{w.filters}</strong>
              {#if any}
                <button class="clear-link" onclick={clear}>{w.clear}</button>
              {/if}
            </div>
            <div class="filter-group">
              <div class="filter-field">
                <span>{w.brand}</span>
                <AppSelect
                  label={w.brand}
                  value={brand}
                  onChange={(v) => {
                    nav.setPage(1);
                    brand = v;
                  }}
                  options={[
                    { value: '', label: lang === 'th' ? 'ทั้งหมด' : 'All' },
                    ...brands.map((b) => ({ value: b, label: b })),
                  ]}
                  inline
                />
              </div>
              <label>
                {w.max}
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={max}
                  oninput={(e) => {
                    nav.setPage(1);
                    max = e.currentTarget.value;
                  }}
                  placeholder="฿ —"
                />
              </label>
              <label class="check">
                <input
                  type="checkbox"
                  checked={stock}
                  onchange={(e) => {
                    nav.setPage(1);
                    stock = e.currentTarget.checked;
                  }}
                />
                {w.stock}
              </label>
              <label class="check">
                <input
                  type="checkbox"
                  checked={hasVideo}
                  onchange={(e) => {
                    nav.setPage(1);
                    hasVideo = e.currentTarget.checked;
                  }}
                />
                {lang === 'th' ? 'เฉพาะสินค้าที่มีวิดีโอ' : 'Products with video only'}
              </label>
            </div>
            {#each facets as f (f.label.en)}
              <div class="filter-group">
                <div class="filter-field">
                  <span>{f.label[lang]}</span>
                  <AppSelect
                    label={f.label[lang]}
                    value={spec.startsWith(f.label.en + '|||') ? spec : ''}
                    onChange={(v) => {
                      nav.setPage(1);
                      spec = v;
                    }}
                    options={[
                      { value: '', label: lang === 'th' ? 'ทั้งหมด' : 'All' },
                      ...f.values.map((v) => ({ value: f.label.en + '|||' + v.en, label: v[lang] })),
                    ]}
                    inline
                  />
                </div>
              </div>
            {/each}
          </div>
          <div class="filter-sheet-actions">
            <button class="apply" onclick={() => nav.closeDrawer()}>{w.apply}</button>
          </div>
        {/if}
      </aside>
    {/key}
    {#if drawer}
      <button class="overlay" aria-label={w.close} onclick={() => nav.closeDrawer()}></button>
    {/if}

    <main class="main">
      {#if view === 'home'}
        <ResourceNav {lang} onOpen={goResources} />
        <Board
          posts={board.posts}
          products={data.products}
          {lang}
          loading={boardInitial}
          skeletonVisible={showBoardSkeleton}
          productsLoading={loading && !hasLoaded}
          productsSkeletonVisible={showSkeleton}
          onBrowseAll={goCatalog}
          onSelectProduct={(p) => nav.setActive(p)}
          activePost={boardPost}
          onActivePost={(p) => nav.setActivePost(p)}
          fullView={boardFull}
          onFullView={(f) => nav.setBoardFull(f)}
          onOpenSku={openSku}
          money={(p) => money(p, lang, w.contact)}
          statusLabel={status}
        />
      {:else if view !== 'catalog'}
        {#key view}
          <ShopResources
            {view}
            {lang}
            lineUrl={shopLineUrl}
            shopInfo={board.shopInfo}
            {theme}
            onOpen={goResources}
            onSearch={searchResourceProduct}
          />
        {/key}
      {:else}
        <div class="breadcrumbs">
          <button onclick={goHome}>{w.home}</button>
          <ChevronRight size={13} />
          <button onclick={clear}>{w.products}</button>
          {#if category}
            <ChevronRight size={13} />
            <span>{categoryName(category)}</span>
          {/if}
        </div>
        <div class="title-row">
          <h1>{category ? categoryName(category) : w.all}<i></i></h1>
          {#if data.demo}
            <span class="demo-label"><Info size={15} />{w.demo}</span>
          {/if}
        </div>
        <div class="toolbar" bind:this={catalogTopRef}>
          <div class="total">
            <strong>{loading && !hasLoaded ? '…' : total}</strong> {w.count}
          </div>
          <button
            class="mobile-filter"
            onclick={() => nav.openDrawer('filters')}
            aria-controls="catalog-sidebar"
            aria-expanded={drawer && drawerMode === 'filters'}
          >
            <SlidersHorizontal size={17} />{w.filters}
          </button>
          {#if any}
            <button class="toolbar-clear" onclick={clear}>{w.clear}</button>
          {/if}
          <div class="sort">
            <span class="sort-label">{w.sort}</span>
            <AppSelect
              label={w.sort}
              value={sort}
              onChange={(v) => {
                nav.setPage(1);
                sort = v as Sort;
              }}
              options={[
                { value: 'featured', label: w.featured },
                { value: 'price-asc', label: w.priceAsc },
                { value: 'price-desc', label: w.priceDesc },
                { value: 'name', label: w.name },
              ]}
            />
          </div>
        </div>
        {#if chips.length > 0}
          <div class="filter-chips">
            {#each chips as [label, remove], i (i)}
              <button
                onclick={() => {
                  nav.setPage(1);
                  remove();
                }}
                aria-label={w.clear + ' ' + label}
              >
                {label}<X size={14} />
              </button>
            {/each}
          </div>
        {/if}
        {#if (loading || changingPage) && !error}
          <span class="motion-sr" role="status">{w.loading}</span>
        {/if}
        {#if error && !changingPage && products.length > 0}
          <div class="catalog-error" role="alert">
            {w.error} <button onclick={() => (retry += 1)}>{w.retry}</button>
          </div>
        {/if}
        {#if (!error && changingPage) || (loading && (!hasLoaded || (pendingMotion === 'filter' && showSkeleton)))}
          <div
            class={'grid catalog-skeleton-grid' +
              (changingPage ? ' catalog-page-skeleton' : !showSkeleton ? ' skeleton-quiet' : '')}
            role="status"
            aria-label={w.loading}
            aria-busy="true"
          >
            {#each Array.from({ length: skeletonCount }, (_, i) => i) as i (i)}
              <div class="skeleton-card"><div></div><span></span><span></span><span></span></div>
            {/each}
          </div>
        {:else if error && (changingPage || !products.length)}
          <div class="state">
            <Info />
            <h2>{w.error}</h2>
            <button class="primary" onclick={() => (retry += 1)}>{w.retry}</button>
          </div>
        {:else if products.length === 0}
          <div class="state">
            <Package size={42} />
            <h2>{any ? w.empty : w.noInventory}</h2>
            <p>{any ? w.emptySub : w.noInventorySub}</p>
            {#if any}
              <button class="primary" onclick={clear}>{w.clear}</button>
            {/if}
          </div>
        {:else}
          <div
            class={'grid catalog-motion motion-' + motion.kind + (loading ? ' catalog-retain' : '')}
            aria-busy={loading}
          >
            {#each products as p, i (p.id)}
              <button class="card" type="button" onclick={() => nav.setActive(p)}>
                <div class="media">
                  <Pic {p} priority={i < 3} {lang} cardColumns={gridCols} />
                  <span class={'status ' + p.availability}>{status(p)}</span>
                  <ProductVideoBadge {p} {lang} />
                </div>
                <div class="card-body">
                  <div class="sku">{p.sku}</div>
                  <h2 title={p.name[lang]}>{p.name[lang]}</h2>
                  <div class="spec-line">
                    {#each p.specs.slice(0, 2) as s, si (si)}
                      <span>{s.value[lang]}</span>
                    {/each}
                  </div>
                  <div class="card-bottom">
                    <strong>{money(p, lang, w.contact)}</strong>
                    <span class="details-arrow" aria-label={w.view}><ChevronRight size={20} /></span>
                  </div>
                </div>
              </button>
            {/each}
          </div>
        {/if}
        {#if !error}
          {#if (theme === 'obsidian' || theme === 'liquidglass') && mobileWheel}
            {#if pages > 1}
              <WheelPagination
                {page}
                totalPages={pages}
                loading={loading || changingPage}
                {lang}
                onChange={(next) => {
                  wheelScroll = next;
                  nav.goPage(next);
                }}
              />
            {/if}
          {:else}
            <Pagination
              {page}
              totalPages={pages}
              totalItems={total}
              loading={loading || changingPage}
              {lang}
              onChange={(next) => {
                wheelScroll = next;
                nav.goPage(next);
              }}
            />
          {/if}
        {/if}
      {/if}
    </main>
  </div>

  <footer class="catalog-footer">
    <div class="footer-inner">
      <div class="footer-overview">
        <div class="footer-brand">
          <strong>MINI <span>RC</span></strong>
          <span>{w.catalog}</span>
        </div>
        <nav class="footer-resources" aria-label={lang === 'th' ? 'ข้อมูลร้าน' : 'Shop information'}>
          <button type="button" onclick={() => goResources('downloads')}>
            <Download size={18} aria-hidden="true" />
            <span>{lang === 'th' ? 'ศูนย์ดาวน์โหลด' : 'Download center'}</span>
          </button>
          <button type="button" onclick={() => goResources('location')}>
            <MapPin size={18} aria-hidden="true" />
            <span>{lang === 'th' ? 'แผนที่ร้าน' : 'Shop location'}</span>
          </button>
        </nav>
        <div class="footer-schedule">
          <div class="footer-section-title">
            <Clock size={16} aria-hidden="true" />
            {lang === 'th' ? 'เวลาให้บริการ' : 'Business hours'}
          </div>
          <dl class="footer-hours-list">
            <div><dt>{lang === 'th' ? 'จันทร์–ศุกร์' : 'Monday–Friday'}</dt><dd>{weekdayHours}</dd></div>
            <div><dt>{lang === 'th' ? 'เสาร์' : 'Saturday'}</dt><dd>{saturdayHours}</dd></div>
            <div><dt>{lang === 'th' ? 'อาทิตย์' : 'Sunday'}</dt><dd class="footer-closed">{sundayHours}</dd></div>
          </dl>
          <small class="footer-hours-note">
            {board.shopInfo?.hours?.note?.[lang] || SHOP_HOURS_NOTE[lang]}
          </small>
        </div>
      </div>
      <div class="footer-contact">
        <div class="footer-section-title">{lang === 'th' ? 'ติดต่อร้านค้า' : 'Contact shop'}</div>
        <ContactLinks {lang} compact info={shopContact} />
      </div>
      <div class="footer-credit">
        <span>© {new Date().getFullYear()} MINI RC. All rights reserved.</span>
        <span>Designed &amp; Developed by <strong>PHANToM</strong></span>
      </div>
    </div>
  </footer>

  {#if view === 'home' && pinnedOpen && pinnedPosts.length > 0 && !active && !boardPost}
    <PinnedAnnouncement
      posts={pinnedPosts}
      {lang}
      onClose={() => (pinnedOpen = false)}
      onRead={(p) => {
        pinnedOpen = false;
        nav.setActivePost(p);
      }}
    />
  {/if}

  <dialog
    class="detail-dialog"
    bind:this={dialogRef}
    oncancel={(e) => {
      e.preventDefault();
      nav.setActive(null);
    }}
    onclick={(e) => {
      if (e.target === dialogRef) nav.setActive(null);
    }}
  >
    {#if active}
      <div class="detail">
        <button
          class="detail-close icon-button"
          onclick={() => nav.setActive(null)}
          aria-label={w.close}
        >
          <X size={23} />
        </button>
        {#key active.id}
          <Gallery
            p={active}
            {lang}
            full={galleryFull}
            onFullChange={(f) => nav.setGalleryFull(f)}
            initialIndex={galleryState.sku === active.sku ? galleryState.index : 0}
            onIndexChange={(i) => {
              galleryState =
                galleryState.sku === active.sku && galleryState.index === i
                  ? galleryState
                  : { sku: active.sku, index: i };
            }}
          />
        {/key}
        <div class="detail-info">
          <div class="sku">{active.sku} · {categoryName(active.category)}</div>
          <h2>{active.name[lang]}</h2>
          <div class="detail-price">{money(active, lang, w.contact)}</div>
          <div class="capture-row">
            <button
              type="button"
              class="primary capture-btn"
              onclick={() => nav.setCaptureProduct(active)}
            >
              <Camera size={18} />{w.capture}
            </button>
          </div>
          <div class="detail-contact"><ContactLinks {lang} compact info={shopContact} /></div>
          <button class="share-product" onclick={() => shareProduct(active)}>{w.share}</button>
          {#if shareStatus}
            <p class="share-result" role="status">{shareStatus}</p>
          {/if}
          <div class="detail-availability"><Check size={16} />{status(active)}</div>
          <p>{active.description[lang]}</p>
          <h3>{w.specs}</h3>
          <dl>
            {#if active.brand}
              <div><dt>{w.brand}</dt><dd>{active.brand}</dd></div>
            {/if}
            {#each active.specs as s, i (i)}
              <div><dt>{s.label[lang]}</dt><dd>{s.value[lang]}</dd></div>
            {/each}
          </dl>
        </div>
      </div>
    {/if}
  </dialog>

  {#if showSearchFab && !searchFocused && searchReturnPhase === 'idle' && !drawer && !active && !captureProduct && !boardPost}
    <button
      type="button"
      class="mobile-search-fab"
      onclick={openTopSearch}
      aria-label={w.search}
      title={w.search}
    >
      <Search size={23} />
    </button>
  {/if}

  {#if captureProduct}
    <ShareCard
      product={captureProduct}
      categoryName={categoryName(captureProduct.category)}
      statusText={status(captureProduct)}
      priceText={money(captureProduct, lang, w.contact)}
      {lang}
      lineId={shopLineId}
      tel={shopPhone}
      onClose={() => nav.setCaptureProduct(null)}
    />
  {/if}
</div>
