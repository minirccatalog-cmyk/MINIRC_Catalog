import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';
import type { Lang } from './types';
import { getPaginationItems, parsePageInput } from './shared/pagination.js';

type Props = {
  page: number;
  totalPages: number;
  totalItems: number;
  loading?: boolean;
  lang: Lang;
  onChange: (nextPage: number) => void;
};

export default function Pagination({
  page,
  totalPages,
  totalItems,
  loading = false,
  lang,
  onChange,
}: Props) {
  const [jumpValue, setJumpValue] = useState(String(page));
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileWrapRef = useRef<HTMLDivElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setJumpValue(String(page));
    setMobileOpen(false);
  }, [page, totalPages]);

  useEffect(() => {
    if (!mobileOpen) return;
    mobileInputRef.current?.focus();
    mobileInputRef.current?.select();
    const onDoc = (e: MouseEvent) => {
      if (mobileWrapRef.current && !mobileWrapRef.current.contains(e.target as Node)) {
        setMobileOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [mobileOpen]);

  if (totalPages <= 1) return null;

  const items = getPaginationItems(page, totalPages);
  const go = (target: number) => {
    const clamped = Math.max(1, Math.min(totalPages, Math.floor(target)));
    if (clamped !== page && !loading) onChange(clamped);
    setMobileOpen(false);
  };

  const handleJump = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parsePageInput(jumpValue, totalPages);
    if (parsed !== null) go(parsed);
  };

  const labels =
    lang === 'th'
      ? {
          nav: 'การแบ่งหน้าสินค้า',
          first: 'หน้าแรก',
          prev: 'ก่อนหน้า',
          next: 'ถัดไป',
          last: 'หน้าสุดท้าย',
          goTo: 'ไปหน้า',
          go: 'ไป',
          of: 'จาก',
          page: 'หน้า',
          items: 'รายการ',
        }
      : {
          nav: 'Product pagination',
          first: 'First page',
          prev: 'Previous page',
          next: 'Next page',
          last: 'Last page',
          goTo: 'Go to',
          go: 'Go',
          of: 'of',
          page: 'Page',
          items: 'items',
        };

  return (
    <nav className="hybrid-pagination" aria-label={labels.nav} data-loading={loading || undefined}>
      {/* Desktop pagination */}
      <div className="hp-desktop">
        <span className="hp-summary">
          {labels.page} <strong>{page}</strong> / {totalPages} · {totalItems.toLocaleString()} {labels.items}
        </span>
        <div className="hp-controls">
          <button
            type="button"
            className="hp-btn hp-icon"
            disabled={page <= 1 || loading}
            onClick={() => go(1)}
            aria-label={labels.first}
            title={labels.first}
          >
            <ChevronsLeft size={16} />
          </button>
          <button
            type="button"
            className="hp-btn hp-prevnext"
            disabled={page <= 1 || loading}
            onClick={() => go(page - 1)}
            aria-label={labels.prev}
          >
            <ChevronLeft size={16} />
            <span>{labels.prev}</span>
          </button>

          <div className="hp-numbers">
            {items.map((item, idx) =>
              item === '...' ? (
                <span key={`e-${idx}`} className="hp-ellipsis" aria-hidden="true">
                  …
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  className={'hp-btn hp-num' + (item === page ? ' is-current' : '')}
                  aria-current={item === page ? 'page' : undefined}
                  disabled={loading}
                  onClick={() => go(item as number)}
                >
                  {item}
                </button>
              )
            )}
          </div>

          <button
            type="button"
            className="hp-btn hp-prevnext"
            disabled={page >= totalPages || loading}
            onClick={() => go(page + 1)}
            aria-label={labels.next}
          >
            <span>{labels.next}</span>
            <ChevronRight size={16} />
          </button>
          <button
            type="button"
            className="hp-btn hp-icon"
            disabled={page >= totalPages || loading}
            onClick={() => go(totalPages)}
            aria-label={labels.last}
            title={labels.last}
          >
            <ChevronsRight size={16} />
          </button>
        </div>

        <form className="hp-jump" onSubmit={handleJump}>
          <label>
            <span>{labels.goTo}</span>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={jumpValue}
              onChange={(e) => setJumpValue(e.target.value.replace(/\D+/g, ''))}
              aria-label={labels.goTo}
              disabled={loading}
            />
          </label>
          <button type="submit" className="hp-btn hp-go" disabled={loading}>
            {labels.go}
          </button>
        </form>
      </div>

      {/* Mobile Compact Segmented Pagination: |‹ ‹ [7/48 ▾] › ›| */}
      <div className="hp-mobile" ref={mobileWrapRef}>
        <div className="hp-seg" role="group" aria-label={labels.nav}>
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => go(1)}
            aria-label={labels.first}
          >
            <ChevronsLeft size={17} />
          </button>
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => go(page - 1)}
            aria-label={labels.prev}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            className={'hp-seg-mid' + (mobileOpen ? ' is-open' : '')}
            disabled={loading}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
          >
            <strong>
              {page}/{totalPages}
            </strong>
            <ChevronDown size={14} />
          </button>
          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => go(page + 1)}
            aria-label={labels.next}
          >
            <ChevronRight size={18} />
          </button>
          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => go(totalPages)}
            aria-label={labels.last}
          >
            <ChevronsRight size={17} />
          </button>
        </div>

        {mobileOpen && (
          <form className="hp-mobile-pop" onSubmit={handleJump}>
            <span>
              {labels.goTo} (1–{totalPages})
            </span>
            <div className="hp-mobile-pop-row">
              <input
                ref={mobileInputRef}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={jumpValue}
                onChange={(e) => setJumpValue(e.target.value.replace(/\D+/g, ''))}
                aria-label={labels.goTo}
              />
              <button type="submit" className="hp-go-primary">
                {labels.go}
              </button>
            </div>
          </form>
        )}
      </div>
    </nav>
  );
}
