// Board-only reconciliation; independent of catalog revision and product tables.
const columns=['id','kind','title_th','title_en','body_th','body_en','image_key','image_file_id','media_url','link_sku','expires_at','pinned','status','created_at','updated_at'];
const headers=['Post_ID','Kind','Title_TH','Title_EN','Body_TH','Body_EN','Image_Key','Image_File_ID','Media_URL','Link_SKU','Expires_At','Pinned','Status','Created_At','Updated_At'];
const stamp=x=>Number.isFinite(Date.parse(x))?new Date(x).toISOString():'';
function toRow(raw){
 const r=Object.fromEntries(columns.map((k,i)=>[k,String(raw[headers[i]]??'')]));
 if(!/^[a-zA-Z0-9_-]{1,100}$/.test(r.id)||!['announcement','new_arrival','promo','video','tutorial','technical'].includes(r.kind)||!['draft','published'].includes(r.status)||!r.title_th)throw Error('Invalid board row');
 r.pinned=/^(true|1)$/i.test(r.pinned)?1:0;
 r.created_at=stamp(r.created_at)||stamp(r.updated_at)||'1970-01-01T00:00:00.000Z';
 r.updated_at=stamp(r.updated_at)||r.created_at;
 if(/^\d{4}-\d{2}-\d{2}$/.test(r.expires_at))r.expires_at=stamp(r.expires_at+'T23:59:59+07:00');
 else if(r.expires_at)r.expires_at=stamp(r.expires_at);
 return r;
}
const sheetRow=r=>Object.fromEntries(columns.map((k,i)=>[headers[i],k==='pinned'?!!r[k]:r[k]??'']));
const at=r=>stamp(r?.updated_at)||'';
export async function syncBoardPosts(payload,env){
 if(!Array.isArray(payload?.rows)||payload.rows.length>500)throw Error('Invalid board snapshot');
 const base=payload.baseline&&typeof payload.baseline==='object'?payload.baseline:{};
 const deleted=payload.deleted&&typeof payload.deleted==='object'?payload.deleted:{};
 const sheet=new Map();
 for(const raw of payload.rows){const r=toRow(raw);if(sheet.has(r.id))throw Error('Duplicate board post');sheet.set(r.id,r)}
 const existing=(await env.DB.prepare('SELECT '+columns.join(',')+' FROM board_posts').all()).results||[];
 const live=new Map(existing.map(r=>[r.id,r])),statements=[];
 const ids=new Set([...sheet.keys(),...live.keys()]);
 for(const id of ids){
  const d=live.get(id),s=sheet.get(id),previous=stamp(Object.hasOwn(base,id)?base[id]:'');
  if(d&&!s){
   // Only an explicit Sheet delete is allowed to remove a D1 post.
   const removedAt=stamp(Object.hasOwn(deleted,id)?deleted[id]:'');
   if(removedAt&&removedAt>=at(d))statements.push(env.DB.prepare('DELETE FROM board_posts WHERE id=? AND updated_at=?').bind(id,d.updated_at));
  }else if(s&&!d){
   // First sync is a union. A previously synced unchanged sheet row missing in D1 is a D1 deletion.
   if(previous&&at(s)===previous)continue;
   statements.push(env.DB.prepare('INSERT INTO board_posts ('+columns.join(',')+') VALUES ('+columns.map(()=>'?').join(',')+') ON CONFLICT(id) DO NOTHING').bind(...columns.map(k=>s[k])));
  }else if(s&&d&&at(s)>at(d)){
   if(s.image_key===d.image_key&&!s.image_file_id)s.image_file_id=d.image_file_id||'';
   statements.push(env.DB.prepare('UPDATE board_posts SET '+columns.slice(1).map(k=>k+'=?').join(',')+' WHERE id=? AND updated_at=?').bind(...columns.slice(1).map(k=>s[k]),id,d.updated_at));
  }
 }
 if(statements.length)await env.DB.batch(statements);
 const rows=(await env.DB.prepare('SELECT '+columns.join(',')+' FROM board_posts ORDER BY id').all()).results||[];
 return {ok:true,rows:rows.map(sheetRow),changed:statements.length};
}
