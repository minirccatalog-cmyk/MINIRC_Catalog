import type { Localized, Product } from './types';

export type SearchItem = {
  id: string;
  sku: string;
  name: Localized;
  category: string;
  brand: string;
  price: number | null;
  currency: string;
  availability: string;
  thumb: string;
  haystack?: string;
};

export type SearchHit = SearchItem & { score: number };

type WasmExports = {
  memory: WebAssembly.Memory;
  query_ptr: () => number;
  text_ptr: () => number;
  max_query: () => number;
  max_text: () => number;
  score_match: (qBytes: number, tBytes: number) => number;
};

const encoder = new TextEncoder();
let wasmPromise: Promise<WasmExports | null> | null = null;
let indexPromise: Promise<SearchItem[]> | null = null;

export function loadFuzzyWasm(): Promise<WasmExports | null> {
  if (!wasmPromise) {
    wasmPromise = (async () => {
      try {
        if (typeof WebAssembly === 'undefined') return null;
        const res = await fetch('/search_fuzzy.wasm');
        if (!res.ok) return null;
        const bytes = await res.arrayBuffer();
        const { instance } = await WebAssembly.instantiate(bytes);
        return instance.exports as unknown as WasmExports;
      } catch {
        return null;
      }
    })();
  }
  return wasmPromise;
}

function buildHaystack(it: SearchItem): string {
  const parts = [it.sku, it.name.th, it.name.en !== it.name.th ? it.name.en : '', it.brand];
  return parts.filter(Boolean).join(' ').slice(0, 260);
}

export function loadSearchIndex(fallbackProducts?: Product[]): Promise<SearchItem[]> {
  if (!indexPromise) {
    indexPromise = (async () => {
      if (import.meta.env.DEV && fallbackProducts) {
        return fallbackProducts.map((p) => {
          const item: SearchItem = {
            id: p.id,
            sku: p.sku,
            name: p.name,
            category: p.category,
            brand: p.brand,
            price: p.price,
            currency: p.currency,
            availability: p.availability,
            thumb: p.images[0]?.thumb || p.images[0]?.url || '',
          };
          item.haystack = buildHaystack(item);
          return item;
        });
      }
      const r = await fetch('/api/search-index');
      if (!r.ok) throw Error('search-index');
      const d = await r.json();
      const raw: SearchItem[] = Array.isArray(d?.items) ? d.items : [];
      return raw.map((it) => ({ ...it, haystack: buildHaystack(it) }));
    })().catch((e) => {
      indexPromise = null;
      throw e;
    });
  }
  return indexPromise;
}

function jsFallbackScore(q: string, text: string): number {
  const ql = q.toLowerCase();
  const tl = text.toLowerCase();
  const pos = tl.indexOf(ql);
  if (pos === 0) return 900;
  if (pos > 0) return 750;
  const tokens = ql.split(/[\s\-_/.,()]+/).filter(Boolean);
  if (tokens.length > 1 && tokens.every((t) => tl.includes(t))) return 600;
  return 0;
}

export function runFuzzySearch(
  query: string,
  items: SearchItem[],
  wasm: WasmExports | null,
  limit = 8
): { hits: SearchHit[]; ms: number; engine: 'wasm' | 'js' } {
  const trimmed = query.trim();
  if (!trimmed || !items.length) return { hits: [], ms: 0, engine: wasm ? 'wasm' : 'js' };

  const t0 = performance.now();
  const scored: SearchHit[] = [];

  if (wasm) {
    const qMax = wasm.max_query();
    const tMax = wasm.max_text();
    const qPtr = wasm.query_ptr();
    const tPtr = wasm.text_ptr();
    const mem = new Uint8Array(wasm.memory.buffer);
    const qEncoded = encoder.encode(trimmed).subarray(0, qMax);
    mem.set(qEncoded, qPtr);
    const qLen = qEncoded.length;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const text = it.haystack || buildHaystack(it);
      const tEncoded = encoder.encode(text).subarray(0, tMax);
      mem.set(tEncoded, tPtr);
      const s = wasm.score_match(qLen, tEncoded.length);
      if (s > 0) {
        scored.push({ ...it, score: s });
      }
    }
  } else {
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const s = jsFallbackScore(trimmed, it.haystack || buildHaystack(it));
      if (s > 0) scored.push({ ...it, score: s });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.sku.localeCompare(b.sku));
  return {
    hits: scored.slice(0, limit),
    ms: Number((performance.now() - t0).toFixed(2)),
    engine: wasm ? 'wasm' : 'js',
  };
}
