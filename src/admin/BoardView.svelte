<script lang="ts">
  import { Plus, Pin, Trash2, Upload, RotateCcw, Save, X, Image } from '@lucide/svelte';
  import { adminImageSrc, compressImageToWebP, rpc } from './api';
  import { SEASONAL_PRESETS, stripSeasonalTags } from '../seasonal';

  let { onToast }: { onToast: (msg: string, isErr?: boolean) => void } = $props();

  let loading = $state(true);
  let busy = $state(false);
  let site = $state<any>({
    heroTitle: { th: 'MINI RC', en: 'MINI RC' },
    heroSubtitle: { th: '', en: '' },
    heroImageUrl: '',
    heroImageKey: '',
  });
  let posts = $state<any[]>([]);
  let editing = $state<any | null>(null);
  let pendingImageBase64 = $state('');
  let pendingImagePreview = $state('');

  const kindLabels: Record<string, string> = {
    announcement: 'ประกาศ',
    new_arrival: 'สินค้าเข้าใหม่',
    promo: 'โปรโมชั่น',
    video: 'วิดีโอ',
    tutorial: 'บทเรียน',
    technical: 'ความรู้และเทคนิค',
  };

  async function loadBoard() {
    loading = true;
    try {
      const [s, p] = await Promise.all([rpc('adminSiteGet'), rpc('adminPostList')]);
      if (s) site = { ...site, ...s };
      posts = Array.isArray(p?.posts) ? p.posts : Array.isArray(p) ? p : [];
    } catch (err) {
      onToast(String((err as Error).message || err), true);
    } finally {
      loading = false;
    }
  }

  $effect(() => {
    void loadBoard();
  });

  async function saveSite() {
    busy = true;
    try {
      site = await rpc('adminSiteSave', {
        heroTitleTh: site.heroTitle?.th || 'MINI RC',
        heroTitleEn: site.heroTitle?.en || 'MINI RC',
        heroSubtitleTh: site.heroSubtitle?.th || '',
        heroSubtitleEn: site.heroSubtitle?.en || '',
      });
      onToast('บันทึกข้อความแบนเนอร์เรียบร้อย');
    } catch (err) {
      onToast(String((err as Error).message || err), true);
    } finally {
      busy = false;
    }
  }

  async function uploadHero(e: Event) {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    busy = true;
    try {
      const comp = await compressImageToWebP(file, 1600, 0.84);
      site = await rpc('adminSiteUploadHero', comp.base64);
      onToast('อัปโหลดภาพแบนเนอร์ WebP เรียบร้อย');
    } catch (err) {
      onToast(String((err as Error).message || err), true);
    } finally {
      busy = false;
      (e.currentTarget as HTMLInputElement).value = '';
    }
  }

  async function resetHero() {
    if (!confirm('รีเซ็ตภาพแบนเนอร์กลับเป็นโลโก้เริ่มต้น?')) return;
    busy = true;
    try {
      site = await rpc('adminSiteResetHero');
      onToast('รีเซ็ตแบนเนอร์เรียบร้อย');
    } catch (err) {
      onToast(String((err as Error).message || err), true);
    } finally {
      busy = false;
    }
  }

  function newPost() {
    pendingImageBase64 = '';
    pendingImagePreview = '';
    editing = {
      id: '',
      kind: 'announcement',
      status: 'published',
      pinned: false,
      titleTh: '',
      titleEn: '',
      bodyTh: '',
      bodyEn: '',
      mediaUrl: '',
      linkSku: '',
      expiresAt: '',
      imageUrl: '',
    };
  }

  function editPost(post: any) {
    pendingImageBase64 = '';
    pendingImagePreview = '';
    editing = {
      id: post.id,
      kind: post.kind || 'announcement',
      status: post.status || 'published',
      pinned: Boolean(post.pinned),
      titleTh: post.title?.th || post.titleTh || '',
      titleEn: post.title?.en || post.titleEn || '',
      bodyTh: post.body?.th || post.bodyTh || '',
      bodyEn: post.body?.en || post.bodyEn || '',
      mediaUrl: post.mediaUrl || '',
      linkSku: post.linkSku || '',
      expiresAt: post.expiresAt ? String(post.expiresAt).slice(0, 10) : '',
      imageUrl: post.imageUrl || post.imageThumb || '',
    };
  }

  async function pickPostImage(e: Event) {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      const comp = await compressImageToWebP(file, 1400, 0.82);
      pendingImageBase64 = comp.base64;
      pendingImagePreview = comp.previewUrl;
    } catch (err) {
      onToast(String((err as Error).message || err), true);
    }
  }

  async function savePost(e: SubmitEvent) {
    e.preventDefault();
    if (!editing) return;
    busy = true;
    try {
      const res = await rpc('adminPostSave', {
        id: editing.id || undefined,
        kind: editing.kind,
        status: editing.status,
        pinned: editing.pinned,
        titleTh: editing.titleTh.trim(),
        titleEn: editing.titleEn.trim() || editing.titleTh.trim(),
        bodyTh: editing.bodyTh.trim(),
        bodyEn: editing.bodyEn.trim(),
        mediaUrl: editing.mediaUrl.trim(),
        linkSku: editing.linkSku.trim(),
        expiresAt: editing.expiresAt ? `${editing.expiresAt}T23:59:59+07:00` : '',
      });
      const postId = res?.post?.id || editing.id;
      if (pendingImageBase64 && postId) {
        await rpc('adminPostUploadImage', postId, pendingImageBase64);
      }
      editing = null;
      pendingImageBase64 = '';
      pendingImagePreview = '';
      await loadBoard();
      onToast('บันทึกโพสต์เรียบร้อย');
      rpc('adminBoardSync').catch(() => {});
    } catch (err) {
      onToast(String((err as Error).message || err), true);
    } finally {
      busy = false;
    }
  }

  function hasSeasonalTag(tag: string) {
    if (!editing) return false;
    const raw = `${editing.titleTh || ''} ${editing.bodyTh || ''}`.toLowerCase();
    return raw.includes(tag.toLowerCase());
  }

  function toggleSeasonalTag(tag: string) {
    if (!editing) return;
    const active = hasSeasonalTag(tag);
    editing.titleTh = stripSeasonalTags(editing.titleTh || '');
    editing.bodyTh = stripSeasonalTags(editing.bodyTh || '');
    if (!active) {
      editing.titleTh = `${editing.titleTh} ${tag}`.trim();
    }
  }

  async function removePost(id: string) {
    if (!confirm('ลบโพสต์ประกาศนี้?')) return;
    busy = true;
    try {
      await rpc('adminPostRemove', id);
      editing = null;
      await loadBoard();
      onToast('ลบโพสต์เรียบร้อย');
      rpc('adminBoardSync').catch(() => {});
    } catch (err) {
      onToast(String((err as Error).message || err), true);
    } finally {
      busy = false;
    }
  }
