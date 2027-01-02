<script lang="ts">
  import { Database, Image, RefreshCw, CloudUpload, Clock } from '@lucide/svelte';
  import { formatBytes, rpc } from './api';

  let {
    onToast,
    syncStatus = null,
    nextSyncText = '',
  }: {
    onToast: (msg: string, isErr?: boolean) => void;
    syncStatus?: any;
    nextSyncText?: string;
  } = $props();

  let d1 = $state<any>(null);
  let ik = $state<any>(null);
  let d1Error = $state('');
  let ikError = $state('');
  let loading = $state(false);
  let busy = $state('');
  let shopInfoCache = $state<any>(null);
  let dataSourceMode = $state<'auto' | 'd1' | 'sheet'>('auto');
  let savingMode = $state(false);

  const ikStorageBytes = $derived(Number(ik?.storageBytes ?? ik?.usedBytes ?? 0));
  const ikStorageLimit = $derived(
    Number(ik?.storageLimitBytes ?? ik?.limitBytes ?? 3 * 1024 * 1024 * 1024)
  );
  const ikPct = $derived(
    ikStorageLimit > 0 ? Math.min(100, Math.round((ikStorageBytes / ikStorageLimit) * 1000) / 10) : 0
  );
  const ikBandwidthBytes = $derived(Number(ik?.bandwidthBytes ?? 0));
  const ikBandwidthLimit = $derived(Number(ik?.bandwidthLimitBytes ?? 20 * 1024 * 1024 * 1024));
  const ikTotalFiles = $derived(
    ik
      ? Number(ik.imagekitProductImages || 0) +
          Number(ik.boardImages || 0) +
          Number(ik.heroImages || 0)
      : null
  );

  const d1ReadLimit = $derived(Number(d1?.limits?.rowsReadDaily ?? d1?.dailyReadsLimit ?? 5000000));
  const d1Reads = $derived(d1?.rowsRead ?? d1?.dailyReads ?? null);
  const d1Pct = $derived(
    d1Reads != null && d1ReadLimit > 0
      ? Math.min(100, Math.round((Number(d1Reads) / d1ReadLimit) * 1000) / 10)
      : 0
  );
  const d1Healthy = $derived(d1?.status === 'healthy' || d1?.status === 'ok');
  const d1ResetText = $derived.by(() => {
    const mins = Number(d1?.minutesToReset ?? 0);
    if (!mins) return '—';
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return h > 0 ? `${h} ชม. ${m} นาที` : `${m} นาที`;
  });
  const versionText = $derived(d1?.revision ?? syncStatus?.revision ?? null);

  async function refresh() {
    loading = true;
    d1Error = '';
    ikError = '';
    try {
      const [d1Res, ikRes, infoRes] = await Promise.allSettled([
        rpc('adminD1Quota'),
        rpc('adminImageKitUsage'),
        rpc('adminShopInfoGet'),
      ]);
      if (d1Res.status === 'fulfilled') d1 = d1Res.value;
      else
        d1Error = String((d1Res.reason as Error)?.message || d1Res.reason || 'โหลดสถานะฐานข้อมูลไม่สำเร็จ');

      if (ikRes.status === 'fulfilled') ik = ikRes.value;
      else
        ikError = String((ikRes.reason as Error)?.message || ikRes.reason || 'โหลดพื้นที่เก็บรูปภาพไม่สำเร็จ');

      if (infoRes.status === 'fulfilled') {
        const infoData = infoRes.value?.shopInfo || infoRes.value;
        if (infoData && typeof infoData === 'object') {
          shopInfoCache = infoData;
          const m = infoData.dataSourceMode;
          dataSourceMode = m === 'd1' || m === 'sheet' ? m : 'auto';
        }
      }
    } finally {
      loading = false;
    }
  }

  $effect(() => {
    void refresh();
  });

  async function runAction(name: string, label: string) {
    busy = name;
    try {
      await rpc(name);
      onToast(`${label}เรียบร้อยแล้ว`);
      await refresh();
    } catch (err) {
      onToast(String((err as Error).message || err), true);
    } finally {
      busy = '';
    }
  }
  async function saveSourceMode(nextMode: 'auto' | 'd1' | 'sheet') {
    savingMode = true;
    try {
      const base = shopInfoCache ? JSON.parse(JSON.stringify(shopInfoCache)) : {};
      base.dataSourceMode = nextMode;
      await rpc('adminShopInfoSave', base);
      shopInfoCache = base;
      dataSourceMode = nextMode;
      rpc('adminRebuildSnapshot').catch(() => {});
      const label =
        nextMode === 'auto'
          ? 'อัตโนมัติ (D1 → Sheet)'
          : nextMode === 'd1'
            ? 'ฐานข้อมูลหลัก (D1) เท่านั้น'
            : 'Google Sheet เท่านั้น';
      onToast(`เปลี่ยนแหล่งข้อมูลหน้าร้านเป็น "${label}" แล้ว`);
    } catch (err) {
      onToast(String((err as Error).message || err), true);
    } finally {
      savingMode = false;
    }
  }
