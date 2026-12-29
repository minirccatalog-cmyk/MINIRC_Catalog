// Keep independently reusable query results scoped to the active catalog revision.
const byDatabase=new WeakMap();
const TTL=300000,MAX=128;
export async function revisionMemo(env,state,scope,parts,load,{origin}={}){
 let entries=byDatabase.get(env.DB);
 if(!entries){entries=new Map();byDatabase.set(env.DB,entries)}
 const key=JSON.stringify([state.active_version,state.revision,scope,parts]);
 const hit=entries.get(key);
 if(hit&&hit.until>Date.now()){entries.delete(key);entries.set(key,hit);return hit.value}
 const value=(async()=>{
  let request;
  if(origin&&typeof caches!=='undefined'){
   const u=new URL('/__minirc_cache/v1',origin);u.searchParams.set('key',key);
   request=new Request(u);
   try{const cached=await caches.default.match(request);if(cached)return await cached.json()}catch{}
  }
  const result=await load();
  if(request)try{await caches.default.put(request,Response.json(result,{headers:{'Cache-Control':'public, max-age=300'}}))}catch{}
  return result;
 })();
 const entry={until:Date.now()+TTL,value};
 entries.set(key,entry);
 while(entries.size>MAX)entries.delete(entries.keys().next().value);
 try{return await value}catch(e){if(entries.get(key)===entry)entries.delete(key);throw e}
}
