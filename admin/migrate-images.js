const $ = (id) => document.getElementById(id);
const demoMode = ['localhost', '127.0.0.1'].includes(location.hostname);

let running = false;
let stopRequested = false;

async function rpc(method, ...args) {
  if (demoMode) {
    if (method === 'adminExternalImagesList') return { remaining: 0, items: [] };
    throw Error('โหมดสาธิตไม่รองรับการอัปโหลด ImageKit');
  }
  const r = await fetch('/api/admin?action=rpc', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ method, args }),
  });
  if (r.status === 401) {
    location.reload();
    throw Error('Session expired');
  }
  const d = await r.json();
  if (!r.ok) throw Error(d.error || 'Operation failed');
  return d.result;
}

async function blobToWebpBase64(blob) {
  const bitmap = await createImageBitmap(blob);
  const maxSides = [1400, 1200, 1000, 800];
  const qualities = [0.84, 0.74, 0.64, 0.54, 0.44];
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  for (const maxSide of maxSides) {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width || 1, bitmap.height || 1));
    canvas.width = Math.max(1, Math.round((bitmap.width || 1) * scale));
    canvas.height = Math.max(1, Math.round((bitmap.height || 1) * scale));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const q of qualities) {
      const out = await new Promise((res) => canvas.toBlob(res, 'image/webp', q));
      if (out && out.size >= 20 && out.size <= 390000) {
        const buf = new Uint8Array(await out.arrayBuffer());
        let bin = '';
        for (let i = 0; i < buf.length; i += 8192) bin += String.fromCharCode(...buf.subarray(i, i + 8192));
        bitmap.close?.();
        return { base64: btoa(bin), size: out.size, w: canvas.width, h: canvas.height };
      }
    }
  }
  bitmap.close?.();
  throw Error('บีบอัดเป็น WebP ≤ 400KB ไม่สำเร็จ');
}

