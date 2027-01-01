<script lang="ts">
  let {
    pending,
    src,
    mobileSrc,
    alt,
  }: { pending: boolean; src: string; mobileSrc: string; alt: string } = $props();

  let loaded = $state(false);
  let fallback = $state(false);
  let failed = $state(false);
  const start = Date.now();
  let revealTimer: ReturnType<typeof setTimeout> | null = null;

  const loading = $derived(pending || (!loaded && !failed));
  const actualSrc = $derived(fallback ? '/hero-banner.jpg' : src);
  const actualMobile = $derived(fallback ? '/hero-banner-mobile.jpg' : mobileSrc);

  $effect(() => () => {
    if (revealTimer !== null) clearTimeout(revealTimer);
  });

  function ready() {
    if (revealTimer !== null) return;
    revealTimer = setTimeout(
      () => (loaded = true),
      Math.max(0, 240 - (Date.now() - start))
    );
  }
</script>

<div class={'hero-art-wrap' + (loading ? ' is-hero-loading' : '')} aria-busy={loading}>
  {#if loading}
    <div class="hero-loading-placeholder motion-shimmer" aria-hidden="true"></div>
  {/if}
  {#if !pending && !failed}
    <picture class={'hero-picture' + (loading ? ' hero-picture-pending' : ' hero-reveal')}>
      <source media="(max-width: 720px)" srcset={actualMobile} />
      <img
        class="hero-art"
        src={actualSrc}
        {alt}
        onload={ready}
        onerror={() => {
          if (!fallback && (src !== '/hero-banner.jpg' || mobileSrc !== '/hero-banner-mobile.jpg')) {
            fallback = true;
            return;
          }
          failed = true;
        }}
      />
    </picture>
  {/if}
  {#if !pending && failed}
    <div class="hero-loading-placeholder hero-unavailable" role="img" aria-label={alt}>MINI RC</div>
  {/if}
</div>
