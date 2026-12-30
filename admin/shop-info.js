/** Admin Store Info Manager: Contact, Hours/Footer, Location/Maps, Download Center, Combo Sets. */
const $ = (id) => document.getElementById(id);
const demoMode = ['localhost', '127.0.0.1'].includes(location.hostname);

const DEFAULT_INFO = {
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
  downloads: [],
  combos: [],
};

let info = structuredClone(DEFAULT_INFO);
let loaded = false;
let busy = false;

function updateControls() {
  for (const id of ['siSaveBtn','siAddDownloadBtn','siAddComboBtn']) {
    const el = $(id);
    if (el) el.disabled = busy || !loaded;
  }
  if ($('siReloadBtn')) $('siReloadBtn').disabled = busy;
}
function nextComboId() {
  const used = new Set(info.combos.map(c => c.id));
  let i = 1;
  while (used.has('combo-' + i)) i++;
  return 'combo-' + i;
}
function validatePayload(payload) {
  const isHttp = value => {
    try { const u = new URL(value); return u.protocol === 'https:' || u.protocol === 'http:'; } catch { return false; }
  };
  if (payload.downloads.length > 50 || payload.combos.length > 50) throw Error('จำกัดดาวน์โหลดและ Combo Set อย่างละ 50 รายการ');
  payload.downloads.forEach((d, i) => {
    if (!d.name?.trim() || !isHttp(d.url)) throw Error('รายการดาวน์โหลด #' + (i + 1) + ': กรุณาระบุชื่อและลิงก์ที่ถูกต้อง');
  });
  const ids = new Set();
  payload.combos.forEach((c, i) => {
    if (!c.name?.trim() || !/^[a-zA-Z0-9_-]{1,80}$/.test(c.id)) throw Error('Combo Set #' + (i + 1) + ': กรุณาระบุชื่อและรหัสชุดที่ถูกต้อง');
    if (ids.has(c.id)) throw Error('รหัส Combo Set ซ้ำ: ' + c.id);
    ids.add(c.id);
    if (c.parts?.length > 20) throw Error('Combo Set #' + (i + 1) + ': จำกัด 20 ชิ้นส่วน');
  });
}

function mk(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = String(text);
  return el;
}

function notice(text, err = false) {
  const box = $('shopInfoNotice');
  if (!box) return;
  box.textContent = text;
  box.classList.remove('hidden');
  box.classList.toggle('err', err);
  clearTimeout(notice._t);
  notice._t = setTimeout(() => box.classList.add('hidden'), 5000);
}

async function rpc(method, ...args) {
  if (demoMode) {
    if (method === 'adminShopInfoGet') return structuredClone(info);
    if (method === 'adminShopInfoSave') { info = structuredClone(args[0]); return { ok: true, shopInfo: info }; }
    throw Error('Unsupported demo call');
  }
  const r = await fetch('/api/admin?action=rpc', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ method, args }),
  });
  const d = await r.json();
  if (r.status === 401) { location.reload(); throw Error('กรุณาเข้าสู่ระบบอีกครั้ง'); }
  if (!r.ok) throw Error(d.error || 'API error');
  return d.result;
}

function inputRow(labelText, value, onInput, placeholder = '', type = 'text') {
  const label = mk('label');
  label.append(mk('span', '', labelText));
  const inp = document.createElement('input');
  inp.type = type;
  inp.value = value || '';
  inp.placeholder = placeholder;
  inp.addEventListener('input', () => onInput(inp.value));
  label.append(inp);
  return label;
}

function renderDownloads() {
  const list = $('siDownloadsList');
  if (!list) return;
  list.replaceChildren();
  if (!info.downloads.length) {
    list.append(mk('div', 'subtle', 'ยังไม่มีรายการดาวน์โหลด กด "+ เพิ่มรายการดาวน์โหลด"'));
    return;
  }
  info.downloads.forEach((d, idx) => {
    const card = mk('div', 'si-item-card');
    const head = mk('div', 'si-item-head');
    head.append(mk('strong', '', `#${idx + 1} ${d.name || '(ไม่มีชื่อ)'}`));
    const del = mk('button', 'quiet', 'ลบ');
    del.type = 'button';
    del.onclick = () => { info.downloads.splice(idx, 1); renderDownloads(); };
    head.append(del);

    const grid = mk('div', 'si-grid');
    grid.append(inputRow('ชื่อโปรแกรม / คู่มือ *', d.name, (v) => { d.name = v; head.firstChild.textContent = `#${idx + 1} ${v || '(ไม่มีชื่อ)'}`; }));
    const kindLbl = mk('label');
    kindLbl.append(mk('span', '', 'ประเภท'));
    const sel = document.createElement('select');
    sel.append(new Option('โปรแกรมจำลองการบิน (Simulator)', 'simulator'), new Option('คู่มือและไฟล์ผู้ผลิต (Manual)', 'manual'));
    sel.value = d.kind === 'manual' ? 'manual' : 'simulator';
    sel.onchange = () => { d.kind = sel.value; };
    kindLbl.append(sel);
    grid.append(kindLbl);
    grid.append(inputRow('ผู้พัฒนา / แบรนด์', d.provider, (v) => { d.provider = v; }));
    grid.append(inputRow('ลิงก์ดาวน์โหลด (https://) *', d.url, (v) => { d.url = v; }, 'https://...', 'url'));
    grid.append(inputRow('คำอธิบาย (ไทย)', d.description?.th, (v) => { d.description = { ...(d.description || {}), th: v }; }));
    grid.append(inputRow('คำอธิบาย (EN)', d.description?.en, (v) => { d.description = { ...(d.description || {}), en: v }; }));
    card.append(head, grid);
    list.append(card);
  });
}

