import {syncBoardPosts} from './board-sync.js';
// Only the owner-controlled Apps Script can write a projection or upload an image.
const res=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const statuses=['draft','published','hidden'],availability=['in_stock','out_of_stock','preorder','unknown'];
const str=(x,max=500)=>{const s=String(x??'').trim();if(s.length>max)throw new Error('Field exceeds maximum length');return s};
const id=(x)=>{const s=str(x,100);if(!/^[a-zA-Z0-9_-]{1,100}$/.test(s))throw new Error('Invalid stable identifier');return s};
const nonempty=(v,max)=>{const s=str(v,max);if(!s)throw new Error('Required field is missing');return s};
const one=(x,options)=>{const s=str(x,50);if(!options.includes(s))throw new Error('Invalid status or availability');return s};
const num=(x,nullable=false)=>{if(x===''||x===null||x===undefined){if(nullable)return null;return 0}const n=Number(x);if(!Number.isFinite(n))throw new Error('Invalid numeric value');return n};
const flag=x=>x===true||x===1||String(x).toLowerCase()==='true'||String(x)==='1'?1:0;
const unique=(rows,key,label)=>{const set=new Set();for(const r of rows){const k=key(r);if(set.has(k))throw new Error('Duplicate '+label+': '+k);set.add(k)}return set};
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))).map(n=>n.toString(16).padStart(2,'0')).join('');
const specs={
 categories:{fields:['id','parent_id','name_th','name_en','sort_order','status'],key:['id']},
 brands:{fields:['id','name','status'],key:['id']},
 products:{fields:['id','sku','name_th','name_en','description_th','description_en','category_id','brand_id','price_minor','currency','availability','status','updated_at','video_url','content_hash'],key:['id']},
 specifications:{fields:['product_id','attribute_id','label_th','label_en','value_th','value_en','numeric_value','unit','sort_order'],key:['product_id','attribute_id']},
 product_images:{fields:['id','product_id','object_key','thumbnail_key','alt_th','alt_en','sort_order','is_cover','storage_provider','provider_file_id'],key:['id']}
};
export async function normalizeSnapshot(payload){
 if(!payload||payload.schema!==1||!payload.tables||typeof payload.tables!=='object')throw new Error('Invalid snapshot schema');
 const t=payload.tables;
 for(const n of ['Products','Categories','Brands','Specifications','Product_Images'])if(!Array.isArray(t[n])||t[n].length>20000)throw new Error('Missing or oversized table '+n);
 const categories=t.Categories.map(r=>({id:id(r.Category_ID),parent_id:r.Parent_ID?id(r.Parent_ID):null,name_th:nonempty(r.Name_TH,200),name_en:nonempty(r.Name_EN,200),sort_order:num(r.Sort_Order),status:one(r.Status,['published','hidden'])}));
 const brands=t.Brands.map(r=>({id:id(r.Brand_ID),name:nonempty(r.Name,200),status:one(r.Status,['published','hidden'])}));
 const categoryIds=unique(categories,r=>r.id,'category ID'),brandIds=unique(brands,r=>r.id,'brand ID');
 for(const c of categories)if(c.parent_id&&(!categoryIds.has(c.parent_id)||c.id===c.parent_id))throw new Error('Invalid category parent');
 const products=await Promise.all(t.Products.map(async r=>{const price=num(r.Price,true);if(price!==null&&(price<0||price>100000000))throw new Error('Invalid price');const out={id:id(r.Product_ID),sku:nonempty(r.SKU,100),name_th:nonempty(r.Name_TH,300),name_en:nonempty(r.Name_EN,300),description_th:str(r.Description_TH,10000),description_en:str(r.Description_EN,10000),category_id:id(r.Category_ID),brand_id:r.Brand_ID?id(r.Brand_ID):null,price_minor:price===null?null:Math.round(price*100),currency:one(r.Currency||'THB',['THB']),availability:one(r.Availability,availability),status:one(r.Status,statuses),updated_at:str(r.Updated_At,100)||'1970-01-01T00:00:00Z',video_url:str(r.Video_URL,500)};if(!categoryIds.has(out.category_id)||out.brand_id&&!brandIds.has(out.brand_id))throw new Error('Unknown category or brand: '+out.sku);return {...out,content_hash:await hash(JSON.stringify(out.video_url?out:Object.fromEntries(Object.entries(out).filter(([k])=>k!=='video_url'))))}}));
 const productIds=unique(products,r=>r.id,'product ID');unique(products,r=>r.sku.toLowerCase(),'SKU');
 const specifications=t.Specifications.map(r=>({product_id:id(r.Product_ID),attribute_id:id(r.Attribute_ID),label_th:nonempty(r.Label_TH,150),label_en:nonempty(r.Label_EN,150),value_th:str(r.Value_TH,500),value_en:str(r.Value_EN,500),numeric_value:num(r.Numeric_Value,true),unit:str(r.Unit,50),sort_order:num(r.Sort_Order)}));
 unique(specifications,r=>r.product_id+'|'+r.attribute_id,'specification');
 const product_images=t.Product_Images.map(r=>{const p=id(r.Product_ID),path=nonempty(r.Object_Key,500),provider=one(r.Storage_Provider||'imagekit',['imagekit']);if(!path.startsWith('/minirc/products/'+p+'/')||path.includes('..')||!/^\/minirc\/products\/[A-Za-z0-9_-]+\/[A-Za-z0-9_.-]+\.webp$/i.test(path))throw new Error('Invalid image path');return {id:id(r.Image_ID),product_id:p,object_key:path,thumbnail_key:str(r.Thumbnail_Key,500)||null,alt_th:str(r.Alt_TH,300),alt_en:str(r.Alt_EN,300),sort_order:num(r.Sort_Order),is_cover:flag(r.Is_Cover),storage_provider:provider,provider_file_id:nonempty(r.Provider_File_ID,200)}});
 unique(product_images,r=>r.id,'image ID');unique(product_images.filter(r=>r.is_cover),r=>r.product_id,'cover image');
 for(const r of [...specifications,...product_images])if(!productIds.has(r.product_id))throw new Error('Orphan product: '+r.product_id);
 return {categories,brands,products,specifications,product_images}
}
const k=(r,keys)=>JSON.stringify(keys.map(x=>r[x]));
const same=(a,b,fields)=>fields.every(x=>(a[x]??null)===(b[x]??null));
export async function syncCatalog(payload,env) {
 const incoming=await normalizeSnapshot(payload);
 const state=await env.DB.prepare('SELECT active_version,revision FROM catalog_state WHERE id=1').first();
 if(!state)throw new Error('Catalog state is missing');
 if(payload.expectedRevision!==undefined&&state.revision!==payload.expectedRevision)throw Error('D1 revision changed');
 const v=state.active_version||'live-v1';
 const names=Object.keys(specs);
 const existing=state.active_version?await env.DB.batch(names.map(n=>env.DB.prepare('SELECT '+specs[n].fields.join(',')+' FROM '+n+' WHERE version=?').bind(v))):names.map(()=>({results:[]}));
 const diffs={};let added=0,updated=0,removed=0,changeCount=0;
 for(let i=0;i<names.length;i++){const n=names[i],s=specs[n],oldRows=existing[i].results||[],old=new Map(oldRows.map(r=>[k(r,s.key),r])),next=new Map(incoming[n].map(r=>[k(r,s.key),r]));const deletes=oldRows.filter(r=>!next.has(k(r,s.key))),upserts=incoming[n].filter(r=>{const prev=old.get(k(r,s.key));return !prev||!same(prev,r,s.fields)});diffs[n]={deletes,upserts};changeCount+=deletes.length+upserts.length;if(n==='products'){added=upserts.filter(r=>!old.has(k(r,s.key))).length;updated=upserts.length-added;removed=deletes.length}}
 if(state.active_version&&existing[2].results.length>0&&incoming.products.length===0&&!payload.allowEmpty)throw new Error('Empty snapshot blocked; confirm explicit empty catalog');
 if(removed>10&&removed>existing[2].results.length/2&&!payload.allowBulkDelete)throw new Error('Large deletion blocked; use confirmed manual synchronization');
 if(!changeCount&&state.active_version)return {ok:true,revision:state.revision,added:0,updated:0,removed:0,changedRows:0};
 if(changeCount>350)throw new Error('Change set exceeds safe atomic batch size (350); use a staged bulk import workflow');
 const stmts=[];
 if(payload.expectedRevision!==undefined)stmts.push(env.DB.prepare("INSERT INTO catalog_write_guard(ok) SELECT CASE WHEN revision=? THEN 1 ELSE 0 END FROM catalog_state WHERE id=1").bind(payload.expectedRevision),env.DB.prepare("DELETE FROM catalog_write_guard"));
 if(!state.active_version)stmts.push(env.DB.prepare("INSERT OR IGNORE INTO catalog_versions(version,created_at,state) VALUES(?,?,'published')").bind(v,new Date().toISOString()));
 const del=(n,r)=>env.DB.prepare('DELETE FROM '+n+' WHERE version=? AND '+specs[n].key.map(f=>f+'=?').join(' AND ')).bind(v,...specs[n].key.map(f=>r[f]));
 const up=(n,r)=>{const s=specs[n],f=s.fields;return env.DB.prepare('INSERT INTO '+n+' (version,'+f.join(',')+') VALUES('+['version',...f].map(()=>'?').join(',')+') ON CONFLICT(version,'+s.key.join(',')+') DO UPDATE SET '+f.filter(x=>!s.key.includes(x)).map(x=>x+'=excluded.'+x).join(',')).bind(v,...f.map(x=>r[x]??null))};
 // Clear changed cover flags before upserting other covers, and remove children before parents.
 for(const r of diffs.product_images.upserts){if(r.is_cover)stmts.push(env.DB.prepare('UPDATE product_images SET is_cover=0 WHERE version=? AND product_id=? AND is_cover=1 AND id<>?').bind(v,r.product_id,r.id))}
 for(const n of ['specifications','product_images','products'])for(const r of diffs[n].deletes)stmts.push(del(n,r));
 for(const n of ['categories','brands','products','specifications','product_images'])for(const r of diffs[n].upserts)stmts.push(up(n,r));
 for(const n of ['categories','brands'])for(const r of diffs[n].deletes)stmts.push(del(n,r));
 stmts.push(env.DB.prepare('UPDATE catalog_state SET active_version=?,revision=revision+1 WHERE id=1').bind(v));
 await env.DB.batch(stmts);
 return {ok:true,revision:Number(state.revision)+1,added,updated,removed,changedRows:changeCount};
}
async function authorized(request,env){
 const expected=env.SYNC_TOKEN;
 const value=request.headers.get('Authorization')||'';
 if(typeof expected!=='string'||expected.length<32||!value.startsWith('Bearer ')||value.length>400)return false;
 const a=await hash(value.slice(7)),b=await hash(expected);let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;
}
export async function uploadWebpToFolder(folder,base64,env,fetcher=fetch){
 if(!env.IMAGEKIT_PRIVATE_KEY)throw new Error('ImageKit is not configured');
 if(!base64||typeof base64!=='string'||base64.length>550000||!/^[A-Za-z0-9+/]+={0,2}$/.test(base64))throw new Error('Invalid or oversized image');
 const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
 if(bytes.length<20||bytes.length>400000||String.fromCharCode(...bytes.slice(0,4))!=='RIFF'||String.fromCharCode(...bytes.slice(8,12))!=='WEBP')throw new Error('Only compressed WebP up to 400 KB is accepted');
 const name=crypto.randomUUID()+'.webp';
 const form=new FormData();form.append('file',new Blob([bytes],{type:'image/webp'}),name);form.append('fileName',name);form.append('folder',folder);form.append('useUniqueFileName','false');
 const result=await fetcher('https://upload.imagekit.io/api/v1/files/upload',{method:'POST',headers:{Authorization:'Basic '+btoa(env.IMAGEKIT_PRIVATE_KEY+':')},body:form});if(!result.ok)throw new Error('ImageKit upload failed ('+result.status+')');
 const item=await result.json();if(!item.fileId||typeof item.filePath!=='string'||!item.filePath.startsWith(folder+'/')||!item.filePath.endsWith('.webp'))throw new Error('Unexpected ImageKit upload response');
 return {fileId:item.fileId,path:item.filePath,size:bytes.length,url:env.IMAGEKIT_URL_ENDPOINT+item.filePath};
}
export async function uploadImage(payload,env,fetcher=fetch){
 const product=id(payload.productId);
 return uploadWebpToFolder('/minirc/products/'+product,payload.base64,env,fetcher);
}
export async function deleteImageKitFile(fileId,env,fetcher=fetch){
 if(!env.IMAGEKIT_PRIVATE_KEY||!fileId||fileId==='external'||typeof fileId!=='string'||fileId.length>200)return {deleted:false,skipped:true};
 try{
  const r=await fetcher('https://api.imagekit.io/v1/files/'+encodeURIComponent(fileId),{
   method:'DELETE',
   headers:{Authorization:'Basic '+btoa(env.IMAGEKIT_PRIVATE_KEY+':')}
  });
  return {deleted:r.ok||r.status===404,status:r.status};
 }catch{return {deleted:false,status:0}}
}
export async function getImageKitUsage(env,fetcher=fetch){
 if(!env.IMAGEKIT_PRIVATE_KEY)throw new Error('ImageKit is not configured');
 const auth={Authorization:'Basic '+btoa(env.IMAGEKIT_PRIVATE_KEY+':')};
 const now=new Date();
 const endDate=now.toISOString().slice(0,10);
 const startDate=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1)).toISOString().slice(0,10);
 const r=await fetcher(`https://api.imagekit.io/v1/accounts/usage?startDate=${startDate}&endDate=${endDate}`,{method:'GET',headers:auth});
 if(!r.ok)throw new Error('ImageKit usage API error ('+r.status+')');
 const d=await r.json();
 let storageBytes=Number(d.mediaLibraryStorageBytes||0);
 // On the 1st of the month (when startDate===endDate), ImageKit may return 0 before today's UTC bucket finalizes.
 // Fall back to the past 7 days so current Media Library storage stays accurate.
 if(storageBytes===0){
  const weekAgo=new Date(now.getTime()-7*86400000).toISOString().slice(0,10);
  const r2=await fetcher(`https://api.imagekit.io/v1/accounts/usage?startDate=${weekAgo}&endDate=${endDate}`,{method:'GET',headers:auth});
  if(r2.ok){const d2=await r2.json();storageBytes=Number(d2.mediaLibraryStorageBytes||0)}
 }
 const bandwidthBytes=Number(d.bandwidthBytes||0);
 const storageLimitBytes=3*1024*1024*1024; // 3 GB Free Forever
 const bandwidthLimitBytes=20*1024*1024*1024; // 20 GB / month Free Forever
 return {
  startDate,
  endDate,
  storageBytes,
  storageLimitBytes,
  storagePct:Number(((storageBytes/storageLimitBytes)*100).toFixed(2)),
  bandwidthBytes,
  bandwidthLimitBytes,
  bandwidthPct:Number(((bandwidthBytes/bandwidthLimitBytes)*100).toFixed(2)),
  videoProcessingUnits:Number(d.videoProcessingUnitsCount||0),
  extensionUnits:Number(d.extensionUnitsCount||0),
 };
}
export async function internal(request,env){
 if(!await authorized(request,env))return res({error:'Unauthorized'},401);
 const path=new URL(request.url).pathname; if(env.CATALOG_AUTHORITY==='d1'&&path==='/api/internal/sync')return res({error:'Legacy import disabled'},409);
 if(request.method==='GET'&&path==='/api/internal/status'){const state=await env.DB.prepare('SELECT revision,active_version FROM catalog_state WHERE id=1').first();return res({ok:true,revision:state?.revision||0,imagekitConfigured:!!env.IMAGEKIT_PRIVATE_KEY})}
 if(request.method!=='POST')return res({error:'Method not allowed'},405);
 const max=path==='/api/internal/image'?600000:4000000;
 if(Number(request.headers.get('Content-Length')||0)>max)return res({error:'Request too large'},413);
 try{const raw=await request.text();if(raw.length>max)return res({error:'Request too large'},413);const body=JSON.parse(raw);if(path==='/api/internal/sync')return res(await syncCatalog(body,env));if(path==='/api/internal/image')return res(await uploadImage(body,env));if(path==='/api/internal/board-sync')return res(await syncBoardPosts(body,env));return res({error:'Not found'},404)}catch(e){const msg=String(e.message||'Operation failed').slice(0,220);return res({error:msg},400)}
}
