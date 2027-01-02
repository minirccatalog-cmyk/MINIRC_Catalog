<script lang="ts">
  import { Plus, Pencil, Trash2, Upload, X, Star } from '@lucide/svelte';
  import Pagination from '../Pagination.svelte';
  import { adminImageSrc, compressImageToWebP, rpc, uploadProductImage } from './api';

  let {
    categories,
    brands,
    onMetaUpdate,
    onToast,
  }: {
    categories: any[];
    brands: any[];
    onMetaUpdate: (meta: {
      categories: any[];
      brands: any[];
      categoryCounts: Record<string, number>;
      brandCounts: Record<string, number>;
      total: number;
      status?: any;
    }) => void;
    onToast: (msg: string, isErr?: boolean) => void;
  } = $props();

  let q = $state('');
  let statusTab = $state('');
  let brandFilter = $state('');
  let stockFilter = $state('');
  let page = $state(1);
  let total = $state(0);
  let counts = $state({ all: 0, published: 0, draft: 0, hidden: 0 });
  let products = $state<any[]>([]);
  let loading = $state(true);

  let editing = $state<any | null>(null);
  let editImages = $state<any[]>([]);
  let editSpecs = $state<any[]>([]);
  let editExpected = $state('');
  let drawerBusy = $state(false);
  let uploadProgress = $state(0);

  const pageSize = 25;
  const totalPages = $derived(Math.max(1, Math.ceil(total / pageSize)));

  async function loadList() {
    loading = true;
    try {
      const res = await rpc('adminList', q, page, {
        status: statusTab,
        brandId: brandFilter,
        availability: stockFilter,
      });
      products = res.products || [];
      total = res.total || 0;
      counts = res.counts || counts;
      onMetaUpdate({
        categories: res.categories || categories,
        brands: res.brands || brands,
        categoryCounts: res.categoryCounts || {},
        brandCounts: res.brandCounts || {},
        total: res.counts?.all ?? total,
        status: res.status,
      });
    } catch (err) {
      onToast(String((err as Error).message || err), true);
    } finally {
      loading = false;
    }
  }

  $effect(() => {
    void statusTab;
    void brandFilter;
    void stockFilter;
    void page;
    void loadList();
  });

  let searchTimer: ReturnType<typeof setTimeout> | null = null;
  function onSearchInput(val: string) {
    q = val;
    page = 1;
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(() => void loadList(), 260);
  }

  function newProduct() {
    editing = {
      Product_ID: '',
      SKU: '',
      Name_TH: '',
      Name_EN: '',
      Price: '',
      Category_ID: categories[0]?.Category_ID || 'accessories',
      Brand_ID: '',
      Availability: 'in_stock',
      Status: 'published',
      Description_TH: '',
      Description_EN: '',
      Video_URL: '',
    };
    editImages = [];
    editSpecs = [];
    editExpected = '';
  }

  async function openEdit(productId: string) {
    drawerBusy = true;
    editing = { Product_ID: productId, Name_TH: 'กำลังโหลด…' };
    try {
      const res = await rpc('adminGetProduct', productId);
      editing = { ...res.product };
      editImages = res.images || [];
      editSpecs = (res.specifications || []).map((s: any) => ({ ...s }));
      editExpected = res.expected || '';
    } catch (err) {
      editing = null;
      onToast(String((err as Error).message || err), true);
    } finally {
      drawerBusy = false;
    }
  }

  async function saveProduct(e: SubmitEvent) {
    e.preventDefault();
    if (!editing) return;
    drawerBusy = true;
    try {
      const payload = {
        ...editing,
        expected: editExpected || undefined,
        specifications: editSpecs.filter((s) => s.Label_TH || s.Label_EN || s.Value_TH || s.Value_EN),
      };
      const res = await rpc('adminSaveProduct', payload);
      if (res?.id && !editing.Product_ID) {
        editing.Product_ID = res.id;
      }
      onToast('บันทึกสินค้าเรียบร้อยแล้ว');
      await loadList();
    } catch (err) {
      onToast(String((err as Error).message || err), true);
    } finally {
      drawerBusy = false;
    }
  }

  async function deleteProduct() {
    if (!editing?.Product_ID) return;
    if (!confirm(`ลบสินค้า ${editing.SKU || editing.Name_TH} และรูปภาพที่เกี่ยวข้องทั้งหมด?`)) return;
    drawerBusy = true;
    try {
      await rpc('adminRemoveProduct', editing.Product_ID);
      editing = null;
      onToast('ลบสินค้าเรียบร้อยแล้ว');
      await loadList();
    } catch (err) {
      onToast(String((err as Error).message || err), true);
    } finally {
      drawerBusy = false;
    }
  }

  async function uploadImages(e: Event) {
    const files = [...((e.currentTarget as HTMLInputElement).files || [])];
    if (!files.length || !editing?.Product_ID) {
      if (!editing?.Product_ID) onToast('กรุณากดบันทึกสินค้าก่อนอัปโหลดรูป', true);
      return;
    }
    drawerBusy = true;
    try {
      for (let i = 0; i < files.length; i++) {
        uploadProgress = Math.round(((i) / files.length) * 100);
        const comp = await compressImageToWebP(files[i], 1400, 0.82);
        const img = await uploadProductImage(editing.Product_ID, comp.base64, (r) => {
          uploadProgress = Math.round(((i + r) / files.length) * 100);
        });
        editImages = [...editImages, img];
      }
      onToast(`อัปโหลดรูป WebP สำเร็จ ${files.length} รูป`);
      await loadList();
    } catch (err) {
      onToast(String((err as Error).message || err), true);
    } finally {
      drawerBusy = false;
      uploadProgress = 0;
      (e.currentTarget as HTMLInputElement).value = '';
    }
  }

  async function setCover(imageId: string) {
    if (!editing?.Product_ID) return;
    drawerBusy = true;
    try {
      await rpc('adminSetCover', editing.Product_ID, imageId);
      editImages = editImages.map((img) => ({ ...img, Is_Cover: img.Image_ID === imageId }));
      onToast('ตั้งเป็นรูปปกเรียบร้อย');
      await loadList();
    } catch (err) {
      onToast(String((err as Error).message || err), true);
    } finally {
      drawerBusy = false;
    }
  }

  async function removeImage(imageId: string) {
    if (!editing?.Product_ID || !confirm('ลบรูปภาพนี้?')) return;
    drawerBusy = true;
    try {
      await rpc('adminRemoveImage', editing.Product_ID, imageId);
      editImages = editImages.filter((img) => img.Image_ID !== imageId);
      onToast('ลบรูปภาพเรียบร้อย');
      await loadList();
    } catch (err) {
      onToast(String((err as Error).message || err), true);
    } finally {
      drawerBusy = false;
    }
  }

  async function quickUpdate(p: any, patch: Record<string, any>) {
    try {
      const full = await rpc('adminGetProduct', p.Product_ID);
      await rpc('adminSaveProduct', {
        ...full.product,
        ...patch,
        expected: full.expected,
        specifications: full.specifications || [],
      });
      onToast('อัปเดตสถานะเรียบร้อย');
      await loadList();
    } catch (err) {
      onToast(String((err as Error).message || err), true);
    }
  }
