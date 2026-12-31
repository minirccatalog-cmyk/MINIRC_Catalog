const $ = (id) => document.getElementById(id);
const demoMode = ['localhost', '127.0.0.1'].includes(location.hostname);

const demoState = {
  site: {
    heroImageKey: '',
    heroImageUrl: '/hero-banner.jpg',
    heroTitle: { th: 'MINI RC', en: 'MINI RC' },
    heroSubtitle: {
      th: 'แคตตาล็อกอุปกรณ์ RC คุณภาพ พร้อมให้คำปรึกษาและสั่งซื้อผ่าน LINE',
      en: 'RC Parts & Models Catalogue — Direct Inquiry via LINE',
    },
    updatedAt: new Date().toISOString(),
  },
  posts: [
    {
      id: 'demo-post-1',
      kind: 'announcement',
      title: { th: 'ยินดีต้อนรับสู่ MINI RC', en: 'Welcome to MINI RC' },
      body: { th: 'อัปเดตข่าวสารและสินค้าใหม่ได้ที่นี่', en: 'News and new arrivals appear here.' },
      imageKey: '',
      imageUrl: '',
      linkSku: 'DEMO-M2212',
      pinned: true,
      status: 'published',
      updatedAt: new Date().toISOString(),
    },
  ],
};

let currentPosts = [];
let pendingPostFile = null;
let loaded = false;

function showNotice(text, error = false) {
  const box = $('boardNotice');
  if (!box) return;
  box.textContent = text;
  box.classList.remove('hidden');
  box.classList.toggle('error', error);
  clearTimeout(showNotice._t);
  showNotice._t = setTimeout(() => box.classList.add('hidden'), 5000);
}

