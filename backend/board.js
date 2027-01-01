import {uploadWebpToFolder,deleteImageKitFile} from './sync-worker.js';

const DEFAULT_HERO_URL = '/hero-banner.jpg';
const DEFAULT_TITLE_TH = 'MINI RC';
const DEFAULT_TITLE_EN = 'MINI RC';
const DEFAULT_SUBTITLE_TH = 'แคตตาล็อกอุปกรณ์ RC คุณภาพ พร้อมให้คำปรึกษาและสั่งซื้อผ่าน LINE';
const DEFAULT_SUBTITLE_EN = 'RC Parts & Models Catalogue — Direct Inquiry via LINE';

const postKinds = ['announcement', 'new_arrival', 'promo', 'video', 'tutorial', 'technical'];
const postStatuses = ['draft', 'published'];

const cleanId = (x) => {
  const s = String(x ?? '').trim();
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(s)) throw Error('Invalid identifier');
  return s;
};
const cleanText = (x, max, required = false) => {
  const s = String(x ?? '').trim();
  if (s.length > max || (required && !s)) throw Error('Invalid or missing field');
  return s;
};
const cleanOne = (x, list) => {
  if (!list.includes(x)) throw Error('Invalid value');
  return x;
};
const cleanExpiresAt = (x) => {
  const s = String(x ?? '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const iso = `${s}T23:59:59+07:00`;
    if (Number.isNaN(Date.parse(iso))) throw Error('วันที่สิ้นสุดไม่ถูกต้อง');
    return iso;
  }
  const d = Date.parse(s);
  if (Number.isNaN(d)) throw Error('วันที่สิ้นสุดไม่ถูกต้อง');
  return new Date(d).toISOString();
};
const cleanUrl = (x) => {
  const s = String(x ?? '').trim();
  if (!s) return '';
  if (s.length > 500) throw Error('URL is too long');
  let u;
  try { u = new URL(s); } catch { throw Error('ลิงก์วิดีโอ/โพสต์ไม่ถูกต้อง'); }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw Error('รองรับเฉพาะลิงก์ https:// หรือ http://');
  return u.href;
};

function pathUrl(endpoint, path) {
  if (typeof endpoint !== 'string' || !endpoint.trim() || typeof path !== 'string' || !path.trim()) return '';
  const segments = path.split('/').filter(Boolean);
  if (segments.some((s) => s === '.' || s === '..')) return '';
  return endpoint.replace(/\/$/, '') + '/' + segments.map(encodeURIComponent).join('/');
}

function serializeSite(row, endpoint) {
  const key = row?.hero_image_key || '';
  const url = key ? pathUrl(endpoint, key) || DEFAULT_HERO_URL : DEFAULT_HERO_URL;
  return {
    heroImageKey: key,
    heroImageUrl: url,
    heroTitle: {
      th: row?.hero_title_th || DEFAULT_TITLE_TH,
      en: row?.hero_title_en || row?.hero_title_th || DEFAULT_TITLE_EN,
    },
    heroSubtitle: {
      th: row?.hero_subtitle_th || DEFAULT_SUBTITLE_TH,
      en: row?.hero_subtitle_en || row?.hero_subtitle_th || DEFAULT_SUBTITLE_EN,
    },
    updatedAt: row?.updated_at || '',
  };
}

function serializePost(row, endpoint) {
  const key = row.image_key || '';
  const imageUrl = key ? pathUrl(endpoint, key) : '';
  const imageThumb = key ? pathUrl((endpoint || '').replace(/\/$/, '') + '/tr:w-800,q-80,f-auto', key) : '';
  return {
    id: row.id,
    kind: row.kind || 'announcement',
    title: {
      th: row.title_th || row.title_en || '',
      en: row.title_en || row.title_th || '',
    },
    body: {
      th: row.body_th || row.body_en || '',
      en: row.body_en || row.body_th || '',
    },
    imageKey: key,
    imageUrl,
    imageThumb,
    mediaUrl: row.media_url || '',
    linkSku: row.link_sku || '',
    expiresAt: row.expires_at || '',
    pinned: !!row.pinned,
    status: row.status || 'published',
    createdAt: row.created_at || '',
    updatedAt: row.updated_at || '',
  };
}

async function ensureSiteRow(env) {
  await env.DB.prepare('INSERT OR IGNORE INTO site_settings(id) VALUES(1)').run();
  return env.DB.prepare('SELECT * FROM site_settings WHERE id=1').first();
}

