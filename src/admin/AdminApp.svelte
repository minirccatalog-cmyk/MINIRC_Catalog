<script lang="ts">
  import {
    Menu,
    Package,
    Layers,
    Tag,
    Megaphone,
    Store,
    Database,
    ExternalLink,
    LogOut,
    X,
    Sun,
    Moon,
    ShieldCheck,
  } from '@lucide/svelte';
  import { loadGoogleScript, type AdminView } from './api';
  import { switchThemeWithTransition } from '../themeTransition';
  import ProductsView from './ProductsView.svelte';
  import TaxonomyView from './TaxonomyView.svelte';
  import BoardView from './BoardView.svelte';
  import ShopInfoView from './ShopInfoView.svelte';
  import SyncMediaView from './SyncMediaView.svelte';
  import AdminsView from './AdminsView.svelte';

  let authenticated = $state(false);
  let checkingAuth = $state(true);
  let loginMsg = $state('กำลังตรวจสอบสิทธิ์การเข้าใช้งาน…');
  let googleBtnWrap: HTMLDivElement | undefined = $state();

  let activeView = $state<AdminView>('products');
  let navOpen = $state(false);
  let toast = $state<{ msg: string; isErr: boolean } | null>(null);
  let toastTimer: ReturnType<typeof setTimeout> | null = null;

  type AdminTheme = 'liquidglass' | 'obsidian';
  const savedTheme = (() => {
    try {
      return localStorage.getItem('minirc-theme');
    } catch {
      return null;
    }
  })();
  let theme = $state<AdminTheme>(
    savedTheme === 'liquidglass' ? 'liquidglass' : 'obsidian'
  );

  $effect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('minirc-theme', theme);
    } catch {}
  });

  let categories = $state<any[]>([]);
  let brands = $state<any[]>([]);
  let categoryCounts = $state<Record<string, number>>({});
  let brandCounts = $state<Record<string, number>>({});
  let totalProducts = $state(0);
  let syncStatus = $state<any>(null);
  let nextSyncText = $state('');

  $effect(() => {
    const updateCountdown = () => {
      const now = new Date();
      const next = new Date(now);
      next.setMinutes(60, 0, 0);
      const sec = Math.max(0, Math.floor((next.getTime() - now.getTime()) / 1000));
      const mm = String(Math.floor(sec / 60)).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      nextSyncText = `${mm}:${ss}`;
    };
    updateCountdown();
    const t = setInterval(updateCountdown, 1000);
    return () => clearInterval(t);
  });

  function showToast(msg: string, isErr = false) {
    toast = { msg, isErr };
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast = null), isErr ? 5000 : 3200);
  }

  function go(view: AdminView) {
    activeView = view;
    navOpen = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleMetaUpdate(meta: {
    categories: any[];
    brands: any[];
    categoryCounts: Record<string, number>;
    brandCounts: Record<string, number>;
    total: number;
    status?: any;
  }) {
    categories = meta.categories;
    brands = meta.brands;
    categoryCounts = meta.categoryCounts;
    brandCounts = meta.brandCounts;
    totalProducts = meta.total;
    if (meta.status) syncStatus = meta.status;
  }

  async function refreshMeta() {
    try {
      const r = await fetch('/api/admin?action=rpc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ method: 'adminList', args: ['', 1, {}] }),
      });
      if (!r.ok) return;
      const d = await r.json();
      const res = d.result;
      if (res) {
        categories = res.categories || categories;
        brands = res.brands || brands;
        categoryCounts = res.categoryCounts || {};
        brandCounts = res.brandCounts || {};
        totalProducts = res.counts?.all ?? res.total ?? totalProducts;
        if (res.status) syncStatus = res.status;
      }
    } catch {}
  }

  async function logout() {
    try {
      await fetch('/api/admin?action=logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: '{}',
      });
    } catch {}
    location.reload();
  }

  $effect(() => {
    (async () => {
      try {
        const r = await fetch('/api/admin?action=session', { credentials: 'same-origin' });
        const d = await r.json();
        if (d.authenticated) {
          authenticated = true;
          checkingAuth = false;
          return;
        }
        loginMsg = 'เข้าสู่ระบบด้วยบัญชี Google ที่ได้รับสิทธิ์ผู้ดูแลร้าน';
        checkingAuth = false;
        await loadGoogleScript();
        const g = (window as any).google;
        if (g?.accounts?.id && googleBtnWrap) {
          g.accounts.id.initialize({
            client_id: d.clientId,
            nonce: d.nonce,
            callback: async (resp: { credential: string }) => {
              loginMsg = 'กำลังยืนยันบัญชี…';
              const lr = await fetch('/api/admin?action=login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'same-origin',
                body: JSON.stringify({ credential: resp.credential }),
              });
              const ld = await lr.json().catch(() => ({}));
              if (lr.ok && ld.authenticated) {
                authenticated = true;
              } else {
                loginMsg = ld.error || 'บัญชีนี้ไม่มีสิทธิ์เข้าใช้งาน';
              }
            },
          });
          g.accounts.id.renderButton(googleBtnWrap, {
            theme: 'filled_black',
            size: 'large',
            shape: 'pill',
            text: 'signin_with',
          });
        }
      } catch {
        checkingAuth = false;
        loginMsg = 'ไม่สามารถเชื่อมต่อระบบยืนยันตัวตนได้ (ตรวจสอบการตั้งค่า Vercel / API)';
      }
    })();
  });
