/** Sheet-first Admin RPC handlers (invoked only through HMAC-verified Bridge.gs). */
const SHEET_ADMIN_PAGE_SIZE = 20;

function sheetDirty_() {
  PROPS().setProperty('SHEET_DIRTY', '1');
}

function sheetNorm_(s) {
  return String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function sheetCheckId_(x) {
  const s = String(x || '').trim();
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(s)) throw Error('Invalid identifier');
  return s;
}

function sheetText_(x, max, required) {
  const s = String(x === undefined || x === null ? '' : x).trim();
  if (s.length > max || (required && !s)) throw Error('Invalid or missing field');
  return s;
}

function sheetFindRow_(name, pred) {
  const rows = readTable_(name);
  for (let i = 0; i < rows.length; i++) {
    if (pred(rows[i].data)) return rows[i];
  }
  return null;
}

function sheetDeleteRows_(name, pred) {
  const sh = ss_().getSheetByName(name);
  const rows = readTable_(name);
  const toDelete = [];
  for (let i = 0; i < rows.length; i++) {
    if (pred(rows[i].data)) toDelete.push(rows[i].row);
  }
  // Delete bottom-up so row indices stay valid.
  for (let i = toDelete.length - 1; i >= 0; i--) {
    sh.deleteRow(toDelete[i]);
  }
  return toDelete.length;
}

function sheetAdminStatus() {
  assertOwner_();
  const p = PROPS();
  const dirty = p.getProperty('SHEET_DIRTY') === '1';
  const lastSync = p.getProperty('LAST_SYNC') || '';
  const rev = Number(p.getProperty('D1_EXPORTED') || 0);
  return { configured: true, revision: rev, sheetRevision: rev, lastSync, dirty, source: 'sheet', error: '' };
}

