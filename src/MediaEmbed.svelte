<script lang="ts">
  import { Play, ExternalLink } from '@lucide/svelte';
  import type { Lang } from './types';
  import { parseMediaUrl } from './mediaEmbed';

  let {
    url,
    title,
    lang,
    expanded = false,
  }: { url: string; title: string; lang: Lang; expanded?: boolean } = $props();

  let playing = $state(false);
  $effect(() => {
    playing = expanded;
  });

  const info = $derived(parseMediaUrl(url));
</script>

{#if info?.type === 'youtube'}
  {@const src = `https://www.youtube-nocookie.com/embed/${info.id}?autoplay=1&rel=0`}
  {@const thumb = `https://i.ytimg.com/vi/${info.id}/${expanded ? 'maxresdefault' : 'hqdefault'}.jpg`}
  <div
    class={'board-media-embed is-youtube' +
      (info.short ? ' is-short' : '') +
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
        <img src={thumb} alt={title} loading="lazy" />
        <span class="board-play-btn" aria-hidden="true">
          <Play size={26} fill="currentColor" />
        </span>
        <span class="board-media-badge">YouTube</span>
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
      <iframe
        src={info.embedUrl}
        {title}
        scrolling="no"
        allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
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
      <span>{lang === 'th' ? 'เปิดโพสต์บน Facebook' : 'Open on Facebook'}</span>
      <ExternalLink size={13} />
    </a>
  </div>
{:else if info?.type === 'tiktok'}
  <div class="board-media-embed-wrap">
    <div class={'board-media-embed is-tiktok' + (expanded ? ' is-expanded' : '')}>
      <iframe
        src={`https://www.tiktok.com/embed/v2/${info.id}`}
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
    <span>{lang === 'th' ? 'เปิดลิงก์' : 'Open link'} ({info.label})</span>
    <ExternalLink size={15} />
  </a>
{/if}
