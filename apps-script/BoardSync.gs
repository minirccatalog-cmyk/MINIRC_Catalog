/** Board projection and recovery are independent from product synchronization. */
function syncBoardNow() {
  assertOwner_();
  return lock_(() => syncBoardUnlocked_());
}
function syncBoardUnlocked_() {
  const original=readBoardRows_(), before=fingerprint_(original.map(r=>r.data));
  const props=PROPS(), saved=props.getProperties(), baseline={}, deleted={};
  for(const k in saved){
    if(k.indexOf('BOARD_SYNC:')===0)baseline[k.slice(11)]=saved[k];
    if(k.indexOf('BOARD_DELETED:')===0)deleted[k.slice(14)]=saved[k];
  }
  const result=api_('/api/internal/board-sync',{rows:original.map(r=>r.data),baseline,deleted});
  if(!result||result.ok!==true||!Array.isArray(result.rows))throw Error('Board sync response incomplete');
  if(fingerprint_(readBoardRows_().map(r=>r.data))!==before)throw Error('Board changed during sync; retry');
  const ids=new Set(),next=new Map();
  for(const row of result.rows){
    const id=String(row.Post_ID||'');
    if(!id||ids.has(id))throw Error('Invalid board sync result');
    ids.add(id);next.set(id,row);
  }
  const old=new Map(original.map(r=>[String(r.data.Post_ID),r]));
  let changed=0;
  for(const [id,row] of next){
    const prev=old.get(id);
    if(!prev){writeBoardRow_(row);changed++}
    else if(fingerprint_(BOARD_HEADERS.map(k=>String(row[k]??'')))!==fingerprint_(BOARD_HEADERS.map(k=>String(prev.data[k]??'')))){writeBoardRow_(row,prev.row);changed++}
  }
  const removed=original.filter(r=>!next.has(String(r.data.Post_ID))).sort((a,b)=>b.row-a.row);
  for(const r of removed){ensureBoardSheet_().deleteRow(r.row);changed++}
  SpreadsheetApp.flush();
  const updated={};
  for(const row of result.rows)updated['BOARD_SYNC:'+row.Post_ID]=String(row.Updated_At||'');
  if(Object.keys(updated).length)props.setProperties(updated);
  for(const k in saved){
    if(k.indexOf('BOARD_SYNC:')===0&&!Object.prototype.hasOwnProperty.call(updated,k))props.deleteProperty(k);
    if(k.indexOf('BOARD_DELETED:')===0&&props.getProperty(k)===saved[k])props.deleteProperty(k);
  }
  if(changed)CacheService.getScriptCache().remove('pubboard:v1');
  return {ok:true,total:result.rows.length,changed,remoteChanged:result.changed||0};
}
