export type EmbedInfo =
  | { type: 'youtube'; id: string; short: boolean; url: string; needsResolve?: false }
  | { type: 'facebook'; isVideo: boolean; embedUrl: string; url: string; needsResolve?: boolean }
  | { type: 'tiktok'; id: string; url: string; needsResolve?: boolean }
  | { type: 'link'; label: string; url: string; needsResolve?: boolean };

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
    const clean = new URL(u.href);
    if (host !== 'fb.watch') {
      clean.hostname = 'www.facebook.com';
      for (const k of ['mibextid', 'rdid', 'share_url', 'ref', 's']) clean.searchParams.delete(k);
    }
    const isShareLink = host === 'fb.watch' || /\/share\/[vrp]\//i.test(clean.pathname);
    const isVideo =
      host === 'fb.watch' ||
      /\/(videos|reel|watch)\b/i.test(clean.pathname) ||
      /\/share\/[vr]\//i.test(clean.pathname) ||
      clean.searchParams.has('v');
    const encoded = encodeURIComponent(clean.href);
    const embedUrl = isVideo
      ? `https://www.facebook.com/plugins/video.php?href=${encoded}&show_text=false&width=500`
      : `https://www.facebook.com/plugins/post.php?href=${encoded}&show_text=true&width=500`;
    return { type: 'facebook', isVideo, embedUrl, url: u.href, needsResolve: isShareLink };
  }

  if (
    host === 'tiktok.com' ||
    host === 'm.tiktok.com' ||
    host === 'vm.tiktok.com' ||
    host === 'vt.tiktok.com'
  ) {
    const m = u.pathname.match(/\/video\/(\d{10,25})/);
    if (m) return { type: 'tiktok', id: m[1], url: u.href };
    return { type: 'link', label: 'TikTok', url: u.href, needsResolve: true };
  }

  return { type: 'link', label: host, url: u.href };
}
