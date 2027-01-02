import { flushSync } from 'svelte';

export function switchThemeWithTransition(nextTheme: 'liquidglass' | 'obsidian', apply: () => void) {
  const root = document.documentElement;
  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const startVT = (
    document as Document & {
      startViewTransition?: (cb: () => void) => { finished: Promise<void> };
    }
  ).startViewTransition;

  if (reduced || typeof startVT !== 'function') {
    apply();
    return;
  }

  root.dataset.themeDir = nextTheme === 'obsidian' ? 'to-dark' : 'to-light';
  const vt = startVT.call(document, () => {
    flushSync(apply);
    root.dataset.theme = nextTheme;
  });
  vt.finished.finally(() => {
    delete root.dataset.themeDir;
  });
}