async function fetchAndCompress(item) {
  // Fetch via Worker proxy to avoid browser CORS / 403 hotlink issues on minircflying.com
  const fetched = await rpc('adminFetchExternalImage', item.id);
  const bin = atob(fetched.base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const blob = new Blob([bytes], { type: fetched.contentType || 'image/jpeg' });
  return blobToWebpBase64(blob);
}

function logLine(text) {
  const el = $('migrateLogText');
  if (!el) return;
  const line = document.createElement('div');
  line.textContent = text;
  el.prepend(line);
  while (el.children.length > 40) el.lastElementChild.remove();
}

function setProgress(done, total) {
  const bar = $('migrateBar');
  if (!bar) return;
  const ratio = total > 0 ? Math.min(1, Math.max(0, done / total)) : 0;
  bar.style.transform = `scaleX(${ratio})`;
}

async function checkCount() {
  const status = $('migrateStatusText');
  if (!status) return;
  status.textContent = 'กำลังตรวจสอบจำนวนรูปภายนอก...';
  try {
    const res = await rpc('adminExternalImagesList', 1);
    status.textContent =
      res.remaining > 0
        ? `พบรูปภายนอกที่ยังไม่ผ่าน ImageKit: ${res.remaining.toLocaleString('th-TH')} รูป`
        : 'รูปสินค้าทุกรายการอยู่ใน ImageKit (WebP) ครบแล้ว ✓';
    setProgress(res.remaining === 0 ? 1 : 0, 1);
  } catch (e) {
    status.textContent = 'ตรวจสอบไม่สำเร็จ: ' + e.message;
  }
}

async function startMigration() {
  if (running) return;
  running = true;
  stopRequested = false;
  $('migrateStartBtn').disabled = true;
  $('migrateCheckBtn').disabled = true;
  $('migrateStopBtn').disabled = false;
  $('migrateStopBtn').classList.remove('hidden');
  const status = $('migrateStatusText');

  let initialTotal = 0;
  let migrated = 0;
  let failed = 0;
  const failedIds = new Set();

  try {
    while (!stopRequested) {
      const batch = await rpc('adminExternalImagesList', 25);
      if (!initialTotal) initialTotal = batch.remaining;
      const todo = (batch.items || []).filter((x) => !failedIds.has(x.id));
      if (!todo.length) {
        status.textContent =
          batch.remaining === 0
            ? `เสร็จสมบูรณ์! ย้ายและบีบเป็น WebP แล้ว ${migrated} รูป ✓`
            : `หยุดการทำงาน: ย้ายแล้ว ${migrated} รูป, ข้ามที่ผิดพลาด ${failed} รูป (เหลือ ${batch.remaining})`;
        setProgress(initialTotal - batch.remaining, initialTotal || 1);
        break;
      }

      // Process in parallel chunks of 4 for fast migration
      for (let i = 0; i < todo.length && !stopRequested; i += 4) {
        const slice = todo.slice(i, i + 4);
        status.textContent = `กำลังย้าย ${migrated + 1}–${Math.min(migrated + slice.length, initialTotal)}/${initialTotal} · เหลือ ${batch.remaining}`;
        await Promise.all(slice.map(async (item) => {
          try {
            const comp = await fetchAndCompress(item);
            await rpc('adminReplaceExternalImage', item.id, item.productId, comp.base64);
            migrated++;
            logLine(`✓ ${item.sku} → ${Math.round(comp.size / 1024)} KB (${comp.w}×${comp.h})`);
          } catch (err) {
            failed++;
            failedIds.add(item.id);
            logLine(`✗ ${item.sku}: ${err.message}`);
          }
          setProgress(migrated + failed, initialTotal || 1);
        }));
      }
    }
    if (stopRequested) {
      status.textContent = `หยุดพักชั่วคราว: ย้ายแล้ว ${migrated} รูป (กดเริ่มใหม่เพื่อทำต่อได้ทันที)`;
    }
  } catch (e) {
    status.textContent = 'เกิดข้อผิดพลาด: ' + e.message;
  } finally {
    running = false;
    $('migrateStartBtn').disabled = false;
    $('migrateCheckBtn').disabled = false;
    $('migrateStopBtn').classList.add('hidden');
  }
}

function fmtBytes(b) {
  if (!Number.isFinite(b) || b <= 0) return '0 B';
  if (b >= 1024 ** 3) return (b / 1024 ** 3).toFixed(2) + ' GB';
  if (b >= 1024 ** 2) return (b / 1024 ** 2).toFixed(2) + ' MB';
  return Math.round(b / 1024) + ' KB';
}

function pctColor(pct) {
  if (pct >= 90) return '#ee8585';
  if (pct >= 70) return '#f5b846';
  return '#6fcf8b';
}

const RING_CIRC = 2 * Math.PI * 46; // r=46

function setRing(el, pct, color) {
  if (!el) return;
  const clamped = Math.min(100, Math.max(0, Number(pct) || 0));
  const vis = clamped > 0 && clamped < 1 ? 1.2 : clamped; // keep tiny non-zero slice visible
  const dash = (vis / 100) * RING_CIRC;
  el.style.strokeDasharray = `${dash.toFixed(2)} ${RING_CIRC.toFixed(2)}`;
  el.style.stroke = color;
}

function paintUsage(u) {
  const sUsed = Number(u.storageBytes || 0);
  const sLim = Number(u.storageLimitBytes || 3 * 1024 ** 3);
  const sPct = Math.min(100, Math.max(0, Number(u.storagePct || 0)));
  const sFree = Math.max(0, sLim - sUsed);
  const sColor = sPct >= 90 ? '#c94c40' : sPct >= 70 ? '#e0aa3e' : '#e0aa3e';

  $('ikStoragePct').textContent = `${sPct.toFixed(1)}%`;
  $('ikStorageUsed').textContent = fmtBytes(sUsed);
  $('ikStorageUsedPct').textContent = `${sPct.toFixed(2)}%`;
  $('ikStorageFree').textContent = fmtBytes(sFree);
  $('ikStorageFreePct').textContent = `${(100 - sPct).toFixed(2)}%`;
  setRing($('ikStorageRing'), sPct, sColor);

  const bUsed = Number(u.bandwidthBytes || 0);
  const bLim = Number(u.bandwidthLimitBytes || 20 * 1024 ** 3);
  const bPct = Math.min(100, Math.max(0, Number(u.bandwidthPct || 0)));
  const bFree = Math.max(0, bLim - bUsed);
  const bColor = bPct >= 90 ? '#c94c40' : bPct >= 70 ? '#e0aa3e' : '#57b47c';

  $('ikBandwidthPct').textContent = `${bPct.toFixed(1)}%`;
  $('ikBandwidthUsed').textContent = fmtBytes(bUsed);
  $('ikBandwidthUsedPct').textContent = `${bPct.toFixed(2)}%`;
  $('ikBandwidthFree').textContent = fmtBytes(bFree);
  $('ikBandwidthFreePct').textContent = `${(100 - bPct).toFixed(2)}%`;
  setRing($('ikBandwidthRing'), bPct, bColor);

  const ext = Number(u.extensionUnits || 0);
  $('ikExtUsed').textContent = `${ext} / 650`;
  $('ikExtPct').textContent = `${((ext / 650) * 100).toFixed(2)}%`;
}

async function refreshUsage() {
  const cText = $('ikCountsText');
  if (!$('ikStoragePct')) return;
  if (demoMode) {
    paintUsage({
      storageBytes: 97.53 * 1024 * 1024,
      storageLimitBytes: 3 * 1024 ** 3,
      storagePct: 3.17,
      bandwidthBytes: 10.1 * 1024 * 1024,
      bandwidthLimitBytes: 20 * 1024 ** 3,
      bandwidthPct: 0.05,
      extensionUnits: 0,
    });
    cText.textContent = 'โหมดสาธิต: สินค้า ImageKit 1,451 รูป · ภายนอก 0 รูป · โพสต์ 0 รูป · แบนเนอร์ 0 รูป';
    return;
  }
  cText.textContent = 'กำลังดึงข้อมูลจาก ImageKit...';
  try {
    const u = await rpc('adminImageKitUsage');
    paintUsage(u);
    if (u.imagekitProductImages == null) {
      cText.textContent = `ช่วง ${u.startDate} – ${u.endDate} · โหลดตัวเลข ImageKit สำเร็จ (D1 พักโควตาชั่วคราว)`;
    } else {
      cText.textContent = `ช่วง ${u.startDate} – ${u.endDate} · สินค้า ImageKit ${u.imagekitProductImages} รูป · ภายนอก ${u.externalProductImages} รูป · โพสต์ ${u.boardImages} รูป · แบนเนอร์ ${u.heroImages} รูป`;
    }
  } catch (e) {
    const msg = String(e?.message || e);
    cText.textContent = /Unexpected token|DOCTYPE|not valid JSON/i.test(msg)
      ? 'ไม่สามารถดึงข้อมูลพื้นที่ ImageKit ชั่วคราว (เซิร์ฟเวอร์ตอบกลับไม่ใช่ JSON หรือกำลังรีสตาร์ท กรุณากดรีเฟรชอีกครั้ง)'
      : 'ดึงข้อมูลพื้นที่ไม่สำเร็จ: ' + msg;
  }
}

function wire() {
  if ($('ikRefreshBtn')) {
    $('ikRefreshBtn').onclick = refreshUsage;
    const syncNav = document.querySelector('.nav-item[data-view="sync"]');
    if (syncNav) syncNav.addEventListener('click', () => refreshUsage());
  }
  if (!$('migrateCheckBtn')) return;
  $('migrateCheckBtn').onclick = checkCount;
  $('migrateStartBtn').onclick = startMigration;
  $('migrateStopBtn').onclick = () => {
    stopRequested = true;
    $('migrateStopBtn').disabled = true;
  };
}

wire();
