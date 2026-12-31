/** Sheet-backed Update Board & Site Settings (public fallback + HMAC-authenticated admin fallback). */
const BOARD_HEADERS = ['Post_ID', 'Kind', 'Title_TH', 'Title_EN', 'Body_TH', 'Body_EN', 'Image_Key', 'Image_File_ID', 'Media_URL', 'Link_SKU', 'Expires_At', 'Pinned', 'Status', 'Created_At', 'Updated_At'];
const DEFAULT_HERO_URL_ = '/hero-banner.jpg';

function ensureBoardSheet_() {
  const ss = ss_();
  let sh = ss.getSheetByName('Board_Posts');
  if (!sh) {
    sh = ss.insertSheet('Board_Posts');
    sh.getRange(1, 1, 1, BOARD_HEADERS.length).setValues([BOARD_HEADERS]);
  }
  return sh;
}

function readBoardRows_() {
  const sh = ensureBoardSheet_();
  const n = sh.getLastRow();
  if (n < 2) return [];
  const vals = sh.getRange(2, 1, n - 1, BOARD_HEADERS.length).getValues();
  return vals.map((cells, i) => ({
    row: i + 2,
    data: Object.fromEntries(BOARD_HEADERS.map((h, idx) => [h, cells[idx] instanceof Date ? cells[idx].toISOString() : cells[idx]]))
  })).filter(x => String(x.data.Post_ID || '').trim() !== '');
}

function writeBoardRow_(data, rowNum) {
  const sh = ensureBoardSheet_();
  const vals = BOARD_HEADERS.map(k => literal_(data[k] === undefined || data[k] === null ? '' : data[k]));
  if (rowNum) sh.getRange(rowNum, 1, 1, BOARD_HEADERS.length).setValues([vals]);
  else sh.appendRow(vals);
}

function readSiteSettings_() {
  const ss = ss_();
  let sh = ss.getSheetByName('Settings');
  const map = {};
  if (sh && sh.getLastRow() >= 2) {
    const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues();
    for (const r of rows) {
      const k = String(r[0] || '').trim();
      if (k) map[k] = String(r[1] === undefined || r[1] === null ? '' : r[1]);
    }
  }
  const key = map.hero_image_key || '';
  const url = key ? sheetPathUrl_(SHEET_IMAGEKIT_ENDPOINT, key) || DEFAULT_HERO_URL_ : DEFAULT_HERO_URL_;
  return {
    heroImageKey: key,
    heroImageUrl: url,
    heroTitle: { th: map.hero_title_th || 'MINI RC', en: map.hero_title_en || map.hero_title_th || 'MINI RC' },
    heroSubtitle: {
      th: map.hero_subtitle_th || 'แคตตาล็อกอุปกรณ์ RC คุณภาพ พร้อมให้คำปรึกษาและสั่งซื้อผ่าน LINE',
      en: map.hero_subtitle_en || map.hero_subtitle_th || 'RC Parts & Models Catalogue — Direct Inquiry via LINE'
    },
    updatedAt: map.site_updated_at || ''
  };
}

function serializeBoardPost_(r) {
  const key = String(r.Image_Key || '').trim();
  const imageUrl = key ? sheetPathUrl_(SHEET_IMAGEKIT_ENDPOINT, key) : '';
  const imageThumb = key ? sheetPathUrl_(SHEET_IMAGEKIT_ENDPOINT + '/tr:w-800,q-80,f-auto', key) : '';
  const pinned = r.Pinned === true || String(r.Pinned).toUpperCase() === 'TRUE' || String(r.Pinned) === '1';
  return {
    id: String(r.Post_ID || ''),
    kind: String(r.Kind || 'announcement'),
    title: sheetLoc_(r.Title_TH, r.Title_EN),
    body: sheetLoc_(r.Body_TH, r.Body_EN),
    imageKey: key,
    imageUrl,
    imageThumb,
    mediaUrl: String(r.Media_URL || ''),
    linkSku: String(r.Link_SKU || ''),
    expiresAt: String(r.Expires_At || ''),
    pinned,
    status: String(r.Status || 'draft'),
    createdAt: String(r.Created_At || ''),
    updatedAt: String(r.Updated_At || '')
  };
}

