import {readFile,writeFile,rename} from 'node:fs/promises';
import {resolve} from 'node:path';
const api=process.env.CATALOG_API_URL||'https://minirc-api.minirc-catalog.workers.dev/api/catalog-snapshot';
const sheet=process.env.CATALOG_SHEET_URL||'https://script.google.com/macros/s/AKfycbwUud5FstMpJzBdB3E1cixY4MaY4t7wQtXe-6F75y5Hcr16vsuXA_cvvI5E4nOyToDP/exec';
const file=resolve('public/catalog-snapshot.json');
const read=async url=>{const r=await fetch(url,{signal:AbortSignal.timeout(90000),cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);return r.json()};
function validate(s){
 if(!s||!Array.isArray(s.products)||!Array.isArray(s.categories)||!Array.isArray(s.brands)||!s.categoryBrands||s.total!==s.products.length||!Number.isFinite(s.revision))throw Error('Incomplete snapshot');
 if(new Set(s.products.map(p=>p.id)).size!==s.total||s.products.some(p=>!p.id||!p.sku||!p.name||!Array.isArray(p.images)||!Array.isArray(p.specs)))throw Error('Invalid or duplicate product');
 return s;
}
let previous=null;
try{previous=validate(JSON.parse(await readFile(file,'utf8')))}catch{}
const oldEnough=process.env.FORCE_SNAPSHOT_REFRESH==='true'||!previous||!previous.verifiedAt||Date.now()-Date.parse(previous.verifiedAt)>12*3600000;
let raw,source='d1';
try{
 const meta=await read(api+'?meta=1');
 if(!Number.isFinite(meta.revision)||!meta.ready)throw Error('Catalog not ready');
 if(previous?.origin==='d1'&&previous.revision===meta.revision){
  if(!oldEnough){console.log('Unchanged revision',meta.revision,'; no deployment needed');process.exit(0)}
  raw=previous;
 }else raw=validate(await read(api));
}catch(e){
 console.warn('D1 snapshot unavailable; using Sheet fallback:',e.message);
 source='sheet';
 raw=validate(await read(sheet+'?action=catalog&snapshot=1'));
}
const snapshot={schemaVersion:1,origin:source,revision:raw.revision,total:raw.total,categories:raw.categories,brands:raw.brands,categoryBrands:raw.categoryBrands,products:raw.products};
const prevContent=previous&&{schemaVersion:previous.schemaVersion,origin:previous.origin,revision:previous.revision,total:previous.total,categories:previous.categories,brands:previous.brands,categoryBrands:previous.categoryBrands,products:previous.products};
if(!oldEnough&&JSON.stringify(prevContent)===JSON.stringify(snapshot)){console.log('No content changes');process.exit(0)}
snapshot.verifiedAt=new Date().toISOString();
const serialized=JSON.stringify(snapshot);
await writeFile(file+'.tmp',serialized,'utf8');
await rename(file+'.tmp',file);
console.log('Snapshot:',snapshot.total,'products,',source,'revision',snapshot.revision,Buffer.byteLength(serialized),'bytes');
