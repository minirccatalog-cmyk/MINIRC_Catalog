import {snapshot,mapping,toSheet} from './admin-d1.js';
import {normalizeSnapshot,syncCatalog} from './sync-worker.js';
import {mergeCells,valueHash} from './rust-merge/field-merge.js';
const tabs=Object.keys(mapping);
const key=(t,r)=>t==='Specifications'?r.Product_ID+'|'+r.Attribute_ID:String(r[mapping[t][1][0]]);
const canonical=(t,r)=>Object.fromEntries(mapping[t][1].map(k=>[k,r[k]??'']));
const equal=(t,x,y)=>!x||!y?x===y:mapping[t][1].every(f=>x[f]===y[f]);
export async function mirror(path,b,env,wasm){
 const db=env.DB, action=path.split('/').pop();
 if(action==='ack'){
  if(!Number.isSafeInteger(b.revision)||b.revision<0)throw Error('Invalid revision');
  const [r]=await db.batch([db.prepare('UPDATE catalog_mirror_state SET sheet_revision=?,synced_at=? WHERE id=1 AND ?=(SELECT revision FROM catalog_state WHERE id=1) RETURNING sheet_revision').bind(b.revision,new Date().toISOString(),b.revision),db.prepare('DELETE FROM mirror_events WHERE rev<=? AND ?=(SELECT sheet_revision FROM catalog_mirror_state WHERE id=1)').bind(b.revision,b.revision)]);
  if(!r.results.length)throw Error('D1 changed during export, retry sync');return {ok:true,revision:b.revision}
 }
 if(!['plan','preview','import'].includes(action))throw Error('Invalid operation');
 const cur=await snapshot(env),rev=cur.revision;if(b.delta&&b.revision!==rev)throw Error('D1 changed during sync, retry');
 if(action==='import'&&b.expectedRevision!==rev)throw Error('D1 changed, preview again');
 const events=(await db.prepare('SELECT * FROM mirror_events WHERE rev<=? ORDER BY seq').bind(rev).all()).results;
 if(events.some(e=>e.rev>rev))throw Error('D1 changed, retry');
 const history=new Map();
 for(const e of events){
  const t=e.tab,prev=e.prior?toSheet(t,JSON.parse(e.prior)):null,next=e.latest?toSheet(t,JSON.parse(e.latest)):null;
  const k=t+':'+key(t,prev||next);
  if(!history.has(k))history.set(k,{base:prev,clocks:{},row:prev});
  const h=history.get(k);
  if(h.rev!==e.rev){h.rev=e.rev;h.start=h.row;h.saved={...h.clocks}}
  for(const f of mapping[t][1])h.clocks[f]=h.start?.[f]===next?.[f]?h.saved[f]:e.ms;
  h.row=next
 }
 const edits=[],conflicts=[],changes=[],cells=[],jobs=[],merged={};
 for(const t of tabs){
  if(!Array.isArray(b.tables?.[t])||b.tables[t].length>20000)throw Error('Invalid '+t);
  const sheet=new Map(),live=new Map(cur.tables[t].map(x=>[key(t,x),x]));
  if(action==='plan'&&b.delta)for(const k of live.keys())if(!history.has(t+':'+k))live.delete(k);
  for(const raw of b.tables[t]){
   const row=canonical(t,raw),k=key(t,row);
   if(!k||sheet.has(k)||!k.split('|').every(x=>/^[a-zA-Z0-9_-]{1,100}$/.test(x)))throw Error('Invalid or duplicate ID '+t+' '+k);
   if(action!=='plan'||!b.delta||history.has(t+':'+k))sheet.set(k,row)
  }
  merged[t]=[];
  for(const k of new Set([...live.keys(),...sheet.keys()])){
   const x=live.get(k),y=sheet.get(k),r=t+':'+k,h=history.get(r),base=h?h.base:x;
   if(!x||!y){
    if(h){
     if(x&&!base)edits.push({t,k,op:'add',row:x});
     else if(!x&&equal(t,base,y))edits.push({t,k,op:'remove'});
     else conflicts.push(r+' delete/edit');
     if(x)merged[t].push(x)
    }else{
     changes.push({row:r,op:x?'remove':'add',sku:(x||y).SKU||''});
     if(y)merged[t].push(y)
    }
    continue
   }
   const out={...x};merged[t].push(out);
   for(const f of mapping[t][1]){
    if(x[f]===y[f])continue;
    const cell=r+':'+f;
    if(!base){conflicts.push(cell);continue}
    if(f==='Updated_At'){if(h)edits.push({t,k,f,value:x[f]});else out[f]=y[f];continue}
    const d1Meta=x[f]!==base[f]&&y[f]!==base[f]?{changedAt:h?.clocks[f],hash:await valueHash(x[f])}:null;
    cells.push({key:cell,base:base[f],d1:x[f],sheet:y[f],d1Meta,sheetMeta:b.meta?.[cell]});
    jobs.push({t,k,f,out,x,y})
   }
  }
 }
 const results=await mergeCells(cells,{wasm});
 for(const [i,z] of results.entries()){
  const {t,k,f,out,x,y}=jobs[i];
  if(z.decision==='conflict')conflicts.push(z.key);
  else if(z.decision==='d1')edits.push({t,k,f,value:x[f]});
  else if(z.decision==='sheet'){out[f]=y[f];changes.push({row:t+':'+k,sku:x.SKU||'',op:'edit',field:f,before:x[f],after:y[f]})}
 }
 const summary={revision:rev,changes,conflicts,edits,ok:true};
 if(action==='plan')return summary;
 if(!conflicts.length)await normalizeSnapshot({tables:merged,schema:1});
 const signature=await valueHash(JSON.stringify([rev,changes,conflicts,edits]));
 if(action==='preview')return {...summary,signature};
 if(conflicts.length||signature!==b.signature||!changes.length||!b.confirmed)throw Error('Conflict or expired preview');
 if(changes.some(x=>x.op==='remove')&&!b.confirmDeletion)throw Error('Confirm deletions');
 for(const row of merged.Products)if(changes.some(c=>c.row==='Products:'+row.Product_ID&&c.op==='edit'))row.Updated_At=new Date().toISOString();
 return syncCatalog({schema:1,tables:merged,expectedRevision:rev,allowEmpty:!!b.confirmDeletion,allowBulkDelete:!!b.confirmDeletion},env)
}