function publicBoardResponse_() {
  const cache = CacheService.getScriptCache();
  try {
    const cached = cache.get('pubboard:v1');
    if (cached) return bridgeResponse_(JSON.parse(cached));
  } catch (err) {}

  const now = Date.now();
  const rawRows = readBoardRows_();
  const posts = rawRows
    .map(x => serializeBoardPost_(x.data))
    .filter(p => {
      if (p.status !== 'published') return false;
      if (p.expiresAt) {
        const ts = Date.parse(p.expiresAt);
        if (!Number.isNaN(ts) && ts < now) return false;
      }
      return true;
    })
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)))
    .slice(0, 500);

  const out = { source: 'sheet', site: readSiteSettings_(), shopInfo: readShopInfo_(), posts };
  try {
    const str = JSON.stringify(out);
    if (str.length < 95000) cache.put('pubboard:v1', str, 180);
  } catch (err) {}
  return bridgeResponse_(out);
}

function defaultShopInfo_() {
  return {
    contact: {
      lineId: '@MINIRC1',
      lineUrl: 'https://line.me/R/ti/p/@MINIRC1',
      facebookName: 'MINI RC',
      facebookUrl: 'https://www.facebook.com/minirc.kai.sonthaya.thongdee/',
      phonePrimary: '085-9001129',
      phoneBackup: '081-4452649'
    },
    hours: {
      weekdays: { th: '09:00–17:00', en: '09:00–17:00' },
      saturday: { th: '09:00–15:00', en: '09:00–15:00' },
      sunday: { th: 'หยุดทำการ', en: 'Closed' },
      note: { th: 'แนะนำโทรหรือทักแชทก่อนเดินทาง', en: 'Please contact before visiting' }
    },
    location: {
      shopName: 'MINI RC Shop',
      address: {
        th: 'หมู่บ้านศุภาลัย พรีม่า วิลล่า ถนนเทพรักษ์ แขวงท่าแร้ง เขตบางเขน กรุงเทพฯ',
        en: 'Supalai Prima Villa, Thepharak Road, Tha Raeng, Bang Khen, Bangkok'
      },
      mapUrl: 'https://www.google.com/maps/search/?api=1&query=Mini%20RC%20Shop%20Supalai%20Prima%20Villa%20Phaholyothin%2050&query_place_id=ChIJyZbEQL6C4jARchg9jAin6a4',
      directionsUrl: 'https://www.google.com/maps/dir/?api=1&destination=Mini%20RC%20Shop%20Supalai%20Prima%20Villa%20Phaholyothin%2050&destination_place_id=ChIJyZbEQL6C4jARchg9jAin6a4',
      mapEmbed: 'https://maps.google.com/maps?q=Mini%20RC%20Shop%20Supalai%20Prima%20Villa%20Phaholyothin%2050%20Bangkok&t=&z=16&ie=UTF8&iwloc=&output=embed',
      note: { th: 'แนะนำโทรหรือแชทกับร้านก่อนเดินทาง', en: 'Please contact the shop before visiting' }
    },
    downloads: [
      { name: 'REFLEX XTR²', kind: 'simulator', provider: 'REFLEX', url: 'https://www.reflex-sim.net/download-en', description: { th: 'โปรแกรมจำลองการบิน RC และรุ่นทดลองจากผู้พัฒนา', en: 'RC flight simulator and official trial' } },
      { name: 'RealFlight', kind: 'simulator', provider: 'Horizon Hobby', url: 'https://www.horizonhobby.com/realflight/simulators/', description: { th: 'โปรแกรมจำลองการบินและข้อมูลช่องทางรับซอฟต์แวร์จากผู้จัดจำหน่ายทางการ', en: 'Simulator and official software options from Horizon Hobby' } },
      { name: 'aerofly RC', kind: 'simulator', provider: 'aerofly', url: 'https://www.aeroflyrc.com/', description: { th: 'ข้อมูลและช่องทางรับโปรแกรมจำลองการบินอย่างเป็นทางการ', en: 'Official simulator information and purchase options' } },
      { name: 'Flysky FS-i6X', kind: 'manual', provider: 'Flysky', url: 'https://www.flysky-cn.com/i6x-xiazai-1', description: { th: 'คู่มือ คู่มือเริ่มต้น และไฟล์จากผู้ผลิตสำหรับ FS-i6X', en: 'User manual, quick start and resources for FS-i6X' } },
      { name: 'Flysky FS-i6', kind: 'manual', provider: 'Flysky', url: 'https://www.flysky-cn.com/i6-xiazai', description: { th: 'คู่มือและไฟล์จากผู้ผลิตสำหรับ FS-i6', en: 'Official manuals and resources for FS-i6' } }
    ],
    combos: [
      { id: 'sunny-1450', name: 'SunnySky X2203 KV1450', parts: [{ th: 'มอเตอร์ SunnySky X2203 KV1450', en: 'SunnySky X2203 KV1450 motor' }, { th: 'ESC 15A', en: '15A ESC' }], searchTerms: ['X2203', 'ESC'] },
      { id: 'sunny-1620', name: 'SunnySky X2203 KV1620', parts: [{ th: 'มอเตอร์ SunnySky X2203 KV1620', en: 'SunnySky X2203 KV1620 motor' }, { th: 'ESC 15A', en: '15A ESC' }], searchTerms: ['X2203', 'ESC'] }
    ]
  };
}

