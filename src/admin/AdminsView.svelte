<script lang="ts">
  import { ShieldCheck, Lock, Unlock, Plus, Trash2, KeyRound } from '@lucide/svelte';
  import { rpc } from './api';

  let { onToast }: { onToast: (msg: string, isErr?: boolean) => void } = $props();

  let unlocked = $state(false);
  let passcodeConfigured = $state(true);
  let checking = $state(true);
  let passcode = $state('');
  let unlocking = $state(false);
  let busy = $state(false);
  let newEmail = $state('');
  let owners = $state<string[]>([]);
  let emails = $state<{ email: string; addedBy: string; createdAt: string }[]>([]);

  async function checkSession() {
    checking = true;
    try {
      const r = await fetch('/api/admin?action=session', { credentials: 'same-origin' });
      const d = await r.json();
      unlocked = Boolean(d.adminsUnlocked);
      passcodeConfigured = d.passcodeConfigured !== false;
      if (unlocked) await loadList();
    } catch {
      onToast('ตรวจสอบสิทธิ์ไม่สำเร็จ', true);
    } finally {
      checking = false;
    }
  }

  async function loadList() {
    try {
      const res = await rpc<{
        owners: string[];
        emails: { email: string; addedBy: string; createdAt: string }[];
      }>('adminEmailsList');
      owners = res?.owners || [];
      emails = res?.emails || [];
    } catch (err) {
      unlocked = false;
      onToast(String((err as Error).message || err), true);
    }
  }

  async function handleUnlock(e: SubmitEvent) {
    e.preventDefault();
    if (!passcode.trim()) return;
    unlocking = true;
    try {
      const r = await fetch('/api/admin?action=unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ passcode: passcode.trim() }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.adminsUnlocked) {
        onToast(d.error || 'รหัสยืนยันไม่ถูกต้อง', true);
        return;
      }
      passcode = '';
      unlocked = true;
      await loadList();
      onToast('ปลดล็อกหน้าจัดการแอดมินแล้ว (15 นาที)');
    } catch {
      onToast('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ', true);
    } finally {
      unlocking = false;
    }
  }

  async function handleLock() {
    try {
      await fetch('/api/admin?action=lock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: '{}',
      });
    } catch {}
    unlocked = false;
    owners = [];
    emails = [];
    onToast('ล็อกหน้าจัดการแอดมินแล้ว');
  }

  async function addEmail(e: SubmitEvent) {
    e.preventDefault();
    const cleaned = newEmail.trim().toLowerCase();
    if (!cleaned) return;
    busy = true;
    try {
      const res = await rpc<{
        owners: string[];
        emails: { email: string; addedBy: string; createdAt: string }[];
      }>('adminEmailAdd', cleaned);
      owners = res?.owners || owners;
      emails = res?.emails || [];
      newEmail = '';
      onToast(`เพิ่ม ${cleaned} เรียบร้อย`);
    } catch (err) {
      onToast(String((err as Error).message || err), true);
    } finally {
      busy = false;
    }
  }

  async function removeEmail(target: string) {
    if (!confirm(`ถอนสิทธิ์แอดมินของ ${target} ?`)) return;
    busy = true;
    try {
      const res = await rpc<{
        owners: string[];
        emails: { email: string; addedBy: string; createdAt: string }[];
      }>('adminEmailRemove', target);
      owners = res?.owners || owners;
      emails = res?.emails || [];
      onToast(`ลบ ${target} เรียบร้อย`);
    } catch (err) {
      onToast(String((err as Error).message || err), true);
    } finally {
      busy = false;
    }
  }

  $effect(() => {
    checkSession();
  });
</script>

