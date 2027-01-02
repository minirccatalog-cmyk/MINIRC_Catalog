import type { BoardPost, Lang } from './types';

export type SeasonalId = 'newyear' | 'songkran' | 'sale' | 'holiday';

export interface SeasonalPreset {
  id: SeasonalId;
  tag: string;
  label: { th: string; en: string };
  defaultText: { th: string; en: string };
  particles: number;
  emoji: string;
}

export const SEASONAL_PRESETS: SeasonalPreset[] = [
  {
    id: 'newyear',
    tag: '#newyear',
    label: { th: 'ปีใหม่ / คริสต์มาส', en: 'New Year' },
    defaultText: {
      th: 'สวัสดีปีใหม่! ขอบคุณลูกค้าทุกท่านที่สนับสนุน MINI RC',
      en: 'Happy New Year! Thank you for supporting MINI RC',
    },
    particles: 26,
    emoji: '✨',
  },
  {
    id: 'songkran',
    tag: '#songkran',
    label: { th: 'สงกรานต์', en: 'Songkran' },
    defaultText: {
      th: 'สุขสันต์วันสงกรานต์! ชุ่มฉ่ำปลอดภัยทุกการเดินทาง',
      en: 'Happy Songkran! Stay safe and have a wonderful holiday',
    },
    particles: 24,
    emoji: '💧',
  },
  {
    id: 'sale',
    tag: '#sale',
    label: { th: 'โปรโมชั่น / ลดราคา', en: 'Promo / Sale' },
    defaultText: {
      th: 'โปรโมชั่นพิเศษ! กดดูรายละเอียดสินค้าและราคาพิเศษได้เลย',
      en: 'Special promotion! Tap to view featured deals',
    },
    particles: 14,
    emoji: '🔥',
  },
  {
    id: 'holiday',
    tag: '#holiday',
    label: { th: 'แจ้งวันหยุดร้าน', en: 'Shop Holiday' },
    defaultText: {
      th: 'ประกาศวันหยุดร้าน กดเพื่อดูรายละเอียดวันเปิดทำการ',
      en: 'Shop holiday notice — tap for opening hours details',
    },
    particles: 0,
    emoji: '📣',
  },
];

const BY_ID = new Map(SEASONAL_PRESETS.map((p) => [p.id, p]));
const TAG_RE = /#(newyear|songkran|sale|holiday|closed)\b/gi;

export function stripSeasonalTags(text: string | undefined): string {
  return (text || '').replace(TAG_RE, '').replace(/\s{2,}/g, ' ').trim();
}

export function getPreviewSeasonalId(): SeasonalId | 'none' | null {
  if (typeof window === 'undefined') return null;
  const fx = new URLSearchParams(window.location.search).get('fx')?.toLowerCase().trim();
  if (!fx) return null;
  if (fx === 'none' || fx === 'off') return 'none';
  if (fx === 'closed') return 'holiday';
  return BY_ID.has(fx as SeasonalId) ? (fx as SeasonalId) : null;
}

function calendarSeasonalId(now = new Date()): SeasonalId | null {
  const m = now.getMonth() + 1;
  const d = now.getDate();
  if ((m === 12 && d >= 20) || (m === 1 && d <= 5)) return 'newyear';
  if (m === 4 && d >= 10 && d <= 17) return 'songkran';
  return null;
}

export function resolveSeasonalBanner(
  pinnedPosts: BoardPost[],
  lang: Lang
): { preset: SeasonalPreset | null; text: string; post: BoardPost | null; isPreview: boolean } | null {
  const preview = getPreviewSeasonalId();
  if (preview === 'none') return null;

  const post = pinnedPosts[0] || null;

  if (preview) {
    const preset = BY_ID.get(preview) || null;
    if (!preset) return null;
    return {
      preset,
      text: post ? stripSeasonalTags(post.title[lang] || post.title.th) : preset.defaultText[lang],
      post,
      isPreview: true,
    };
  }

  // Tag from active pinned post takes priority
  if (post) {
    const raw = `${post.title.th || ''} ${post.title.en || ''} ${post.body.th || ''} ${post.body.en || ''}`;
    const m = raw.match(/#(newyear|songkran|sale|holiday|closed)\b/i);
    if (m) {
      const id = (m[1].toLowerCase() === 'closed' ? 'holiday' : m[1].toLowerCase()) as SeasonalId;
      const preset = BY_ID.get(id) || null;
      return {
        preset,
        text: stripSeasonalTags(post.title[lang] || post.title.th),
        post,
        isPreview: false,
      };
    }
    const cal = calendarSeasonalId();
    return {
      preset: cal ? BY_ID.get(cal) || null : null,
      text: stripSeasonalTags(post.title[lang] || post.title.th),
      post,
      isPreview: false,
    };
  }

  // No pinned post: only show lightweight ambient effect on major dates
  const cal = calendarSeasonalId();
  if (cal) {
    const preset = BY_ID.get(cal) || null;
    if (preset) {
      return {
        preset,
        text: preset.defaultText[lang],
        post: null,
        isPreview: false,
      };
    }
  }
  return null;
}
