import {revisionMemo} from './revision-cache.js';
// D1-first administration. The public catalogue and admin share the active version.
import {normalizeSnapshot,syncCatalog,uploadImage,deleteImageKitFile,getImageKitUsage} from './sync-worker.js';
const json=(v,s=200)=>Response.json(v,{status:s,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const tables=['Products','Categories','Brands','Specifications','Product_Images'];
export const mapping={
 Products:['products',['Product_ID','SKU','Name_TH','Name_EN','Description_TH','Description_EN','Category_ID','Brand_ID','Price','Currency','Availability','Status','Updated_At','Video_URL'],['id','sku','name_th','name_en','description_th','description_en','category_id','brand_id','price_minor','currency','availability','status','updated_at','video_url']],
 Categories:['categories',['Category_ID','Parent_ID','Name_TH','Name_EN','Sort_Order','Status'],['id','parent_id','name_th','name_en','sort_order','status']],
 Brands:['brands',['Brand_ID','Name','Status'],['id','name','status']],
 Specifications:['specifications',['Product_ID','Attribute_ID','Label_TH','Label_EN','Value_TH','Value_EN','Numeric_Value','Unit','Sort_Order'],['product_id','attribute_id','label_th','label_en','value_th','value_en','numeric_value','unit','sort_order']],
 Product_Images:['product_images',['Image_ID','Product_ID','Object_Key','Thumbnail_Key','Alt_TH','Alt_EN','Sort_Order','Is_Cover','Storage_Provider','Provider_File_ID'],['id','product_id','object_key','thumbnail_key','alt_th','alt_en','sort_order','is_cover','storage_provider','provider_file_id']]
};
export const toSheet=(name,r)=>Object.fromEntries(mapping[name][1].map((h,i)=>[h,h==='Price'?(r.price_minor==null?'':r.price_minor/100):h==='Is_Cover'?!!r.is_cover:(r[mapping[name][2][i]]??'')]));
const id=x=>{if(typeof x!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(x))throw Error('Invalid identifier');return x};
const text=(x,max,required=false)=>{const s=String(x??'').trim();if(s.length>max||required&&!s)throw Error('Invalid or missing field');return s};
const one=(x,a)=>{if(!a.includes(x))throw Error('Invalid status');return x};
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x)))).map(n=>n.toString(16).padStart(2,'0')).join('');
async function auth(req,secret){const x=req.headers.get('Authorization')||'';if(typeof secret!=='string'||secret.length<32||!x.startsWith('Bearer ')||x.length>400)return false;const a=await digest(x.slice(7)),b=await digest(secret);let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
const query=(env,sql,...args)=>args.length?env.DB.prepare(sql).bind(...args):env.DB.prepare(sql);
const first=(env,sql,...args)=>query(env,sql,...args).first();
const all=async(env,sql,...args)=>(await query(env,sql,...args).all()).results;
async function state(env){const s=await first(env,'SELECT active_version,revision FROM catalog_state WHERE id=1');if(!s?.active_version)throw Error('Catalog not initialized');return s}
async function getStatus(env,s){s=s||await state(env);const m=await first(env,'SELECT sheet_revision,synced_at FROM catalog_mirror_state WHERE id=1');return {configured:true,revision:s.revision,sheetRevision:m?.sheet_revision??null,lastSync:m?.synced_at||'',dirty:m?.sheet_revision!==s.revision,error:''}}
async function write(env,s,stmts){try{await env.DB.batch([query(env,'INSERT INTO catalog_write_guard (ok) SELECT CASE WHEN revision=? AND active_version=? THEN 1 ELSE 0 END FROM catalog_state WHERE id=1',s.revision,s.active_version),...stmts,query(env,'UPDATE catalog_state SET revision=revision+1 WHERE id=1'),query(env,'DELETE FROM catalog_write_guard')]);}catch(e){if(String(e.message).includes('CHECK constraint failed')||String(e.message).includes('catalog_write_guard'))throw Error('ข้อมูลเปลี่ยนระหว่างบันทึก กรุณาโหลดใหม่');throw e}return s.revision+1}
async function product(env,s,pid){const r=await first(env,'SELECT * FROM products WHERE version=? AND id=?',s.active_version,id(pid));if(!r)throw Error('ไม่พบสินค้า');return r}
async function getProduct(env,s,pid){const p=await product(env,s,pid);const rows=await env.DB.batch([query(env,'SELECT * FROM specifications WHERE version=? AND product_id=? ORDER BY sort_order,attribute_id',s.active_version,pid),query(env,'SELECT * FROM product_images WHERE version=? AND product_id=? ORDER BY sort_order,id',s.active_version,pid)]);return {product:{...toSheet('Products',p),Video_URL:p.video_url||''},expected:p.content_hash,specifications:rows[0].results.map(r=>toSheet('Specifications',r)),images:rows[1].results.map(r=>toSheet('Product_Images',r))}}
function insert(env,table,version,row){const cols=Object.keys(row);return query(env,'INSERT INTO '+table+' (version,'+cols.join(',')+') VALUES ('+Array(cols.length+1).fill('?').join(',')+')',version,...cols.map(k=>row[k]))}
import {boardRpc} from './board.js';
const BOARD_OPS=new Set(['adminSiteGet','adminSiteSave','adminSiteUploadHero','adminSiteResetHero','adminPostList','adminPostSave','adminPostUploadImage','adminPostRemoveImage','adminPostRemove','adminShopInfoGet','adminShopInfoSave']);
const ADMIN_EMAIL_RE=/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
async function ensureAdminEmails(env){await query(env,'CREATE TABLE IF NOT EXISTS admin_emails (email TEXT PRIMARY KEY, added_by TEXT NOT NULL DEFAULT \'\', created_at TEXT NOT NULL)').run()}
export async function rpc(method,args,env){
 if(BOARD_OPS.has(method))return boardRpc(method,args,env);
 if(method==='adminEmailsList'){
  await ensureAdminEmails(env);
  const rows=await all(env,'SELECT email,added_by,created_at FROM admin_emails ORDER BY created_at ASC,email ASC');
  return {emails:rows.map(r=>({email:r.email,addedBy:r.added_by||'',createdAt:r.created_at||''}))};
 }
 if(method==='adminEmailAdd'){
  await ensureAdminEmails(env);
  const email=text(args[0],200,true).toLowerCase();
  if(!ADMIN_EMAIL_RE.test(email))throw Error('รูปแบบอีเมลไม่ถูกต้อง');
  const addedBy=text(args[1],200,false).toLowerCase();
  const now=new Date().toISOString();
  await query(env,'INSERT OR IGNORE INTO admin_emails (email,added_by,created_at) VALUES (?,?,?)',email,addedBy,now).run();
  const rows=await all(env,'SELECT email,added_by,created_at FROM admin_emails ORDER BY created_at ASC,email ASC');
  return {emails:rows.map(r=>({email:r.email,addedBy:r.added_by||'',createdAt:r.created_at||''}))};
 }
 if(method==='adminEmailRemove'){
  await ensureAdminEmails(env);
  const email=text(args[0],200,true).toLowerCase();
  await query(env,'DELETE FROM admin_emails WHERE email=?',email).run();
  const rows=await all(env,'SELECT email,added_by,created_at FROM admin_emails ORDER BY created_at ASC,email ASC');
  return {emails:rows.map(r=>({email:r.email,addedBy:r.added_by||'',createdAt:r.created_at||''}))};
 }
 const s=await state(env),v=s.active_version,[a,b,c]=args;
 if(method==='adminStatus')return getStatus(env,s);
 if(method==='adminList'){
  const q=text(a,100),page=Math.max(1,Math.min(100000,Math.floor(Number(b)||1))),p='%'+q.replace(/[\\%_]/g,x=>'\\'+x)+'%';
  const f=c&&typeof c==='object'&&!Array.isArray(c)?c:{};
  const brandId=f.brandId?id(f.brandId):'',avail=f.availability?one(f.availability,['in_stock','out_of_stock','preorder','unknown']):'',st=f.status?one(f.status,['draft','published','hidden']):'';
  const baseConds=['p.version=?'],baseArgs=[v];
  if(q){baseConds.push("(p.sku LIKE ? ESCAPE '\\' OR p.name_th LIKE ? ESCAPE '\\' OR p.name_en LIKE ? ESCAPE '\\' OR p.id LIKE ? ESCAPE '\\' OR coalesce(b.name,'') LIKE ? ESCAPE '\\')");baseArgs.push(p,p,p,p,p)}
  if(brandId){baseConds.push('p.brand_id=?');baseArgs.push(brandId)}
  if(avail){baseConds.push('p.availability=?');baseArgs.push(avail)}
  const baseFrom=' FROM products p LEFT JOIN brands b ON b.version=p.version AND b.id=p.brand_id ';
  const baseWhere=' WHERE '+baseConds.join(' AND ');
  const listConds=[...baseConds],listArgs=[...baseArgs];
  if(st){listConds.push('p.status=?');listArgs.push(st)}
  const listWhere=' WHERE '+listConds.join(' AND ');
  const coverSql="(SELECT object_key FROM product_images i WHERE i.version=p.version AND i.product_id=p.id ORDER BY i.is_cover DESC,i.sort_order,i.id LIMIT 1) AS cover_key";
  const [counts,rows,metadata]=await Promise.all([
   revisionMemo(env,s,'admin-count',[q,brandId,avail],async()=>{
    const cnt=await first(env,"SELECT count(*) AS all_n,coalesce(sum(CASE WHEN p.status='published' THEN 1 ELSE 0 END),0) AS pub_n,coalesce(sum(CASE WHEN p.status='draft' THEN 1 ELSE 0 END),0) AS draft_n,coalesce(sum(CASE WHEN p.status='hidden' THEN 1 ELSE 0 END),0) AS hidden_n"+baseFrom+baseWhere,...baseArgs);
    return {all:cnt?.all_n||0,published:cnt?.pub_n||0,draft:cnt?.draft_n||0,hidden:cnt?.hidden_n||0};
   }),
   all(env,'SELECT p.*,'+coverSql+baseFrom+listWhere+' ORDER BY p.updated_at DESC,p.id LIMIT 25 OFFSET ?',...listArgs,(page-1)*25),
   revisionMemo(env,s,'admin-metadata',[],async()=>{
    const z=await env.DB.batch([
     query(env,'SELECT * FROM categories WHERE version=? ORDER BY sort_order,id',v),
     query(env,'SELECT * FROM brands WHERE version=? ORDER BY name,id',v),
     query(env,'SELECT category_id,brand_id,count(*) AS n FROM products WHERE version=? GROUP BY category_id,brand_id',v)
    ]);
    const categoryCounts=Object.create(null),brandCounts=Object.create(null);
    for(const r of z[2].results){categoryCounts[r.category_id]=(categoryCounts[r.category_id]||0)+r.n;if(r.brand_id!=null)brandCounts[r.brand_id]=(brandCounts[r.brand_id]||0)+r.n}
    return {categories:z[0].results.map(r=>toSheet('Categories',r)),brands:z[1].results.map(r=>toSheet('Brands',r)),categoryCounts,brandCounts};
   })
  ]);
  return {
   total:counts[st||'all'],counts,
   products:rows.map(r=>({...toSheet('Products',r),Cover_Key:r.cover_key||''})),
   ...metadata,
   status:await getStatus(env,s)
  }
 }
 if(method==='adminGetProduct')return getProduct(env,s,a);
 if(method==='adminSaveProduct'){
  const o=a;if(!o||typeof o!=='object'||Array.isArray(o))throw Error('Invalid product');
  let previous=[];const old=o.Product_ID?await product(env,s,o.Product_ID):null;if(old){
    previous=await all(env,'SELECT * FROM specifications WHERE version=? AND product_id=? ORDER BY sort_order,attribute_id',v,old.id);
    const live=toSheet('Products',old);
    if(old.content_hash!==o.expected){
      if(!o.base||o.base.Product_ID!==old.id)throw Error('กรุณาโหลดข้อมูลล่าสุด');
      for(const field of ['SKU','Price','Name_TH','Name_EN','Category_ID','Brand_ID','Availability','Status','Description_TH','Description_EN']){
        if(String(o[field])===String(o.base[field]))o[field]=live[field];
        else if(String(live[field])!==String(o.base[field])&&String(o[field])!==String(live[field]))throw Error('ข้อมูลเปลี่ยน '+field+' กรุณาโหลดใหม่')
      }
      if(!o.baseSpecs)throw Error('ตรวจสอบสเปกอีกครั้ง')
    }
    if(o.baseSpecs){
     const map=rows=>new Map(rows.map(x=>[x.Attribute_ID,x])),base=map(o.baseSpecs),now=map(previous.map(x=>toSheet('Specifications',x))),edited=map(o.specifications);
     const keys=['Label_TH','Label_EN','Value_TH','Value_EN'],same=(a,b)=>keys.every(k=>a[k]===b[k]);
     for(const [k,x] of base){const y=now.get(k),z=edited.get(k);
      if(!z&&y&&!same(x,y)||!y&&z&&!same(x,z))throw Error('สเปกถูกแก้ไขระหว่างลบ');
      if(!y){o.specifications=o.specifications.filter(t=>t.Attribute_ID!==k);continue}
      if(z)for(const f of keys){if(z[f]===x[f])z[f]=y[f];else if(y[f]!==x[f]&&z[f]!==y[f])throw Error('สเปกเปลี่ยน '+f)}
     }
     for(const [k,x] of now)if(!base.has(k))o.specifications.push(x)
    }
  }
  const pid=old?.id||crypto.randomUUID(),sku=text(o.SKU,100,true),price=o.Price===''||o.Price==null?null:Number(o.Price);
  if(price!==null&&(!Number.isFinite(price)||price<0||price>100000000))throw Error('ราคาไม่ถูกต้อง');
  const cat=id(o.Category_ID),brand=o.Brand_ID?id(o.Brand_ID):null;
  const match=await env.DB.batch([query(env,'SELECT id FROM categories WHERE version=? AND id=?',v,cat),query(env,'SELECT id FROM brands WHERE version=? AND id=?',v,brand),query(env,'SELECT id FROM products WHERE version=? AND lower(sku)=lower(?) AND id<>?',v,sku,pid)]);
  if(!match[0].results.length||brand&&!match[1].results.length)throw Error('ไม่พบหมวดหมู่หรือแบรนด์');if(match[2].results.length)throw Error('SKU ซ้ำ');
  const rawVideo=text(o.Video_URL??old?.video_url??'',500);
  if(rawVideo){try{const u=new URL(rawVideo);if(u.protocol!=='https:'&&u.protocol!=='http:')throw Error()}catch{throw Error('ลิงก์วิดีโอไม่ถูกต้อง (ต้องขึ้นต้นด้วย https:// หรือ http://)')}}
  const p={id:pid,sku,name_th:text(o.Name_TH,300,true),name_en:text(o.Name_EN,300,true),description_th:text(o.Description_TH,10000),description_en:text(o.Description_EN,10000),category_id:cat,brand_id:brand,price_minor:price===null?null:Math.round(price*100),currency:'THB',availability:one(o.Availability,['in_stock','out_of_stock','preorder','unknown']),status:one(o.Status,['draft','published','hidden']),updated_at:new Date().toISOString()};if(rawVideo)p.video_url=rawVideo;p.content_hash=await digest(JSON.stringify(p));p.video_url=rawVideo;
  const f=Object.keys(p),stm=[query(env,'INSERT INTO products (version,'+f.join(',')+') VALUES ('+Array(f.length+1).fill('?').join(',')+') ON CONFLICT(version,id) DO UPDATE SET '+f.filter(k=>k!=='id').map(k=>k+'=excluded.'+k).join(','),v,...f.map(k=>p[k]))];
  if(Array.isArray(o.specifications)){if(o.specifications.length>50)throw Error('จำกัด 50 คุณสมบัติ');const seen=new Set();stm.push(query(env,'DELETE FROM specifications WHERE version=? AND product_id=?',v,pid));for(const [i,x] of o.specifications.entries()){const aid=x.Attribute_ID?id(x.Attribute_ID):crypto.randomUUID();if(seen.has(aid))throw Error('Duplicate specification');seen.add(aid);stm.push(insert(env,'specifications',v,{product_id:pid,attribute_id:aid,label_th:text(x.Label_TH,150,true),label_en:text(x.Label_EN,150,true),value_th:text(x.Value_TH,500),value_en:text(x.Value_EN,500),numeric_value:previous.find(y=>y.attribute_id===aid&&y.value_th===x.Value_TH&&y.value_en===x.Value_EN)?.numeric_value??null,unit:text(x.Unit??previous.find(y=>y.attribute_id===aid)?.unit,50),sort_order:i}))}}
  const revision=await write(env,s,stm);return {ok:true,id:pid,revision,detail:await getProduct(env,s,pid)}
 }
 if(method==='adminImageKitUsage'){
  const usage=await getImageKitUsage(env);
  let counts={imagekitProductImages:null,externalProductImages:null,boardImages:null,heroImages:null};
  try{
   const c=await env.DB.batch([
    query(env,"SELECT count(*) AS n FROM product_images WHERE version=? AND storage_provider='imagekit'",v),
    query(env,"SELECT count(*) AS n FROM product_images WHERE version=? AND storage_provider='external'",v),
    query(env,"SELECT count(*) AS n FROM board_posts WHERE image_file_id<>''"),
    query(env,"SELECT count(*) AS n FROM site_settings WHERE id=1 AND hero_image_file_id<>''")
   ]);
   counts={imagekitProductImages:c[0].results?.[0]?.n||0,externalProductImages:c[1].results?.[0]?.n||0,boardImages:c[2].results?.[0]?.n||0,heroImages:c[3].results?.[0]?.n||0};
  }catch{}
  return {...usage,...counts};
 }
 if(method==='adminRemoveProduct'){
  const p=await product(env,s,a);if(a!==c||p.content_hash!==b)throw Error('ข้อมูลเปลี่ยนแล้ว หรือยังไม่ได้ยืนยัน');
  const imgs=await all(env,'SELECT provider_file_id,storage_provider FROM product_images WHERE version=? AND product_id=?',v,a);
  const revision=await write(env,s,[query(env,'DELETE FROM products WHERE version=? AND id=?',v,a)]);
  let deletedFiles=0;
  for(const img of imgs){if(img.storage_provider==='imagekit'&&img.provider_file_id){const res=await deleteImageKitFile(img.provider_file_id,env);if(res.deleted)deletedFiles++}}
  return {ok:true,revision,deletedFiles};
 }
 if(method==='adminCreateCategory'){
  const nameTh=text(a,200,true).normalize('NFKC'),nameEn=text(b,200,true).normalize('NFKC');
  const rawParent=c==null||c===''?'':id(c);
  if(rawParent&&rawParent!=='accessories')throw Error('อนุญาตให้เพิ่มหมวดย่อยได้เฉพาะภายใต้หมวดอะไหล่และอุปกรณ์เสริมเท่านั้น');
  if(rawParent){const parentRow=await first(env,'SELECT id FROM categories WHERE version=? AND id=?',v,rawParent);if(!parentRow)throw Error('ไม่พบหมวดหมู่หลักอะไหล่และอุปกรณ์เสริม')}
  if(await first(env,'SELECT id FROM categories WHERE version=? AND (lower(name_th)=lower(?) OR lower(name_en)=lower(?))',v,nameTh,nameEn))throw Error('หมวดหมู่ซ้ำ');
  const nextSort=rawParent?((await first(env,"SELECT coalesce(max(sort_order),130) n FROM categories WHERE version=? AND (id='accessories' OR parent_id='accessories')",v)).n+1):((await first(env,'SELECT coalesce(max(sort_order),0) n FROM categories WHERE version=?',v)).n+10);
  const r={id:crypto.randomUUID(),parent_id:rawParent||null,name_th:nameTh,name_en:nameEn,sort_order:nextSort,status:'published'};
  await write(env,s,[insert(env,'categories',v,r)]);
  return toSheet('Categories',r);
 }
 if(method==='adminCreateBrand'){const name=text(a,200,true).normalize('NFKC');if(await first(env,'SELECT id FROM brands WHERE version=? AND lower(name)=lower(?)',v,name))throw Error('แบรนด์ซ้ำ');const r={id:crypto.randomUUID(),name,status:'published'};await write(env,s,[insert(env,'brands',v,r)]);return toSheet('Brands',r)}
 if(method==='adminExternalImagesList'){
  const limit=Math.max(1,Math.min(100,Math.floor(Number(a)||50)));
  const z=await env.DB.batch([
   query(env,"SELECT count(*) AS n FROM product_images WHERE version=? AND storage_provider='external'",v),
   query(env,"SELECT i.id,i.product_id,i.object_key,p.sku FROM product_images i JOIN products p ON p.version=i.version AND p.id=i.product_id WHERE i.version=? AND i.storage_provider='external' ORDER BY p.sku,i.id LIMIT ?",v,limit)
  ]);
  return {remaining:z[0].results?.[0]?.n||0,items:(z[1].results||[]).map(r=>({id:r.id,productId:r.product_id,sku:r.sku,url:encodeURI(decodeURI(String(r.object_key||'')))}))};
 }
 if(method==='adminFetchExternalImage'){
  const imgId=id(a);
  const found=await first(env,"SELECT id,object_key FROM product_images WHERE version=? AND id=? AND storage_provider='external'",v,imgId);
  if(!found)throw Error('ไม่พบรูปภายนอกนี้');
  const raw=String(found.object_key||'').trim();
  if(!/^https:\/\/www\.minircflying\.com\/images\//i.test(raw))throw Error('ไม่อนุญาตโดเมนนี้');
  const safeUrl=encodeURI(decodeURI(raw));
  const r=await fetch(safeUrl,{headers:{'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36','Referer':'https://www.minircflying.com/'}});
  if(!r.ok)throw Error('โหลดรูปจากเว็บเดิมไม่สำเร็จ ('+r.status+')');
  const buf=new Uint8Array(await r.arrayBuffer());
  if(!buf.length||buf.length>2500000)throw Error('ขนาดไฟล์ไม่ถูกต้อง');
  let bin='';
  for(let i=0;i<buf.length;i+=8192)bin+=String.fromCharCode(...buf.subarray(i,i+8192));
  return {ok:true,contentType:r.headers.get('Content-Type')||'image/jpeg',base64:btoa(bin)};
 }
 if(method==='adminReplaceExternalImage'){
  const imgId=id(a),pid=id(b),b64=c;
  const found=await first(env,"SELECT id,product_id FROM product_images WHERE version=? AND id=? AND product_id=? AND storage_provider='external'",v,imgId,pid);
  if(!found)throw Error('ไม่พบรูปภายนอกนี้ หรือย้ายไปแล้ว');
  const item=await uploadImage({productId:pid,base64:b64},env);
  const revision=await write(env,s,[query(env,"UPDATE product_images SET object_key=?,storage_provider='imagekit',provider_file_id=? WHERE version=? AND id=? AND product_id=?",item.path,item.fileId,v,imgId,pid)]);
  return {ok:true,id:imgId,path:item.path,size:item.size,url:item.url,revision};
 }
 if(['adminUploadImage','adminSetCover','adminRemoveImage'].includes(method)){
  await product(env,s,a);const images=await all(env,'SELECT * FROM product_images WHERE version=? AND product_id=? ORDER BY sort_order,id',v,a);
  if(method==='adminUploadImage'){if(images.length>=20)throw Error('สูงสุด 20 รูปต่อสินค้า');const item=await uploadImage({productId:a,base64:b},env);const r={id:crypto.randomUUID(),product_id:a,object_key:item.path,thumbnail_key:null,alt_th:'',alt_en:'',sort_order:images.length?Math.max(...images.map(x=>x.sort_order))+1:0,is_cover:images.length?0:1,storage_provider:'imagekit',provider_file_id:item.fileId};await write(env,s,[insert(env,'product_images',v,r)]);return {...toSheet('Product_Images',r),size:item.size,url:item.url}}
  const found=images.find(x=>x.id===id(b));if(!found)throw Error('ไม่พบรูป');
  const stm=method==='adminSetCover'?[query(env,'UPDATE product_images SET is_cover=0 WHERE version=? AND product_id=?',v,a),query(env,'UPDATE product_images SET is_cover=1 WHERE version=? AND product_id=? AND id=?',v,a,b)]:[query(env,'DELETE FROM product_images WHERE version=? AND product_id=? AND id=?',v,a,b)];
  if(method==='adminRemoveImage'&&found.is_cover){const next=images.find(x=>x.id!==b);if(next)stm.push(query(env,'UPDATE product_images SET is_cover=1 WHERE version=? AND id=?',v,next.id))}
  const revision=await write(env,s,stm);
  let deletedFromStorage=false;
  if(method==='adminRemoveImage'&&found.storage_provider==='imagekit'&&found.provider_file_id){
   const d=await deleteImageKitFile(found.provider_file_id,env);deletedFromStorage=d.deleted;
  }
  return {ok:true,revision,retainedInStorage:method==='adminRemoveImage'?!deletedFromStorage:true,deletedFromStorage}
 }
 throw Error('Invalid operation')
}
export async function snapshot(env){const s=await state(env);const batch=await env.DB.batch([query(env,'SELECT revision,active_version FROM catalog_state WHERE id=1'),...tables.map(n=>query(env,'SELECT * FROM '+mapping[n][0]+' WHERE version=(SELECT active_version FROM catalog_state WHERE id=1) ORDER BY '+(n==='Specifications'?'product_id,attribute_id':'id')))]);return {revision:batch[0].results[0].revision,tables:Object.fromEntries(tables.map((n,i)=>[n,batch[i+1].results.map(r=>toSheet(n,r))])),status:await getStatus(env,s)}}
export async function routeD1(req,env,mirror,onChange){
 const path=new URL(req.url).pathname,admin=path==='/api/admin-d1/rpc';
 if(env.CATALOG_AUTHORITY!=='d1')return json({error:'D1-first is not enabled'},503);
 if(admin){
   const token=(req.headers.get('Authorization')||'').replace(/^Bearer /,'');
   if(token.length!==64)return json({error:'Unauthorized'},401);
   const record=await first(env,'SELECT digest FROM admin_provision WHERE id=1');
   if(!record)return json({error:'Provision required'},428);
   if(record.digest!==await digest(token))return json({error:'Unauthorized'},401)
 }else if(!await auth(req,env.SYNC_TOKEN))return json({error:'Unauthorized'},401);
 try{
  if(!admin&&path==='/api/internal/mirror/keys'&&req.method==='GET'){
   const rows=await all(env,"SELECT DISTINCT tab,coalesce(json_extract(latest,'$.id'),json_extract(prior,'$.id'),json_extract(latest,'$.product_id'),json_extract(prior,'$.product_id')) AS id FROM mirror_events");
   return json({ok:true,keys:rows})
  }
  if(!admin&&path==='/api/internal/mirror/snapshot'&&req.method==='GET'){
   const snap=await snapshot(env);
   return json({ok:true,revision:snap.revision,tables:snap.tables})
  }
  if(req.method!=='POST')return json({error:'Method not allowed'},405);
  const max=admin?620000:4000000;if(Number(req.headers.get('Content-Length')||0)>max)return json({error:'Request too large'},413);const raw=await req.text();if(raw.length>max)return json({error:'Request too large'},413);const b=JSON.parse(raw);
  if(admin){if(!Array.isArray(b.args)||b.args.length>4)return json({error:'Invalid operation'},400);if(b.method==='adminRebuildSnapshot'&&onChange)return json({ok:true,result:await onChange(b.method)});const result=await rpc(b.method,b.args,env);if(onChange&&!b.method.startsWith('adminEmail'))await onChange(b.method);return json({ok:true,result})}

  if(path==='/api/internal/mirror/provision'){
   if(!/^[a-f0-9]{64}$/.test(b.digest))throw Error('Invalid digest');
   await env.DB.batch([query(env,'INSERT OR IGNORE INTO admin_provision(id,digest) VALUES(1,?)',b.digest)]);
   return json({ok:true})
  }
  if(path==='/api/internal/mirror/lww-import'){
   const cur=await snapshot(env);
   await normalizeSnapshot({schema:1,tables:b.tables});
   const incomingCount=(b.tables?.Products||[]).length;
   const currentCount=(cur.tables?.Products||[]).length;
   if(currentCount>0&&incomingCount===0&&!b.allowShrink)throw Error('Safety guard: refusing empty Products overwrite from Sheet');
   if(currentCount>=20&&incomingCount<Math.floor(currentCount*0.5)&&!b.allowShrink)throw Error('Safety guard: Sheet has <50% of current D1 products ('+incomingCount+' vs '+currentCount+')');
   const res=await syncCatalog({schema:1,tables:b.tables,expectedRevision:cur.revision,allowEmpty:!!b.allowShrink,allowBulkDelete:!!b.allowShrink},env);
   const nextRev=res.revision;
   await env.DB.batch([
    query(env,'UPDATE catalog_mirror_state SET sheet_revision=?,synced_at=? WHERE id=1',nextRev,new Date().toISOString()),
    query(env,'DELETE FROM mirror_events WHERE rev<=?',nextRev)
   ]);
   if(onChange)await onChange('lww-import');
   return json({ok:true,revision:nextRev,added:res.added||0,updated:res.updated||0,removed:res.removed||0});
  }
  return json(await mirror(path,b,env));
 }catch(e){
  const msg=String(e.message||'Operation failed').slice(0,250);
  const isD1Infra=/exceeded d1|daily row read|daily row write|D1_ERROR|quota|7500/i.test(msg);
  return json({error:msg},isD1Infra?503:400);
 }
}
