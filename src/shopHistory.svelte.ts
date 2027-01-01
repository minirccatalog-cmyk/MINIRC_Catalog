import type { BoardPost, Product } from './types';
import type { ResourceView } from './ResourceNav.svelte';

export type View = 'home' | 'catalog' | ResourceView;
export type DrawerMode = 'categories' | 'filters';
export type ShopFilters = {
  q: string;
  category: string;
  brand: string;
  stock: boolean;
  hasVideo: boolean;
  max: string;
  spec: string;
  sort: 'featured' | 'price-asc' | 'price-desc' | 'name';
};
export type NavState = {
  filters: ShopFilters;
  view: View;
  page: number;
  drawer: boolean;
  drawerMode: DrawerMode;
  active: Product | null;
  captureProduct: Product | null;
  boardPost: BoardPost | null;
  galleryFull: boolean;
  boardFull: boolean;
};

const KEY = 'minircNavigation';
const empty = {
  drawer: false,
  active: null,
  captureProduct: null,
  boardPost: null,
  galleryFull: false,
  boardFull: false,
} as const;

export function createShopHistory(
  initialView: View,
  initialPage: number,
  initialFilters: ShopFilters,
  onPop: (filters: ShopFilters) => void
) {
  let state = $state<NavState>({
    filters: { ...initialFilters },
    view: initialView,
    page: initialPage,
    drawerMode: 'categories',
    ...empty,
  });
  let original = history.state?.[KEY] as NavState | undefined;

  const write = (next: NavState, mode: 'push' | 'replace') => {
    try {
      history[mode === 'push' ? 'pushState' : 'replaceState'](
        { ...history.state, [KEY]: JSON.parse(JSON.stringify(next)) },
        ''
      );
    } catch {}
    state = next;
  };

  function init() {
    try {
      history.replaceState(
        { ...history.state, [KEY]: JSON.parse(JSON.stringify(state)) },
        ''
      );
    } catch {}
    const pop = (e: PopStateEvent) => {
      const stored = e.state?.[KEY] as NavState | undefined;
      if (!stored) return;
      const old = state;
      const next =
        old.drawer && old.view === stored.view && !stored.drawer
          ? {
              ...stored,
              page: old.page,
              filters: old.filters,
              drawerMode: old.drawerMode,
            }
          : stored;
      if (next !== stored) {
        try {
          history.replaceState({ ...e.state, [KEY]: JSON.parse(JSON.stringify(next)) }, '');
        } catch {}
      }
      onPop(next.filters);
      state = next;
    };
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  }

  const close = (patch: Partial<NavState>) => {
    if (history.state?.[KEY]) {
      history.back();
      return;
    }
    write({ ...state, ...patch }, 'replace');
  };

  return {
    get state() {
      return state;
    },
    init,
    setView(view: View, preserveDrawer = false) {
      const n = state;
      if (n.view === view) {
        if (n.drawer && !preserveDrawer) close({ drawer: false });
        return;
      }
      if (n.drawer && preserveDrawer) {
        const base = { ...n, ...empty, view };
        write(base, 'replace');
        write({ ...base, drawer: true }, 'push');
        return;
      }
      write({ ...n, ...empty, view }, n.drawer || n.boardPost ? 'replace' : 'push');
    },
    syncFilters(filters: ShopFilters) {
      const n = state;
      if (JSON.stringify(n.filters) !== JSON.stringify(filters)) {
        write({ ...n, filters }, 'replace');
      }
    },
    setPage(page: number) {
      const n = state;
      if (n.page !== page) write({ ...n, page }, 'replace');
    },
    goPage(page: number) {
      const n = state;
      if (n.page !== page) write({ ...n, page }, 'push');
    },
    openDrawer(drawerMode: DrawerMode) {
      const n = state;
      write({ ...n, drawerMode, drawer: true }, n.drawer ? 'replace' : 'push');
    },
    closeDrawer() {
      if (state.drawer) close({ drawer: false });
    },
    setActive(active: Product | null) {
      const n = state;
      if (active) {
        if (n.active?.id === active.id) return;
        write({ ...n, ...empty, active }, n.boardPost || n.drawer || n.active ? 'replace' : 'push');
      } else if (n.active) {
        if (n.galleryFull) close({ galleryFull: false });
        else close({ active: null, captureProduct: null });
      }
    },
    restoreActive(active: Product) {
      const n = state;
      write(
        { ...n, ...empty, active },
        original?.active?.sku === active.sku && !original.galleryFull && !original.captureProduct
          ? 'replace'
          : 'push'
      );
    },
    restorePost(boardPost: BoardPost) {
      const n = state;
      write(
        { ...n, ...empty, boardPost },
        original?.boardPost?.id === boardPost.id && !original.boardFull ? 'replace' : 'push'
      );
    },
    setCaptureProduct(captureProduct: Product | null) {
      const n = state;
      if (captureProduct) {
        if (!n.captureProduct) write({ ...n, captureProduct }, 'push');
      } else if (n.captureProduct) {
        close({ captureProduct: null });
      }
    },
    setActivePost(boardPost: BoardPost | null) {
      const n = state;
      if (boardPost) {
        if (n.boardPost?.id !== boardPost.id) {
          write({ ...n, ...empty, boardPost }, n.boardPost ? 'replace' : 'push');
        }
      } else if (n.boardPost) {
        if (n.boardFull) close({ boardFull: false });
        else close({ boardPost: null });
      }
    },
    setGalleryFull(galleryFull: boolean) {
      const n = state;
      if (galleryFull && !n.galleryFull) write({ ...n, galleryFull: true }, 'push');
      else if (!galleryFull && n.galleryFull) close({ galleryFull: false });
    },
    setBoardFull(boardFull: boolean) {
      const n = state;
      if (boardFull && !n.boardFull) write({ ...n, boardFull: true }, 'push');
      else if (!boardFull && n.boardFull) close({ boardFull: false });
    },
  };
}