export const DEFAULT_SHOP_INFO = Object.freeze({
  contact: {
    lineId: '@MINIRC1',
    lineUrl: 'https://line.me/R/ti/p/@MINIRC1',
    facebookName: 'MINI RC',
    facebookUrl: 'https://www.facebook.com/minirc.kai.sonthaya.thongdee/',
    phonePrimary: '085-9001129',
    phoneBackup: '081-4452649',
  },
  hours: {
    weekdays: { th: '09:00–17:00', en: '09:00–17:00' },
    saturday: { th: '09:00–15:00', en: '09:00–15:00' },
    sunday: { th: 'หยุดทำการ', en: 'Closed' },
    note: { th: 'แนะนำโทรหรือทักแชทก่อนเดินทาง', en: 'Please contact before visiting' },
  },
  location: {
    shopName: 'MINI RC Shop',
    address: {
      th: 'หมู่บ้านศุภาลัย พรีม่า วิลล่า ถนนเทพรักษ์ แขวงท่าแร้ง เขตบางเขน กรุงเทพฯ',
      en: 'Supalai Prima Villa, Thepharak Road, Tha Raeng, Bang Khen, Bangkok',
    },
    mapUrl: 'https://www.google.com/maps/search/?api=1&query=Mini%20RC%20Shop%20Supalai%20Prima%20Villa%20Phaholyothin%2050&query_place_id=ChIJyZbEQL6C4jARchg9jAin6a4',
    directionsUrl: 'https://www.google.com/maps/dir/?api=1&destination=Mini%20RC%20Shop%20Supalai%20Prima%20Villa%20Phaholyothin%2050&destination_place_id=ChIJyZbEQL6C4jARchg9jAin6a4',
    mapEmbed: 'https://maps.google.com/maps?q=Mini%20RC%20Shop%20Supalai%20Prima%20Villa%20Phaholyothin%2050%20Bangkok&t=&z=16&ie=UTF8&iwloc=&output=embed',
    note: { th: 'แนะนำโทรหรือแชทกับร้านก่อนเดินทาง', en: 'Please contact the shop before visiting' },
  },
  downloads: [
    { name: 'REFLEX XTR²', kind: 'simulator', provider: 'REFLEX', url: 'https://www.reflex-sim.net/download-en', description: { th: 'โปรแกรมจำลองการบิน RC และรุ่นทดลองจากผู้พัฒนา', en: 'RC flight simulator and official trial' } },
    { name: 'RealFlight', kind: 'simulator', provider: 'Horizon Hobby', url: 'https://www.horizonhobby.com/realflight/simulators/', description: { th: 'โปรแกรมจำลองการบินและข้อมูลช่องทางรับซอฟต์แวร์จากผู้จัดจำหน่ายทางการ', en: 'Simulator and official software options from Horizon Hobby' } },
    { name: 'aerofly RC', kind: 'simulator', provider: 'aerofly', url: 'https://www.aeroflyrc.com/', description: { th: 'ข้อมูลและช่องทางรับโปรแกรมจำลองการบินอย่างเป็นทางการ', en: 'Official simulator information and purchase options' } },
    { name: 'Flysky FS-i6X', kind: 'manual', provider: 'Flysky', url: 'https://www.flysky-cn.com/i6x-xiazai-1', description: { th: 'คู่มือ คู่มือเริ่มต้น และไฟล์จากผู้ผลิตสำหรับ FS-i6X', en: 'User manual, quick start and resources for FS-i6X' } },
    { name: 'Flysky FS-i6', kind: 'manual', provider: 'Flysky', url: 'https://www.flysky-cn.com/i6-xiazai', description: { th: 'คู่มือและไฟล์จากผู้ผลิตสำหรับ FS-i6', en: 'Official manuals and resources for FS-i6' } },
  ],
  combos: [
    { id: 'sunny-1450', name: 'SunnySky X2203 KV1450', parts: [{ th: 'มอเตอร์ SunnySky X2203 KV1450', en: 'SunnySky X2203 KV1450 motor' }, { th: 'ESC 15A', en: '15A ESC' }], searchTerms: ['X2203', 'ESC'] },
    { id: 'sunny-1620', name: 'SunnySky X2203 KV1620', parts: [{ th: 'มอเตอร์ SunnySky X2203 KV1620', en: 'SunnySky X2203 KV1620 motor' }, { th: 'ESC 15A', en: '15A ESC' }], searchTerms: ['X2203', 'ESC'] },
  ],
});

const cleanLoc = (v, max, fallback = { th: '', en: '' }) => {
  if (!v || typeof v !== 'object') return { th: fallback.th, en: fallback.en };
  const th = cleanText(v.th ?? fallback.th, max);
  const en = cleanText(v.en ?? th ?? fallback.en, max);
  return { th: th || fallback.th, en: en || th || fallback.en };
};

