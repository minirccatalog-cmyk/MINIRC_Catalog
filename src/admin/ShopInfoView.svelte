<script lang="ts">
  import { Save, Plus, Trash2, Store } from '@lucide/svelte';
  import { rpc } from './api';

  let { onToast }: { onToast: (msg: string, isErr?: boolean) => void } = $props();

  let loading = $state(true);
  let saving = $state(false);
  let tab = $state<'contact' | 'hours' | 'location' | 'downloads'>('contact');
  let info = $state<any>({
    contact: {
      lineId: '@MINIRC1',
      lineUrl: 'https://line.me/R/ti/p/@kcv3426r',
      facebookName: 'MINI RC',
      facebookUrl: 'https://www.facebook.com/minirc.kai.sonthaya.thongdee/',
      phonePrimary: '085-9001129',
      phoneBackup: '081-4452649',
    },
    hours: {
      weekdays: { th: '09:00–17:00', en: '09:00–17:00' },
      saturday: { th: '09:00–15:00', en: '09:00–15:00' },
      sunday: { th: 'หยุดทำการ', en: 'Closed' },
      note: {
        th: 'นอกเวลาทำการสามารถฝากข้อความไว้ได้ ทางร้านจะตอบกลับในเวลาทำการ',
        en: 'Feel free to leave a message anytime — we will reply during business hours.',
      },
    },
    location: {
      shopName: 'MINI RC Shop',
      address: { th: '', en: '' },
      note: { th: '', en: '' },
      mapUrl: '',
      directionsUrl: '',
      mapEmbed: '',
    },
    downloads: [],
  });

  $effect(() => {
    (async () => {
      loading = true;
      try {
        const res = await rpc('adminShopInfoGet');
        const data = res?.shopInfo || res;
        if (data && typeof data === 'object') {
          info = {
            ...info,
            ...data,
            contact: { ...info.contact, ...(data.contact || {}) },
            hours: {
              ...info.hours,
              ...(data.hours || {}),
              weekdays: { ...info.hours.weekdays, ...(data.hours?.weekdays || {}) },
              saturday: { ...info.hours.saturday, ...(data.hours?.saturday || {}) },
              sunday: { ...info.hours.sunday, ...(data.hours?.sunday || {}) },
              note: { ...info.hours.note, ...(data.hours?.note || {}) },
            },
            location: {
              ...info.location,
              ...(data.location || {}),
              address: { ...info.location.address, ...(data.location?.address || {}) },
              note: { ...info.location.note, ...(data.location?.note || {}) },
            },
            downloads: Array.isArray(data.downloads) ? data.downloads : [],
          };
        }
      } catch (err) {
        onToast(String((err as Error).message || err), true);
      } finally {
        loading = false;
      }
    })();
  });

  async function save() {
    saving = true;
    try {
      await rpc('adminShopInfoSave', JSON.parse(JSON.stringify(info)));
      onToast('บันทึกข้อมูลร้านค้าเรียบร้อยแล้ว');
    } catch (err) {
      onToast(String((err as Error).message || err), true);
    } finally {
      saving = false;
    }
  }

  function addDownload() {
    info.downloads = [
      ...info.downloads,
      {
        name: '',
        provider: '',
        kind: 'manual',
        url: '',
        description: { th: '', en: '' },
      },
    ];
  }
</script>

<div class="adm-head">
  <div>
    <h1>ข้อมูลร้านค้า</h1>
    <p>แก้ไขช่องทางติดต่อ เวลาเปิด–ปิด แผนที่ร้าน และศูนย์ดาวน์โหลด (เครดิต PHANToM ถูกตรึงไว้ในโค้ด)</p>
  </div>
  <button type="button" class="primary" disabled={loading || saving} onclick={save} style="display:inline-flex;align-items:center;gap:7px">
    <Save size={16} />
    <span>{saving ? 'กำลังบันทึก…' : 'บันทึกข้อมูลร้าน'}</span>
  </button>
</div>

<div class="adm-tabs" role="tablist">
  <button type="button" class={'adm-tab' + (tab === 'contact' ? ' is-active' : '')} onclick={() => (tab = 'contact')}>
    ช่องทางติดต่อ
  </button>
  <button type="button" class={'adm-tab' + (tab === 'hours' ? ' is-active' : '')} onclick={() => (tab = 'hours')}>
    เวลาเปิด–ปิด
  </button>
  <button type="button" class={'adm-tab' + (tab === 'location' ? ' is-active' : '')} onclick={() => (tab = 'location')}>
    ที่ตั้ง & แผนที่
  </button>
  <button type="button" class={'adm-tab' + (tab === 'downloads' ? ' is-active' : '')} onclick={() => (tab = 'downloads')}>
    ศูนย์ดาวน์โหลด <span>{info.downloads.length}</span>
  </button>