<div class="adm-page-head">
  <div>
    <h1>จัดการสิทธิ์แอดมิน (Gmail)</h1>
    <p>เพิ่มหรือถอนสิทธิ์บัญชี Gmail ที่สามารถเข้าสู่ระบบจัดการร้านได้ (เก็บอย่างปลอดภัยในฐานข้อมูล D1)</p>
  </div>
  {#if unlocked}
    <button
      type="button"
      onclick={handleLock}
      style="display:inline-flex;align-items:center;gap:6px"
    >
      <Lock size={15} /> ล็อกหน้านี้
    </button>
  {/if}
</div>

{#if checking}
  <div class="adm-card"><p class="subtle">กำลังตรวจสอบสถานะการปลดล็อก…</p></div>
{:else if !unlocked}
  <form class="adm-card" style="max-width:460px;gap:14px" onsubmit={handleUnlock}>
    <div style="display:flex;align-items:center;gap:10px">
      <div
        style="width:40px;height:40px;border-radius:10px;background:var(--accent-soft);color:var(--accent);display:grid;place-items:center"
      >
        <KeyRound size={20} />
      </div>
      <div>
        <strong style="display:block;font-size:15px">ยืนยันรหัสผ่านก่อนเข้าจัดการ</strong>
        <span class="subtle" style="font-size:12.5px">ป้องกันการแก้ไขรายชื่อแอดมินโดยไม่ได้รับอนุญาต</span>
      </div>
    </div>

    {#if !passcodeConfigured}
      <div class="adm-pill warn" style="width:100%;justify-content:flex-start;padding:10px 12px;border-radius:9px">
        ยังไม่ได้ตั้งค่า <code>MINIRC_ADMIN_PASSCODE</code> ใน Vercel Environment Variables
      </div>
    {/if}

    <label>
      รหัสยืนยัน (Passcode)
      <input
        type="password"
        bind:value={passcode}
        placeholder="กรอกรหัสยืนยัน..."
        autocomplete="current-password"
        required
      />
    </label>

    <button
      type="submit"
      class="primary"
      disabled={unlocking || !passcodeConfigured}
      style="display:inline-flex;align-items:center;justify-content:center;gap:7px"
    >
      <Unlock size={16} />
      {unlocking ? 'กำลังตรวจสอบ…' : 'ปลดล็อก (15 นาที)'}
    </button>
  </form>
{:else}
  <div class="adm-card" style="margin-bottom:14px">
    <strong style="display:inline-flex;align-items:center;gap:7px">
      <Plus size={16} /> เพิ่ม Gmail แอดมินใหม่
    </strong>
    <form onsubmit={addEmail} style="display:flex;gap:8px;flex-wrap:wrap">
      <input
        type="email"
        bind:value={newEmail}
        placeholder="example@gmail.com"
        required
        style="flex:1;min-width:220px"
      />
      <button type="submit" class="primary" disabled={busy}>
        {busy ? 'กำลังบันทึก…' : 'เพิ่มสิทธิ์'}
      </button>
    </form>
  </div>

  <div class="adm-card" style="margin-bottom:14px">
    <strong style="display:inline-flex;align-items:center;gap:7px">
      <ShieldCheck size={16} /> ผู้ดูแลหลัก (ตั้งค่าใน Vercel Env — ลบจากหน้านี้ไม่ได้)
    </strong>
    <div style="display:grid;gap:8px">
      {#each owners as email (email)}
        <div
          style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border:1px solid var(--border);border-radius:10px;background:var(--panel-alt)"
        >
          <span style="font-weight:600;word-break:break-all">{email}</span>
          <span class="adm-pill ok">ผู้ดูแลหลัก</span>
        </div>
      {/each}
    </div>
  </div>

  <div class="adm-card">
    <strong>แอดมินเพิ่มเติมที่จัดการได้ ({emails.length})</strong>
    {#if emails.length === 0}
      <p class="subtle" style="margin:4px 0">ยังไม่มีอีเมลแอดมินเพิ่มเติมในฐานข้อมูล</p>
    {:else}
      <div style="display:grid;gap:8px">
        {#each emails as item (item.email)}
          <div
            style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border:1px solid var(--border);border-radius:10px;background:var(--panel-alt);flex-wrap:wrap"
          >
            <div style="min-width:0">
              <div style="font-weight:600;word-break:break-all">{item.email}</div>
              {#if item.addedBy || item.createdAt}
                <div class="subtle" style="font-size:11.5px">
                  {#if item.addedBy}เพิ่มโดย {item.addedBy}{/if}
                  {#if item.addedBy && item.createdAt} · {/if}
                  {#if item.createdAt}{new Date(item.createdAt).toLocaleDateString('th-TH')}{/if}
                </div>
              {/if}
            </div>
            <button
              type="button"
              class="danger"
              disabled={busy}
              onclick={() => removeEmail(item.email)}
              style="display:inline-flex;align-items:center;gap:5px"
            >
              <Trash2 size={14} /> ถอนสิทธิ์
            </button>
          </div>
        {/each}
      </div>
    {/if}
  </div>
{/if}
