<script lang="ts">
  import { Play, ExternalLink } from '@lucide/svelte';
  import type { Lang } from './types';
  import { parseMediaUrl, type EmbedInfo } from './mediaEmbed';

  let {
    url,
    title,
    lang,
    expanded = false,
  }: { url: string; title: string; lang: Lang; expanded?: boolean } = $props();

  let playing = $state(false);
  let resolvedInfo = $state<EmbedInfo | null>(null);
  let resolving = $state(false);
  let thumbFallback = $state(false);

  $effect(() => {
    playing = expanded;
  });

  $effect(() => {
    url;
    thumbFallback = false;
  });

  const baseInfo = $derived(parseMediaUrl(url));
  const info = $derived(resolvedInfo || baseInfo);

  $effect(() => {
    const b = baseInfo;
    resolvedInfo = null;
    if (!b?.needsResolve) return;
    let cancelled = false;
    resolving = true;
    fetch('/api/resolve-media?url=' + encodeURIComponent(b.url))
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled || !d) return;
        if (d.tiktokId) {
          resolvedInfo = { type: 'tiktok', id: String(d.tiktokId), url: b.url };
          return;
        }
        if (d.resolvedUrl && b.type === 'facebook') {
          const encoded = encodeURIComponent(String(d.resolvedUrl));
          const isVideo = Boolean(d.isFbVideo ?? b.isVideo);
          resolvedInfo = {
            type: 'facebook',
            isVideo,
            embedUrl: isVideo
              ? `https://www.facebook.com/plugins/video.php?href=${encoded}&show_text=false&width=500`
              : `https://www.facebook.com/plugins/post.php?href=${encoded}&show_text=true&width=500`,
            url: b.url,
          };
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) resolving = false;
      });
    return () => {
      cancelled = true;
    };
  });
</script>

{#if info?.type === 'youtube'}
  {@const src = `https://www.youtube-nocookie.com/embed/${info.id}?autoplay=1&rel=0&modestbranding=1&iv_load_policy=3&playsinline=1`}
  {@const thumb = `https://i.ytimg.com/vi/${info.id}/${thumbFallback ? 'mqdefault' : 'maxresdefault'}.jpg`}
  <div
    class={'board-media-embed is-youtube' +
      (info.short ? ' is-short' : '') +
      (playing ? ' is-playing' : '') +
      (expanded ? ' is-expanded' : '')}
  >
    {#if playing}
      <iframe
        {src}
        {title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowfullscreen
        loading="lazy"
      ></iframe>
    {:else}
      <button
        type="button"
        class="board-yt-facade"
        onclick={() => (playing = true)}
        aria-label={(lang === 'th' ? 'เล่นวิดีโอ ' : 'Play video ') + title}
      >
        <img
          src={thumb}
          alt={title}
          loading="lazy"
          onerror={() => {
            if (!thumbFallback) thumbFallback = true;
          }}
        />
        <span class="board-play-btn" aria-hidden="true">
          <Play size={26} fill="currentColor" />
        </span>
      </button>
    {/if}
  </div>
{:else if info?.type === 'facebook'}
  <div class="board-media-embed-wrap">
    <div
      class={'board-media-embed ' +
        (info.isVideo ? 'is-fb-video' : 'is-fb-post') +
        (expanded ? ' is-expanded' : '')}
    >
      {#if resolving}
        <div style="display:grid;place-items:center;height:100%;font-size:13px;opacity:.75">
          {lang === 'th' ? 'กำลังเตรียมวิดีโอ Facebook…' : 'Loading Facebook video…'}
        </div>
      {:else}
        <iframe
          src={info.embedUrl}
          {title}
          scrolling="no"
          allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
          allowfullscreen
          loading="lazy"
        ></iframe>
      {/if}
    </div>
    <a
      class="board-media-link"
      href={info.url}
      target="_blank"
      rel="noopener noreferrer"
      onclick={(e) => e.stopPropagation()}
    >
      <span>{lang === 'th' ? 'เปิดโพสต์บน Facebook' : 'Open on Facebook'}</span>
      <ExternalLink size={13} />
    </a>
  </div>
{:else if info?.type === 'tiktok'}
  <div class="board-media-embed-wrap">
    <div class={'board-media-embed is-tiktok' + (expanded ? ' is-expanded' : '')}>
      <iframe
        src={`https://www.tiktok.com/player/v1/${info.id}?music_info=0&description=0&rel=0`}
        {title}
        allow="autoplay; encrypted-media; fullscreen"
        allowfullscreen
        loading="lazy"
      ></iframe>
    </div>
    <a
      class="board-media-link"
      href={info.url}
      target="_blank"
      rel="noopener noreferrer"
      onclick={(e) => e.stopPropagation()}
    >
      <span>{lang === 'th' ? 'เปิดวิดีโอบน TikTok' : 'Open on TikTok'}</span>
      <ExternalLink size={13} />
    </a>
  </div>
{:else if info}
  <a
    class="board-external-card"
    href={info.url}
    target="_blank"
    rel="noopener noreferrer"
    onclick={(e) => e.stopPropagation()}
  >
    <span>
      {resolving
        ? lang === 'th'
          ? 'กำลังโหลดวิดีโอ ' + info.label + '…'
          : 'Loading ' + info.label + '…'
        : (lang === 'th' ? 'เปิดลิงก์' : 'Open link') + ' (' + info.label + ')'}
    </span>
    <ExternalLink size={15} />
  </a>
{/if}