export function cleanShopInfo(raw) {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const c = o.contact && typeof o.contact === 'object' ? o.contact : {};
  const h = o.hours && typeof o.hours === 'object' ? o.hours : {};
  const l = o.location && typeof o.location === 'object' ? o.location : {};
  const rawDownloads = Array.isArray(o.downloads) ? o.downloads : DEFAULT_SHOP_INFO.downloads;
  const rawCombos = Array.isArray(o.combos) ? o.combos : DEFAULT_SHOP_INFO.combos;
  if (rawDownloads.length > 50) throw Error('จำกัดรายการดาวน์โหลดสูงสุด 50 รายการ');
  if (rawCombos.length > 50) throw Error('จำกัดชุด Combo Set สูงสุด 50 ชุด');

  const downloads = rawDownloads.map((d) => ({
    name: cleanText(d?.name, 120, true),
    kind: d?.kind === 'manual' ? 'manual' : 'simulator',
    provider: cleanText(d?.provider, 80),
    url: cleanUrl(d?.url || ''),
    description: cleanLoc(d?.description, 300),
  })).filter((d) => d.url);

  const combos = rawCombos.map((x, idx) => {
    const rawParts = Array.isArray(x?.parts) ? x.parts : [];
    const rawTerms = Array.isArray(x?.searchTerms) ? x.searchTerms : [];
    const parts = rawParts.slice(0, 20).map((p) =>
      typeof p === 'string'
        ? { th: cleanText(p, 160, true), en: cleanText(p, 160, true) }
        : cleanLoc(p, 160)
    ).filter((p) => p.th || p.en);
    const searchTerms = parts.map((_, i) => cleanText(rawTerms[i] ?? '', 80));
    return {
      id: /^[a-zA-Z0-9_-]{1,80}$/.test(String(x?.id || '')) ? String(x.id) : `combo-${idx + 1}`,
      name: cleanText(x?.name, 140, true),
      parts,
      searchTerms,
    };
  });

  return {
    contact: {
      lineId: cleanText(c.lineId ?? DEFAULT_SHOP_INFO.contact.lineId, 60),
      lineUrl: cleanUrl(c.lineUrl ?? DEFAULT_SHOP_INFO.contact.lineUrl) || DEFAULT_SHOP_INFO.contact.lineUrl,
      facebookName: cleanText(c.facebookName ?? DEFAULT_SHOP_INFO.contact.facebookName, 80),
      facebookUrl: cleanUrl(c.facebookUrl ?? DEFAULT_SHOP_INFO.contact.facebookUrl) || DEFAULT_SHOP_INFO.contact.facebookUrl,
      phonePrimary: cleanText(c.phonePrimary ?? DEFAULT_SHOP_INFO.contact.phonePrimary, 40),
      phoneBackup: cleanText(c.phoneBackup ?? DEFAULT_SHOP_INFO.contact.phoneBackup, 40),
    },
    hours: {
      weekdays: cleanLoc(h.weekdays, 80, DEFAULT_SHOP_INFO.hours.weekdays),
      saturday: cleanLoc(h.saturday, 80, DEFAULT_SHOP_INFO.hours.saturday),
      sunday: cleanLoc(h.sunday, 80, DEFAULT_SHOP_INFO.hours.sunday),
      note: cleanLoc(h.note, 200, DEFAULT_SHOP_INFO.hours.note),
    },
    location: {
      shopName: cleanText(l.shopName ?? DEFAULT_SHOP_INFO.location.shopName, 100),
      address: cleanLoc(l.address, 300, DEFAULT_SHOP_INFO.location.address),
      mapUrl: cleanUrl(l.mapUrl ?? DEFAULT_SHOP_INFO.location.mapUrl) || DEFAULT_SHOP_INFO.location.mapUrl,
      directionsUrl: cleanUrl(l.directionsUrl ?? DEFAULT_SHOP_INFO.location.directionsUrl) || DEFAULT_SHOP_INFO.location.directionsUrl,
      mapEmbed: cleanUrl(l.mapEmbed ?? DEFAULT_SHOP_INFO.location.mapEmbed) || DEFAULT_SHOP_INFO.location.mapEmbed,
      note: cleanLoc(l.note, 200, DEFAULT_SHOP_INFO.location.note),
    },
    downloads,
    combos,
    dataSourceMode: o.dataSourceMode === 'd1' || o.dataSourceMode === 'sheet' ? o.dataSourceMode : 'auto',
  };
}