</script>

<div class="adm-head">
  <div>
    <h1>สินค้าทั้งหมด</h1>
    <p>ค้นหา แก้ไขข้อมูล เพิ่มรูป WebP และสลับสถานะสินค้าได้ทันที</p>
  </div>
  <button type="button" class="primary" onclick={newProduct} style="display:inline-flex;align-items:center;gap:7px">
    <Plus size={16} /> เพิ่มสินค้าใหม่
  </button>
</div>

<div class="adm-filters">
  <input
    type="search"
    placeholder="ค้นหาชื่อสินค้า รุ่น หรือ SKU…"
    value={q}
    oninput={(e) => onSearchInput(e.currentTarget.value)}
  />
  <select bind:value={brandFilter} onchange={() => (page = 1)}>
    <option value="">ทุกแบรนด์</option>
    {#each brands as b (b.Brand_ID)}
      <option value={b.Brand_ID}>{b.Name}</option>
    {/each}
  </select>
  <select bind:value={stockFilter} onchange={() => (page = 1)}>
    <option value="">ทุกสถานะสต็อก</option>
    <option value="in_stock">พร้อมจำหน่าย</option>
    <option value="out_of_stock">สินค้าหมด</option>
    <option value="preorder">สั่งจอง</option>
  </select>
</div>

<div class="adm-tabs" role="tablist">
  {#each [['', 'ทั้งหมด', counts.all], ['published', 'เผยแพร่', counts.published], ['draft', 'ฉบับร่าง', counts.draft], ['hidden', 'ซ่อน', counts.hidden]] as [val, label, cnt] (String(val))}
    <button
      type="button"
      class={'adm-tab' + (statusTab === val ? ' is-active' : '')}
      onclick={() => {
        statusTab = String(val);
        page = 1;
      }}
    >
      {label} <span>{cnt}</span>
    </button>
  {/each}
</div>

<div class="adm-panel">
  <div class="adm-table-head">
    <span>สินค้า</span>
    <span>ราคา</span>
    <span>สต็อก</span>
    <span>การเผยแพร่</span>
    <span></span>
  </div>
  {#if loading}
    <div class="adm-empty">กำลังโหลดรายการสินค้า…</div>
  {:else if products.length === 0}
    <div class="adm-empty">ไม่พบสินค้าตามเงื่อนไขที่ค้นหา</div>
  {:else}
    {#each products as p (p.Product_ID)}
      <div class="adm-row">
        <button type="button" class="adm-item-btn" onclick={() => openEdit(p.Product_ID)}>
          <div class="adm-thumb">
            {#if p.localThumb || p.Cover_Key}
              <img src={adminImageSrc(p.localThumb || p.Cover_Key, 120)} alt="" loading="lazy" />
            {:else}
              ไม่มีรูป
            {/if}
          </div>
          <div class="adm-item-copy">
            <strong>{p.Name_TH || p.Name_EN || p.SKU}</strong>
            <small>{p.SKU}</small>
          </div>
        </button>
        <div style="font-weight:700;font-size:13.5px">
          {p.Price !== '' && p.Price != null ? `฿${Number(p.Price).toLocaleString('th-TH')}` : 'สอบถามราคา'}
        </div>
        <div>
          <select
            class="adm-stock-select"
            data-val={p.Availability}
            value={p.Availability}
            onchange={(e) => quickUpdate(p, { Availability: e.currentTarget.value })}
          >
            <option value="in_stock">พร้อมจำหน่าย</option>
            <option value="out_of_stock">สินค้าหมด</option>
            <option value="preorder">สั่งจอง</option>
            <option value="unknown">สอบถาม</option>
          </select>
        </div>
        <div class="adm-pub-cell">
          <button
            type="button"
            class="adm-switch"
            role="switch"
            aria-label="สลับการเผยแพร่"
            aria-checked={p.Status === 'published'}
            onclick={() => quickUpdate(p, { Status: p.Status === 'published' ? 'hidden' : 'published' })}
          ></button>
          <span class="subtle">{p.Status === 'published' ? 'เผยแพร่' : p.Status === 'draft' ? 'ฉบับร่าง' : 'ซ่อน'}</span>
        </div>
        <button type="button" class="quiet" onclick={() => openEdit(p.Product_ID)} aria-label="แก้ไขสินค้า">
          <Pencil size={15} />
        </button>
      </div>
    {/each}
  {/if}
</div>

<div style="margin-top:14px">
  <Pagination
    {page}
    {totalPages}
    totalItems={total}
    {loading}
    lang="th"
    onChange={(next) => {
      page = next;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }}
  />
</div>

{#if editing}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="adm-backdrop" onclick={() => (editing = null)}></div>
  <form class="adm-drawer" onsubmit={saveProduct}>
    <div class="adm-drawer-head">
      <h2>{editing.Product_ID ? `แก้ไข: ${editing.SKU || ''}` : 'เพิ่มสินค้าใหม่'}</h2>
      <button type="button" class="quiet" onclick={() => (editing = null)} aria-label="ปิด"><X size={19} /></button>
    </div>

    <div class="adm-drawer-body">
      <div class="adm-card" style="background:var(--panel-alt)">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
          <strong>รูปภาพสินค้า (WebP → ImageKit)</strong>
          <label style="cursor:pointer;display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border:1px solid var(--border);border-radius:8px;background:var(--panel-alt);color:var(--text)">
            <Upload size={14} /> {uploadProgress > 0 ? `กำลังอัปโหลด ${uploadProgress}%` : 'เพิ่มรูปภาพ'}
            <input type="file" accept="image/*" multiple hidden onchange={uploadImages} disabled={drawerBusy || !editing.Product_ID} />
          </label>
        </div>
        {#if !editing.Product_ID}
          <p class="subtle">กด "บันทึกสินค้า" ก่อน แล้วจึงอัปโหลดรูปภาพได้</p>
        {/if}
        <div class="adm-media-grid">
          {#each editImages as img (img.Image_ID)}
            <div class="adm-img-card">
              {#if img.Is_Cover}<span class="adm-cover-tag">ปก</span>{/if}
              <img src={adminImageSrc(img.localUrl || img.Object_Key, 240)} alt="" />
              <div class="adm-img-actions">
                {#if !img.Is_Cover}
                  <button type="button" disabled={drawerBusy} onclick={() => setCover(img.Image_ID)}>
                    <Star size={11} /> ตั้งปก
                  </button>
                {/if}
                <button type="button" class="danger" disabled={drawerBusy} onclick={() => removeImage(img.Image_ID)}>ลบ</button>
              </div>
            </div>
          {/each}
        </div>
      </div>

      <div class="adm-form-grid">
        <label>SKU / รหัสสินค้า <input bind:value={editing.SKU} required /></label>
        <label>ราคา (บาท) <input type="number" step="0.01" bind:value={editing.Price} placeholder="เว้นว่าง = สอบถามราคา" /></label>
        <label class="adm-full">ชื่อสินค้า (ไทย) <input bind:value={editing.Name_TH} required /></label>
        <label class="adm-full">Product Name (EN) <input bind:value={editing.Name_EN} /></label>
        <label>
          หมวดหมู่
          <select bind:value={editing.Category_ID}>
            {#each categories as c (c.Category_ID)}
              <option value={c.Category_ID}>{c.Parent_ID ? '↳ ' : ''}{c.Name_TH}</option>
            {/each}
          </select>
        </label>
        <label>
          แบรนด์
          <select bind:value={editing.Brand_ID}>
            <option value="">— ไม่ระบุ —</option>
            {#each brands as b (b.Brand_ID)}
              <option value={b.Brand_ID}>{b.Name}</option>
            {/each}
          </select>
        </label>
        <label>
          สต็อก
          <select bind:value={editing.Availability}>
            <option value="in_stock">พร้อมจำหน่าย</option>
            <option value="out_of_stock">สินค้าหมด</option>
            <option value="preorder">สั่งจอง</option>
            <option value="unknown">สอบถามสถานะ</option>
          </select>
        </label>
        <label>
          การเผยแพร่
          <select bind:value={editing.Status}>
            <option value="published">เผยแพร่</option>
            <option value="draft">ฉบับร่าง</option>
            <option value="hidden">ซ่อน</option>
          </select>
        </label>
        <label class="adm-full">ลิงก์วิดีโอสินค้า (YouTube / Facebook / TikTok) <input bind:value={editing.Video_URL} placeholder="https://..." /></label>
        <label class="adm-full">รายละเอียด (ไทย) <textarea bind:value={editing.Description_TH}></textarea></label>
        <label class="adm-full">Description (EN) <textarea bind:value={editing.Description_EN}></textarea></label>
      </div>

      <div class="adm-card" style="background:var(--panel-alt)">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
          <strong>ข้อมูลทางเทคนิค / ตัวเลือกขนาด–ราคา</strong>
          <button
            type="button"
            onclick={() => (editSpecs = [...editSpecs, { Label_TH: '', Label_EN: '', Value_TH: '', Value_EN: '' }])}
          >
            + เพิ่มแถว
          </button>
        </div>
        {#each editSpecs as sp, idx (idx)}
          <div class="adm-spec-row">
            <input placeholder="หัวข้อ (TH)" bind:value={sp.Label_TH} />
            <input placeholder="Label (EN)" bind:value={sp.Label_EN} />
            <input placeholder="ค่า (TH)" bind:value={sp.Value_TH} />
            <input placeholder="Value (EN)" bind:value={sp.Value_EN} />
            <button type="button" class="danger" onclick={() => (editSpecs = editSpecs.filter((_, i) => i !== idx))}>ลบ</button>
          </div>
        {/each}
      </div>
    </div>

    <div class="adm-drawer-foot">
      {#if editing.Product_ID}
        <div class="left">
          <button type="button" class="danger" disabled={drawerBusy} onclick={deleteProduct} style="display:inline-flex;align-items:center;gap:5px">
            <Trash2 size={14} /> ลบสินค้า
          </button>
        </div>
      {/if}
      <button type="button" onclick={() => (editing = null)}>ยกเลิก</button>
      <button type="submit" class="primary" disabled={drawerBusy}>
        {drawerBusy ? 'กำลังบันทึก…' : 'บันทึกสินค้า'}
      </button>
    </div>
  </form>
{/if}