function readShopInfo_() {
  const ss = ss_();
  const sh = ss.getSheetByName('Settings');
  if (sh && sh.getLastRow() >= 2) {
    const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues();
    for (const r of rows) {
      if (String(r[0] || '').trim() === 'shop_info_json' && r[1]) {
        try { return JSON.parse(String(r[1])); } catch (err) {}
      }
    }
  }
  return defaultShopInfo_();
}

function sheetShopInfoGet() {
  assertOwner_();
  return readShopInfo_();
}

function sheetShopInfoSave(info) {
  assertOwner_();
  return lock_(() => {
    if (!info || typeof info !== 'object') throw Error('Invalid shop info');
    const jsonText = JSON.stringify(info);
    if (jsonText.length > 48000) throw Error('ข้อมูลร้านค้ามีขนาดใหญ่เกินขีดจำกัด Google Sheet');
    const ss = ss_();
    let sh = ss.getSheetByName('Settings');
    if (!sh) {
      sh = ss.insertSheet('Settings');
      sh.getRange(1, 1, 1, 2).setValues([['Key', 'Value']]);
    }
    const existing = sh.getLastRow() >= 2 ? sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues() : [];
    let rowIdx = 0;
    for (let i = 0; i < existing.length; i++) {
      if (String(existing[i][0] || '').trim() === 'shop_info_json') { rowIdx = i + 2; break; }
    }
    if (rowIdx) sh.getRange(rowIdx, 1, 1, 2).setValues([['shop_info_json', jsonText]]);
    else sh.appendRow(['shop_info_json', jsonText]);
    SpreadsheetApp.flush();
    CacheService.getScriptCache().remove('pubboard:v1');
    return { ok: true, shopInfo: info, source: 'sheet' };
  });
}

function sheetSiteGet() {
  assertOwner_();
  return readSiteSettings_();
}

function sheetSiteSave(o) {
  assertOwner_();
  return lock_(() => {
    const ss = ss_();
    let sh = ss.getSheetByName('Settings');
    if (!sh) {
      sh = ss.insertSheet('Settings');
      sh.getRange(1, 1, 1, 2).setValues([['Key', 'Value']]);
    }
    const entries = {
      hero_title_th: sheetText_(o && o.heroTitle && o.heroTitle.th, 200, false),
      hero_title_en: sheetText_(o && o.heroTitle && o.heroTitle.en, 200, false),
      hero_subtitle_th: sheetText_(o && o.heroSubtitle && o.heroSubtitle.th, 400, false),
      hero_subtitle_en: sheetText_(o && o.heroSubtitle && o.heroSubtitle.en, 400, false),
      site_updated_at: new Date().toISOString()
    };
    const existing = sh.getLastRow() >= 2 ? sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues() : [];
    const rowByKey = {};
    for (let i = 0; i < existing.length; i++) rowByKey[String(existing[i][0] || '').trim()] = i + 2;
    for (const k in entries) {
      if (rowByKey[k]) sh.getRange(rowByKey[k], 1, 1, 2).setValues([[k, literal_(entries[k])]]);
      else sh.appendRow([k, literal_(entries[k])]);
    }
    SpreadsheetApp.flush();
    CacheService.getScriptCache().remove('pubboard:v1');
    return readSiteSettings_();
  });
}