</script>

{#if !authenticated}
  <div class="adm-login">
    <div class="adm-login-card">
      <div class="adm-logo">MINI <span>RC</span></div>
      <h1 style="margin:0;font-size:19px">เข้าสู่ระบบจัดการร้านค้า</h1>
      <p class="subtle">{checkingAuth ? 'กำลังตรวจสอบเซสชัน…' : loginMsg}</p>
      <div class="adm-login-btn-wrap" bind:this={googleBtnWrap}></div>
      <a href="/" class="subtle" style="text-decoration:none">← กลับหน้าร้าน</a>
    </div>
  </div>
{:else}
  <header class="adm-header">
    <button
      type="button"
      class="adm-menu-btn"
      aria-label="เปิดเมนู"
      aria-expanded={navOpen}
      onclick={() => (navOpen = !navOpen)}
    >
      <Menu size={20} />
    </button>
    <div class="adm-logo">MINI <span>RC</span></div>
    <span class="adm-header-badge">ระบบจัดการร้าน</span>
    <div class="adm-header-right">
      <button
        type="button"
        class="adm-theme-btn"
        onclick={() => {
          const next = theme === 'liquidglass' ? 'obsidian' : 'liquidglass';
          switchThemeWithTransition(next, () => (theme = next));
        }}
        aria-label={theme === 'liquidglass' ? 'สลับเป็นโหมดมืด' : 'สลับเป็นโหมดสว่าง'}
        title={theme === 'liquidglass' ? 'สลับเป็นโหมดมืด' : 'สลับเป็นโหมดสว่าง'}
      >
        {#if theme === 'liquidglass'}
          <Moon size={16} />
          <span class="adm-theme-label">มืด</span>
        {:else}
          <Sun size={16} />
          <span class="adm-theme-label">สว่าง</span>
        {/if}
      </button>
      <button
        type="button"
        class="adm-status-pill"
        onclick={() => go('sync')}
        title="คลิกเพื่อดูรายละเอียดและกดสำรองข้อมูลทันที"
        style="cursor:pointer"
      >
        <span class={'adm-dot' + (syncStatus?.error ? ' err' : syncStatus?.dirty ? ' dirty' : '')}></span>
        <span>
          {syncStatus?.error
            ? 'สำรองข้อมูลมีปัญหา'
            : syncStatus?.dirty
              ? `รอสำรองอัตโนมัติ (${nextSyncText})`
              : syncStatus?.revision
                ? `อัปเดตล่าสุดแล้ว`
                : 'พร้อมใช้งาน'}
        </span>
      </button>
    </div>
  </header>

  <div class={'adm-shell' + (navOpen ? ' is-nav-open' : '')}>
    <aside class="adm-sidebar" aria-label="เมนูจัดการร้านค้า">
      <div class="adm-nav-group">
        <div class="adm-nav-group-label">การจัดการสินค้า</div>
        <button
          type="button"
          class={'adm-nav-item' + (activeView === 'products' ? ' is-active' : '')}
          onclick={() => go('products')}
        >
          <Package size={17} />
          <span>สินค้า</span>
          {#if totalProducts}<span class="adm-nav-badge">{totalProducts}</span>{/if}
        </button>
        <button
          type="button"
          class={'adm-nav-item' + (activeView === 'categories' ? ' is-active' : '')}
          onclick={() => go('categories')}
        >
          <Layers size={17} />
          <span>หมวดหมู่</span>
          {#if categories.length}<span class="adm-nav-badge">{categories.length}</span>{/if}
        </button>
        <button
          type="button"
          class={'adm-nav-item' + (activeView === 'brands' ? ' is-active' : '')}
          onclick={() => go('brands')}
        >
          <Tag size={17} />
          <span>แบรนด์</span>
          {#if brands.length}<span class="adm-nav-badge">{brands.length}</span>{/if}
        </button>
      </div>

      <div class="adm-nav-group">
        <div class="adm-nav-group-label">คอนเทนต์และหน้าร้าน</div>
        <button
          type="button"
          class={'adm-nav-item' + (activeView === 'board' ? ' is-active' : '')}
          onclick={() => go('board')}
        >
          <Megaphone size={17} />
          <span>กระดานอัปเดต</span>
        </button>
        <button
          type="button"
          class={'adm-nav-item' + (activeView === 'shopInfo' ? ' is-active' : '')}
          onclick={() => go('shopInfo')}
        >
          <Store size={17} />
          <span>ข้อมูลร้านค้า</span>
        </button>
      </div>

      <div class="adm-nav-group">
        <div class="adm-nav-group-label">ระบบและพื้นที่เก็บข้อมูล</div>
        <button
          type="button"
          class={'adm-nav-item' + (activeView === 'sync' ? ' is-active' : '')}
          onclick={() => go('sync')}
        >
          <Database size={17} />
          <span>สำรองข้อมูล & พื้นที่</span>
        </button>
        <button
          type="button"
          class={'adm-nav-item' + (activeView === 'admins' ? ' is-active' : '')}
          onclick={() => go('admins')}
        >
          <ShieldCheck size={17} />
          <span>จัดการแอดมิน</span>
        </button>
      </div>

      <div class="adm-sidebar-foot">
        <a href="/" class="adm-sidebar-link" target="_blank" rel="noopener noreferrer">
          <ExternalLink size={15} />
          <span>เปิดหน้าร้าน</span>
        </a>
        <button
          type="button"
          class="adm-nav-item adm-logout-btn"
          onclick={logout}
        >
          <LogOut size={16} />
          <span>ออกจากระบบ</span>
        </button>
      </div>
    </aside>

    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="adm-overlay" onclick={() => (navOpen = false)}></div>

    <main class="adm-main">
      {#if activeView === 'products'}
        <ProductsView
          {categories}
          {brands}
          onMetaUpdate={handleMetaUpdate}
          onToast={showToast}
        />
      {:else if activeView === 'categories'}
        <TaxonomyView
          mode="categories"
          {categories}
          {brands}
          {categoryCounts}
          {brandCounts}
          onRefresh={refreshMeta}
          onToast={showToast}
        />
      {:else if activeView === 'brands'}
        <TaxonomyView
          mode="brands"
          {categories}
          {brands}
          {categoryCounts}
          {brandCounts}
          onRefresh={refreshMeta}
          onToast={showToast}
        />
      {:else if activeView === 'board'}
        <BoardView onToast={showToast} />
      {:else if activeView === 'shopInfo'}
        <ShopInfoView onToast={showToast} />
      {:else if activeView === 'admins'}
        <AdminsView onToast={showToast} />
      {:else}
        <SyncMediaView onToast={showToast} {syncStatus} {nextSyncText} />
      {/if}
    </main>
  </div>
{/if}

{#if toast}
  <div class={'adm-toast' + (toast.isErr ? ' err' : '')} role="status">
    <span>{toast.msg}</span>
    <button type="button" class="quiet" onclick={() => (toast = null)} aria-label="ปิด">
      <X size={15} />
    </button>
  </div>
{/if}