</script>

<div class="adm-head">
  <div>
    <h1>กระดานอัปเดต & แบนเนอร์</h1>
    <p>จัดการประกาศ สินค้าเข้าใหม่ โปรโมชั่น วิดีโอ YouTube/Facebook/TikTok และแบนเนอร์หน้าแรก</p>
  </div>
  <button type="button" class="primary" onclick={newPost} style="display:inline-flex;align-items:center;gap:7px">
    <Plus size={16} /> เพิ่มโพสต์ใหม่
  </button>
</div>

<div class="adm-card" style="margin-bottom:14px">
  <div style="display:flex;align-items:center;gap:8px;justify-content:space-between;flex-wrap:wrap">
    <strong style="display:inline-flex;align-items:center;gap:7px"><Image size={16} /> แบนเนอร์หน้าแรก</strong>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <label style="cursor:pointer;display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border:1px solid var(--border);border-radius:9px;background:var(--panel-alt);font-weight:600;color:var(--text)">
        <Upload size={14} /> อัปโหลดรูปแบนเนอร์
        <input type="file" accept="image/*" hidden onchange={uploadHero} disabled={busy} />
      </label>
      <button type="button" onclick={resetHero} disabled={busy} style="display:inline-flex;align-items:center;gap:6px">
        <RotateCcw size={14} /> รีเซ็ตโลโก้เดิม
      </button>
    </div>
  </div>
  {#if site.heroImageUrl}
    <img src={adminImageSrc(site.heroImageUrl, 800)} alt="Hero banner" style="width:100%;max-height:180px;object-fit:cover;border-radius:10px;border:1px solid var(--border)" />
  {/if}
  <div class="adm-form-grid">
    <label>คำโปรย (ไทย) <input bind:value={site.heroSubtitle.th} /></label>
    <label>Subtitle (EN) <input bind:value={site.heroSubtitle.en} /></label>
  </div>
  <div style="display:flex;justify-content:flex-end">
    <button type="button" class="primary" disabled={busy} onclick={saveSite} style="display:inline-flex;align-items:center;gap:6px">
      <Save size={15} /> บันทึกแบนเนอร์
    </button>
  </div>
</div>

<div class="adm-card" style="margin-bottom:14px">
  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
    <strong>แท็กเทศกาล & ลิงก์ทดสอบหน้าร้าน (ไม่ต้องรอวันจริง)</strong>
    <span class="subtle" style="font-size:12px">ใส่แท็กไว้ในโพสต์ที่ปักหมุด แล้วเปิดลิงก์ด้านล่างเพื่อทดสอบได้ทันที</span>
  </div>
  <div style="display:flex;gap:8px;flex-wrap:wrap">
    <a class="adm-chip" href="/?fx=newyear" target="_blank" rel="noopener noreferrer" style="text-decoration:none">✨ #newyear (ทดสอบปีใหม่)</a>
    <a class="adm-chip" href="/?fx=songkran" target="_blank" rel="noopener noreferrer" style="text-decoration:none">💧 #songkran (ทดสอบสงกรานต์)</a>
    <a class="adm-chip" href="/?fx=sale" target="_blank" rel="noopener noreferrer" style="text-decoration:none">🔥 #sale (ทดสอบโปรโมชั่น)</a>
    <a class="adm-chip" href="/?fx=holiday" target="_blank" rel="noopener noreferrer" style="text-decoration:none">📣 #holiday (ทดสอบวันหยุด)</a>
    <a class="adm-chip" href="/?fx=none" target="_blank" rel="noopener noreferrer" style="text-decoration:none">ปิดเอฟเฟกต์ (?fx=none)</a>
  </div>
</div>

<div class="adm-panel">
  {#if loading}
    <div class="adm-empty">กำลังโหลดโพสต์…</div>
  {:else}
    {#each posts as post (post.id)}
      <div class="adm-meta-row">
        <div style="display:flex;align-items:center;gap:12px;min-width:0">
          <div class="adm-thumb">
            {#if post.imageThumb || post.imageUrl}
              <img src={adminImageSrc(post.imageThumb || post.imageUrl, 120)} alt="" />
            {:else}
              <Image size={16} />
            {/if}
          </div>
          <div style="min-width:0">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
              <strong style="font-size:13.5px">{post.title?.th || post.titleTh}</strong>
              {#if post.pinned}<span class="adm-badge warn"><Pin size={10} /> ปักหมุด</span>{/if}
              <span class="adm-badge">{kindLabels[post.kind] || post.kind}</span>
              <span class={'adm-badge ' + (post.status === 'published' ? 'ok' : '')}>
                {post.status === 'published' ? 'เผยแพร่' : 'ฉบับร่าง'}
              </span>
            </div>
            <div class="subtle">
              {post.expiresAt ? `หมดอายุ ${String(post.expiresAt).slice(0, 10)}` : 'ไม่มีวันหมดอายุ'}
              {post.linkSku ? ` · ลิงก์ ${post.linkSku}` : ''}
            </div>
          </div>
        </div>
        <button type="button" onclick={() => editPost(post)}>แก้ไข</button>
      </div>
    {:else}
      <div class="adm-empty">ยังไม่มีโพสต์ในกระดานอัปเดต</div>
    {/each}
  {/if}
</div>

{#if editing}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="adm-backdrop" onclick={() => (editing = null)}></div>
  <form class="adm-drawer" onsubmit={savePost}>
    <div class="adm-drawer-head">
      <h2>{editing.id ? 'แก้ไขโพสต์ประกาศ' : 'เพิ่มโพสต์ใหม่'}</h2>
      <button type="button" class="quiet" onclick={() => (editing = null)} aria-label="ปิด"><X size={19} /></button>
    </div>
    <div class="adm-drawer-body">
      <div class="adm-form-grid">
        <label>
          ประเภท
          <select bind:value={editing.kind}>
            {#each Object.entries(kindLabels) as [k, v] (k)}
              <option value={k}>{v}</option>
            {/each}
          </select>
        </label>
        <label>
          สถานะ
          <select bind:value={editing.status}>
            <option value="published">เผยแพร่</option>
            <option value="draft">ฉบับร่าง</option>
          </select>
        </label>
        <label class="adm-full">หัวข้อ (ไทย) <input bind:value={editing.titleTh} required /></label>
        <label class="adm-full">Title (EN) <input bind:value={editing.titleEn} /></label>
        <label class="adm-full">รายละเอียด (ไทย) <textarea bind:value={editing.bodyTh}></textarea></label>
        <label class="adm-full">Description (EN) <textarea bind:value={editing.bodyEn}></textarea></label>
        <label>ลิงก์วิดีโอ / โพสต์ (YouTube / Facebook / TikTok) <input bind:value={editing.mediaUrl} placeholder="https://..." /></label>
        <label>รหัสสินค้าที่เกี่ยวข้อง (SKU) <input bind:value={editing.linkSku} placeholder="เช่น PH254" /></label>
        <label>วันที่สิ้นสุดประกาศ (เว้นว่าง = แสดงตลอด) <input type="date" bind:value={editing.expiresAt} /></label>
        <label style="display:flex;align-items:center;gap:8px;padding-top:20px;cursor:pointer">
          <input type="checkbox" style="width:auto" bind:checked={editing.pinned} />
          <span>ปักหมุดแสดงเป็น Popup & แถบประกาศหน้าแรก</span>
        </label>
        <div class="adm-full" style="display:grid;gap:6px">
          <span class="subtle" style="font-size:12px">
            แท็กเทศกาล / สีแถบประกาศ (กดเพื่อเลือก ระบบจะซ่อนแท็กออกจากข้อความหน้าร้านให้อัตโนมัติ)
          </span>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            {#each SEASONAL_PRESETS as p (p.id)}
              {@const selected = hasSeasonalTag(p.tag)}
              <button
                type="button"
                class={selected ? 'primary' : ''}
                style="padding:5px 10px;font-size:12px;border-radius:999px"
                aria-pressed={selected}
                onclick={() => toggleSeasonalTag(p.tag)}
              >
                {p.emoji} {p.label.th} ({p.tag})
              </button>
            {/each}
          </div>
        </div>
      </div>

      <div class="adm-card" style="background:var(--panel-alt)">
        <strong>รูปภาพประกอบ (บีบเป็น WebP อัตโนมัติ)</strong>
        {#if pendingImagePreview || editing.imageUrl}
          <img
            src={pendingImagePreview || adminImageSrc(editing.imageUrl, 500)}
            alt=""
            style="max-height:180px;object-fit:contain;border-radius:8px;background:#edf0f2"
          />
        {/if}
        <label style="cursor:pointer;display:inline-flex;align-items:center;gap:6px;width:fit-content;padding:8px 12px;border:1px solid var(--border);border-radius:9px;background:var(--panel-alt);color:var(--text)">
          <Upload size={14} /> เลือกรูปภาพ
          <input type="file" accept="image/*" hidden onchange={pickPostImage} />
        </label>
      </div>
    </div>
    <div class="adm-drawer-foot">
      {#if editing.id}
        <div class="left">
          <button type="button" class="danger" disabled={busy} onclick={() => removePost(editing.id)} style="display:inline-flex;align-items:center;gap:5px">
            <Trash2 size={14} /> ลบโพสต์
          </button>
        </div>
      {/if}
      <button type="button" onclick={() => (editing = null)}>ยกเลิก</button>
      <button type="submit" class="primary" disabled={busy}>
        {busy ? 'กำลังบันทึก…' : 'บันทึกโพสต์'}
      </button>
    </div>
  </form>
{/if}