function sheetPostList() {
  assertOwner_();
  const posts = readBoardRows_()
    .map(x => serializeBoardPost_(x.data))
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)));
  return { posts, source: 'sheet' };
}

function sheetPostSave(o) {
  assertOwner_();
  return lock_(() => {
    if (!o || typeof o !== 'object') throw Error('Invalid post');
    const existing = o.id ? readBoardRows_().find(x => String(x.data.Post_ID) === String(o.id)) : null;
    const id = existing ? String(existing.data.Post_ID) : Utilities.getUuid();
    const now = new Date().toISOString();
    const row = {
      Post_ID: id,
      Kind: ['announcement', 'new_arrival', 'promo', 'video', 'tutorial', 'technical'].indexOf(o.kind) >= 0 ? o.kind : 'announcement',
      Title_TH: sheetText_(o.title ? o.title.th : o.titleTh, 300, true),
      Title_EN: sheetText_(o.title ? o.title.en : (o.titleEn || (o.title ? o.title.th : o.titleTh)), 300, false),
      Body_TH: sheetText_(o.body ? o.body.th : o.bodyTh, 5000, false),
      Body_EN: sheetText_(o.body ? o.body.en : (o.bodyEn || ''), 5000, false),
      Image_Key: existing ? String(existing.data.Image_Key || '') : String(o.imageKey || ''),
      Image_File_ID: existing ? String(existing.data.Image_File_ID || '') : String(o.imageFileId || ''),
      Media_URL: sheetText_(o.mediaUrl, 500, false),
      Link_SKU: sheetText_(o.linkSku, 100, false),
      Expires_At: sheetText_(o.expiresAt, 50, false),
      Pinned: !!o.pinned,
      Status: o.status === 'draft' ? 'draft' : 'published',
      Created_At: existing ? String(existing.data.Created_At || now) : (o.createdAt || now),
      Updated_At: o.updatedAt || now
    };
    writeBoardRow_(row, existing ? existing.row : undefined);
    SpreadsheetApp.flush();
    CacheService.getScriptCache().remove('pubboard:v1');
    return { ok: true, post: serializeBoardPost_(row), source: 'sheet' };
  });
}

function sheetPostRemove(postId) {
  assertOwner_();
  return lock_(() => {
    const id = String(postId || '').trim();
    const found = readBoardRows_().find(x => String(x.data.Post_ID) === id);
    if (!found) throw Error('ไม่พบประกาศใน Sheet');
    PROPS().setProperty('BOARD_DELETED:'+id,new Date().toISOString());
    ensureBoardSheet_().deleteRow(found.row);
    SpreadsheetApp.flush();
    CacheService.getScriptCache().remove('pubboard:v1');
    return { ok: true, source: 'sheet' };
  });
}

function seedBoardFromLive_() {
  if (readBoardRows_().length > 0) return;
  try {
    const res = UrlFetchApp.fetch('https://minirc-api.minirc-catalog.workers.dev/api/board', { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) return;
    const data = JSON.parse(res.getContentText());
    const posts = (data && data.posts) || [];
    for (const p of posts) {
      writeBoardRow_({
        Post_ID: p.id, Kind: p.kind, Title_TH: p.title && p.title.th, Title_EN: p.title && p.title.en,
        Body_TH: p.body && p.body.th, Body_EN: p.body && p.body.en,
        Image_Key: p.imageKey || '', Image_File_ID: '', Media_URL: p.mediaUrl || '',
        Link_SKU: p.linkSku || '', Expires_At: p.expiresAt || '', Pinned: !!p.pinned,
        Status: p.status || 'published', Created_At: p.createdAt || '', Updated_At: p.updatedAt || ''
      });
    }
    if (posts.length) SpreadsheetApp.flush();
  } catch (err) {}
}
