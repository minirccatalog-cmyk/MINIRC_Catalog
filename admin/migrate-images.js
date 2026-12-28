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

function loadCorsImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('โหลดรูปไม่สำเร็จ'));
    img.src = url;
  });
}

async function urlToWebpBase64(url) {
  const img = await loadCorsImage(url);
  const maxSides = [1400, 1200, 1000, 800];
  const qualities = [0.84, 0.74, 0.64, 0.54, 0.44];
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  for (const maxSide of maxSides) {
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    canvas.width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    canvas.height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const q of qualities) {
      const blob = await new Promise((res) => canvas.toBlob(res, 'image/webp', q));
      if (blob && blob.size >= 20 && blob.size <= 390000) {
        const buf = new Uint8Array(await blob.arrayBuffer());
        let bin = '';
        for (const b of buf) bin += String.fromCharCode(b);
        return { base64: btoa(bin), size: blob.size, w: canvas.width, h: canvas.height };
      }
    }
  }
  throw Error('บีบอัดเป็น WebP ≤ 400KB ไม่สำเร็จ');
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

      for (const item of todo) {
        if (stopRequested) break;
        status.textContent = `กำลังย้าย ${item.sku} (${migrated + 1}/${initialTotal}) · เหลือ ${batch.remaining}`;
        try {
          const comp = await urlToWebpBase64(item.url);
          await rpc('adminReplaceExternalImage', item.id, item.productId, comp.base64);
          migrated++;
          logLine(`✓ ${item.sku} → ${Math.round(comp.size / 1024)} KB (${comp.w}×${comp.h})`);
        } catch (err) {
          failed++;
          failedIds.add(item.id);
          logLine(`✗ ${item.sku}: ${err.message}`);
        }
        setProgress(migrated + failed, initialTotal || 1);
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

function wire() {
  if (!$('migrateCheckBtn')) return;
  $('migrateCheckBtn').onclick = checkCount;
  $('migrateStartBtn').onclick = startMigration;
  $('migrateStopBtn').onclick = () => {
    stopRequested = true;
    $('migrateStopBtn').disabled = true;
  };
}

wire();
