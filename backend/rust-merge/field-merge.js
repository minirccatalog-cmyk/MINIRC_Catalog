// Field-level merge framework. Inputs must be canonical cells from authenticated sources.
// Never pass a snapshot fetch timestamp as a field edit timestamp.
const D1=1,SHEET=2,SAME=4,D1_VERIFIED=8,SHEET_VERIFIED=16;
export const DECISION=['unchanged','d1','sheet','identical','conflict'];
const validCell=x=>x===null||['string','boolean'].includes(typeof x)||typeof x==='number'&&Number.isFinite(x);
const cellValue=x=>{if(!validCell(x))throw Error('Non-canonical cell value');return JSON.stringify(x)};
export async function valueHash(x){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(cellValue(x))))).map(n=>n.toString(16).padStart(2,'0')).join('')}
async function verifiedTime(meta,value,now){
 if(!meta||!Number.isSafeInteger(meta.changedAt)||meta.changedAt<=0||meta.changedAt>now+120000||typeof meta.hash!=='string'||!/^[a-f0-9]{64}$/.test(meta.hash))return 0;
 return meta.hash===await valueHash(value)?meta.changedAt:0;
}
export async function classifyCells(cells,now=Date.now()){
 if(!Array.isArray(cells)||cells.length>100000)throw Error('Invalid cell batch');
 const seen=new Set();
 return Promise.all(cells.map(async c=>{
   if(!c||typeof c.key!=='string'||!c.key||seen.has(c.key))throw Error('Invalid or duplicate cell key');seen.add(c.key);
   const base=cellValue(c.base),d1=cellValue(c.d1),sheet=cellValue(c.sheet);
   let flags=(d1!==base?D1:0)|(sheet!==base?SHEET:0)|(d1===sheet?SAME:0),d1Ms=0,sheetMs=0;
   if((flags&(D1|SHEET|SAME))===(D1|SHEET)){
    [d1Ms,sheetMs]=await Promise.all([verifiedTime(c.d1Meta,c.d1,now),verifiedTime(c.sheetMeta,c.sheet,now)]);
    if(d1Ms)flags|=D1_VERIFIED;if(sheetMs)flags|=SHEET_VERIFIED;
   }
   return {key:c.key,flags,d1Ms,sheetMs,base:c.base,d1:c.d1,sheet:c.sheet}
 }))
}
export function decideJS(flags,d1Ms,sheetMs){
 const d=!!(flags&D1),s=!!(flags&SHEET);
 if(!d&&!s)return 0;if(d&&!s)return 1;if(!d&&s)return 2;if(flags&SAME)return 3;
 if((flags&(D1_VERIFIED|SHEET_VERIFIED))!==(D1_VERIFIED|SHEET_VERIFIED)||!d1Ms||!sheetMs||d1Ms===sheetMs)return 4;
 return d1Ms>sheetMs?1:2
}
export function decideBatchWasm(wasm,rows){
 const {memory,buffer_ptr,capacity,merge_batch}=wasm.exports,cap=capacity(),ptr=buffer_ptr();
 if(!Number.isInteger(cap)||cap<1||cap>65536||!Number.isInteger(ptr)||ptr<=0||ptr+cap*24>memory.buffer.byteLength)throw Error('Invalid merge WASM ABI');
 const out=new Uint8Array(rows.length),view=new DataView(memory.buffer);
 for(let start=0;start<rows.length;start+=cap){
  const count=Math.min(cap,rows.length-start);
  for(let i=0;i<count;i++){const r=rows[start+i],off=ptr+i*24;view.setBigUint64(off,BigInt(r.d1Ms),true);view.setBigUint64(off+8,BigInt(r.sheetMs),true);view.setUint32(off+16,r.flags,true)}
  if(merge_batch(count)!==count)throw Error('WASM merge batch failed');
  for(let i=0;i<count;i++){const n=view.getUint32(ptr+i*24+20,true);if(n>4)throw Error('Invalid decision');out[start+i]=n}
 }
 return out
}
export async function mergeCells(cells,{wasm,now=Date.now()}={}){
 const rows=await classifyCells(cells,now);
 const decisions=wasm?decideBatchWasm(wasm,rows):rows.map(r=>decideJS(r.flags,r.d1Ms,r.sheetMs));
 return rows.map((r,i)=>({key:r.key,decision:DECISION[decisions[i]],value:decisions[i]===4?undefined:decisions[i]===2?r.sheet:decisions[i]===0?r.base:r.d1,d1Ms:r.d1Ms,sheetMs:r.sheetMs}))
}
