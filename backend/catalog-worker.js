import {serveSnapshot,rebuildSnapshots,catalogWrites,boardWrites} from './storefront-snapshot.js';
import {revisionMemo} from './revision-cache.js';
import {getPublicBoard} from './board.js';
import {routeD1} from './admin-d1.js';
import {mirror} from './mirror.js';
import {internal} from './sync-worker.js';
const PAGE_SIZE=12;
const json=(data,status=200,cache=false)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':cache?'public, max-age=60, s-maxage=180':'no-store','X-Content-Type-Options':'nosniff'}});
const localized=(th,en)=>({th:th||en||'',en:en||th||''});
const escapeLike=s=>s.replace(/[\\%_]/g,c=>'\\'+c);
const placeholder=a=>a.map(()=>'?').join(',');
function pathUrl(endpoint,path) {
  if(typeof path!=='string'||!path.trim())return '';
  const segments=path.split('/').filter(Boolean);
  if(segments.some(s=>s==='.'||s==='..'))return '';
  return endpoint.replace(/\/$/,'')+'/'+segments.map(encodeURIComponent).join('/');
}
export async function catalog(url,env,stateOverride,whole=false){
 const qp=url.searchParams;
 const q=(qp.get('q')||'').trim().slice(0,80);
 const category=(qp.get('category')||'').slice(0,100);
 const brand=(qp.get('brand')||'').slice(0,100);
 const stock=qp.get('stock')==='1', video=qp.get('video')==='1';
 const rawMax=qp.get('max')||'';const max=rawMax===''?null:Number(rawMax);
 if(max!==null&&(!Number.isFinite(max)||max<0||max>100000000))return json({error:'Invalid maximum price'},400);
 const sort=qp.get('sort')||'featured', lang=qp.get('lang')==='en'?'en':'th';
 const page=Math.max(1,Math.min(10000,Math.floor(Number(qp.get('page'))||1)));
 const spec=(qp.get('spec')||'').slice(0,200).split('|||');
 const state=stateOverride??await env.DB.prepare('SELECT active_version,revision FROM catalog_state WHERE id=1').first();
 if(!state?.active_version)return json({revision:state?.revision||0,total:0,categories:[],products:[],brands:[],facets:[]},200,true);
 const v=state.active_version;
 const from=" FROM products p JOIN categories c ON c.version=p.version AND c.id=p.category_id LEFT JOIN brands b ON b.version=p.version AND b.id=p.brand_id ";
 const conditions=["p.version=?","p.status='published'","c.status='published'"], args=[v];
 if(category){conditions.push("(p.category_id=? OR c.parent_id=?)");args.push(category,category)}
 if(brand){conditions.push("b.name=?");args.push(brand)}
 if(stock)conditions.push("p.availability='in_stock'");
 if(video)conditions.push("TRIM(COALESCE(p.video_url,''))<>''");
 if(max!==null){conditions.push("p.price_minor IS NOT NULL AND p.price_minor<=?");args.push(Math.floor(max*100))}
 if(q){const s='%'+escapeLike(q)+'%';conditions.push("(p.name_th LIKE ? ESCAPE '\\' OR p.name_en LIKE ? ESCAPE '\\' OR p.sku LIKE ? ESCAPE '\\' OR EXISTS(SELECT 1 FROM specifications s WHERE s.version=p.version AND s.product_id=p.id AND (s.value_th LIKE ? ESCAPE '\\' OR s.value_en LIKE ? ESCAPE '\\')))");args.push(s,s,s,s,s)}
 if(spec.length===2&&spec[0]&&spec[1]){conditions.push("EXISTS(SELECT 1 FROM specifications s WHERE s.version=p.version AND s.product_id=p.id AND s.label_en=? AND s.value_en=?)");args.push(spec[0],spec[1])}
 const where=' WHERE '+conditions.join(' AND ');
 const order=sort==='price-asc'?'p.price_minor IS NULL, p.price_minor ASC,p.id':sort==='price-desc'?'p.price_minor IS NULL,p.price_minor DESC,p.id':sort==='name'?(lang==='en'?'p.name_en,p.id':'p.name_th,p.id'):'p.id';
 const common=!q&&!qp.get('spec')&&max===null&&url.search.length<220;
 const edge={origin:url.origin};
 const [total,pageRows,metadata,facets]=await Promise.all([
  revisionMemo(env,state,'public-count',[category,brand,stock,video,max,q,spec],async()=>{
   const r=await env.DB.prepare('SELECT COUNT(*) count'+from+where).bind(...args).first();
   return r?.count||0;
  },common?edge:{}),
  (whole?env.DB.prepare('SELECT p.*,b.name AS brand_name'+from+where+' ORDER BY '+order).bind(...args):env.DB.prepare('SELECT p.*,b.name AS brand_name'+from+where+' ORDER BY '+order+' LIMIT ? OFFSET ?').bind(...args,PAGE_SIZE,(page-1)*PAGE_SIZE)).all(),
  revisionMemo(env,state,'public-metadata',[],async()=>{
   const batch=await env.DB.batch([
    env.DB.prepare("SELECT id,name_th,name_en,parent_id FROM categories WHERE version=? AND status='published' ORDER BY sort_order,id").bind(v),
    env.DB.prepare("SELECT DISTINCT p.category_id,b.name"+from+" WHERE p.version=? AND p.status='published' AND c.status='published' AND b.status='published' ORDER BY p.category_id,b.name").bind(v)
   ]);
   const categoryBrands=Object.create(null),brands=new Set();
   for(const row of batch[1].results||[]){
    (categoryBrands[row.category_id]??=[]).push(row.name);brands.add(row.name);
   }
   return {categories:(batch[0].results||[]).map(c=>({id:c.id,name:localized(c.name_th,c.name_en),parent:c.parent_id})),brands:[...brands].sort(),categoryBrands};
  },edge),
  category?revisionMemo(env,state,'public-facets',[category],async()=>{
   const f=await env.DB.prepare("SELECT DISTINCT s.label_th,s.label_en,s.value_th,s.value_en FROM specifications s JOIN products p ON p.version=s.version AND p.id=s.product_id WHERE p.version=? AND p.category_id=? AND p.status='published' ORDER BY s.label_en,s.value_en LIMIT 200").bind(v,category).all();
   const m=new Map();for(const s of f.results||[]){const label=localized(s.label_th,s.label_en),value=localized(s.value_th,s.value_en);if(!m.has(label.en))m.set(label.en,{label,values:[]});m.get(label.en).values.push(value)}return [...m.values()];
  },edge):[]
 ]);
 const rows=pageRows.results||[],ids=rows.map(p=>p.id);
 let specs=[],images=[];
 if(ids.length){
 const detail=await env.DB.batch([
 whole?env.DB.prepare("SELECT s.* FROM specifications s JOIN products p ON p.version=s.version AND p.id=s.product_id JOIN categories c ON c.version=p.version AND c.id=p.category_id WHERE p.version=? AND p.status='published' AND c.status='published' ORDER BY s.sort_order,s.attribute_id").bind(v):env.DB.prepare('SELECT * FROM specifications WHERE version=? AND product_id IN ('+placeholder(ids)+') ORDER BY sort_order,attribute_id').bind(v,...ids),
 whole?env.DB.prepare("SELECT i.* FROM product_images i JOIN products p ON p.version=i.version AND p.id=i.product_id JOIN categories c ON c.version=p.version AND c.id=p.category_id WHERE p.version=? AND p.status='published' AND c.status='published' ORDER BY i.is_cover DESC,i.sort_order,i.id").bind(v):env.DB.prepare('SELECT * FROM product_images WHERE version=? AND product_id IN ('+placeholder(ids)+') ORDER BY is_cover DESC,sort_order,id').bind(v,...ids)
 ]);specs=detail[0].results||[];images=detail[1].results||[];
 }
 const group=items=>{const m=new Map();for(const x of items){if(!m.has(x.product_id))m.set(x.product_id,[]);m.get(x.product_id).push(x)}return m};
 const specsById=group(specs),imagesById=group(images);
 const products=rows.map(p=>({id:p.id,sku:p.sku,name:localized(p.name_th,p.name_en),description:localized(p.description_th,p.description_en),category:p.category_id,brand:p.brand_name||'',price:p.price_minor===null?null:p.price_minor/100,currency:p.currency,availability:p.availability,videoUrl:p.video_url||'',
 specs:(specsById.get(p.id)||[]).map(s=>({label:localized(s.label_th,s.label_en),value:localized(s.value_th,s.value_en)})),
 images:(imagesById.get(p.id)||[]).filter(i=>i.storage_provider==='imagekit'||i.storage_provider==='external').map(i=>{if(i.storage_provider==='external'){const raw=String(i.object_key||'').trim();if(!/^https:\/\/www\.minircflying\.com\/images\//i.test(raw))return null;const safe=encodeURI(decodeURI(raw));return {url:safe,thumb:safe,alt:localized(i.alt_th,i.alt_en)}}const endpoint=env.IMAGEKIT_URL_ENDPOINT,path=i.object_key,url=pathUrl(endpoint,path);if(!url)return null;return {url,thumb:pathUrl(endpoint+'/tr:w-500,q-75,f-auto',path),alt:localized(i.alt_th,i.alt_en)}}).filter(Boolean)
 }));
 return json({revision:state.revision,total,products,...metadata,facets},200,true);
}
export async function searchIndex(env,stateOverride){
 const state=stateOverride??await env.DB.prepare('SELECT active_version,revision FROM catalog_state WHERE id=1').first();
 if(!state?.active_version)return json({revision:state?.revision||0,items:[]},200,true);
 const v=state.active_version;
 const rows=await env.DB.prepare(
  "SELECT p.id,p.sku,p.name_th,p.name_en,p.category_id,p.price_minor,p.currency,p.availability,b.name AS brand_name,"+
  "(SELECT CASE WHEN i.storage_provider='external' THEN i.object_key ELSE '' END FROM product_images i WHERE i.version=p.version AND i.product_id=p.id ORDER BY i.is_cover DESC,i.sort_order,i.id LIMIT 1) AS ext_img,"+
  "(SELECT CASE WHEN i.storage_provider='imagekit' THEN i.object_key ELSE '' END FROM product_images i WHERE i.version=p.version AND i.product_id=p.id ORDER BY i.is_cover DESC,i.sort_order,i.id LIMIT 1) AS ik_img "+
  "FROM products p JOIN categories c ON c.version=p.version AND c.id=p.category_id LEFT JOIN brands b ON b.version=p.version AND b.id=p.brand_id "+
  "WHERE p.version=? AND p.status='published' AND c.status='published' ORDER BY p.id"
 ).bind(v).all();
 const endpoint=env.IMAGEKIT_URL_ENDPOINT||'';
 const items=(rows.results||[]).map(p=>{
  let thumb='';
  if(p.ext_img&&/^https:\/\/www\.minircflying\.com\/images\//i.test(p.ext_img))thumb=encodeURI(decodeURI(p.ext_img));
  else if(p.ik_img)thumb=pathUrl(endpoint+'/tr:w-200,q-70,f-auto',p.ik_img);
  return {id:p.id,sku:p.sku,name:localized(p.name_th,p.name_en),category:p.category_id,brand:p.brand_name||'',price:p.price_minor===null?null:p.price_minor/100,currency:p.currency||'THB',availability:p.availability,thumb};
 });
 return new Response(JSON.stringify({revision:state.revision,items}),{status:200,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=60, s-maxage=300','X-Content-Type-Options':'nosniff'}});
}
export async function d1Health(env){
 const now=new Date();
 const nextReset=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()+1,0,0,0));
 const dayStart=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate(),0,0,0)).toISOString().slice(0,10);
 const out={
  checkedAt:now.toISOString(),
  resetAt:nextReset.toISOString(),
  minutesToReset:Math.max(0,Math.ceil((nextReset.getTime()-now.getTime())/60000)),
  status:'healthy',
  error:'',
  sizeBytes:null,
  analyticsAvailable:false,
  rowsRead:null,
  rowsWritten:null,
  limits:{rowsReadDaily:5000000,rowsWrittenDaily:100000,storageBytes:5*1024*1024*1024}
 };
 try{
  // A constant SELECT reads no table rows and can succeed after the row quota is exhausted.
  const ping=await env.DB.prepare('SELECT revision FROM catalog_state WHERE id=1').all();
  if(ping?.meta?.size_after!=null)out.sizeBytes=Number(ping.meta.size_after);
  if(!ping?.results?.length)out.status='error';
 }catch(e){
  const msg=String(e?.message||e||'D1 error');
  if(/exceeded d1|daily row read|daily row write|7500|quota/i.test(msg)){
   out.status='quota_exceeded';
   out.error='โควตาการอ่าน D1 ฟรีรายวันเต็มแล้ว (ระบบสลับไปใช้ Google Sheet สำรองอัตโนมัติ)';
  }else{
   out.status='error';
   out.error=msg.slice(0,180);
  }
 }
 if(env.CF_API_TOKEN&&env.CF_ACCOUNT_ID){
  try{
   const q=`query($acc:String!,$date:Date!){viewer{accounts(filter:{accountTag:$acc}){d1AnalyticsAdaptiveGroups(filter:{date_geq:$date,databaseId:"0078f94c-659c-4cd9-af60-88b9312d4c91"},limit:10){sum{rowsRead rowsWritten}}}}}`;
   const r=await fetch('https://api.cloudflare.com/client/v4/graphql',{method:'POST',headers:{Authorization:'Bearer '+env.CF_API_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({query:q,variables:{acc:env.CF_ACCOUNT_ID,date:dayStart}})});
   const g=await r.json();
   const groups=g?.data?.viewer?.accounts?.[0]?.d1AnalyticsAdaptiveGroups||[];
   if(r.ok&&!g?.errors?.length){
    out.analyticsAvailable=true;
    out.rowsRead=groups.reduce((s,x)=>s+Number(x?.sum?.rowsRead||0),0);
    out.rowsWritten=groups.reduce((s,x)=>s+Number(x?.sum?.rowsWritten||0),0);
   }
  }catch{}
 }
 return new Response(JSON.stringify(out),{status:200,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=60, s-maxage=60','X-Content-Type-Options':'nosniff'}});
}
const sheetUrl='https://script.google.com/macros/s/AKfycbwUud5FstMpJzBdB3E1cixY4MaY4t7wQtXe-6F75y5Hcr16vsuXA_cvvI5E4nOyToDP/exec';
function refreshSnapshot(env,kind,force=false){
 const state=()=>env.DB.prepare('SELECT active_version,revision FROM catalog_state WHERE id=1').first();
 return rebuildSnapshots(env,kind,{
  state,
  catalog:async()=>{const s=await state();if(!s?.active_version)throw Error('Catalog not ready');const r=await catalog(new URL('https://minirc-api.minirc-catalog.workers.dev/api/catalog'),env,s,true);return r.json()},
  board:()=>getPublicBoard(env),
  sheet:async k=>{const r=await fetch(sheetUrl+'?action='+k+(k==='catalog'?'&snapshot=1':''));if(!r.ok)throw Error('Sheet snapshot unavailable');return r.json()}
 },{force});
}
function queueSnapshot(ctx,env,kind){if(env.SNAPSHOT_KV&&ctx?.waitUntil)ctx.waitUntil(refreshSnapshot(env,kind).catch(e=>console.warn('Snapshot refresh failed',String(e?.message||e).slice(0,100))))}
export default {scheduled(event,env,ctx){queueSnapshot(ctx,env,'all')},async fetch(request,env,ctx){
 const url=new URL(request.url);
 if(request.method==='GET'&&url.pathname==='/api/snapshot/catalog.json')return serveSnapshot(request,env,'catalog');
 if(request.method==='GET'&&url.pathname==='/api/snapshot/board.json')return serveSnapshot(request,env,'board');
 if(url.pathname==='/api/d1-health'&&request.method==='GET'){
  try{return await d1Health(env)}catch{return json({status:'error',error:'Health check unavailable'},503)}
 }
 if(url.pathname==='/api/resolve-media'&&request.method==='GET'){
  try{
   const raw=String(url.searchParams.get('url')||'').trim();
   let target;try{target=new URL(raw)}catch{return json({error:'Invalid URL'},400)}
   if(target.protocol!=='https:'&&target.protocol!=='http:')return json({error:'Invalid protocol'},400);
   const host=target.hostname.replace(/^www\./i,'').toLowerCase();
   const allowed=/^(?:(?:vt|vm|m)\.)?tiktok\.com$|^(?:(?:m|web)\.)?facebook\.com$|^fb\.watch$/;
   if(!allowed.test(host))return json({error:'Unsupported host'},400);
   const cacheKey=new Request(url.origin+'/api/resolve-media?v=2&url='+encodeURIComponent(target.href),{method:'GET'});
   if(typeof caches!=='undefined'){const hit=await caches.default.match(cacheKey);if(hit)return hit}
   let resolvedUrl=target.href;
   try{
    // Follow up to 4 redirects manually with a lightweight User-Agent so Facebook share/v and TikTok short links
    // reveal their canonical Location header without hitting bot/login HTML walls.
    let cur=target.href;
    for(let hop=0;hop<4;hop++){
     const res=await fetch(cur,{
      method:'GET',
      redirect:'manual',
      headers:{'User-Agent':'curl/8.0.0','Accept':'*/*'},
      signal:AbortSignal.timeout(5000)
     });
     const loc=res.headers.get('location');
     if(loc&&res.status>=300&&res.status<400){
      cur=new URL(loc,cur).href;
      resolvedUrl=cur;
      if(!/\/share\/|fb\.watch|vt\.tiktok|vm\.tiktok/i.test(cur))break;
      continue;
     }
     if(/\/share\/|fb\.watch/i.test(cur)){
      const html=await res.text().catch(()=>'');
      const og=html.match(/<meta[^>]+property=["']og:url["'][^>]+content=["']([^"']+)["']/i)||html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i);
      if(og&&/^https?:\/\//i.test(og[1]))resolvedUrl=og[1].replace(/&amp;/g,'&');
     }
     break;
    }
   }catch{}
   // Clean Facebook host and tracking params that break plugins/video.php
   try{
    const ru=new URL(resolvedUrl);
    if(/(?:^|\.)facebook\.com$/i.test(ru.hostname)){
     ru.hostname='www.facebook.com';
     for(const k of ['mibextid','rdid','share_url','ref','s'])ru.searchParams.delete(k);
     resolvedUrl=ru.href;
    }
   }catch{}
   const mTik=resolvedUrl.match(/\/video\/(\d{10,25})/);
   const isFbVideo=/fb\.watch|\/(videos|reel|watch)\b|\/share\/[vr]\//i.test(resolvedUrl)||/[?&]v=\d+/i.test(resolvedUrl);
   const out=new Response(JSON.stringify({resolvedUrl,tiktokId:mTik?mTik[1]:null,isFbVideo}),{
    status:200,
    headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=3600'}
   });
   if(typeof caches!=='undefined')ctx.waitUntil(caches.default.put(cacheKey,out.clone()));
   return out;
  }catch{return json({error:'Resolve failed'},502)}
 }
 if(url.pathname==='/api/search-index'&&request.method==='GET'){
  try{
   const state=await env.DB.prepare('SELECT active_version,revision FROM catalog_state WHERE id=1').first();
   if(typeof caches!=='undefined'){
    const u=new URL(url.origin+'/api/search-index');u.searchParams.set('_rev',String(state?.revision??0));u.searchParams.set('_version',String(state?.active_version??''));
    const key=new Request(u,{method:'GET'});
    const hit=await caches.default.match(key);
    if(hit)return hit;
    const res=await searchIndex(env,state);
    if(res.ok)ctx.waitUntil(caches.default.put(key,res.clone()));
    return res;
   }
   return await searchIndex(env,state);
  }catch(e){console.warn('Search index query failed:',String(e?.message||e).slice(0,200));return json({error:'Search index temporarily unavailable'},503)}
 }
 if(url.pathname==='/api/board'&&request.method==='GET'){
  try{
   if(typeof caches!=='undefined'){
    const key=new Request(url.origin+'/api/board',{method:'GET'});
    const hit=await caches.default.match(key);
    if(hit)return hit;
    const res=json(await getPublicBoard(env),200,true);
    ctx.waitUntil(caches.default.put(key,res.clone()));
    return res;
   }
   return json(await getPublicBoard(env),200,true);
  }catch(e){console.warn('Board query failed:',String(e?.message||e).slice(0,200));return json({error:'Board temporarily unavailable'},503)}
 }
 if(url.pathname==='/api/admin-d1/rpc'||url.pathname.startsWith('/api/internal/mirror/'))return routeD1(request,env,(path,b,e)=>mirror(path,b,e,env.MERGE_ENGINE),async method=>{if(method==='adminRebuildSnapshot')return refreshSnapshot(env,'all',true);if(catalogWrites.has(method)||method==='lww-import')queueSnapshot(ctx,env,'catalog');if(boardWrites.has(method))queueSnapshot(ctx,env,'board')});
 if(url.pathname.startsWith('/api/internal/')) {const r=await internal(request,env);if(r.ok&&url.pathname==='/api/internal/board-sync')queueSnapshot(ctx,env,'board');return r}
 if(url.pathname==='/api/catalog-snapshot'&&request.method==='GET'){
  try{
   const state=await env.DB.prepare('SELECT active_version,revision FROM catalog_state WHERE id=1').first();
   if(url.searchParams.get('meta')==='1')return json({revision:state?.revision??0,ready:!!state?.active_version});
   const clean=new URL(url.origin+'/api/catalog');
   const key=new Request(url.origin+'/api/catalog-snapshot?revision='+encodeURIComponent(String(state?.revision??0))+'&version='+encodeURIComponent(String(state?.active_version??'')));
   if(typeof caches!=='undefined'){const hit=await caches.default.match(key);if(hit)return hit;}
   const res=await catalog(clean,env,state,true);
   if(res.ok&&typeof caches!=='undefined')ctx.waitUntil(caches.default.put(key,res.clone()));
   return res;
  }catch(e){return json({error:'Catalog snapshot temporarily unavailable'},503)}
 }
 if(url.pathname==='/api/catalog'&&request.method==='GET'){
  try{
   const state=await env.DB.prepare('SELECT active_version,revision FROM catalog_state WHERE id=1').first();
   // Cache only common browse requests, not arbitrary search terms or unbounded query keys.
   const common=!url.searchParams.get('q')&&!url.searchParams.get('spec')&&!url.searchParams.get('max')&&url.search.length<220;
   if(common&&typeof caches!=='undefined'){
    const u=new URL(url.origin+'/api/catalog');for(const k of ['category','brand','stock','video','sort','page','lang']){const value=url.searchParams.get(k);if(value)u.searchParams.set(k,value)}u.searchParams.set('_rev',String(state?.revision??0));u.searchParams.set('_version',String(state?.active_version??''));const key=new Request(u,{method:'GET'});const hit=await caches.default.match(key);if(hit)return hit;const res=await catalog(url,env,state);if(res.ok)ctx.waitUntil(caches.default.put(key,res.clone()));return res;
   }
   return await catalog(url,env,state);
  }catch(e){console.warn('Catalog query failed:',String(e?.message||e).slice(0,200));return json({error:'Catalog temporarily unavailable'},503)}
 }
 if(url.pathname.startsWith('/api/'))return json({error:'Not found'},404);
 return env.ASSETS?env.ASSETS.fetch(request):new Response('Not found',{status:404});
}};