function renderCombos() {
  const list = $('siCombosList');
  if (!list) return;
  list.replaceChildren();
  if (!info.combos.length) {
    list.append(mk('div', 'subtle', 'ยังไม่มีชุด Combo Set กด "+ เพิ่มชุด Combo Set"'));
    return;
  }
  info.combos.forEach((c, idx) => {
    const card = mk('div', 'si-item-card');
    const head = mk('div', 'si-item-head');
    head.append(mk('strong', '', `Combo #${idx + 1} ${c.name || '(ไม่มีชื่อ)'}`));
    const del = mk('button', 'quiet', 'ลบชุด');
    del.type = 'button';
    del.onclick = () => { info.combos.splice(idx, 1); renderCombos(); };
    head.append(del);

    const grid = mk('div', 'si-grid');
    grid.append(inputRow('ชื่อชุดสินค้า *', c.name, (v) => { c.name = v; head.firstChild.textContent = `Combo #${idx + 1} ${v || '(ไม่มีชื่อ)'}`; }));
    grid.append(inputRow('รหัสชุด (ID)', c.id, (v) => { c.id = v.trim(); }, 'เช่น sunny-1450'));

    const partsWrap = mk('div', 'si-parts');
    const partsHead = mk('div', 'si-item-head');
    partsHead.append(mk('span', 'subtle', 'รายการสินค้าในชุด'));
    const addPart = mk('button', '', '+ เพิ่มชิ้นส่วน');
    addPart.type = 'button';
    addPart.onclick = () => {
      c.parts = Array.isArray(c.parts) ? c.parts : [];
      c.searchTerms = Array.isArray(c.searchTerms) ? c.searchTerms : [];
      c.parts.push({ th: '', en: '' });
      c.searchTerms.push('');
      renderCombos();
    };
    partsHead.append(addPart);
    partsWrap.append(partsHead);

    (c.parts || []).forEach((p, pi) => {
      const prow = mk('div', 'si-part-row');
      prow.append(inputRow('ชื่อชิ้นส่วน (TH)', p?.th || '', (v) => { p.th = v; if (!p.en) p.en = v; }));
      prow.append(inputRow('ชื่อชิ้นส่วน (EN)', p?.en || '', (v) => { p.en = v; }));
      prow.append(inputRow('คำค้นหาในร้าน', c.searchTerms?.[pi] || '', (v) => { c.searchTerms[pi] = v; }, 'เช่น X2203'));
      const pdel = mk('button', 'quiet', '×');
      pdel.type = 'button';
      pdel.onclick = () => { c.parts.splice(pi, 1); c.searchTerms.splice(pi, 1); renderCombos(); };
      prow.append(pdel);
      partsWrap.append(prow);
    });

    card.append(head, grid, partsWrap);
    list.append(card);
  });
}

function populateFields() {
  const c = info.contact || {}, h = info.hours || {}, l = info.location || {};
  $('siLineId').value = c.lineId || '';
  $('siLineUrl').value = c.lineUrl || '';
  $('siFbName').value = c.facebookName || '';
  $('siFbUrl').value = c.facebookUrl || '';
  $('siPhonePrimary').value = c.phonePrimary || '';
  $('siPhoneBackup').value = c.phoneBackup || '';

  $('siHoursWeekdaysTh').value = h.weekdays?.th || '';
  $('siHoursWeekdaysEn').value = h.weekdays?.en || '';
  $('siHoursSatTh').value = h.saturday?.th || '';
  $('siHoursSatEn').value = h.saturday?.en || '';
  $('siHoursSunTh').value = h.sunday?.th || '';
  $('siHoursSunEn').value = h.sunday?.en || '';
  $('siHoursNoteTh').value = h.note?.th || '';
  $('siHoursNoteEn').value = h.note?.en || '';

  $('siShopName').value = l.shopName || '';
  $('siAddressTh').value = l.address?.th || '';
  $('siAddressEn').value = l.address?.en || '';
  $('siMapUrl').value = l.mapUrl || '';
  $('siDirectionsUrl').value = l.directionsUrl || '';
  $('siMapEmbed').value = l.mapEmbed || '';
  $('siMapNoteTh').value = l.note?.th || '';
  $('siMapNoteEn').value = l.note?.en || '';

  renderDownloads();
  renderCombos();
}

