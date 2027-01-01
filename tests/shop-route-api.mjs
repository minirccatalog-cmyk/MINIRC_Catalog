import assert from 'node:assert/strict';
import handler from '../api/shop-route.js';
const origin=[100.62,13.88],destination=[100.6342099,13.8799943],geometry={type:'MultiLineString',coordinates:[[[100.62,13.88],[100.625,13.881],[100.6342099,13.8799943]]]};
const realFetch=globalThis.fetch,old=process.env.GEOAPIFY_API_KEY;
async function call(method='POST',body={origin,destination}){
 const result={status:200,headers:{}};
 const res={setHeader:(k,v)=>{result.headers[k]=v},status:n=>{result.status=n;return res},json:data=>{result.data=data;return res}};
 await handler({method,body},res);return result;
}
try{
 delete process.env.GEOAPIFY_API_KEY;
 assert.equal((await call()).status,503);
 assert.equal((await call('GET')).status,405);
 assert.equal((await call('POST',{origin,destination:[0,0]})).status,400);
 process.env.GEOAPIFY_API_KEY='test-only';
 globalThis.fetch=async url=>{
  const u=new URL(url);
  assert.equal(u.origin,'https://api.geoapify.com');assert.equal(u.searchParams.get('waypoints'),'13.88,100.62|13.8799943,100.6342099');
  assert.equal(u.searchParams.get('mode'),'drive');assert.equal(u.searchParams.get('apiKey'),'test-only');
  return {ok:true,json:async()=>({features:[{geometry,properties:{distance:2400,time:420}}]})};
 };
 const result=await call();assert.equal(result.status,200);assert.deepEqual(result.data,{geometry,distanceM:2400,durationS:420});assert.equal(result.headers['Cache-Control'],'no-store');
 globalThis.fetch=async()=>({ok:false,status:429});
 assert.equal((await call()).status,429);
 globalThis.fetch=async()=>({ok:true,json:async()=>({features:[]})});
 assert.equal((await call()).status,422);
 console.log('PASS route endpoint: missing key, method, destination, real GeoJSON response shape, quota and no route');
}finally{globalThis.fetch=realFetch;if(old===undefined)delete process.env.GEOAPIFY_API_KEY;else process.env.GEOAPIFY_API_KEY=old}
