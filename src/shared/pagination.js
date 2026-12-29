// Shared responsive hybrid pagination helpers used by both storefront (React) and Admin (vanilla JS).

/**
 * Clamps a raw page input into [1, Math.max(1, totalPages)].
 * Returns null if the input is not a valid finite integer.
 */
export function parsePageInput(raw, totalPages) {
  const max = Math.max(1, Math.floor(Number(totalPages) || 1));
  const cleaned = String(raw ?? '').trim();
  if (!/^\d+$/.test(cleaned)) return null;
  const n = Math.floor(Number(cleaned));
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(max, n);
}

/**
 * Builds a compact page sequence with ellipses ('...').
 * Example: current=7, total=48 -> [1, '...', 6, 7, 8, '...', 48]
 */
export function getPaginationItems(currentPage, totalPages) {
  const total = Math.max(1, Math.floor(Number(totalPages) || 1));
  const current = Math.max(1, Math.min(total, Math.floor(Number(currentPage) || 1)));
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const items = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);

  if (left > 2) items.push('...');
  for (let p = left; p <= right; p++) {
    items.push(p);
  }
  if (right < total - 1) items.push('...');
  items.push(total);
  return items;
}

/**
 * Smoothly scrolls to the top of a list element (or window), honoring prefers-reduced-motion.
 */
export function scrollToListTop(element = null, offset = 72) {
  const reduce =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const behavior = reduce ? 'auto' : 'smooth';
  if (element && typeof element.getBoundingClientRect === 'function') {
    const top = Math.max(0, element.getBoundingClientRect().top + window.scrollY - offset);
    window.scrollTo({ top, behavior });
    return;
  }
  window.scrollTo({ top: 0, behavior });
}
