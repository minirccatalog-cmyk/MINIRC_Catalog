export type EmbedInfo =
  | { type: 'youtube'; id: string; short: boolean; url: string }
  | { type: 'facebook'; isVideo: boolean; embedUrl: string; url: string }
  | { type: 'tiktok'; id: string; url: string }
  | { type: 'link'; label: string; url: string };

export function parseMediaUrl(raw: string | undefined): EmbedInfo | null {
  if (!raw) return null;
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.replace(/^www\./i, '').toLowerCase();

  if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'youtu.be' ||
    host === 'youtube-nocookie.com'
  ) {
    let id = '';
    let short = false;
    if (host === 'youtu.be') {
      id = u.pathname.split('/').filter(Boolean)[0] || '';
    } else if (u.pathname.startsWith('/shorts/')) {
      id = u.pathname.split('/')[2] || '';
      short = true;
    } else if (u.pathname.startsWith('/embed/')) {
      id = u.pathname.split('/')[2] || '';
    } else {
      id = u.searchParams.get('v') || '';
    }
    if (/^[A-Za-z0-9_-]{11}$/.test(id)) {
      return { type: 'youtube', id, short, url: u.href };
    }
  }

  if (
    host === 'facebook.com' ||
    host === 'm.facebook.com' ||
    host === 'web.facebook.com' ||
    host === 'fb.watch'
  ) {
    const isVideo =
      host === 'fb.watch' ||
      /\/(videos|reel|watch)\b/i.test(u.pathname) ||
      u.searchParams.has('v');
    const encoded = encodeURIComponent(u.href);
    const embedUrl = isVideo
      ? `https://www.facebook.com/plugins/video.php?href=${encoded}&show_text=false`
      : `https://www.facebook.com/plugins/post.php?href=${encoded}&show_text=true&width=500`;
    return { type: 'facebook', isVideo, embedUrl, url: u.href };
  }

  if (host === 'tiktok.com' || host === 'm.tiktok.com' || host === 'vm.tiktok.com') {
    const m = u.pathname.match(/\/video\/(\d+)/);
    if (m) return { type: 'tiktok', id: m[1], url: u.href };
    return { type: 'link', label: 'TikTok', url: u.href };
  }

  return { type: 'link', label: host, url: u.href };
}