function serializeShopInfo(row) {
  const raw = row?.info_json;
  if (!raw) return DEFAULT_SHOP_INFO;
  try {
    return cleanShopInfo(JSON.parse(raw));
  } catch {
    return DEFAULT_SHOP_INFO;
  }
}

export async function getPublicBoard(env) {
  const endpoint = env.IMAGEKIT_URL_ENDPOINT || '';
  const [siteRow, postsRes] = await env.DB.batch([
    env.DB.prepare('SELECT * FROM site_settings WHERE id=1'),
    env.DB.prepare(
      "SELECT * FROM board_posts WHERE status='published' AND (expires_at='' OR datetime(expires_at) >= datetime('now')) ORDER BY pinned DESC, updated_at DESC, id LIMIT 500"
    ),
  ]);
  const row = siteRow.results?.[0] || null;
  const site = serializeSite(row, endpoint);
  const shopInfo = serializeShopInfo(row);
  const posts = (postsRes.results || []).map((r) => serializePost(r, endpoint));
  return { site, shopInfo, posts };
}

export async function boardRpc(method, args, env) {
  const endpoint = env.IMAGEKIT_URL_ENDPOINT || '';
  const [a, b] = args;

  if (method === 'adminShopInfoGet') {
    const row = await ensureSiteRow(env);
    return serializeShopInfo(row);
  }

  if (method === 'adminShopInfoSave') {
    const info = cleanShopInfo(a);
    const jsonText = JSON.stringify(info);
    if (jsonText.length > 60000) throw Error('ข้อมูลร้านค้ามีขนาดใหญ่เกินกำหนด');
    await ensureSiteRow(env);
    const now = new Date().toISOString();
    await env.DB.prepare('UPDATE site_settings SET info_json=?, updated_at=? WHERE id=1')
      .bind(jsonText, now)
      .run();
    return { ok: true, shopInfo: info };
  }

  if (method === 'adminSiteGet') {
    const row = await ensureSiteRow(env);
    return serializeSite(row, endpoint);
  }

  if (method === 'adminSiteSave') {
    const o = a && typeof a === 'object' && !Array.isArray(a) ? a : null;
    if (!o) throw Error('Invalid site settings');
    await ensureSiteRow(env);
    const titleTh = cleanText(o.heroTitleTh ?? o.heroTitle?.th, 120, true);
    const titleEn = cleanText(o.heroTitleEn ?? o.heroTitle?.en ?? titleTh, 120);
    const subTh = cleanText(o.heroSubtitleTh ?? o.heroSubtitle?.th, 300);
    const subEn = cleanText(o.heroSubtitleEn ?? o.heroSubtitle?.en ?? subTh, 300);
    const now = new Date().toISOString();
    await env.DB.prepare(
      'UPDATE site_settings SET hero_title_th=?, hero_title_en=?, hero_subtitle_th=?, hero_subtitle_en=?, updated_at=? WHERE id=1'
    )
      .bind(titleTh, titleEn || titleTh, subTh, subEn || subTh, now)
      .run();
    const row = await env.DB.prepare('SELECT * FROM site_settings WHERE id=1').first();
    return serializeSite(row, endpoint);
  }

  if (method === 'adminSiteUploadHero') {
    const oldRow = await ensureSiteRow(env);
    const item = await uploadWebpToFolder('/minirc/site', a, env);
    const now = new Date().toISOString();
    await env.DB.prepare(
      'UPDATE site_settings SET hero_image_key=?, hero_image_file_id=?, updated_at=? WHERE id=1'
    )
      .bind(item.path, item.fileId, now)
      .run();
    if (oldRow?.hero_image_file_id && oldRow.hero_image_file_id !== item.fileId) {
      await deleteImageKitFile(oldRow.hero_image_file_id, env);
    }
    const row = await env.DB.prepare('SELECT * FROM site_settings WHERE id=1').first();
    return { ...serializeSite(row, endpoint), size: item.size };
  }

  if (method === 'adminSiteResetHero') {
    const oldRow = await ensureSiteRow(env);
    const now = new Date().toISOString();
    await env.DB.prepare(
      "UPDATE site_settings SET hero_image_key='', hero_image_file_id='', updated_at=? WHERE id=1"
    )
      .bind(now)
      .run();
    if (oldRow?.hero_image_file_id) {
      await deleteImageKitFile(oldRow.hero_image_file_id, env);
    }
    const row = await env.DB.prepare('SELECT * FROM site_settings WHERE id=1').first();
    return serializeSite(row, endpoint);
  }

  if (method === 'adminPostList') {
    const res = await env.DB.prepare(
      'SELECT * FROM board_posts ORDER BY pinned DESC, updated_at DESC, id LIMIT 100'
    ).all();
    return { posts: (res.results || []).map((r) => serializePost(r, endpoint)) };
  }

  if (method === 'adminPostSave') {
    const o = a && typeof a === 'object' && !Array.isArray(a) ? a : null;
    if (!o) throw Error('Invalid post');
    const existing = o.id
      ? await env.DB.prepare('SELECT * FROM board_posts WHERE id=?').bind(cleanId(o.id)).first()
      : null;
    const pid = existing?.id || crypto.randomUUID();
    const kind = cleanOne(o.kind || 'announcement', postKinds);
    const status = cleanOne(o.status || 'published', postStatuses);
    const titleTh = cleanText(o.titleTh ?? o.title?.th, 160, true);
    const titleEn = cleanText(o.titleEn ?? o.title?.en ?? '', 160);
    const bodyTh = cleanText(o.bodyTh ?? o.body?.th ?? '', 4000);
    const bodyEn = cleanText(o.bodyEn ?? o.body?.en ?? '', 4000);
    const mediaUrl = cleanUrl(o.mediaUrl ?? o.media_url ?? '');
    const linkSku = cleanText(o.linkSku ?? '', 100);
    const expiresAt = cleanExpiresAt(o.expiresAt ?? o.expires_at ?? '');
    const pinned = o.pinned === true || o.pinned === 1 || o.pinned === '1' || o.pinned === 'true' ? 1 : 0;
    const now = new Date().toISOString();
    if (existing) {
      await env.DB.prepare(
        'UPDATE board_posts SET kind=?, title_th=?, title_en=?, body_th=?, body_en=?, media_url=?, link_sku=?, expires_at=?, pinned=?, status=?, updated_at=? WHERE id=?'
      )
        .bind(kind, titleTh, titleEn, bodyTh, bodyEn, mediaUrl, linkSku, expiresAt, pinned, status, now, pid)
        .run();
    } else {
      await env.DB.prepare(
        "INSERT INTO board_posts (id,kind,title_th,title_en,body_th,body_en,image_key,image_file_id,media_url,link_sku,expires_at,pinned,status,created_at,updated_at) VALUES (?,?,?,?,?,?,'','',?,?,?,?,?,?,?)"
      )
        .bind(pid, kind, titleTh, titleEn, bodyTh, bodyEn, mediaUrl, linkSku, expiresAt, pinned, status, now, now)
        .run();
    }
    const row = await env.DB.prepare('SELECT * FROM board_posts WHERE id=?').bind(pid).first();
    return { ok: true, post: serializePost(row, endpoint) };
  }

  if (method === 'adminPostUploadImage') {
    const pid = cleanId(a);
    const existing = await env.DB.prepare('SELECT id FROM board_posts WHERE id=?').bind(pid).first();
    if (!existing) throw Error('ไม่พบโพสต์');
    const item = await uploadWebpToFolder('/minirc/board/' + pid, b, env);
    const now = new Date().toISOString();
    await env.DB.prepare(
      'UPDATE board_posts SET image_key=?, image_file_id=?, updated_at=? WHERE id=?'
    )
      .bind(item.path, item.fileId, now, pid)
      .run();
    const row = await env.DB.prepare('SELECT * FROM board_posts WHERE id=?').bind(pid).first();
    return { ok: true, post: serializePost(row, endpoint), size: item.size };
  }

  if (method === 'adminPostRemoveImage') {
    const pid = cleanId(a);
    const existing = await env.DB.prepare('SELECT id,image_file_id FROM board_posts WHERE id=?').bind(pid).first();
    if (!existing) throw Error('ไม่พบโพสต์');
    const now = new Date().toISOString();
    await env.DB.prepare(
      "UPDATE board_posts SET image_key='', image_file_id='', updated_at=? WHERE id=?"
    )
      .bind(now, pid)
      .run();
    if (existing.image_file_id) await deleteImageKitFile(existing.image_file_id, env);
    const row = await env.DB.prepare('SELECT * FROM board_posts WHERE id=?').bind(pid).first();
    return { ok: true, post: serializePost(row, endpoint) };
  }

  if (method === 'adminPostRemove') {
    const pid = cleanId(a);
    const existing = await env.DB.prepare('SELECT id,image_file_id FROM board_posts WHERE id=?').bind(pid).first();
    if (!existing) throw Error('ไม่พบโพสต์');
    await env.DB.prepare('DELETE FROM board_posts WHERE id=?').bind(pid).run();
    if (existing.image_file_id) await deleteImageKitFile(existing.image_file_id, env);
    return { ok: true };
  }

  throw Error('Invalid operation');
}