async function rpc(method, ...args) {
  if (demoMode) {
    if (method === 'adminSiteGet') return structuredClone(demoState.site);
    if (method === 'adminSiteSave') {
      const o = args[0] || {};
      demoState.site.heroTitle = { th: o.heroTitleTh, en: o.heroTitleEn || o.heroTitleTh };
      demoState.site.heroSubtitle = { th: o.heroSubtitleTh || '', en: o.heroSubtitleEn || o.heroSubtitleTh || '' };
      demoState.site.updatedAt = new Date().toISOString();
      return structuredClone(demoState.site);
    }
    if (method === 'adminSiteUploadHero') {
      demoState.site.heroImageUrl = 'data:image/webp;base64,' + args[0];
      demoState.site.heroImageKey = '/minirc/site/demo.webp';
      return structuredClone(demoState.site);
    }
    if (method === 'adminSiteResetHero') {
      demoState.site.heroImageKey = '';
      demoState.site.heroImageUrl = '/hero-banner.jpg';
      return structuredClone(demoState.site);
    }
    if (method === 'adminPostList') return { posts: structuredClone(demoState.posts) };
    if (method === 'adminPostSave') {
      const o = args[0] || {};
      const now = new Date().toISOString();
      let post = o.id ? demoState.posts.find((p) => p.id === o.id) : null;
      if (post) {
        Object.assign(post, {
          kind: o.kind,
          status: o.status,
          linkSku: o.linkSku || '',
          mediaUrl: o.mediaUrl || '',
          expiresAt: o.expiresAt ? (o.expiresAt.length === 10 ? o.expiresAt + 'T23:59:59+07:00' : o.expiresAt) : '',
          pinned: !!o.pinned,
          title: { th: o.titleTh, en: o.titleEn || '' },
          body: { th: o.bodyTh || '', en: o.bodyEn || '' },
          updatedAt: now,
        });
      } else {
        post = {
          id: 'post-' + Date.now(),
          kind: o.kind || 'announcement',
          status: o.status || 'published',
          linkSku: o.linkSku || '',
          mediaUrl: o.mediaUrl || '',
          expiresAt: o.expiresAt ? (o.expiresAt.length === 10 ? o.expiresAt + 'T23:59:59+07:00' : o.expiresAt) : '',
          pinned: !!o.pinned,
          title: { th: o.titleTh, en: o.titleEn || '' },
          body: { th: o.bodyTh || '', en: o.bodyEn || '' },
          imageKey: '',
          imageUrl: '',
          updatedAt: now,
        };
        demoState.posts.unshift(post);
      }
      return { ok: true, post: structuredClone(post) };
    }
    if (method === 'adminPostUploadImage') {
      const post = demoState.posts.find((p) => p.id === args[0]);
      if (post) {
        post.imageUrl = 'data:image/webp;base64,' + args[1];
        post.imageKey = '/minirc/board/' + post.id + '/demo.webp';
      }
      return { ok: true, post: structuredClone(post) };
    }
    if (method === 'adminPostRemoveImage') {
      const post = demoState.posts.find((p) => p.id === args[0]);
      if (post) {
        post.imageUrl = '';
        post.imageKey = '';
      }
      return { ok: true, post: structuredClone(post) };
    }
    if (method === 'adminPostRemove') {
      demoState.posts = demoState.posts.filter((p) => p.id !== args[0]);
      return { ok: true };
    }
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

async function compressToWebpBase64(file, maxWidth = 1600) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxWidth / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  for (const quality of [0.86, 0.76, 0.66, 0.56]) {
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/webp', quality));
    if (blob && blob.size <= 390000) {
      const buf = new Uint8Array(await blob.arrayBuffer());
      let bin = '';
      for (const b of buf) bin += String.fromCharCode(b);
      return btoa(bin);
    }
  }
  throw Error('รูปภาพใหญ่เกินไป กรุณาเลือกรูปขนาดเล็กลง');
}

function kindLabel(k) {
  if (k === 'new_arrival') return 'สินค้าเข้าใหม่';
  if (k === 'promo') return 'โปรโมชั่น';
  if (k === 'video') return 'วิดีโอ';
  if (k === 'tutorial') return 'บทเรียน';
  if (k === 'technical') return 'ความรู้และเทคนิค';
  return 'ประกาศ';
}

function renderSite(site) {
  if (!site) return;
  const f = $('boardSiteForm');
  f.elements.heroTitleTh.value = site.heroTitle?.th || 'MINI RC';
  f.elements.heroTitleEn.value = site.heroTitle?.en || '';
  f.elements.heroSubtitleTh.value = site.heroSubtitle?.th || '';
  f.elements.heroSubtitleEn.value = site.heroSubtitle?.en || '';
  $('boardHeroImg').src = site.heroImageUrl || '/hero-banner.jpg';
  $('boardHeroTitlePreview').textContent = site.heroTitle?.th || 'MINI RC';
  $('boardHeroSubPreview').textContent = site.heroSubtitle?.th || '';
}

function renderPosts(posts) {
  currentPosts = Array.isArray(posts) ? posts : [];
  $('navBoardCount').textContent = String(currentPosts.length);
  const kind = $('boardKindFilter').value;
  const visiblePosts = kind === 'all' ? currentPosts : currentPosts.filter(post => post.kind === kind);
  $('boardPostSummary').textContent = (kind === 'all' ? String(currentPosts.length) : visiblePosts.length + ' / ' + currentPosts.length) + ' โพสต์';
  const list = $('boardPostList');
  list.replaceChildren();
  if (!visiblePosts.length) {
    const empty = document.createElement('div');
    empty.className = 'board-empty';
    empty.textContent = kind === 'all' ? 'ยังไม่มีโพสต์ กดเพิ่มโพสต์เพื่อเริ่มสร้าง' : 'ยังไม่มีโพสต์ในประเภทนี้';
    list.append(empty);
    return;
  }
  for (const post of visiblePosts) {
    const item = document.createElement('div');
    item.className = 'board-post-item' + (post.pinned ? ' is-pinned' : '');
    const info = document.createElement('div');
    info.className = 'board-post-info';

    const badges = document.createElement('div');
    badges.className = 'board-post-badges';
    const kb = document.createElement('span');
    kb.className = 'board-badge kind-' + post.kind;
    kb.textContent = kindLabel(post.kind);
    badges.append(kb);
    if (post.pinned) {
      const pb = document.createElement('span');
      pb.className = 'board-badge pin';
      pb.textContent = 'ปักหมุด';
      badges.append(pb);
    }
    const sb = document.createElement('span');
    sb.className = 'board-badge ' + (post.status === 'published' ? 'pub' : 'draft');
    sb.textContent = post.status === 'published' ? 'เผยแพร่' : 'ฉบับร่าง';
    badges.append(sb);
    if (post.expiresAt) {
      const expMs = Date.parse(post.expiresAt);
      const isExpired = Number.isFinite(expMs) && expMs < Date.now();
      const eb = document.createElement('span');
      eb.className = 'board-badge ' + (isExpired ? 'expired' : 'expiry');
      const dStr = Number.isFinite(expMs)
        ? new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium' }).format(new Date(expMs))
        : post.expiresAt.slice(0, 10);
      eb.textContent = isExpired ? 'หมดอายุแล้ว (' + dStr + ')' : 'ถึง ' + dStr;
      badges.append(eb);
    }

    const title = document.createElement('strong');
    title.textContent = post.title?.th || post.title?.en || '(ไม่มีหัวข้อ)';
    info.append(badges, title);
    if (post.linkSku) {
      const sku = document.createElement('small');
      sku.textContent = 'ผูกสินค้า: ' + post.linkSku;
      info.append(sku);
    }

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.textContent = 'แก้ไข';
    editBtn.onclick = () => openEditor(post);
    item.append(info, editBtn);
    list.append(item);
  }
}

// The public snapshot contains only published products. Use it once per editor session.
let pickerIndex=null,pickerChecked=0,pickerEpoch=0,pickerTimer=null;
const pickerNorm=v=>String(v||'').trim().normalize('NFKC').toLowerCase();
async function loadPickerIndex(){
  if(pickerIndex&&Date.now()-pickerChecked<300000)return pickerIndex;
  pickerChecked=Date.now();
  pickerIndex=(async()=>{try{
    const r=await fetch('/catalog-snapshot.json',{cache:'no-cache',signal:AbortSignal.timeout(8000)});
    if(!r.ok)return [];
    const d=await r.json();
    if(d.schemaVersion!==1||!Array.isArray(d.products)||d.total!==d.products.length||!Number.isFinite(Date.parse(d.verifiedAt))||Date.now()-Date.parse(d.verifiedAt)>86400000)return [];
    return d.products.map(p=>({sku:p.sku,name:p.name?.th||p.name?.en||p.sku,english:p.name?.en||'',thumb:p.images?.[0]?.thumb||p.images?.[0]?.url||''}));
  }catch{return []}})();
  return pickerIndex;
}
function pickerNode(tag,cls,text){
  const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;
}
function pickerDetails(row,item){
  const thumb=pickerNode('span','board-product-thumb');
  if(item.thumb){const img=pickerNode('img');img.alt='';img.loading='lazy';img.onerror=()=>{thumb.textContent='RC'};img.src=item.thumb;thumb.append(img)}
  else thumb.textContent='RC';
  const copy=pickerNode('span','board-product-copy');
  copy.append(pickerNode('strong','',item.name),pickerNode('small','',item.sku));
  row.append(thumb,copy);
}
function pickerSetSelected(item){
  const f=$('boardPostForm'),box=$('boardProductSelected');
  f.elements.linkSku.value=item?.sku||'';
  box.replaceChildren();box.classList.toggle('hidden',!item);
  if(!item)return;
  pickerDetails(box,item);
  const remove=pickerNode('button','quiet','ยกเลิกการผูก');remove.type='button';
  remove.onclick=()=>{pickerEpoch++;pickerSetSelected(null);$('boardProductSearch').value='';pickerHideResults();$('boardProductSearch').focus()};
  box.append(remove);
}
function pickerHideResults(){
  $('boardProductResults').replaceChildren();$('boardProductResults').classList.add('hidden');$('boardProductLiveSearch').classList.add('hidden');
}
function pickerMessage(text){
  const box=$('boardProductResults');box.classList.remove('hidden');box.replaceChildren(pickerNode('div','board-product-hint',text));
}
function pickerShow(items){
  const box=$('boardProductResults');box.replaceChildren();box.classList.remove('hidden');
  if(!items.length){pickerMessage('ไม่พบสินค้าที่ตรงกัน');return}
  for(const item of items){
    const b=pickerNode('button','board-product-result');b.type='button';pickerDetails(b,item);
    b.onclick=()=>{pickerEpoch++;pickerSetSelected(item);$('boardProductSearch').value='';pickerHideResults()};
    box.append(b);
  }
}
async function pickerSearch(live=false){
  const q=$('boardProductSearch').value.trim(),term=pickerNorm(q),seq=++pickerEpoch;
  if(!term){pickerHideResults();return}
  pickerMessage('กำลังค้นหาสินค้า...');
  $('boardProductLiveSearch').classList.toggle('hidden',demoMode||term.length<2);
  try{
    const index=await loadPickerIndex();
    if(seq!==pickerEpoch)return;
    const matches=index.filter(p=>[p.sku,p.name,p.english].some(v=>pickerNorm(v).includes(term))).sort((a,b)=>Number(pickerNorm(b.sku)===term)-Number(pickerNorm(a.sku)===term));
    if(!demoMode&&term.length>=2&&(live||!matches.length)){
      const d=await rpc('adminList',q,1,{status:'published'});
      if(seq!==pickerEpoch)return;
      const latest=(d.products||[]).filter(p=>p.Status==='published').map(p=>({sku:p.SKU,name:p.Name_TH||p.Name_EN||p.SKU,thumb:window.adminImageSrc?.(p.Cover_URL,160)||window.adminImageSrc?.(p.Cover_Key,160)||''}));
      pickerShow([...new Map([...matches,...latest].map(p=>[p.sku,p])).values()].slice(0,12));
    }else pickerShow(matches.slice(0,12));
  }catch{if(seq===pickerEpoch)pickerMessage('ค้นหาสินค้าไม่สำเร็จ กรุณาลองใหม่อีกครั้ง')}
}
function pickerReset(sku){
  clearTimeout(pickerTimer);const seq=++pickerEpoch;
  $('boardProductSearch').value='';pickerHideResults();
  pickerSetSelected(sku?{sku,name:'สินค้าที่ผูกไว้เดิม',thumb:''}:null);
  if(sku)loadPickerIndex().then(items=>{
    if(seq!==pickerEpoch)return;const item=items.find(x=>pickerNorm(x.sku)===pickerNorm(sku));if(item)pickerSetSelected(item);
  });
}
function openEditor(post = null) {
  pendingPostFile = null;
  const wrap = $('boardEditorWrap');
  const f = $('boardPostForm');
  f.reset();
  f.elements.id.value = post?.id || '';
  f.elements.kind.value = post?.kind || 'announcement';
  f.elements.status.value = post?.status || 'published';
  pickerReset(post?.linkSku || '');
  f.elements.mediaUrl.value = post?.mediaUrl || '';
  f.elements.expiresDate.value = post?.expiresAt ? String(post.expiresAt).slice(0, 10) : '';
  f.elements.pinned.checked = !!post?.pinned;
  f.elements.titleTh.value = post?.title?.th || '';
  f.elements.titleEn.value = post?.title?.en || '';
  f.elements.bodyTh.value = post?.body?.th || '';
  f.elements.bodyEn.value = post?.body?.en || '';
  $('boardEditorTitle').textContent = post ? 'แก้ไขโพสต์อัปเดต' : 'เพิ่มโพสต์อัปเดต';
  $('boardPostDeleteBtn').classList.toggle('hidden', !post);
  const thumbWrap = $('boardPostThumbWrap');
  if (post?.imageUrl) {
    $('boardPostThumb').src = post.imageUrl;
    thumbWrap.classList.remove('hidden');
  } else {
    thumbWrap.classList.add('hidden');
  }
  $('boardPostFileHint').textContent = 'เลือกรูปเพื่อบีบอัดและแนบกับโพสต์อัตโนมัติ';
  wrap.classList.remove('hidden');
  wrap.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function closeEditor() {
  clearTimeout(pickerTimer);pickerEpoch++;pickerHideResults();
  pendingPostFile = null;
  $('boardEditorWrap').classList.add('hidden');
}

async function loadBoard() {
  try {
    const [site, listRes] = await Promise.all([rpc('adminSiteGet'), rpc('adminPostList')]);
    renderSite(site);
    renderPosts(listRes.posts);
    loaded = true;
  } catch (e) {
    showNotice('โหลดกระดานอัปเดตไม่สำเร็จ: ' + e.message, true);
  }
}

function wire() {
  const navBtn = $('openBoardDesk');
  if (navBtn) {
    navBtn.addEventListener('click', () => {
      if (!loaded) loadBoard();
    });
  }

  $('boardNewPostBtn').onclick = () => openEditor(null);
  $('boardSyncBtn').onclick=async()=>{
    const btn=$('boardSyncBtn');btn.disabled=true;
    try{
      if(demoMode){showNotice('โหมดสาธิต: ไม่เขียนข้อมูลจริง');return}
      const r=await rpc('adminBoardSync');await loadBoard();
      showNotice('ซิงค์ประกาศกับ Sheet สำเร็จ ('+r.total+' โพสต์)');
    }catch(e){showNotice('ยังซิงค์ไม่ได้: '+e.message,true)}
    finally{btn.disabled=false}
  };

  $('boardKindFilter').addEventListener('change', () => renderPosts(currentPosts));
  $('boardEditorClose').onclick = closeEditor;
  $('boardPostCancelBtn').onclick = closeEditor;
  $('boardProductSearch').addEventListener('input',()=>{clearTimeout(pickerTimer);pickerEpoch++;pickerTimer=setTimeout(()=>pickerSearch(),300)});
  $('boardProductSearch').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(pickerTimer);pickerSearch()}if(e.key==='Escape'){clearTimeout(pickerTimer);pickerEpoch++;pickerHideResults()}});
  $('boardProductLiveSearch').onclick=()=>{clearTimeout(pickerTimer);pickerSearch(true)};


  for (const btn of document.querySelectorAll('.board-expiry-presets button[data-days]')) {
    btn.onclick = () => {
      const days = btn.dataset.days;
      const input = $('boardExpiresDate');
      if (!days) {
        input.value = '';
        return;
      }
      const d = new Date();
      d.setDate(d.getDate() + Number(days));
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      input.value = `${y}-${m}-${day}`;
    };
  }

  const siteForm = $('boardSiteForm');
  siteForm.elements.heroTitleTh.addEventListener('input', (e) => {
    $('boardHeroTitlePreview').textContent = e.target.value || 'MINI RC';
  });
  siteForm.elements.heroSubtitleTh.addEventListener('input', (e) => {
    $('boardHeroSubPreview').textContent = e.target.value || '';
  });

  siteForm.onsubmit = async (e) => {
    e.preventDefault();
    const btn = $('boardSiteSaveBtn');
    btn.disabled = true;
    try {
      const site = await rpc('adminSiteSave', {
        heroTitleTh: siteForm.elements.heroTitleTh.value,
        heroTitleEn: siteForm.elements.heroTitleEn.value,
        heroSubtitleTh: siteForm.elements.heroSubtitleTh.value,
        heroSubtitleEn: siteForm.elements.heroSubtitleEn.value,
      });
      renderSite(site);
      showNotice('บันทึกข้อความหน้าแรกเรียบร้อยแล้ว');
    } catch (err) {
      showNotice(err.message, true);
    } finally {
      btn.disabled = false;
    }
  };

  $('boardHeroFile').onchange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      showNotice('กำลังบีบอัดและอัปโหลดแบนเนอร์...');
      const base64 = await compressToWebpBase64(file, 1600);
      const site = await rpc('adminSiteUploadHero', base64);
      renderSite(site);
      showNotice('อัปเดตรูปพื้นหลังแบนเนอร์เรียบร้อยแล้ว');
    } catch (err) {
      showNotice(err.message, true);
    }
  };

  $('boardHeroResetBtn').onclick = async () => {
    if (!confirm('รีเซ็ตรูปแบนเนอร์กลับเป็นรูปเริ่มต้นหรือไม่?')) return;
    try {
      const site = await rpc('adminSiteResetHero');
      renderSite(site);
      showNotice('รีเซ็ตเป็นรูปแบนเนอร์เริ่มต้นแล้ว');
    } catch (err) {
      showNotice(err.message, true);
    }
  };

  $('boardPostFile').onchange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    pendingPostFile = file;
    $('boardPostFileHint').textContent = 'เลือกรูปแล้ว: ' + file.name + ' (จะอัปโหลดเมื่อกดบันทึก)';
  };

  $('boardPostRemoveImgBtn').onclick = async () => {
    const id = $('boardPostForm').elements.id.value;
    if (!id) return;
    try {
      const res = await rpc('adminPostRemoveImage', id);
      $('boardPostThumbWrap').classList.add('hidden');
      const idx = currentPosts.findIndex((p) => p.id === id);
      if (idx >= 0) currentPosts[idx] = res.post;
      renderPosts(currentPosts);
      showNotice('ลบรูปประกอบโพสต์แล้ว');
      if(!demoMode)rpc('adminBoardSync').catch(()=>showNotice('ลบรูปแล้ว · จะสำรอง Sheet เมื่อระบบพร้อม'));
    } catch (err) {
      showNotice(err.message, true);
    }
  };

  $('boardPostForm').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    const btn = $('boardPostSaveBtn');
    btn.disabled = true;
    try {
      const res = await rpc('adminPostSave', {
        id: f.elements.id.value || undefined,
        kind: f.elements.kind.value,
        status: f.elements.status.value,
        linkSku: f.elements.linkSku.value,
        mediaUrl: f.elements.mediaUrl.value.trim(),
        expiresAt: f.elements.expiresDate.value.trim(),
        pinned: f.elements.pinned.checked,
        titleTh: f.elements.titleTh.value,
        titleEn: f.elements.titleEn.value,
        bodyTh: f.elements.bodyTh.value,
        bodyEn: f.elements.bodyEn.value,
      });
      if (pendingPostFile && res.post?.id) {
        const b64 = await compressToWebpBase64(pendingPostFile, 1280);
        await rpc('adminPostUploadImage', res.post.id, b64);
      }
      const listRes = await rpc('adminPostList');
      renderPosts(listRes.posts);
      closeEditor();
      showNotice('บันทึกโพสต์เรียบร้อยแล้ว');
      if(!demoMode)rpc('adminBoardSync').catch(()=>showNotice('บันทึกโพสต์แล้ว · จะสำรอง Sheet เมื่อระบบพร้อม'));
    } catch (err) {
      showNotice(err.message, true);
    } finally {
      btn.disabled = false;
    }
  };

  $('boardPostDeleteBtn').onclick = async () => {
    const id = $('boardPostForm').elements.id.value;
    if (!id || !confirm('ต้องการลบโพสต์นี้ถาวรหรือไม่?')) return;
    try {
      await rpc('adminPostRemove', id);
      const listRes = await rpc('adminPostList');
      renderPosts(listRes.posts);
      closeEditor();
      showNotice('ลบโพสต์เรียบร้อยแล้ว');
      if(!demoMode)rpc('adminBoardSync').catch(()=>showNotice('ลบโพสต์แล้ว · จะซิงค์ Sheet เมื่อระบบพร้อม'));
    } catch (err) {
      showNotice(err.message, true);
    }
  };
}

wire();
if (demoMode) loadBoard();
