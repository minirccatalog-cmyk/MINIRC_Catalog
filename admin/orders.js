const viewOrders=document.getElementById('viewOrders');
const body=document.getElementById('orderDeskBody');
const notice=document.getElementById('orderDeskNotice');
let order,requestDraft,products=[],busy=false;
const money=value=>new Intl.NumberFormat('th-TH',{style:'currency',currency:'THB'}).format(value/100);
function node(tag,text){const element=document.createElement(tag);if(text!==undefined)element.textContent=text;return element}
function button(text,action){
 const element=node('button',text);
 element.type='button';
 element.onclick=()=>run(action);
 return element;
}
function field(type,value,label,change){
 const element=node('input');
 element.type=type;element.value=value??'';element.setAttribute('aria-label',label);
 if(type==='number'){element.min='0';element.step='0.01'}
 element.onchange=()=>change(element.value);
 return element;
}
async function rpc(method,data){
 const response=await fetch('/api/admin?action=rpc',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({method,args:data?[data]:[]})});
 const result=await response.json();
 if(!response.ok||!Object.hasOwn(result,'result'))throw Error(result.error||'ทำรายการไม่สำเร็จ');
 return result.result;
}
async function run(action){
 if(busy)return;
 busy=true;notice.textContent='';
 try{await action()}catch(error){notice.textContent=error.message}
 finally{busy=false}
}
const dashboard={search:'',status:'',paid:'',sort:'recent',page:1};
const dateFormat=new Intl.DateTimeFormat('th-TH',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Bangkok'});
function selectField(label,options,value,change){
 const input=node('select');
 input.setAttribute('aria-label',label);
 for(const [key,text] of options)input.add(new Option(text,key));
 input.value=value;
 input.onchange=()=>change(input.value);
 return input;
}
async function showList(){
 order=null;requestDraft=null;
 const controls=node('div');controls.className='order-filters';
 const search=field('search',dashboard.search,'ค้นหาคำสั่งซื้อ',()=>{});
 search.placeholder='ค้นหาเลขออเดอร์ เลขพัสดุ ชื่อสินค้า หรือ SKU';
 const tabs=node('div');tabs.className='order-summary';
 const results=node('div');results.className='order-results';
 const footer=node('div');footer.className='order-pagination';
 const headings=['ออเดอร์ / สินค้า','สถานะ','ชำระเงิน','ยอดรวม','อัปเดตล่าสุด'];
 let revision=0,timer;
 const filter=(key,value)=>{dashboard[key]=value;dashboard.page=1;void load()};
 search.oninput=()=>{
  dashboard.search=search.value;dashboard.page=1;revision++;
  clearTimeout(timer);timer=setTimeout(load,250);
 };
 controls.append(search,selectField('สถานะชำระเงิน',[['','การชำระเงินทั้งหมด'],['1','ชำระแล้ว'],['0','ยังไม่ชำระ']],dashboard.paid,value=>filter('paid',value)),
 selectField('เรียงคำสั่งซื้อ',[['recent','อัปเดตล่าสุด'],['new','ออเดอร์ใหม่สุด'],['old','ออเดอร์เก่าสุด'],['high','ยอดสูงสุด'],['low','ยอดต่ำสุด']],dashboard.sort,value=>filter('sort',value)));
 const history=button('ประวัติใน Google Sheets',async()=>{
  const {url}=await rpc('adminOrderHistory');
  if(!url)throw Error('ยังไม่มีประวัติใน Google Sheets');
  const link=node('a','เปิด Google Sheets');link.href=url;link.target='_blank';link.rel='noopener';notice.replaceChildren(link);
 });
 body.replaceChildren(tabs,controls,results,footer,button('ซิงก์ออเดอร์ลง Sheets',async()=>{
  const {count}=await rpc('adminOrderSync');
  notice.textContent=count?'ซิงก์ออเดอร์ '+count+' รายการแล้ว':'ไม่มีออเดอร์ใหม่ให้ซิงก์';
 }),history);
 async function load(){
  const request=++revision;
  results.setAttribute('aria-busy','true');
  try{
   const data=await rpc('adminOrderList',{...dashboard});
   if(request!==revision||!results.isConnected)return;
   dashboard.page=data.page;
   const states=[['','ทั้งหมด'],...Object.entries(statusNames)];
   const total=Object.values(data.counts).reduce((sum,count)=>sum+count,0);
   tabs.replaceChildren(...states.map(([key,label])=>{
    const tab=node('button',label+' '+(key?data.counts[key]||0:total));
    tab.type='button';tab.setAttribute('aria-pressed',String(dashboard.status===key));
    tab.onclick=()=>filter('status',key);
    return tab;
   }));
   const table=node('table'),head=node('thead'),headRow=node('tr'),rows=node('tbody');
   for(const heading of headings){const cell=node('th',heading);cell.scope='col';headRow.append(cell)}
   head.append(headRow);table.append(head,rows);
   for(const entry of data.orders){
    const row=node('tr'),first=node('td');
    const link=button('#'+entry.id.slice(0,8).toUpperCase(),async()=>{
     order=await rpc('adminOrderGet',{id:entry.id});render();
    });
    const items=entry.items.slice(0,2).map(item=>item.name).join(' · ');
    first.append(link,node('small',items+(entry.items.length>2?' และอีก '+(entry.items.length-2)+' รายการ':'')));
    if(entry.tracking)first.append(node('small',entry.tracking));
    const status=node('td',statusNames[entry.status]);status.dataset.status=entry.status;
    row.append(first,status,node('td',entry.paid?'ชำระแล้ว':'ยังไม่ชำระ'),node('td',money(entry.total)),node('td',dateFormat.format(entry.updatedAt)));
    [...row.cells].forEach((cell,index)=>cell.dataset.label=headings[index]);
    rows.append(row);
   }
   results.replaceChildren(data.orders.length?table:node('p','ไม่พบคำสั่งซื้อ'));
   const previous=node('button','ก่อนหน้า'),next=node('button','ถัดไป');
   previous.disabled=data.page<=1;next.disabled=data.page>=data.pages;
   previous.onclick=()=>{dashboard.page--;void load()};next.onclick=()=>{dashboard.page++;void load()};
   footer.replaceChildren(previous,node('span',data.total+' ออเดอร์ · หน้า '+data.page+'/'+data.pages),next);
  }catch(error){
   if(request===revision&&results.isConnected){results.replaceChildren(node('p',error.message));footer.replaceChildren()}
  }finally{if(request===revision)results.removeAttribute('aria-busy')}
 }
 await load();
}
const statusNames={preparing:'รอจัดเตรียม',packed:'จัดเตรียมเรียบร้อย',shipped:'จัดส่งแล้ว',cancelled:'ยกเลิก'};
function render(){
 const closed=order.status==='shipped'||order.status==='cancelled';
 body.replaceChildren(button('กลับไปรายการ',showList),node('h3','#'+order.id.slice(0,8)+' · '+statusNames[order.status]));
 for(const item of order.items){
  const row=node('div');row.className='order-desk-row';
  row.append(node('strong',item.sku+' · '+item.name));
  if(closed)row.append(node('span',item.quantity+' × '+money(item.price)));
  else row.append(
   field('number',item.quantity,'จำนวนที่สั่ง',value=>{item.quantity=+value;item.packed=Math.min(item.packed,item.quantity)}),
   field('number',item.price/100,'ราคาต่อชิ้น',value=>item.price=Math.round(+value*100)),
   field('number',item.packed,'จำนวนที่แพ็คแล้ว',value=>item.packed=+value),
   button('ลบสินค้า',()=>{order.items=order.items.filter(entry=>entry.id!==item.id);render()}));
  body.append(row);
 }
 if(!closed){
  body.append(button('เพิ่มสินค้าด้วย SKU',async()=>{
   const sku=prompt('SKU สินค้า')?.trim();if(!sku)return;
   const catalog=await rpc('adminList',sku);
   const product=catalog.products.find(entry=>entry.SKU.toLowerCase()===sku.toLowerCase());
   if(!product)throw Error('ไม่พบ SKU');
   const [item]=await rpc('adminOrderPreview',{items:[{id:product.Product_ID,quantity:1}]});
   if(order.items.some(entry=>entry.id===item.id))throw Error('สินค้านี้อยู่ในออเดอร์แล้ว');
   order.items.push({...item,price:item.price??0});render();
  }));
 }
 for(const charge of order.charges){
  const row=node('div');row.className='order-desk-row';
  if(closed)row.append(node('span',charge.label+' · '+charge.detail+' · '+money(charge.amount)));
  else row.append(field('text',charge.label,'ชื่อค่าใช้จ่าย',value=>charge.label=value),field('text',charge.detail,'รายละเอียด',value=>charge.detail=value),field('number',charge.amount/100,'ราคา',value=>charge.amount=Math.round(+value*100)),button('ลบค่าใช้จ่าย',()=>{order.charges=order.charges.filter(entry=>entry!==charge);render()}));
  body.append(row);
 }
 const total=order.items.reduce((sum,item)=>sum+item.price*item.quantity,0)+order.charges.reduce((sum,item)=>sum+item.amount,0);
 body.append(node('p','ยอดรวม '+money(total)));
 if(!closed){
  const paid=node('input');paid.type='checkbox';paid.checked=order.paid;paid.onchange=()=>order.paid=paid.checked;
  const label=node('label','ยืนยันรับชำระเงิน ');label.append(paid);
  body.append(label,button('เพิ่มค่าใช้จ่าย',()=>{order.charges.push({label:'ค่าจัดส่ง',detail:'ไปรษณีย์ไทย',amount:0});render()}),button('บันทึก',()=>save(order.status==='packed'?'preparing':order.status)),button('จัดเตรียมเรียบร้อย',()=>save('packed')));
  if(order.status==='packed'){
   const tracking=field('text',order.tracking,'เลขพัสดุไปรษณีย์ไทย',value=>order.tracking=value);
   tracking.placeholder='เลขพัสดุไปรษณีย์ไทย';
   body.append(tracking,button('สแกนบาร์โค้ด',()=>scan(tracking)),button('ยืนยันจัดส่ง',()=>{order.tracking=tracking.value;return save('shipped')}));
  }
  body.append(button('ยกเลิกออเดอร์',()=>{if(confirm('ยืนยันยกเลิกออเดอร์นี้?'))return save('cancelled')}));
 }
 if(order.tracking)body.append(node('p','ไปรษณีย์ไทย '+order.tracking));
 body.append(button('สร้างและคัดลอกลิงก์ติดตาม',async()=>{
  const {token}=await rpc('adminOrderShare',{id:order.id});
  const url=location.origin+'/#track='+order.id+'.'+token;
  const input=field('text',url,'ลิงก์ติดตาม',()=>{});input.readOnly=true;body.append(input);input.select();
  try{await navigator.clipboard.writeText(url);notice.textContent='คัดลอกลิงก์แล้ว'}catch{notice.textContent='เลือกลิงก์เพื่อคัดลอก'}
 }),button('ยกเลิกลิงก์ติดตามที่แชร์',async()=>{await rpc('adminOrderRevoke',{id:order.id});notice.textContent='ยกเลิกลิงก์แล้ว'}));
}
async function save(status){
 order=await rpc('adminOrderSave',{...order,status});render();notice.textContent='บันทึกออเดอร์แล้ว';
}
async function scan(input){
 const {BrowserMultiFormatReader}=await import('@zxing/browser');
 const reader=new BrowserMultiFormatReader();
 const video=node('video');video.playsInline=true;video.muted=true;body.append(video);
 let controls,timer;
 let close;
 try{
  const result=new Promise((resolve,reject)=>{
   close=()=>resolve(null);
   const observer=new MutationObserver(()=>{if(viewOrders.classList.contains('hidden'))resolve(null)});
   observer.observe(viewOrders,{attributes:true,attributeFilter:['class']});
   close=()=>observer.disconnect();
   timer=setTimeout(()=>reject(Error('ยังไม่พบเลขพัสดุ กรุณาลองใหม่')),20000);
   reader.decodeFromConstraints({video:{facingMode:{ideal:'environment'}}},video,(result,error,scanner)=>{
    controls=scanner;
    const text=result?.getText().trim().toUpperCase();
    if(text&&/^[A-Z]{2}[0-9]{9}TH$/.test(text))resolve(text);
   }).then(scanner=>{controls=scanner;if(!video.isConnected)scanner.stop()}).catch(reject);
  });
  const text=await result;
  if(text){input.value=text;input.focus()}
 }finally{
  clearTimeout(timer);
  close?.();
  controls?.stop();
  video.remove();
 }
}
async function open(){

 if(!location.hash.startsWith('#order='))return showList();
 requestDraft=JSON.parse(decodeURIComponent(location.hash.slice(7)));
 products=await rpc('adminOrderPreview',requestDraft);
 body.replaceChildren(node('h3','ตรวจสอบออเดอร์ #'+requestDraft.id.slice(0,8)));
 for(const product of products){
  body.append(node('p',product.sku+' · '+product.name+' × '+product.quantity+' · '+(product.price===null?'ระบุราคา':money(product.price))+' · '+product.availability));
  if(product.price===null)body.append(field('number','','ราคาต่อชิ้น',value=>{requestDraft.items.find(item=>item.id===product.id).price=Math.round(+value*100)}));
 }
 body.append(button('รับออเดอร์',async()=>{
  order=await rpc('adminOrderAccept',requestDraft);
  history.replaceState(null,'',location.pathname+location.search);
  render();notice.textContent='รับออเดอร์แล้ว';
 }));
}
const ordersTab=document.getElementById('openOrderDesk');
ordersTab.addEventListener('click',()=>void run(open));
const gate=document.getElementById('loginGate');
if(location.hash.startsWith('#order=')){
 const observer=new MutationObserver(openWhenSignedIn);
 function openWhenSignedIn(){
  if(gate.style.display!=='none')return;
  observer.disconnect();
  ordersTab.click();
 }
 observer.observe(gate,{attributes:true,attributeFilter:['style']});
 openWhenSignedIn();
}
