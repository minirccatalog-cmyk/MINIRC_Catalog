// Public storefront snapshots. No D1 work is performed from the snapshot GET path.
const names=['catalog','board'];
const headers={'Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff'};
const unavailable=()=>new Response(JSON.stringify({error:'Snapshot temporarily unavailable'}),{status:503,headers:{...headers,'Cache-Control':'no-store'}});
const active=p=>!p.expiresAt||Date.parse(p.expiresAt)>=Date.now();
const digest=async bytes=>'"'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')+'"';
export function validSnapshot(kind,s){
 return kind==='catalog'?s&&Number.isFinite(s.revision)&&Array.isArray(s.products)&&s.total===s.products.length&&Array.isArray(s.categories)&&Array.isArray(s.brands)&&!!s.categoryBrands:!!(s?.site&&s?.shopInfo&&Array.isArray(s.posts));
}
const key=k=>k+'.json';
export async function serveSnapshot(request,env,kind){
 if(!names.includes(kind)||!env.SNAPSHOT_KV)return unavailable();
 try{
  const k=key(kind),data=await env.SNAPSHOT_KV.getWithMetadata(k,'arrayBuffer');
  if(!data.value||!data.metadata?.etag)return unavailable();
  const h={...headers,'Cache-Control':'public, max-age=30, s-maxage=60, stale-if-error=300','ETag':data.metadata.etag};
  // Expired posts are filtered without reading D1, even between scheduled refreshes.
  let value=data.value,expiry=data.metadata.expiresAt;
  if(kind==='board'&&expiry&&expiry<=Date.now()){
   const board=JSON.parse(new TextDecoder().decode(value));board.posts=board.posts.filter(active);
   value=new TextEncoder().encode(JSON.stringify(board));h.ETag=await digest(value);
   const remaining=board.posts.map(p=>Date.parse(p.expiresAt)).filter(Number.isFinite);
   expiry=remaining.length?Math.min(...remaining):0;
  }
  if(kind==='board'&&expiry){const remaining=Math.max(0,Math.floor((expiry-Date.now())/1000));h['Cache-Control']='public, max-age='+Math.min(30,remaining)+', s-maxage='+Math.min(60,remaining);}
  if((request.headers.get('If-None-Match')||'').split(',').some(tag=>tag.trim()==='*'||tag.trim().replace(/^W\//,'')===h.ETag.replace(/^W\//,'')))return new Response(null,{status:304,headers:h});
  return new Response(value,{headers:h});
 }catch{return unavailable()}
}
export async function publishSnapshot(env,kind,s,origin='d1'){
 if(!env.SNAPSHOT_KV||!validSnapshot(kind,s))throw Error('Snapshot invalid or storage not configured');
 const payload=kind==='catalog'?{schemaVersion:1,origin,revision:s.revision,total:s.total,categories:s.categories,brands:s.brands,categoryBrands:s.categoryBrands,products:s.products}:{site:s.site,shopInfo:s.shopInfo,posts:s.posts.filter(active)};
 const bytes=new TextEncoder().encode(JSON.stringify(payload));
 const etag='"'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')+'"';
 const prior=(await env.SNAPSHOT_KV.getWithMetadata(key(kind),'arrayBuffer')).metadata;
 if(prior?.etag===etag)return {kind,bytes:bytes.length,unchanged:true};
 // Never replace a newer D1 revision with an older one.
 if(kind==='catalog'&&origin==='d1'&&prior?.origin==='d1'&&prior.revision>payload.revision)return {kind,skipped:true};
 const expiries=kind==='board'?payload.posts.map(p=>Date.parse(p.expiresAt)).filter(Number.isFinite):[];
 await env.SNAPSHOT_KV.put(key(kind),bytes,{metadata:{etag,origin,revision:payload.revision??0,expiresAt:expiries.length?Math.min(...expiries):0,updatedAt:Date.now()}});
 return {kind,bytes:bytes.length};
}
export const catalogWrites=new Set(['adminSaveProduct','adminRemoveProduct','adminCreateCategory','adminCreateBrand','adminUploadImage','adminSetCover','adminRemoveImage','adminReplaceExternalImage']);
export const boardWrites=new Set(['adminSiteSave','adminSiteUploadHero','adminSiteResetHero','adminPostSave','adminPostUploadImage','adminPostRemoveImage','adminPostRemove','adminShopInfoSave']);
export async function rebuildSnapshots(env,kind,loaders,{force=false}={}){
 if(!env.SNAPSHOT_KV)throw Error('Snapshot storage not configured');
 const result=[];
 for(const k of kind==='all'?names:[kind]){
  let value,origin='d1';
  try{
   if(k==='catalog'&&!force){
    const state=await loaders.state();
    const previous=(await env.SNAPSHOT_KV.getWithMetadata(key(k),'arrayBuffer')).metadata;
    if(previous?.origin==='d1'&&previous.revision===state?.revision){result.push({kind:k,unchanged:true});continue;}
   }
   value=await loaders[k]();
  }catch(e){
   if(!loaders.sheet)throw e;
   value=await loaders.sheet(k);origin='sheet';
  }
  result.push(await publishSnapshot(env,k,value,origin));
 }
 return {ok:true,snapshots:result};
}
