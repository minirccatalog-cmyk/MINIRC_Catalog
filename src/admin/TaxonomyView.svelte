<script lang="ts">
  import { FolderPlus, Layers, Tag } from '@lucide/svelte';
  import { rpc } from './api';

  let {
    mode,
    categories,
    brands,
    categoryCounts,
    brandCounts,
    onRefresh,
    onToast,
  }: {
    mode: 'categories' | 'brands';
    categories: any[];
    brands: any[];
    categoryCounts: Record<string, number>;
    brandCounts: Record<string, number>;
    onRefresh: () => Promise<void>;
    onToast: (msg: string, isErr?: boolean) => void;
  } = $props();

  let catTh = $state('');
  let catEn = $state('');
  let catParent = $state('');
  let brandName = $state('');
  let busy = $state(false);

  const orderedCategories = $derived.by(() => {
    const tops = categories.filter((c) => !c.Parent_ID);
    const out: any[] = [];
    for (const t of tops) {
      out.push(t);
      const kids = categories.filter((c) => c.Parent_ID === t.Category_ID);
      for (const k of kids) out.push(k);
    }
    const seen = new Set(out.map((x) => x.Category_ID));
    for (const c of categories) {
      if (!seen.has(c.Category_ID)) out.push(c);
    }
    return out;
  });

  async function addCategory(e: SubmitEvent) {
    e.preventDefault();
    if (!catTh.trim() || !catEn.trim()) return;
    busy = true;
    try {
      await rpc('adminCreateCategory', catTh.trim(), catEn.trim(), catParent || '');
      catTh = '';
      catEn = '';
      catParent = '';
      await onRefresh();
      onToast('เพิ่มหมวดหมู่เรียบร้อยแล้ว');
    } catch (err) {
      onToast(String((err as Error).message || err), true);
    } finally {
      busy = false;
    }
  }

  async function addBrand(e: SubmitEvent) {
    e.preventDefault();
    if (!brandName.trim()) return;
    busy = true;
    try {
      await rpc('adminCreateBrand', brandName.trim());
      brandName = '';
      await onRefresh();
      onToast('เพิ่มแบรนด์เรียบร้อยแล้ว');
    } catch (err) {
      onToast(String((err as Error).message || err), true);
    } finally {
      busy = false;
    }
  }
</script>

{#if mode === 'categories'}
  <div class="adm-head">
    <div>
      <h1>หมวดหมู่สินค้า</h1>
      <p>เพิ่มหมวดหมู่หลัก หรือเพิ่มหมวดย่อยภายใต้หมวด "อะไหล่และอุปกรณ์เสริม"</p>
    </div>
    <span class="adm-badge">{categories.length} หมวด</span>
  </div>

  <form class="adm-card" onsubmit={addCategory} style="margin-bottom:14px">
    <div class="adm-form-grid">
      <label>
        ชื่อหมวด (ภาษาไทย)
        <input bind:value={catTh} placeholder="เช่น ปีกคาร์บอน" required disabled={busy} />
      </label>
      <label>
        ชื่อหมวด (ภาษาอังกฤษ)
        <input bind:value={catEn} placeholder="e.g. Carbon Wings" required disabled={busy} />
      </label>
      <label>
        หมวดหมู่แม่ (เลือกได้เฉพาะอะไหล่และอุปกรณ์เสริม)
        <select bind:value={catParent} disabled={busy}>
          <option value="">— หมวดหมู่หลัก —</option>
          <option value="accessories">อะไหล่และอุปกรณ์เสริม (สร้างหมวดย่อย)</option>
        </select>
      </label>
      <div style="display:flex;align-items:flex-end">
        <button type="submit" class="primary" disabled={busy} style="width:100%;display:inline-flex;align-items:center;justify-content:center;gap:7px">
          <FolderPlus size={16} />
          <span>{busy ? 'กำลังบันทึก…' : 'เพิ่มหมวดหมู่'}</span>
        </button>
      </div>
    </div>
  </form>

  <div class="adm-panel">
    {#each orderedCategories as c (c.Category_ID)}
      <div class="adm-meta-row" style={c.Parent_ID ? 'padding-left:38px;background:rgba(255,255,255,0.015)' : ''}>
        <div style="display:flex;align-items:center;gap:10px;min-width:0">
          <Layers size={15} style={c.Parent_ID ? 'color:#f57825;opacity:0.8' : 'color:#98a4ad'} />
          <div style="min-width:0">
            <strong style="font-size:13.5px">{c.Parent_ID ? '↳ ' : ''}{c.Name_TH}</strong>
            <div class="subtle">{c.Name_EN} · <code>{c.Category_ID}</code></div>
          </div>
        </div>
        <span class="adm-badge">{categoryCounts[c.Category_ID] || 0} รายการ</span>
      </div>
    {:else}
      <div class="adm-empty">ยังไม่มีหมวดหมู่</div>
    {/each}
  </div>
{:else}
  <div class="adm-head">
    <div>
      <h1>แบรนด์สินค้า</h1>
      <p>จัดการรายชื่อแบรนด์ที่ใช้สำหรับตัวกรองหน้าร้านและหน้าสินค้า</p>
    </div>
    <span class="adm-badge">{brands.length} แบรนด์</span>
  </div>

  <form class="adm-card" onsubmit={addBrand} style="margin-bottom:14px">
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end">
      <label style="flex:1;min-width:220px">
        ชื่อแบรนด์ใหม่
        <input bind:value={brandName} placeholder="เช่น Phoenix Model, T-Motor" required disabled={busy} />
      </label>
      <button type="submit" class="primary" disabled={busy} style="display:inline-flex;align-items:center;gap:7px">
        <Tag size={16} />
        <span>{busy ? 'กำลังบันทึก…' : 'เพิ่มแบรนด์'}</span>
      </button>
    </div>
  </form>

  <div class="adm-panel">
    {#each brands as b (b.Brand_ID)}
      <div class="adm-meta-row">
        <div>
          <strong>{b.Name}</strong>
          <div class="subtle"><code>{b.Brand_ID}</code></div>
        </div>
        <span class="adm-badge">{brandCounts[b.Brand_ID] || 0} รายการ</span>
      </div>
    {:else}
      <div class="adm-empty">ยังไม่มีแบรนด์</div>
    {/each}
  </div>
{/if}
