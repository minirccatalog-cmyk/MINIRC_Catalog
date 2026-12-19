const idPattern=/^[a-f0-9]{32}$/;
const secretPattern=/^[a-f0-9]{64}$/;
const retention=14*86400000;
const query=(env,sql,...args)=>args.length?env.DB.prepare(sql).bind(...args):env.DB.prepare(sql);
const row=(env,id)=>query(env,'SELECT * FROM orders WHERE id=?',id).first();
const list=async(env,sql,...args)=>(await query(env,sql,...args).all()).results;
const hex=bytes=>Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
const digest=async value=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
function requireValue(ok,message){if(!ok)throw Error(message)}
function view(order){
 const items=JSON.parse(order.items_json),charges=JSON.parse(order.charges_json);
 return {id:order.id,status:order.status,items,charges,paid:Boolean(order.paid),tracking:order.tracking,version:order.version,updatedAt:order.updated_at,shippedAt:order.shipped_at,
 total:items.reduce((sum,item)=>sum+item.price*item.quantity,0)+charges.reduce((sum,charge)=>sum+charge.amount,0)};
}
function validateItems(items){
 requireValue(Array.isArray(items)&&items.length>0&&items.length<=40,'จำนวนรายการสินค้าต้องอยู่ระหว่าง 1–40 รายการ');
 return items.map(item=>{
  requireValue(typeof item.id==='string'&&item.id.length<=128&&Number.isInteger(item.quantity)&&item.quantity>=1&&item.quantity<=999,'ข้อมูลสินค้าหรือจำนวนไม่ถูกต้อง (ต้องเป็นจำนวนเต็ม 1–999)');
  return {id:item.id,quantity:item.quantity};
 });
}
async function products(env,items){
 return Promise.all(validateItems(items).map(async item=>{
  const product=await query(env,"SELECT id,sku,name_th,name_en,price_minor,availability,status FROM products WHERE id=? AND version=(SELECT active_version FROM catalog_state WHERE id=1)",item.id).first();
  requireValue(product,'ไม่พบสินค้าบางรายการในแคตตาล็อกแล้ว');
  return {...item,sku:product.sku,name:product.name_th,nameEn:product.name_en,price:product.price_minor,availability:product.availability,publication:product.status,packed:0};
 }));
}
async function orderDashboard(env,data){
 const where=[],args=[];
 const search=String(data.search||'').trim().replace(/^#/,'').slice(0,120).toLowerCase();
 if(search){
  where.push(`(instr(lower(o.id),?)>0 OR instr(lower(coalesce(o.tracking,'')),?)>0 OR EXISTS (
   SELECT 1 FROM json_each(o.items_json) AS item
   WHERE instr(lower(json_extract(item.value,'$.sku')),?)>0
      OR instr(lower(json_extract(item.value,'$.name')),?)>0
      OR instr(lower(json_extract(item.value,'$.nameEn')),?)>0
  ))`);
  args.push(search,search,search,search,search);
 }
 if(['preparing','packed','shipped','cancelled'].includes(data.status)){where.push('o.status=?');args.push(data.status)}
 if(data.paid==='1'||data.paid==='0'){where.push('o.paid=?');args.push(Number(data.paid))}
 const clause=where.length?' WHERE '+where.join(' AND '):'';
 const sorts={recent:'o.updated_at DESC',old:'o.created_at ASC',new:'o.created_at DESC',
  high:'total DESC',low:'total ASC'};
 const sort=Object.hasOwn(sorts,data.sort)?sorts[data.sort]:sorts.recent;
 const totalSql="coalesce((SELECT sum(json_extract(value,'$.price')*json_extract(value,'$.quantity')) FROM json_each(o.items_json)),0)+coalesce((SELECT sum(json_extract(value,'$.amount')) FROM json_each(o.charges_json)),0)";
 const count=await query(env,'SELECT count(*) AS n FROM orders o'+clause,...args).first();
 const pages=Math.max(1,Math.ceil(count.n/25));
 const page=Math.min(pages,Math.max(1,Math.trunc(Number(data.page))||1));
 const [orders,counts]=await Promise.all([
  list(env,'SELECT o.*, '+totalSql+' AS total FROM orders o'+clause+' ORDER BY '+sort+',o.id LIMIT 25 OFFSET ?',...args,(page-1)*25),
  list(env,'SELECT status,count(*) AS n FROM orders GROUP BY status')
 ]);
 return {orders:orders.map(order=>({...view(order),createdAt:order.created_at})),counts:Object.fromEntries(counts.map(row=>[row.status,row.n])),page,pages,total:count.n};
}
export async function orderRpc(method,[data],env){
 if(method==='adminOrderList')return orderDashboard(env,data||{});
 if(method==='adminOrderPreview')return products(env,data.items);
 requireValue(typeof data?.id==='string'&&idPattern.test(data.id),'รหัสออเดอร์ไม่ถูกต้อง');
 const order=await row(env,data.id);
 if(method==='adminOrderAccept'){
  requireValue(typeof data.hash==='string'&&secretPattern.test(data.hash),'คีย์ติดตามออเดอร์ไม่ถูกต้อง');
  if(order)return view(order);
  requireValue(Number.isSafeInteger(data.createdAt)&&data.createdAt<=Date.now()+300000&&Date.now()-data.createdAt<retention,'ลิงก์ออเดอร์หมดอายุแล้ว');
  const items=await products(env,data.items);
  for(const item of items){
   if(item.price!==null)continue;
   const price=data.items.find(entry=>entry.id===item.id)?.price;
   if(Number.isInteger(price)&&price>=0&&price<=100000000)item.price=price;
  }
  requireValue(items.every(item=>item.price!==null),'กรุณาระบุราคาสินค้าให้ครบก่อนรับออเดอร์');
  const now=Date.now();
  await query(env,'INSERT INTO orders (id,access_hash,items_json,created_at,updated_at) VALUES (?,?,?,?,?) ON CONFLICT(id) DO NOTHING',data.id,data.hash,JSON.stringify(items),now,now).run();
  return view(await row(env,data.id));
 }
 requireValue(order,'ไม่พบคำสั่งซื้อ');
 if(method==='adminOrderGet')return view(order);
 if(method==='adminOrderShare'||method==='adminOrderRevoke'){
  const token=method==='adminOrderShare'?hex(crypto.getRandomValues(new Uint8Array(32))):null;
  await query(env,'UPDATE orders SET recovery_hash=? WHERE id=?',token?await digest(token):null,data.id).run();
  return {token};
 }
 requireValue(method==='adminOrderSave','คำสั่งจัดการออเดอร์ไม่ถูกต้อง');
 requireValue(data.version===order.version,'ออเดอร์ถูกแก้ไขจากที่อื่น กรุณาโหลดใหม่');
 requireValue(order.status!=='shipped'&&order.status!=='cancelled','ออเดอร์นี้ปิดแล้ว ไม่สามารถแก้ไขได้');
 const existing=new Map(view(order).items.map(item=>[item.id,item]));
 const submitted=validateItems(data.items);
 requireValue(new Set(submitted.map(item=>item.id)).size===submitted.length,'พบสินค้าซ้ำในออเดอร์');
 const additions=new Map((await Promise.all(submitted.filter(item=>!existing.has(item.id)).map(async item=>(await products(env,[item]))[0]))).map(item=>[item.id,item]));
 const items=submitted.map((item,index)=>{
  const {price,packed}=data.items[index];
  requireValue(Number.isInteger(price)&&price>=0&&price<=100000000&&Number.isInteger(packed)&&packed>=0&&packed<=item.quantity,'ราคาหรือจำนวนที่แพ็คไม่ถูกต้อง (จำนวนแพ็คต้องเป็นจำนวนเต็มและไม่เกินจำนวนสั่ง)');
  return {...(existing.get(item.id)||additions.get(item.id)),...item,price,packed};
 });
 requireValue(Array.isArray(data.charges)&&data.charges.length<=20,'รายการค่าใช้จ่ายเพิ่มเติมไม่ถูกต้อง (สูงสุด 20 รายการ)');
 const charges=data.charges.map(charge=>{
  requireValue(typeof charge.label==='string'&&charge.label.trim()&&Number.isInteger(charge.amount)&&charge.amount>=0&&charge.amount<=100000000,'กรุณาระบุชื่อและจำนวนเงินค่าใช้จ่ายให้ถูกต้อง');
  return {label:charge.label.trim().slice(0,100),detail:String(charge.detail||'').slice(0,100),amount:charge.amount};
 });
 const {status,paid}=data;
 requireValue(['preparing','packed','shipped','cancelled'].includes(status)&&typeof paid==='boolean','สถานะออเดอร์หรือการชำระเงินไม่ถูกต้อง');
 if(status==='packed'||status==='shipped')requireValue(paid&&items.every(item=>item.packed===item.quantity),'กรุณายืนยันรับชำระเงินและแพ็คสินค้าให้ครบก่อน');
 const rawTracking=String(data.tracking||'').replace(/\s+/g,'').toUpperCase();
 if(rawTracking&&!/^[A-Z]{2}[0-9]{9}TH$/.test(rawTracking))throw Error('เลขพัสดุไปรษณีย์ไทยไม่ถูกต้อง (ต้องมี 13 หลัก เช่น EL905650210TH หรือ WB124461185TH)');
 if(status==='shipped')requireValue(order.status==='packed'&&/^[A-Z]{2}[0-9]{9}TH$/.test(rawTracking),'กรุณาจัดเตรียมสินค้าให้เรียบร้อย และสแกนหรือกรอกเลขพัสดุไปรษณีย์ไทย 13 หลักก่อนเปลี่ยนเป็น "นำส่งแล้ว"');
 const tracking=rawTracking||null;
 const now=Date.now();
 const result=await query(env,'UPDATE orders SET status=?,paid=?,items_json=?,charges_json=?,tracking=?,updated_at=?,shipped_at=?,version=version+1 WHERE id=? AND version=?',status,+paid,JSON.stringify(items),JSON.stringify(charges),tracking,now,status==='shipped'?now:null,data.id,data.version).run();
 requireValue(result.meta.changes===1,'ออเดอร์ถูกแก้ไขจากที่อื่น กรุณาโหลดใหม่');
 return view(await row(env,data.id));
}
export async function orderStatus(request,env){
 const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
 if(request.method!=='POST')return Response.json({error:'Method not allowed'},{status:405,headers});
 const maxBytes=1024;
 if(Number(request.headers.get('Content-Length')||0)>maxBytes)return Response.json({error:'Request too large'},{status:413,headers});
 try{
  const raw=await request.text();
  if(raw.length>maxBytes)return Response.json({error:'Request too large'},{status:413,headers});
  const {id,token}=JSON.parse(raw);
  requireValue(typeof id==='string'&&typeof token==='string'&&idPattern.test(id)&&secretPattern.test(token),'Invalid order key');
  const order=await row(env,id),hash=await digest(token);
  if(!order||(order.shipped_at&&Date.now()-order.shipped_at>=retention)||(hash!==order.access_hash&&hash!==order.recovery_hash))return Response.json({order:null},{headers});
  return Response.json({order:view(order)},{headers});
 }catch{return Response.json({error:'Invalid request'},{status:400,headers})}
}

export async function orderArchive(path,data,env){
 if(path.endsWith('orders-export')){
  const orders=await list(env,'SELECT * FROM orders WHERE archived_version IS NULL OR archived_version<>version ORDER BY updated_at LIMIT 50');
  return {orders:orders.map(view)};
 }
 requireValue(path.endsWith('orders-ack')&&Array.isArray(data.orders)&&data.orders.length<=50,'ข้อมูลยืนยันการเก็บประวัติไม่ถูกต้อง');
 const statements=data.orders.map(({id,version})=>{
  requireValue(idPattern.test(id)&&Number.isInteger(version),'รายการยืนยันการเก็บประวัติไม่ถูกต้อง');
  return query(env,'UPDATE orders SET archived_version=? WHERE id=? AND version=?',version,id,version);
 });
 const cutoff=Date.now()-retention;
 statements.push(query(env,"DELETE FROM orders WHERE ((status='shipped' AND shipped_at<=?) OR (status='cancelled' AND updated_at<=?)) AND archived_version=version",cutoff,cutoff));
 await env.DB.batch(statements);
 return {ok:true};
}