</script>

<div class="adm-head">
  <div>
    <h1>สำรองข้อมูล & พื้นที่ใช้งาน</h1>
    <p>ดูสถานะฐานข้อมูล พื้นที่เก็บรูปภาพ และสั่งอัปเดตหน้าร้านหรือสำรองข้อมูลไป Google Sheet</p>
  </div>
  <button
    type="button"
    disabled={loading || !!busy}
    onclick={refresh}
    style="display:inline-flex;align-items:center;gap:7px"
  >
    <RefreshCw size={15} />
    <span>{loading ? 'กำลังโหลด…' : 'รีเฟรชข้อมูล'}</span>
  </button>
</div>

{#if syncStatus?.dirty}
  <div
    class="adm-card"
    style="margin-bottom:14px;border-color:rgba(245,184,70,.42);background:rgba(245,184,70,.08);flex-direction:row;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap"
  >
    <div style="display:flex;align-items:center;gap:10px">
      <Clock size={18} style="color:var(--warn);flex:none" />
      <div>
        <strong style="color:var(--warn)">มีการแก้ไขที่รอสำรองไป Google Sheet</strong>
        <div class="subtle">
          ระบบจะสำรองให้อัตโนมัติในอีก <strong style="color:var(--text)">{nextSyncText || '—'}</strong> นาที หรือกดสำรองทันทีด้านล่างได้เลย
        </div>
      </div>
    </div>
    <button
      type="button"
      class="primary"
      disabled={!!busy}
      onclick={() => runAction('adminSync', 'สำรองข้อมูลสินค้าไป Google Sheet ')}
      style="display:inline-flex;align-items:center;gap:6px"
    >
      <RefreshCw size={14} />
      <span>{busy === 'adminSync' ? 'กำลังสำรอง…' : 'สำรองตอนนี้เลย'}</span>
    </button>
  </div>
{/if}

<div class="adm-grid-2" style="margin-bottom:14px">
  <div class="adm-card">
    <div style="display:flex;align-items:center;gap:8px">
      <Database size={18} style="color:var(--accent)" />
      <strong>ฐานข้อมูลหลักของร้าน</strong>
      <span
        class={'adm-badge ' + (d1Healthy ? 'ok' : d1Error || d1?.status === 'quota_exceeded' ? 'err' : d1 ? 'warn' : '')}
        style="margin-left:auto"
      >
        {d1Healthy ? 'ปกติ' : d1?.status === 'quota_exceeded' ? 'เต็มโควตาวันนี้' : d1Error ? 'เชื่อมต่อไม่ได้' : loading ? 'กำลังตรวจ…' : 'กำลังตรวจสอบ'}
      </span>
    </div>
    {#if d1Error}
      <p class="subtle" style="color:var(--err)">{d1Error}</p>
    {:else}
      <div class="adm-donut-card">
        <div class="adm-donut" style={`--pct:${d1Pct};--donut-color:${d1Pct > 80 ? '#f08080' : '#f57825'}`}>
          <div class="adm-donut-hole">{d1Reads != null ? `${d1Pct}%` : d1Healthy ? 'ปกติ' : '—'}</div>
        </div>
        <div style="display:grid;gap:4px">
          {#if versionText != null}
            <div class="subtle">
              เวอร์ชันข้อมูลล่าสุด: <strong style="color:var(--text)">ชุดที่ {versionText}</strong>
            </div>
          {/if}
          <div class="subtle">
            ขนาดฐานข้อมูล: <strong style="color:var(--text)">{d1?.sizeBytes != null ? formatBytes(Number(d1.sizeBytes)) : '—'}</strong>
          </div>
          <div class="subtle">
            ยอดเปิดดูข้อมูลวันนี้:
            <strong style="color:var(--text)">
              {d1Reads != null ? `${Number(d1Reads).toLocaleString()} / ${d1ReadLimit.toLocaleString()} ครั้ง` : '—'}
            </strong>
          </div>
          <div class="subtle">
            รีเซ็ตยอดใช้งานใน: <strong style="color:var(--text)">{d1ResetText}</strong>
          </div>
        </div>
      </div>
    {/if}
  </div>

  <div class="adm-card">
    <div style="display:flex;align-items:center;gap:8px">
      <Image size={18} style="color:var(--ok)" />
      <strong>พื้นที่เก็บรูปภาพ (ImageKit)</strong>
      <span class={'adm-badge ' + (ik ? 'ok' : ikError ? 'err' : '')} style="margin-left:auto">
        {ikTotalFiles != null ? `${ikTotalFiles.toLocaleString()} รูป` : ikError ? 'เชื่อมต่อไม่ได้' : '—'}
      </span>
    </div>
    {#if ikError}
      <p class="subtle" style="color:var(--err)">{ikError}</p>
    {:else}
      <div class="adm-donut-card">
        <div class="adm-donut" style={`--pct:${ikPct};--donut-color:${ikPct > 80 ? '#f08080' : '#5cd085'}`}>
          <div class="adm-donut-hole">{ikPct}%</div>
        </div>
        <div style="display:grid;gap:4px">
          <div class="subtle">
            พื้นที่ที่ใช้ไป: <strong style="color:var(--text)">{formatBytes(ikStorageBytes)} / {formatBytes(ikStorageLimit)}</strong>
          </div>
          <div class="subtle">
            ปริมาณโหลดรูปเดือนนี้: <strong style="color:var(--text)">{formatBytes(ikBandwidthBytes)} / {formatBytes(ikBandwidthLimit)}</strong>
          </div>
          <div class="subtle">
            รูปสินค้าทั้งหมด: <strong style="color:var(--text)">{ik?.imagekitProductImages ?? '—'} รูป</strong>
            {#if ik?.externalProductImages > 0}
              <span style="color:var(--warn)"> (ลิงก์นอก {ik.externalProductImages})</span>
            {/if}
          </div>
          <div class="subtle">
            รูปกระดานอัปเดต: <strong style="color:var(--text)">{ik?.boardImages ?? '—'} รูป</strong>
          </div>
        </div>
      </div>
    {/if}
  </div>
</div>

<div class="adm-card" style="margin-bottom:14px">
  <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
    <div>
      <strong>แหล่งข้อมูลที่แสดงบนหน้าร้าน</strong>
      <div class="subtle">เลือกได้ว่าให้ลูกค้าดึงรายการสินค้าจากฐานข้อมูลหลัก (D1) หรือ Google Sheet</div>
    </div>
    <span class={'adm-badge ' + (dataSourceMode === 'auto' ? 'ok' : 'warn')}>
      {dataSourceMode === 'auto' ? 'อัตโนมัติ' : dataSourceMode === 'd1' ? 'กำหนดเอง: D1' : 'กำหนดเอง: Sheet'}
    </span>
  </div>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px">
    <button
      type="button"
      disabled={savingMode}
      onclick={() => saveSourceMode('auto')}
      style={`text-align:left;padding:12px 14px;display:grid;gap:4px;${dataSourceMode === 'auto' ? 'border-color:var(--accent);background:var(--accent-soft)' : ''}`}
    >
      <strong>อัตโนมัติ (แนะนำ)</strong>
      <span class="subtle">ใช้ฐานข้อมูลหลักก่อน ถ้าเต็มโควตาจะสลับไป Google Sheet เอง</span>
    </button>
    <button
      type="button"
      disabled={savingMode}
      onclick={() => saveSourceMode('d1')}
      style={`text-align:left;padding:12px 14px;display:grid;gap:4px;${dataSourceMode === 'd1' ? 'border-color:var(--accent);background:var(--accent-soft)' : ''}`}
    >
      <strong>ฐานข้อมูลหลัก (D1) เท่านั้น</strong>
      <span class="subtle">บังคับใช้ D1 เพื่อความเร็วสูงสุด (ไม่สลับไป Sheet)</span>
    </button>
    <button
      type="button"
      disabled={savingMode}
      onclick={() => saveSourceMode('sheet')}
      style={`text-align:left;padding:12px 14px;display:grid;gap:4px;${dataSourceMode === 'sheet' ? 'border-color:var(--accent);background:var(--accent-soft)' : ''}`}
    >
      <strong>Google Sheet เท่านั้น</strong>
      <span class="subtle">บังคับให้ลูกค้าดึงข้อมูลจาก Sheet โดยตรง (พัก D1)</span>
    </button>
  </div>
</div>

<div class="adm-card">
  <strong>อัปเดตหน้าร้านและสำรองข้อมูล</strong>
  <div style="display:flex;gap:10px;flex-wrap:wrap">
    <button
      type="button"
      class="primary"
      disabled={!!busy}
      onclick={() => runAction('adminRebuildSnapshot', 'อัปเดตหน้าร้าน')}
      style="display:inline-flex;align-items:center;gap:7px"
    >
      <CloudUpload size={16} />
      <span>{busy === 'adminRebuildSnapshot' ? 'กำลังอัปเดต…' : 'อัปเดตหน้าร้านทันที'}</span>
    </button>
    <button
      type="button"
      disabled={!!busy}
      onclick={() => runAction('adminSync', 'สำรองข้อมูลสินค้าไป Google Sheet ')}
      style="display:inline-flex;align-items:center;gap:7px"
    >
      <RefreshCw size={15} />
      <span>{busy === 'adminSync' ? 'กำลังสำรอง…' : 'สำรองสินค้าไป Google Sheet'}</span>
    </button>
    <button
      type="button"
      disabled={!!busy}
      onclick={() => runAction('adminBoardSync', 'สำรองประกาศไป Google Sheet ')}
      style="display:inline-flex;align-items:center;gap:7px"
    >
      <RefreshCw size={15} />
      <span>{busy === 'adminBoardSync' ? 'กำลังสำรอง…' : 'สำรองประกาศไป Google Sheet'}</span>
    </button>
  </div>
  <p class="subtle">
    • <strong>อัปเดตหน้าร้านทันที</strong>: ใช้เมื่อแก้ข้อมูลแล้วอยากให้ลูกค้าเห็นข้อมูลใหม่บนเว็บทันที<br />
    • <strong>สำรองสินค้า / ประกาศไป Google Sheet</strong>: ระบบสำรองให้อัตโนมัติทุกต้นชั่วโมง กดปุ่มนี้เฉพาะเมื่อต้องการสำรองเดี๋ยวนี้
  </p>
</div>