</div>

{#if loading}
  <div class="adm-card"><div class="adm-empty">กำลังโหลดข้อมูลร้านค้า…</div></div>
{:else if tab === 'contact'}
  <div class="adm-card">
    <div class="adm-form-grid">
      <label>LINE ID <input bind:value={info.contact.lineId} /></label>
      <label>LINE URL <input bind:value={info.contact.lineUrl} /></label>
      <label>ชื่อเพจ Facebook <input bind:value={info.contact.facebookName} /></label>
      <label>Facebook URL <input bind:value={info.contact.facebookUrl} /></label>
      <label>เบอร์โทรหลัก <input bind:value={info.contact.phonePrimary} /></label>
      <label>เบอร์โทรสำรอง <input bind:value={info.contact.phoneBackup} /></label>
    </div>
  </div>
{:else if tab === 'hours'}
  <div class="adm-card">
    <div class="adm-form-grid">
      <label>จันทร์–ศุกร์ (ไทย) <input bind:value={info.hours.weekdays.th} /></label>
      <label>Mon–Fri (EN) <input bind:value={info.hours.weekdays.en} /></label>
      <label>เสาร์ (ไทย) <input bind:value={info.hours.saturday.th} /></label>
      <label>Saturday (EN) <input bind:value={info.hours.saturday.en} /></label>
      <label>อาทิตย์ (ไทย) <input bind:value={info.hours.sunday.th} /></label>
      <label>Sunday (EN) <input bind:value={info.hours.sunday.en} /></label>
      <label class="adm-full">หมายเหตุ (ไทย) <textarea bind:value={info.hours.note.th}></textarea></label>
      <label class="adm-full">Note (EN) <textarea bind:value={info.hours.note.en}></textarea></label>
    </div>
  </div>
{:else if tab === 'location'}
  <div class="adm-card">
    <div class="adm-form-grid">
      <label class="adm-full">ชื่อร้านบนแผนที่ <input bind:value={info.location.shopName} /></label>
      <label class="adm-full">ที่อยู่ (ไทย) <textarea bind:value={info.location.address.th}></textarea></label>
      <label class="adm-full">Address (EN) <textarea bind:value={info.location.address.en}></textarea></label>
      <label>ลิงก์ Google Maps <input bind:value={info.location.mapUrl} /></label>
      <label>ลิงก์นำทาง (Directions) <input bind:value={info.location.directionsUrl} /></label>
      <label class="adm-full">Embed URL (สำรอง) <input bind:value={info.location.mapEmbed} /></label>
    </div>
  </div>
{:else}
  <div class="adm-card">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
      <strong style="display:inline-flex;align-items:center;gap:7px"><Store size={16} /> รายการดาวน์โหลด</strong>
      <button type="button" onclick={addDownload} style="display:inline-flex;align-items:center;gap:6px">
        <Plus size={15} /> เพิ่มรายการ
      </button>
    </div>
    {#each info.downloads as d, i (i)}
      <div class="adm-card" style="background:var(--panel-alt);padding:12px">
        <div class="adm-form-grid">
          <label>ชื่อไฟล์/โปรแกรม <input bind:value={d.name} /></label>
          <label>ผู้ผลิต <input bind:value={d.provider} /></label>
          <label>
            ประเภท
            <select bind:value={d.kind}>
              <option value="simulator">โปรแกรมจำลองการบิน</option>
              <option value="manual">คู่มือ / ไฟล์ผู้ผลิต</option>
            </select>
          </label>
          <label>URL ดาวน์โหลด <input bind:value={d.url} /></label>
          <label>คำอธิบาย (ไทย) <input bind:value={d.description.th} /></label>
          <label>Description (EN) <input bind:value={d.description.en} /></label>
        </div>
        <div style="display:flex;justify-content:flex-end">
          <button
            type="button"
            class="danger"
            onclick={() => (info.downloads = info.downloads.filter((_: any, idx: number) => idx !== i))}
            style="display:inline-flex;align-items:center;gap:5px"
          >
            <Trash2 size={14} /> ลบรายการ
          </button>
        </div>
      </div>
    {:else}
      <div class="adm-empty">ยังไม่มีรายการดาวน์โหลด</div>
    {/each}
  </div>
{/if}
