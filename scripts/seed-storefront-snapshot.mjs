import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {validSnapshot} from '../backend/storefront-snapshot.js';
const base='https://minirc-api.minirc-catalog.workers.dev';
const sheet='https://script.google.com/macros/s/AKfycbwUud5FstMpJzBdB3E1cixY4MaY4t7wQtXe-6F75y5Hcr16vsuXA_cvvI5E4nOyToDP/exec';
const read=async url=>{const r=await fetch(url,{signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error('HTTP '+r.status);return r.json()};
const entries=[];
for(const kind of ['catalog','board']){
 let s,origin='d1';
 try{s=await read(base+'/api/'+(kind==='catalog'?'catalog-snapshot':'board'));if(!validSnapshot(kind,s))throw Error('invalid data')}
 catch(e){origin='sheet';s=await read(sheet+'?action='+kind+(kind==='catalog'?'&snapshot=1':''));}
 if(!validSnapshot(kind,s))throw Error('Invalid '+kind);
 const payload=kind==='catalog'?{schemaVersion:1,origin,revision:s.revision,total:s.total,categories:s.categories,brands:s.brands,categoryBrands:s.categoryBrands,products:s.products}:{site:s.site,shopInfo:s.shopInfo,posts:s.posts.filter(p=>!p.expiresAt||Date.parse(p.expiresAt)>=Date.now())};
 const value=JSON.stringify(payload),etag='"'+createHash('sha256').update(value).digest('hex')+'"';
 const expiries=kind==='board'?payload.posts.map(p=>Date.parse(p.expiresAt)).filter(Number.isFinite):[];
 entries.push({key:kind+'.json',value,metadata:{etag,origin,revision:payload.revision??0,expiresAt:expiries.length?Math.min(...expiries):0,updatedAt:Date.now()}});
 console.log(kind,origin,'items',kind==='catalog'?s.total:payload.posts.length,'raw',Buffer.byteLength(value),'gzip',gzipSync(value).length,'accessory subcategories',kind==='catalog'?s.categories.filter(c=>c.parent==='accessories').length:'-');
}
await writeFile(process.argv[2]||'snapshot-seed.tmp.json',JSON.stringify(entries),'utf8');
