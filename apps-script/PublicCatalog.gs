/** Read-only public catalog fallback backed by Google Sheets (published items only). */
const SHEET_IMAGEKIT_ENDPOINT = 'https://ik.imagekit.io/minirccatalog';
const SHEET_PAGE_SIZE = 12;

function sheetPathUrl_(endpoint, key) {
  const k = String(key || '').replace(/^\/+/, '');
  if (!k || k.indexOf('..') !== -1) return '';
  return String(endpoint || '').replace(/\/+$/, '') + '/' + k.split('/').map(encodeURIComponent).join('/');
}

function sheetLoc_(th, en) {
  return { th: String(th || en || ''), en: String(en || th || '') };
}

function publicCatalogResponse_(e) {
  const p = (e && e.parameter) || {};
  const q = String(p.q || '').trim().slice(0, 100).toLowerCase();
  const category = String(p.category || '').trim().slice(0, 100);
  const brand = String(p.brand || '').trim().slice(0, 100);
  const stock = p.stock === '1' || p.stock === 'true';
  const video = p.video === '1' || p.video === 'true';
  const maxRaw = String(p.max || '').trim();
  const max = maxRaw !== '' && Number.isFinite(Number(maxRaw)) ? Number(maxRaw) : null;
  const sort = ['featured', 'price-asc', 'price-desc', 'name'].indexOf(p.sort) >= 0 ? p.sort : 'featured';
  const lang = p.lang === 'en' ? 'en' : 'th';
  const page = Math.max(1, Math.min(10000, Math.floor(Number(p.page) || 1)));
  const whole = p.snapshot === '1' && !q && !category && !brand && !stock && !video && max === null && !p.spec;
  const specRaw = String(p.spec || '').slice(0, 200);
  const specParts = specRaw ? specRaw.split('|||') : [];

  const cache = CacheService.getScriptCache();
  const cacheKey = 'pubcat:' + fingerprint_({ q, category, brand, stock, video, max, sort, lang, page, specRaw, whole }).slice(0, 32);
  try {
    const cached = cache.get(cacheKey);
    if (cached) return bridgeResponse_(JSON.parse(cached));
  } catch (err) {}

  const cats = values_('Categories').filter(c => c.Status === 'published').sort((a, b) => (Number(a.Sort_Order) || 0) - (Number(b.Sort_Order) || 0) || String(a.Category_ID).localeCompare(String(b.Category_ID)));
  const catIds = new Set(cats.map(c => String(c.Category_ID)));
  const childToParent = {};
  const parentSet = new Set();
  for (const c of cats) {
    if (c.Parent_ID) {
      childToParent[String(c.Category_ID)] = String(c.Parent_ID);
      parentSet.add(String(c.Parent_ID));
    }
  }

  const brandsRaw = values_('Brands').filter(b => b.Status === 'published');
  const brandById = {};
  for (const b of brandsRaw) brandById[String(b.Brand_ID)] = String(b.Name || '');

  const specsAll = values_('Specifications');
  const specsByPid = {};
  for (const s of specsAll) {
    const pid = String(s.Product_ID);
    if (!specsByPid[pid]) specsByPid[pid] = [];
    specsByPid[pid].push(s);
  }

  const imgsAll = values_('Product_Images');
  const imgsByPid = {};
  for (const i of imgsAll) {
    const pid = String(i.Product_ID);
    if (!imgsByPid[pid]) imgsByPid[pid] = [];
    imgsByPid[pid].push(i);
  }

  const publishedProducts = values_('Products').filter(r => r.Status === 'published' && catIds.has(String(r.Category_ID)));
  const allBrandsSet = new Set();
  const categoryBrands = {};

  for (const r of publishedProducts) {
    const bn = brandById[String(r.Brand_ID)] || '';
    if (bn) {
      allBrandsSet.add(bn);
      const cid = String(r.Category_ID);
      if (!categoryBrands[cid]) categoryBrands[cid] = new Set();
      categoryBrands[cid].add(bn);
    }
  }

  const filtered = publishedProducts.filter(r => {
    const pid = String(r.Product_ID);
    const cid = String(r.Category_ID);
    const bn = brandById[String(r.Brand_ID)] || '';
    if (category && cid !== category && childToParent[cid] !== category) return false;
    if (brand && bn !== brand) return false;
    if (stock && r.Availability !== 'in_stock') return false;
    if (video && !String(r.Video_URL || '').trim()) return false;
    const price = r.Price === '' || r.Price === null || r.Price === undefined ? null : Number(r.Price);
    if (max !== null && (price === null || !Number.isFinite(price) || price > max)) return false;
    const ps = specsByPid[pid] || [];
    if (specParts.length === 2 && specParts[0] && specParts[1]) {
      if (!ps.some(s => String(s.Label_EN) === specParts[0] && String(s.Value_EN) === specParts[1])) return false;
    }
    if (q) {
      const hay = [r.Name_TH, r.Name_EN, r.SKU, bn].concat(ps.map(s => s.Value_TH + ' ' + s.Value_EN)).join(' ').toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    const pa = a.Price === '' || a.Price === null || a.Price === undefined ? null : Number(a.Price);
    const pb = b.Price === '' || b.Price === null || b.Price === undefined ? null : Number(b.Price);
    if (sort === 'price-asc') return (pa === null ? Infinity : pa) - (pb === null ? Infinity : pb) || String(a.Product_ID).localeCompare(String(b.Product_ID));
    if (sort === 'price-desc') return (pb === null ? -1 : pb) - (pa === null ? -1 : pa) || String(a.Product_ID).localeCompare(String(b.Product_ID));
    if (sort === 'name') {
      const na = String(lang === 'en' ? (a.Name_EN || a.Name_TH) : (a.Name_TH || a.Name_EN));
      const nb = String(lang === 'en' ? (b.Name_EN || b.Name_TH) : (b.Name_TH || b.Name_EN));
      return na.localeCompare(nb, lang) || String(a.Product_ID).localeCompare(String(b.Product_ID));
    }
    return String(a.Product_ID).localeCompare(String(b.Product_ID));
  });

  const start = (page - 1) * SHEET_PAGE_SIZE;
  const slice = whole ? filtered : filtered.slice(start, start + SHEET_PAGE_SIZE);

  const products = slice.map(r => {
    const pid = String(r.Product_ID);
    const price = r.Price === '' || r.Price === null || r.Price === undefined ? null : Number(r.Price);
    const ps = (specsByPid[pid] || []).sort((x, y) => (Number(x.Sort_Order) || 0) - (Number(y.Sort_Order) || 0));
    const pi = (imgsByPid[pid] || []).sort((x, y) => ((y.Is_Cover === true || y.Is_Cover === 'TRUE') ? 1 : 0) - ((x.Is_Cover === true || x.Is_Cover === 'TRUE') ? 1 : 0) || (Number(x.Sort_Order) || 0) - (Number(y.Sort_Order) || 0));
    const images = pi.map(img => {
      const prov = String(img.Storage_Provider || '');
      const key = String(img.Object_Key || '').trim();
      if (prov === 'external') {
        if (!/^https:\/\/www\.minircflying\.com\/images\//i.test(key)) return null;
        const safe = encodeURI(decodeURI(key));
        return { url: safe, thumb: safe, alt: sheetLoc_(img.Alt_TH, img.Alt_EN) };
      }
      if (prov === 'imagekit') {
        const url = sheetPathUrl_(SHEET_IMAGEKIT_ENDPOINT, key);
        if (!url) return null;
        return { url, thumb: sheetPathUrl_(SHEET_IMAGEKIT_ENDPOINT + '/tr:w-500,q-75,f-auto', key), alt: sheetLoc_(img.Alt_TH, img.Alt_EN) };
      }
      return null;
    }).filter(Boolean);

    return {
      id: pid,
      sku: String(r.SKU || ''),
      name: sheetLoc_(r.Name_TH, r.Name_EN),
      description: sheetLoc_(r.Description_TH, r.Description_EN),
      category: String(r.Category_ID || ''),
      brand: brandById[String(r.Brand_ID)] || '',
      price: price !== null && Number.isFinite(price) ? price : null,
      currency: String(r.Currency || 'THB'),
      availability: String(r.Availability || 'unknown'),
      videoUrl: String(r.Video_URL || '').trim(),
      specs: ps.map(s => ({ label: sheetLoc_(s.Label_TH, s.Label_EN), value: sheetLoc_(s.Value_TH, s.Value_EN) })),
      images
    };
  });

  const catBrandsOut = {};
  for (const k in categoryBrands) catBrandsOut[k] = Array.from(categoryBrands[k]).sort();

  const out = {
    source: 'sheet',
    revision: Number(PROPS().getProperty('D1_EXPORTED') || 0),
    total: filtered.length,
    products,
    categories: cats.map(c => ({ id: String(c.Category_ID), name: sheetLoc_(c.Name_TH, c.Name_EN), parent: c.Parent_ID ? String(c.Parent_ID) : null })),
    brands: Array.from(allBrandsSet).sort(),
    categoryBrands: catBrandsOut,
    facets: []
  };

  try {
    const str = JSON.stringify(out);
    if (str.length < 95000) cache.put(cacheKey, str, 300);
  } catch (err) {}

  return bridgeResponse_(out);
}
