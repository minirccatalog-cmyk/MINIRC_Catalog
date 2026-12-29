const MIRROR_TABS=['Products','Categories','Brands','Specifications','Product_Images'];
function mirrorKey_(t,r){return t==='Specifications'?r.Product_ID+'|'+r.Attribute_ID:String(r[MINI_RC_HEADERS[t][0]])}
function mirrorAuth_(){
 const secret=PROPS().getProperty('ADMIN_BRIDGE_TOKEN');
 if(!secret||secret.length<43)throw Error('Missing bridge credential');
 const token=Utilities.computeHmacSha256Signature('MINIRC-D1-v1',secret).map(n=>(n&255).toString(16).padStart(2,'0')).join('');
 const digest=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,token,Utilities.Charset.UTF_8).map(n=>(n&255).toString(16).padStart(2,'0')).join('');
 return api_('/api/internal/mirror/provision',{digest})
}
function trackEdit_(e){
 if(!e||!e.range)return;
 const range=e.range,sh=range.getSheet(),t=sh.getName(),ms=Date.now();
 if(!MIRROR_TABS.includes(t)||range.getNumRows()*range.getNumColumns()>500)return;
 const headers=MINI_RC_HEADERS[t],start=Math.max(2,range.getRow()),n=range.getLastRow()-start+1;
 if(n<=0)return;
 const rows=sh.getRange(start,1,n,headers.length).getValues(),props={};
 for(const cells of rows){
  const row=Object.fromEntries(headers.map((h,i)=>[h,cells[i]]));
  if(!cells[0])continue;
  for(let i=range.getColumn()-1;i<Math.min(range.getLastColumn(),headers.length);i++){
   const value=cells[i] instanceof Date?cells[i].toISOString():cells[i];
   if(range.getNumRows()===1&&range.getNumColumns()===1&&String(e.value??'')!==String(value))continue;
   const key=t+':'+mirrorKey_(t,row)+':'+headers[i];
   props['cell:'+key]=JSON.stringify({changedAt:ms,hash:fingerprint_(value)})
  }
 }
 if(Object.keys(props).length)PROPS().setProperties(props)
}
function sheetData_(){
 const tables={},index={},meta={};
 for(const t of MIRROR_TABS){
  const rows=readTable_(t);tables[t]=rows.map(x=>x.data);
  index[t]=new Map(rows.map(x=>[mirrorKey_(t,x.data),x]))
 }
 const props=PROPS().getProperties();
 for(const k in props)if(k.startsWith('cell:'))meta[k.slice(5)]=JSON.parse(props[k]);
 return {tables,index,meta}
}
function mirrorCall_(action,data,opts){
 return api_('/api/internal/mirror/'+action,{tables:data.tables,meta:data.meta,...opts})
}
function exportD1_(force){
 const remote=api_('/api/internal/status');
 if(!force&&Number(PROPS().getProperty('D1_EXPORTED')||-1)===remote.revision)return {ok:true,skipped:true,revision:remote.revision};
 const keys=api_('/api/internal/mirror/keys').keys;
 const pending=new Set(keys.map(x=>x.tab+':'+x.id));
 const delta=data=>{
  const tables={},meta={};
  for(const t of MIRROR_TABS)tables[t]=data.tables[t].filter(r=>pending.has(t+':'+(t==='Specifications'?r.Product_ID:mirrorKey_(t,r))));
  for(const k in data.meta){const parts=k.split(':');if(pending.has(parts[0]+':'+parts[1].split('|')[0]))meta[k]=data.meta[k]}
  return {tables,meta}
 };
 const data=sheetData_(),opts={delta:true,revision:remote.revision},plan=mirrorCall_('plan',delta(data),opts);
 if(plan.conflicts.length)throw Error('ข้อมูลขัดแย้ง '+plan.conflicts.slice(0,3).join(', '));
 const ss=ss_();
 for(const edit of plan.edits){
  const t=edit.t,h=MINI_RC_HEADERS[t],sh=ss.getSheetByName(t),old=data.index[t].get(edit.k);
  if(edit.op==='add'){
   if(old||readTable_(t).some(x=>mirrorKey_(t,x.data)===edit.k))throw Error('Sheet changed, retry');
   writeRow_(t,edit.row);continue
  }
  if(!old)throw Error('Sheet changed, retry');
  const range=sh.getRange(old.row,1,1,h.length),cells=range.getValues()[0].map(v=>v instanceof Date?v.toISOString():v),actual=Object.fromEntries(h.map((k,i)=>[k,cells[i]]));
  if(mirrorKey_(t,actual)!==edit.k)throw Error('Sheet row moved, retry');
  if(edit.op==='remove'){
   if(fingerprint_(actual)!==fingerprint_(old.data)||range.getFormulas()[0].some(Boolean))throw Error('Sheet changed during deletion');
   range.clearContent()
  }else{
   const col=h.indexOf(edit.f)+1,cell=sh.getRange(old.row,col);
   if(actual[edit.f]!==old.data[edit.f]||cell.getFormula())throw Error('Sheet cell changed, retry');
   cell.setValue(literal_(edit.value))
  }
 }
 SpreadsheetApp.flush();
 const check=plan.edits.length?mirrorCall_('plan',delta(sheetData_()),opts):plan;
 if(check.revision!==plan.revision||check.edits.length||check.conflicts.length)throw Error('ข้อมูลเปลี่ยนระหว่างซิงค์ กรุณาลองใหม่');
 if(!check.changes.length){
  api_('/api/internal/mirror/ack',{revision:plan.revision});
  PROPS().setProperties({D1_EXPORTED:String(plan.revision),LAST_SYNC:new Date().toISOString()});
  const props=PROPS();for(const x of plan.edits){const k=x.t+':'+x.k+':'+x.f;if(data.meta[k]&&props.getProperty('cell:'+k)===JSON.stringify(data.meta[k]))props.deleteProperty('cell:'+k)}
 }
 return {ok:true,revision:plan.revision,pending:check.changes.length,changedRows:plan.edits.length}
}
function runMirror_(fn){return lock_(()=>{const job=Utilities.getUuid(),start=new Date().toISOString();try{const result=fn();if(!result.skipped)appendLog_(job,start,'success',result,'');return result}catch(e){appendLog_(job,start,'failed',{},String(e.message).slice(0,200));throw e}})}
function adminPreview(){assertOwner_();return lock_(()=>{const p=mirrorCall_('preview',sheetData_(),{});return {revision:p.revision,signature:p.signature,changes:p.changes,conflicts:p.conflicts,exportCount:p.edits.length}})}
function adminImport(opts){assertOwner_();return runMirror_(()=>{
 if(!opts||opts.confirmed!==true)throw Error('Confirmation required');
 const r=mirrorCall_('import',sheetData_(),{expectedRevision:opts.revision,signature:opts.signature,confirmed:true,confirmDeletion:opts.confirmDeletion===true});
 try{return {...r,projection:exportD1_(true)}}catch(e){return {...r,warning:'บันทึก D1 แล้ว กรุณาซิงค์อีกครั้ง '+e.message}}
})}
function pushSheetToD1LWW_(){
 const data=sheetData_();
 const res=api_('/api/internal/mirror/lww-import',{tables:data.tables});
 PROPS().setProperties({D1_EXPORTED:String(res.revision),LAST_SYNC:new Date().toISOString(),SHEET_DIRTY:'0'});
 return res;
}
function resetSheetFromD1(){assertOwner_();return runMirror_(()=>{
 const snap=api_('/api/internal/mirror/snapshot');
 if(!snap||!snap.tables||!Number.isSafeInteger(snap.revision))throw Error('โหลดข้อมูลจาก D1 ไม่สำเร็จ');
 const ss=ss_();let total=0;
 for(const t of MIRROR_TABS){
  const sh=ss.getSheetByName(t),h=MINI_RC_HEADERS[t];
  if(!sh||!h)throw Error('ไม่พบแท็บ '+t);
  const actual=sh.getRange(1,1,1,h.length).getDisplayValues()[0];
  if(actual.some((x,i)=>x!==h[i]))throw Error('หัวคอลัมน์เปลี่ยน: '+t);
  const rows=snap.tables[t]||[];
  const last=sh.getLastRow();
  if(last>1)sh.getRange(2,1,last-1,h.length).clearContent();
  if(rows.length){
   const values=rows.map(r=>h.map(k=>literal_(r[k]===undefined||r[k]===null?'':r[k])));
   sh.getRange(2,1,values.length,h.length).setValues(values);
  }
  total+=rows.length;
 }
 SpreadsheetApp.flush();
 const props=PROPS(),allProps=props.getProperties();
 for(const k in allProps)if(k.startsWith('cell:'))props.deleteProperty(k);
 api_('/api/internal/mirror/ack',{revision:snap.revision});
 props.setProperties({D1_EXPORTED:String(snap.revision),LAST_SYNC:new Date().toISOString()});
 return {ok:true,revision:snap.revision,updated:total,added:0,removed:0};
})}