function sheetAdminList(qRaw, pageRaw, filters) {
  assertOwner_();
  const q = String(qRaw || '').trim().toLowerCase();
  const page = Math.max(1, Math.min(100000, Math.floor(Number(pageRaw) || 1)));
  const f = filters && typeof filters === 'object' && !Array.isArray(filters) ? filters : {};
  const brandId = String(f.brandId || '').trim();
  const avail = String(f.availability || '').trim();
  const status = String(f.status || '').trim();

  const categories = values_('Categories').sort((a, b) => (Number(a.Sort_Order) || 0) - (Number(b.Sort_Order) || 0) || String(a.Category_ID).localeCompare(String(b.Category_ID)));
  const brands = values_('Brands');
  const brandById = {};
  for (const b of brands) brandById[String(b.Brand_ID)] = String(b.Name || '');

  const allProducts = values_('Products');
  const allImages = values_('Product_Images');
  const coverByPid = {};
  for (const img of allImages) {
    const pid = String(img.Product_ID);
    const isCover = img.Is_Cover === true || img.Is_Cover === 'TRUE';
    if (!coverByPid[pid] || isCover) coverByPid[pid] = img;
  }

  const categoryCounts = {};
  const brandCounts = {};
  for (const p of allProducts) {
    const cid = String(p.Category_ID || '');
    const bid = String(p.Brand_ID || '');
    if (cid) categoryCounts[cid] = (categoryCounts[cid] || 0) + 1;
    if (bid) brandCounts[bid] = (brandCounts[bid] || 0) + 1;
  }

  const base = allProducts.filter(p => {
    if (brandId && String(p.Brand_ID) !== brandId) return false;
    if (avail && String(p.Availability) !== avail) return false;
    if (q) {
      const hay = [p.SKU, p.Name_TH, p.Name_EN, p.Product_ID, brandById[String(p.Brand_ID)] || ''].join(' ').toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  });

  const counts = { all: base.length, published: 0, draft: 0, hidden: 0 };
  for (const p of base) {
    if (counts[p.Status] !== undefined) counts[p.Status]++;
  }

  const filtered = status ? base.filter(p => p.Status === status) : base;
  filtered.sort((a, b) => String(b.Updated_At || '').localeCompare(String(a.Updated_At || '')) || String(a.SKU || '').localeCompare(String(b.SKU || '')));

  const start = (page - 1) * SHEET_ADMIN_PAGE_SIZE;
  const products = filtered.slice(start, start + SHEET_ADMIN_PAGE_SIZE).map(p => {
    const pid = String(p.Product_ID);
    const img = coverByPid[pid];
    let coverUrl = '';
    if (img) {
      const prov = String(img.Storage_Provider || '');
      const key = String(img.Object_Key || '').trim();
      if (prov === 'external' && /^https:\/\/www\.minircflying\.com\/images\//i.test(key)) coverUrl = encodeURI(decodeURI(key));
      else if (prov === 'imagekit') coverUrl = sheetPathUrl_(SHEET_IMAGEKIT_ENDPOINT + '/tr:w-200,q-70,f-auto', key);
    }
    return {
      Product_ID: pid,
      SKU: String(p.SKU || ''),
      Name_TH: String(p.Name_TH || ''),
      Name_EN: String(p.Name_EN || ''),
      Category_ID: String(p.Category_ID || ''),
      Brand_ID: String(p.Brand_ID || ''),
      Brand_Name: brandById[String(p.Brand_ID)] || '',
      Price: p.Price === '' || p.Price === null || p.Price === undefined ? '' : Number(p.Price),
      Currency: String(p.Currency || 'THB'),
      Availability: String(p.Availability || 'unknown'),
      Status: String(p.Status || 'draft'),
      Updated_At: String(p.Updated_At || ''),
      Cover_URL: coverUrl
    };
  });

  return {
    total: filtered.length,
    counts,
    products,
    categories,
    brands,
    categoryCounts,
    brandCounts,
    source: 'sheet',
    status: sheetAdminStatus()
  };
}

function sheetAdminGetProduct(productId) {
  assertOwner_();
  const pid = sheetCheckId_(productId);
  const found = sheetFindRow_('Products', r => String(r.Product_ID) === pid);
  if (!found) throw Error('ไม่พบสินค้าใน Sheet');
  const specs = values_('Specifications').filter(s => String(s.Product_ID) === pid).sort((a, b) => (Number(a.Sort_Order) || 0) - (Number(b.Sort_Order) || 0));
  const images = values_('Product_Images').filter(i => String(i.Product_ID) === pid).sort((a, b) => (Number(a.Sort_Order) || 0) - (Number(b.Sort_Order) || 0)).map(img => ({
    ...img,
    Is_Cover: img.Is_Cover === true || img.Is_Cover === 'TRUE'
  }));
  return {
    product: found.data,
    expected: fingerprint_(found.data),
    specifications: specs,
    images,
    source: 'sheet'
  };
}

function sheetAdminSaveProduct(o) {
  assertOwner_();
  return lock_(() => {
    if (!o || typeof o !== 'object' || Array.isArray(o)) throw Error('Invalid product');
    const existing = o.Product_ID ? sheetFindRow_('Products', r => String(r.Product_ID) === sheetCheckId_(o.Product_ID)) : null;
    const pid = existing ? String(existing.data.Product_ID) : Utilities.getUuid();
    const sku = sheetText_(o.SKU, 100, true);
    const price = o.Price === '' || o.Price === null || o.Price === undefined ? '' : Number(o.Price);
    if (price !== '' && (!Number.isFinite(price) || price < 0 || price > 100000000)) throw Error('ราคาไม่ถูกต้อง');

    const cat = sheetCheckId_(o.Category_ID);
    const brand = o.Brand_ID ? sheetCheckId_(o.Brand_ID) : '';
    if (!sheetFindRow_('Categories', r => String(r.Category_ID) === cat)) throw Error('ไม่พบหมวดหมู่');
    if (brand && !sheetFindRow_('Brands', r => String(r.Brand_ID) === brand)) throw Error('ไม่พบแบรนด์');
    if (sheetFindRow_('Products', r => String(r.SKU || '').toLowerCase() === sku.toLowerCase() && String(r.Product_ID) !== pid)) throw Error('SKU ซ้ำ');

    const availability = ['in_stock', 'out_of_stock', 'preorder', 'unknown'].indexOf(o.Availability) >= 0 ? o.Availability : 'in_stock';
    const status = ['draft', 'published', 'hidden'].indexOf(o.Status) >= 0 ? o.Status : 'published';
    const now = new Date().toISOString();

    const row = {
      Product_ID: pid,
      SKU: sku,
      Name_TH: sheetText_(o.Name_TH, 300, true),
      Name_EN: sheetText_(o.Name_EN, 300, true),
      Description_TH: sheetText_(o.Description_TH, 10000, false),
      Description_EN: sheetText_(o.Description_EN, 10000, false),
      Category_ID: cat,
      Brand_ID: brand,
      Price: price,
      Currency: 'THB',
      Availability: availability,
      Status: status,
      Updated_At: now,
      Video_URL: sheetText_(o.Video_URL === undefined ? (existing && existing.data.Video_URL || '') : o.Video_URL, 500, false)
    };
    writeRow_('Products', row, existing ? existing.row : undefined);

    if (Array.isArray(o.specifications)) {
      if (o.specifications.length > 50) throw Error('จำกัด 50 คุณสมบัติ');
      sheetDeleteRows_('Specifications', r => String(r.Product_ID) === pid);
      for (let i = 0; i < o.specifications.length; i++) {
        const s = o.specifications[i];
        writeRow_('Specifications', {
          Product_ID: pid,
          Attribute_ID: s.Attribute_ID ? sheetCheckId_(s.Attribute_ID) : Utilities.getUuid(),
          Label_TH: sheetText_(s.Label_TH, 150, true),
          Label_EN: sheetText_(s.Label_EN, 150, true),
          Value_TH: sheetText_(s.Value_TH, 500, false),
          Value_EN: sheetText_(s.Value_EN, 500, false),
          Numeric_Value: s.Numeric_Value === undefined || s.Numeric_Value === null ? '' : s.Numeric_Value,
          Unit: sheetText_(s.Unit, 50, false),
          Sort_Order: i
        });
      }
    }

    SpreadsheetApp.flush();
    sheetDirty_();
    return { ok: true, id: pid, source: 'sheet', detail: sheetAdminGetProduct(pid) };
  });
}

function sheetAdminRemoveProduct(productId, expectedHash, confirmId) {
  assertOwner_();
  return lock_(() => {
    const pid = sheetCheckId_(productId);
    if (confirmId !== undefined && pid !== String(confirmId)) throw Error('ยังไม่ได้ยืนยันการลบสินค้า');
    const existing = sheetFindRow_('Products', r => String(r.Product_ID) === pid);
    if (!existing) throw Error('ไม่พบสินค้าใน Sheet');
    if (expectedHash && fingerprint_(existing.data) !== String(expectedHash)) throw Error('ข้อมูลเปลี่ยนแล้ว กรุณาโหลดใหม่ก่อนลบ');
    const removed = sheetDeleteRows_('Products', r => String(r.Product_ID) === pid);
    sheetDeleteRows_('Specifications', r => String(r.Product_ID) === pid);
    sheetDeleteRows_('Product_Images', r => String(r.Product_ID) === pid);
    SpreadsheetApp.flush();
    sheetDirty_();
    return { ok: true, source: 'sheet', deleted: removed };
  });
}

function sheetAdminCreateCategory(nameThRaw, nameEnRaw, parentIdRaw) {
  assertOwner_();
  return lock_(() => {
    const nameTh = sheetText_(nameThRaw, 200, true).normalize('NFKC');
    const nameEn = sheetText_(nameEnRaw, 200, true).normalize('NFKC');
    const parentId = parentIdRaw ? sheetCheckId_(parentIdRaw) : '';
    if (parentId && parentId !== 'accessories') throw Error('อนุญาตให้เพิ่มหมวดย่อยได้เฉพาะภายใต้หมวดอะไหล่และอุปกรณ์เสริมเท่านั้น');
    if (parentId && !sheetFindRow_('Categories', r => String(r.Category_ID) === parentId)) throw Error('ไม่พบหมวดหมู่หลักอะไหล่และอุปกรณ์เสริม');
    const cats = values_('Categories');
    if (cats.some(c => sheetNorm_(c.Name_TH) === sheetNorm_(nameTh) || sheetNorm_(c.Name_EN) === sheetNorm_(nameEn))) throw Error('หมวดหมู่ซ้ำ');
    let maxSort = 0;
    if (parentId === 'accessories') {
      maxSort = 130;
      for (const c of cats) if (c.Category_ID === 'accessories' || c.Parent_ID === 'accessories') maxSort = Math.max(maxSort, Number(c.Sort_Order) || 0);
      maxSort += 1;
    } else {
      for (const c of cats) maxSort = Math.max(maxSort, Number(c.Sort_Order) || 0);
      maxSort += 10;
    }
    const row = { Category_ID: Utilities.getUuid(), Parent_ID: parentId, Name_TH: nameTh, Name_EN: nameEn, Sort_Order: maxSort, Status: 'published' };
    writeRow_('Categories', row);
    SpreadsheetApp.flush();
    sheetDirty_();
    return row;
  });
}

function sheetAdminCreateBrand(nameRaw) {
  assertOwner_();
  return lock_(() => {
    const name = sheetText_(nameRaw, 200, true).normalize('NFKC');
    if (values_('Brands').some(b => sheetNorm_(b.Name) === sheetNorm_(name))) throw Error('แบรนด์ซ้ำ');
    const row = { Brand_ID: Utilities.getUuid(), Name: name, Status: 'published' };
    writeRow_('Brands', row);
    SpreadsheetApp.flush();
    sheetDirty_();
    return row;
  });
}

function sheetAdminUploadImage(productId, base64) {
  assertOwner_();
  return lock_(() => {
    const pid = sheetCheckId_(productId);
    if (!sheetFindRow_('Products', r => String(r.Product_ID) === pid)) throw Error('ไม่พบสินค้าใน Sheet');
    const images = values_('Product_Images').filter(i => String(i.Product_ID) === pid);
    if (images.length >= 20) throw Error('สูงสุด 20 รูปต่อสินค้า');
    if (typeof base64 !== 'string' || !base64.length || base64.length > 580000) throw Error('ขนาดรูปไม่ถูกต้อง');
    const item = api_('/api/internal/image', { productId: pid, base64 });
    const sortOrder = images.length ? Math.max.apply(null, images.map(x => Number(x.Sort_Order) || 0)) + 1 : 0;
    const row = {
      Image_ID: Utilities.getUuid(),
      Product_ID: pid,
      Object_Key: item.path,
      Thumbnail_Key: '',
      Alt_TH: '',
      Alt_EN: '',
      Sort_Order: sortOrder,
      Is_Cover: images.length === 0,
      Storage_Provider: 'imagekit',
      Provider_File_ID: item.fileId
    };
    writeRow_('Product_Images', row);
    SpreadsheetApp.flush();
    sheetDirty_();
    return { ...row, size: item.size || 0, url: item.url || sheetPathUrl_(SHEET_IMAGEKIT_ENDPOINT, item.path), source: 'sheet' };
  });
}

function sheetAdminSetCover(productId, imageId) {
  assertOwner_();
  return lock_(() => {
    const pid = sheetCheckId_(productId), iid = sheetCheckId_(imageId);
    const rows = readTable_('Product_Images').filter(x => String(x.data.Product_ID) === pid);
    for (const r of rows) {
      writeRow_('Product_Images', { ...r.data, Is_Cover: String(r.data.Image_ID) === iid }, r.row);
    }
    SpreadsheetApp.flush();
    sheetDirty_();
    return { ok: true, source: 'sheet' };
  });
}

function sheetAdminRemoveImage(productId, imageId) {
  assertOwner_();
  return lock_(() => {
    const pid = sheetCheckId_(productId), iid = sheetCheckId_(imageId);
    const removed = sheetDeleteRows_('Product_Images', r => String(r.Product_ID) === pid && String(r.Image_ID) === iid);
    if (!removed) throw Error('ไม่พบรูปภาพใน Sheet');
    SpreadsheetApp.flush();
    sheetDirty_();
    return { ok: true, source: 'sheet' };
  });
}