function collectPayload() {
  return {
    contact: {
      lineId: $('siLineId').value.trim(),
      lineUrl: $('siLineUrl').value.trim(),
      facebookName: $('siFbName').value.trim(),
      facebookUrl: $('siFbUrl').value.trim(),
      phonePrimary: $('siPhonePrimary').value.trim(),
      phoneBackup: $('siPhoneBackup').value.trim(),
    },
    hours: {
      weekdays: { th: $('siHoursWeekdaysTh').value.trim(), en: $('siHoursWeekdaysEn').value.trim() },
      saturday: { th: $('siHoursSatTh').value.trim(), en: $('siHoursSatEn').value.trim() },
      sunday: { th: $('siHoursSunTh').value.trim(), en: $('siHoursSunEn').value.trim() },
      note: { th: $('siHoursNoteTh').value.trim(), en: $('siHoursNoteEn').value.trim() },
    },
    location: {
      shopName: $('siShopName').value.trim(),
      address: { th: $('siAddressTh').value.trim(), en: $('siAddressEn').value.trim() },
      mapUrl: $('siMapUrl').value.trim(),
      directionsUrl: $('siDirectionsUrl').value.trim(),
      mapEmbed: $('siMapEmbed').value.trim(),
      note: { th: $('siMapNoteTh').value.trim(), en: $('siMapNoteEn').value.trim() },
    },
    downloads: info.downloads,
    combos: info.combos,
  };
}

async function loadShopInfo() {
  if (busy) return;
  busy = true;
  loaded = false;
  updateControls();
  const status = $('shopInfoStatus');
  if (status) status.textContent = 'กำลังโหลดข้อมูลร้านค้า...';
  try {
    const res = await rpc('adminShopInfoGet');
    if (!res || typeof res !== 'object' || !res.contact || !res.hours || !res.location || !Array.isArray(res.downloads) || !Array.isArray(res.combos)) throw Error('ข้อมูลร้านค้าไม่ครบ กรุณาลองโหลดใหม่');
    {
      info = {
        contact: { ...DEFAULT_INFO.contact, ...(res.contact || {}) },
        hours: { ...DEFAULT_INFO.hours, ...(res.hours || {}) },
        location: { ...DEFAULT_INFO.location, ...(res.location || {}) },
        downloads: Array.isArray(res.downloads) ? res.downloads : [],
        combos: Array.isArray(res.combos) ? res.combos : [],
      };
    }
    populateFields();
    loaded = true;
    if (status) status.textContent = 'พร้อมแก้ไข · บันทึกรองรับทั้ง D1 และ Google Sheet Fallback';
  } catch (e) {
    if (status) status.textContent = 'โหลดไม่สำเร็จ: ' + e.message;
    notice('โหลดข้อมูลร้านค้าไม่สำเร็จ: ' + e.message, true);
  } finally {
    busy = false;
    updateControls();
  }
}

async function saveShopInfo() {
  if (!loaded || busy) return;
  busy = true;
  updateControls();
  const btn = $('siSaveBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'กำลังบันทึก...'; }
  try {
    const payload = collectPayload();
    validatePayload(payload);
    const res = await rpc('adminShopInfoSave', payload);
    if (!res?.ok || !res.shopInfo) throw Error('ระบบไม่ได้ยืนยันการบันทึก');
    info = res.shopInfo;
    populateFields();
    notice(res?.source === 'sheet'
      ? 'บันทึกข้อมูลร้านค้าลง Google Sheet สำเร็จ (ตรวจสอบการซิงก์เมื่อ D1 กลับมา)'
      : 'บันทึกข้อมูลร้านค้าสำเร็จ');
  } catch (e) {
    notice('บันทึกไม่สำเร็จ: ' + e.message, true);
  } finally {
    busy = false;
    if (btn) btn.textContent = 'บันทึกข้อมูลร้านค้า';
    updateControls();
  }
}

function wire() {
  updateControls();
  const nav = document.querySelector('.nav-item[data-view="shopInfo"]');
  if (nav) nav.addEventListener('click', () => { if (!loaded) loadShopInfo(); });
  if ($('siReloadBtn')) $('siReloadBtn').onclick = loadShopInfo;
  if ($('siSaveBtn')) $('siSaveBtn').onclick = saveShopInfo;
  if ($('siAddDownloadBtn')) $('siAddDownloadBtn').onclick = () => {
    info.downloads.push({ name: '', kind: 'manual', provider: '', url: '', description: { th: '', en: '' } });
    renderDownloads();
  };
  if ($('siAddComboBtn')) $('siAddComboBtn').onclick = () => {
    info.combos.push({ id: nextComboId(), name: '', parts: [{ th: '', en: '' }], searchTerms: [''] });
    renderCombos();
  };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
else wire();
