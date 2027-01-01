<script lang="ts">
  import { Database, Image, RefreshCw, CloudUpload } from '@lucide/svelte';
  import { formatBytes, rpc } from './api';

  let { onToast }: { onToast: (msg: string, isErr?: boolean) => void } = $props();

  let d1 = $state<any>(null);
  let ik = $state<any>(null);
  let loading = $state(false);
  let busy = $state('');

  const ikPct = $derived(
    ik?.limitBytes ? Math.min(100, Math.round((Number(ik.usedBytes || 0) / ik.limitBytes) * 100)) : 0
  );
  const d1Pct = $derived(
    d1?.dailyReadsLimit
      ? Math.min(100, Math.round((Number(d1.dailyReads || 0) / d1.dailyReadsLimit) * 100))
      : 0
  );

  async function refresh() {
    loading = true;
    try {
      const [d1Res, ikRes] = await Promise.allSettled([
        rpc('adminD1Quota'),
        rpc('adminImageKitUsage'),
      ]);
      if (d1Res.status === 'fulfilled') d1 = d1Res.value;
      if (ikRes.status === 'fulfilled') ik = ikRes.value;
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
</script>

<div class="adm-head">
  <div>
    <h1>ระบบซิงก์ & โควตา</h1>
    <p>ตรวจสอบสถานะฐานข้อมูล D1, พื้นที่รูป ImageKit, และสั่งสร้าง Snapshot / ซิงก์ Google Sheet</p>
  </div>
  <button type="button" disabled={loading || !!busy} onclick={refresh} style="display:inline-flex;align-items:center;gap:7px">
    <RefreshCw size={15} />
    <span>{loading ? 'กำลังโหลด…' : 'รีเฟรชสถานะ'}</span>
  </button>
</div>

<div class="adm-grid-2" style="margin-bottom:14px">
  <div class="adm-card">
    <div style="display:flex;align-items:center;gap:8px">
      <Database size={18} style="color:var(--accent)" />
      <strong>Cloudflare D1 Status</strong>
      <span class={'adm-badge ' + (d1?.status === 'ok' ? 'ok' : d1 ? 'warn' : '')} style="margin-left:auto">
        {d1?.status === 'ok' ? 'พร้อมใช้งาน' : d1 ? 'ตรวจสอบ' : '—'}
      </span>
    </div>
    <div class="adm-donut-card">
      <div class="adm-donut" style={`--pct:${d1Pct};--donut-color:${d1Pct > 80 ? '#f08080' : '#f57825'}`}>
        <div class="adm-donut-hole">{d1Pct}%</div>
      </div>
      <div style="display:grid;gap:4px">
        <div class="subtle">Revision: <strong style="color:var(--text)">{d1?.revision ?? '—'}</strong></div>
        <div class="subtle">Products: <strong style="color:var(--text)">{d1?.products ?? '—'}</strong></div>
        <div class="subtle">
          Daily Reads:
          <strong style="color:var(--text)">
            {d1?.dailyReads != null ? Number(d1.dailyReads).toLocaleString() : '—'}
          </strong>
        </div>
      </div>
    </div>
  </div>

  <div class="adm-card">
    <div style="display:flex;align-items:center;gap:8px">
      <Image size={18} style="color:#5cd085" />
      <strong>ImageKit Storage</strong>
      <span class="adm-badge ok" style="margin-left:auto">{ik?.totalFiles ?? '—'} ไฟล์</span>
    </div>
    <div class="adm-donut-card">
      <div class="adm-donut" style={`--pct:${ikPct};--donut-color:${ikPct > 80 ? '#f08080' : '#5cd085'}`}>
        <div class="adm-donut-hole">{ikPct}%</div>
      </div>
      <div style="display:grid;gap:4px">
        <div class="subtle">ใช้ไปแล้ว: <strong style="color:var(--text)">{formatBytes(Number(ik?.usedBytes || 0))}</strong></div>
        <div class="subtle">โควตาทั้งหมด: <strong style="color:var(--text)">{formatBytes(Number(ik?.limitBytes || 0))}</strong></div>
        <div class="subtle">รูปใน D1: <strong style="color:var(--text)">{ik?.dbImages ?? '—'}</strong></div>
      </div>
    </div>
  </div>
</div>

<div class="adm-card">
  <strong>คำสั่งซิงก์และจัดการแคช</strong>
  <div style="display:flex;gap:10px;flex-wrap:wrap">
    <button
      type="button"
      class="primary"
      disabled={!!busy}
      onclick={() => runAction('adminRebuildSnapshot', 'สร้าง Snapshot ใหม่')}
      style="display:inline-flex;align-items:center;gap:7px"
    >
      <CloudUpload size={16} />
      <span>{busy === 'adminRebuildSnapshot' ? 'กำลังสร้าง…' : 'Rebuild Snapshot (KV)'}</span>
    </button>
    <button
      type="button"
      disabled={!!busy}
      onclick={() => runAction('adminSync', 'ซิงก์สินค้าไป Google Sheet ')}
      style="display:inline-flex;align-items:center;gap:7px"
    >
      <RefreshCw size={15} />
      <span>{busy === 'adminSync' ? 'กำลังซิงก์…' : 'Sync สินค้าไป Sheet'}</span>
    </button>
    <button
      type="button"
      disabled={!!busy}
      onclick={() => runAction('adminBoardSync', 'ซิงก์กระดานอัปเดตไป Sheet ')}
      style="display:inline-flex;align-items:center;gap:7px"
    >
      <RefreshCw size={15} />
      <span>{busy === 'adminBoardSync' ? 'กำลังซิงก์…' : 'Sync กระดานอัปเดต'}</span>
    </button>
  </div>
  <p class="subtle">
    ทุกครั้งที่แก้สินค้าหรือประกาศ ระบบจะซิงก์ให้เบื้องหลังอัตโนมัติ ปุ่มด้านบนใช้สำหรับบังคับอัปเดตทันทีเมื่อจำเป็น
  </p>
</div>
