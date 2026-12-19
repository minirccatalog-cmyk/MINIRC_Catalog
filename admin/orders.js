const viewOrders=document.getElementById('viewOrders');
const body=document.getElementById('orderDeskBody');
const results=document.getElementById('orderDeskResults');
const footer=document.getElementById('orderDeskFooter');
const tabsBox=document.getElementById('orderStatusTabs');
const listNotice=document.getElementById('orderDeskNotice');
const drawerNotice=document.getElementById('orderDrawerNotice');
const drawerTitle=document.getElementById('orderDrawerTitle');
const drawerStatus=document.getElementById('orderDrawerStatus');
const drawerFooter=document.getElementById('orderDrawerFooter');
const drawerCancelBtn=document.getElementById('orderCancelBtn');
const drawerScroll=document.getElementById('orderDrawerScroll');
const searchInput=document.getElementById('orderSearch');
const paidFilter=document.getElementById('orderPaidFilter');
const sortFilter=document.getElementById('orderSortFilter');
const syncBtn=document.getElementById('syncOrdersBtn');
const historyBtn=document.getElementById('orderHistoryBtn');
const navBadge=document.getElementById('navOrderCount');
const ordersTab=document.getElementById('openOrderDesk');

const demoMode=!window.google?.script?.run&&['localhost','127.0.0.1'].includes(location.hostname);
const money=value=>new Intl.NumberFormat('th-TH',{style:'currency',currency:'THB'}).format((value||0)/100);
const dateFormat=new Intl.DateTimeFormat('th-TH',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Bangkok'});
const statusNames={preparing:'รอจัดเตรียม',packed:'จัดเตรียมเรียบร้อย',shipped:'นำส่งแล้ว',cancelled:'ยกเลิก'};
const availNames={in_stock:'พร้อมจำหน่าย',out_of_stock:'สินค้าหมด',preorder:'สั่งจอง',unknown:'สอบถามสถานะ'};
const pubNames={published:'เผยแพร่',draft:'ฉบับร่าง',hidden:'ซ่อนสินค้า'};

let order=null,requestDraft=null,busy=false,listRevision=0,searchTimer=null,activeScanStop=null;
const dashboard={search:'',status:'',paid:'',sort:'recent',page:1};

const nowTs=Date.now();
const demoOrders=[
 {
  id:'a8f2c109000000000000000000000001',status:'preparing',paid:true,version:1,tracking:null,
  createdAt:nowTs-7200000,updatedAt:nowTs-1800000,shippedAt:null,
  items:[
   {id:'demo-m1',sku:'MTR-2212',name:'มอเตอร์บัสเลส 2212 980KV',nameEn:'2212 980KV Motor',price:45000,quantity:2,packed:2,availability:'in_stock',publication:'published'},
   {id:'demo-p1',sku:'PRP-1045',name:'ใบพัด 10 นิ้ว',nameEn:'10in Propeller',price:2500,quantity:2,packed:0,availability:'in_stock',publication:'published'}
  ],
  charges:[{label:'ค่าจัดส่ง',detail:'ไปรษณีย์ไทย',amount:5000}]
 },
 {
  id:'b7d4e201000000000000000000000002',status:'packed',paid:true,version:2,tracking:null,
  createdAt:nowTs-14400000,updatedAt:nowTs-3600000,shippedAt:null,
  items:[
   {id:'demo-b1',sku:'BAT-LP3S-2200',name:'แบตเตอรี่ LiPo 3S 2200mAh',nameEn:'LiPo 3S 2200mAh',price:89000,quantity:1,packed:1,availability:'in_stock',publication:'published'}
  ],
  charges:[{label:'ค่าจัดส่ง',detail:'ไปรษณีย์ไทย',amount:6000}]
 },
 {
  id:'c3a9f118000000000000000000000003',status:'shipped',paid:true,version:3,tracking:'EA123456789TH',
  createdAt:nowTs-86400000,updatedAt:nowTs-10800000,shippedAt:nowTs-10800000,
  items:[
   {id:'demo-s1',sku:'SRV-MG996R',name:'เซอร์โวมอเตอร์ MG996R',nameEn:'MG996R Servo',price:18000,quantity:4,packed:4,availability:'in_stock',publication:'published'}
  ],
  charges:[{label:'ค่าจัดส่ง',detail:'ไปรษณีย์ไทย',amount:6000}]
 }
];

function demoCalcTotal(o){
 return o.items.reduce((s,i)=>s+i.price*i.quantity,0)+o.charges.reduce((s,c)=>s+c.amount,0);
}

function demoRpc(method,data){
 if(method==='adminOrderList'){
  const q=String(data?.search||'').trim().replace(/^#/,'').toLowerCase();
  const base=demoOrders.filter(o=>{
   if(data?.paid==='1'&&!o.paid)return false;
   if(data?.paid==='0'&&o.paid)return false;
   if(q&&!o.id.includes(q)&&!String(o.tracking||'').toLowerCase().includes(q)&&!o.items.some(i=>[i.sku,i.name,i.nameEn].join(' ').toLowerCase().includes(q)))return false;
   return true;
  });
  const counts={};
  for(const o of demoOrders)counts[o.status]=(counts[o.status]||0)+1;
  const filtered=data?.status?base.filter(o=>o.status===data.status):base;
  const sorted=[...filtered].sort((a,b)=>{
   if(data?.sort==='new')return b.createdAt-a.createdAt;
   if(data?.sort==='old')return a.createdAt-b.createdAt;
   if(data?.sort==='high')return demoCalcTotal(b)-demoCalcTotal(a);
   if(data?.sort==='low')return demoCalcTotal(a)-demoCalcTotal(b);
   return b.updatedAt-a.updatedAt;
  });
  return {orders:sorted.map(o=>({...structuredClone(o),total:demoCalcTotal(o)})),counts,page:1,pages:1,total:sorted.length};
 }
 if(method==='adminOrderGet'){
  const found=demoOrders.find(o=>o.id===data?.id);
  if(!found)throw Error('ไม่พบคำสั่งซื้อ');
  return {...structuredClone(found),total:demoCalcTotal(found)};
 }
 if(method==='adminOrderSave'){
  const idx=demoOrders.findIndex(o=>o.id===data?.id);
  if(idx<0)throw Error('ไม่พบคำสั่งซื้อ');
  const prev=demoOrders[idx];
  if(data.version!==prev.version)throw Error('ออเดอร์ถูกแก้ไขจากที่อื่น กรุณาโหลดใหม่');
  if(!data.items?.length)throw Error('จำนวนรายการสินค้าต้องอยู่ระหว่าง 1–40 รายการ');
  if((data.status==='packed'||data.status==='shipped')&&(!data.paid||!data.items.every(i=>i.packed===i.quantity))){
   throw Error('กรุณายืนยันรับชำระเงินและแพ็คสินค้าให้ครบก่อน');
  }
  const rawTracking=String(data.tracking||'').replace(/\s+/g,'').toUpperCase();
  if(rawTracking&&!/^[A-Z]{2}[0-9]{9}TH$/.test(rawTracking)){
   throw Error('เลขพัสดุไปรษณีย์ไทยไม่ถูกต้อง (ต้องมี 13 หลัก เช่น EL905650210TH หรือ WB124461185TH)');
  }
  if(data.status==='shipped'&&!/^[A-Z]{2}[0-9]{9}TH$/.test(rawTracking)){
   throw Error('กรุณาสแกนบาร์โค้ดหรือกรอกเลขพัสดุไปรษณีย์ไทย 13 หลักก่อนเปลี่ยนเป็น "นำส่งแล้ว"');
  }
  const tracking=rawTracking||null;
  const next={...structuredClone(data),tracking,version:prev.version+1,updatedAt:Date.now(),shippedAt:data.status==='shipped'?Date.now():prev.shippedAt};
  demoOrders[idx]=next;
  return {...structuredClone(next),total:demoCalcTotal(next)};
 }
 if(method==='adminOrderShare')return {token:'d'.repeat(64)};
 if(method==='adminOrderRevoke')return {token:null};
 if(method==='adminOrderHistory')return {url:null};
 if(method==='adminOrderSync')return {count:0};
 if(method==='adminOrderPreview'){
  return (data?.items||[]).map(item=>({id:item.id,sku:'DEMO-SKU',name:'สินค้าทดสอบ',nameEn:'Demo Item',price:45000,quantity:item.quantity,packed:0,availability:'in_stock',publication:'published'}));
 }
 if(method==='adminOrderAccept'){
  const created={id:data.id,status:'preparing',paid:false,version:1,tracking:null,createdAt:Date.now(),updatedAt:Date.now(),shippedAt:null,items:(data.items||[]).map(i=>({id:i.id,sku:'DEMO-SKU',name:'สินค้าทดสอบ',nameEn:'Demo Item',price:i.price??45000,quantity:i.quantity,packed:0,availability:'in_stock',publication:'published'})),charges:[]};
  demoOrders.unshift(created);
  return {...structuredClone(created),total:demoCalcTotal(created)};
 }
 if(method==='adminList')return {products:[]};
 throw Error('โหมดสาธิตยังไม่รองรับคำสั่งนี้');
}

function el(tag,cls,text){
 const n=document.createElement(tag);
 if(cls)n.className=cls;
 if(text!==undefined)n.textContent=String(text);
 return n;
}
const opBarBox=document.getElementById('operation');
const opTitle=document.getElementById('operationTitle');
const opDetail=document.getElementById('operationDetail');
const opBar=document.getElementById('operationBar');
const toastBox=document.getElementById('adminToast');
const toastText=document.getElementById('toastText');
const orderDrawerEl=document.getElementById('orderDrawer');
let orderToastTimer=null;

function setProgress(title,detail=''){
 if(!opBarBox)return;
 opBarBox.classList.remove('hidden');
 if(opTitle)opTitle.textContent=title;
 if(opDetail)opDetail.textContent=detail;
 if(opBar){opBar.classList.add('indeterminate');opBar.style.transform=''}
}
function clearProgress(){
 if(opBarBox)opBarBox.classList.add('hidden');
}
function showToast(text,error=false){
 if(!toastBox||!toastText)return;
 toastText.textContent=text;
 toastBox.classList.remove('hidden');
 toastBox.classList.toggle('error',error);
 clearTimeout(orderToastTimer);
 orderToastTimer=setTimeout(()=>toastBox.classList.add('hidden'),5000);
}
function setDrawerBusy(flag,activeBtn=null){
 if(orderDrawerEl)orderDrawerEl.classList.toggle('loading',flag);
 for(const btn of drawerFooter.querySelectorAll('button')){
  btn.disabled=flag;
  if(!flag){btn.classList.remove('is-saving');btn.querySelector('.btn-spinner')?.remove()}
 }
 if(flag&&activeBtn){
  activeBtn.classList.add('is-saving');
  if(!activeBtn.querySelector('.btn-spinner')){
   const sp=document.createElement('span');sp.className='btn-spinner';sp.setAttribute('aria-hidden','true');
   activeBtn.prepend(sp);
  }
 }
}
function flashAttention(nodes){
 for(const n of nodes){
  if(!n)continue;
  n.classList.remove('order-attention');
  void n.offsetWidth;
  n.classList.add('order-attention');
  setTimeout(()=>n.classList.remove('order-attention'),1500);
 }
 if(nodes[0])nodes[0].scrollIntoView({behavior:'smooth',block:'center'});
}
function showNotice(target,text,error=false){
 if(!text){target.textContent='';target.className='notice hidden';return}
 target.textContent=text;
 target.className='notice'+(error?' err':'');
}
function calcTotal(o){
 if(!o)return 0;
 return o.items.reduce((s,i)=>s+(Number.isFinite(i.price)?i.price:0)*(Number.isFinite(i.quantity)?i.quantity:0),0)
  +o.charges.reduce((s,c)=>s+(Number.isFinite(c.amount)?c.amount:0),0);
}
function packedStats(o){
 const total=o.items.reduce((s,i)=>s+(Number.isFinite(i.quantity)?i.quantity:0),0);
 const done=o.items.reduce((s,i)=>s+Math.min(i.quantity,Number.isFinite(i.packed)?i.packed:0),0);
 return {done,total,all:o.items.length>0&&o.items.every(i=>i.packed===i.quantity)};
}
function updateBadge(counts){
 if(!navBadge)return;
 navBadge.textContent=String((counts?.preparing||0)+(counts?.packed||0));
}
async function rpc(method,data){
 if(demoMode)return demoRpc(method,data);
 const response=await fetch('/api/admin?action=rpc',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({method,args:data===undefined?[]:[data]})});
 if(response.status===401){location.reload();throw Error('กรุณาเข้าสู่ระบบอีกครั้ง')}
 const result=await response.json();
 if(!response.ok||!Object.hasOwn(result,'result'))throw Error(result.error||'ทำรายการไม่สำเร็จ');
 return result.result;
}
async function run(action,target=listNotice,label='กำลังดำเนินการ',activeBtn=null){
 if(busy)return;
 busy=true;
 const inDrawer=target===drawerNotice;
 setProgress(label,'กรุณารอสักครู่');
 if(inDrawer)setDrawerBusy(true,activeBtn);
 try{await action()}
 catch(err){
  showNotice(target,err.message,true);
  showToast(err.message,true);
  if(inDrawer)drawerScroll.scrollTo({top:0,behavior:'smooth'});
 }finally{
  busy=false;
  clearProgress();
  if(inDrawer)setDrawerBusy(false);
 }
}

function openDrawer(){
 viewOrders.classList.add('order-editing');
 drawerScroll.scrollTop=0;
}
function closeDrawer(){
 if(activeScanStop){activeScanStop();activeScanStop=null}
 viewOrders.classList.remove('order-editing');
 showNotice(drawerNotice,'');
 order=null;requestDraft=null;
 highlightSelectedRow();
}
function highlightSelectedRow(){
 for(const row of results.querySelectorAll('tbody tr')){
  row.classList.toggle('selected',Boolean(order&&row.dataset.id===order.id));
 }
}

document.getElementById('orderDrawerClose').onclick=closeDrawer;
document.getElementById('orderDrawerBackdrop').onclick=closeDrawer;

function renderTabs(counts){
 const states=[['','ทั้งหมด'],...Object.entries(statusNames)];
 const total=Object.values(counts||{}).reduce((sum,n)=>sum+n,0);
 tabsBox.replaceChildren(...states.map(([key,label])=>{
  const btn=el('button','tab'+(dashboard.status===key?' active':''));
  btn.type='button';btn.setAttribute('role','tab');btn.setAttribute('aria-selected',String(dashboard.status===key));
  btn.append(el('span','',label),el('span','tab-count',key?counts?.[key]||0:total));
  btn.onclick=()=>{dashboard.status=key;dashboard.page=1;void loadList()};
  return btn;
 }));
}

async function loadList(){
 const reqId=++listRevision;
 results.setAttribute('aria-busy','true');
 try{
  const data=await rpc('adminOrderList',{...dashboard});
  if(reqId!==listRevision)return;
  dashboard.page=data.page;
  renderTabs(data.counts);
  updateBadge(data.counts);

  if(!data.orders.length){
   results.replaceChildren(el('div','placeholder','ไม่พบคำสั่งซื้อตามเงื่อนไข'));
  }else{
   const table=el('table'),thead=el('thead'),hrow=el('tr'),tbody=el('tbody');
   const headings=['ออเดอร์ / สินค้า','สถานะ','การชำระเงิน','ยอดรวม','อัปเดตล่าสุด'];
   for(const h of headings){const th=el('th','',h);th.scope='col';hrow.append(th)}
   thead.append(hrow);table.append(thead,tbody);

   for(const entry of data.orders){
    const tr=el('tr',order&&order.id===entry.id?'selected':'');
    tr.dataset.id=entry.id;
    const td1=el('td');
    const idBtn=el('button','order-id-btn','#'+entry.id.slice(0,8).toUpperCase());
    idBtn.type='button';
    const summary=entry.items.slice(0,2).map(i=>i.name).join(' · ')+(entry.items.length>2?' และอีก '+(entry.items.length-2)+' รายการ':'');
    td1.append(idBtn,el('small','',summary));
    if(entry.tracking)td1.append(el('small','','พัสดุ: '+entry.tracking));

    const td2=el('td');
    td2.append(el('span','order-pill '+entry.status,statusNames[entry.status]||entry.status));

    const td3=el('td');
    td3.append(el('span','order-pill '+(entry.paid?'paid':'unpaid'),entry.paid?'ชำระแล้ว':'ยังไม่ชำระ'));

    const td4=el('td','',money(entry.total));
    td4.style.fontWeight='700';

    const td5=el('td','',dateFormat.format(entry.updatedAt));
    td5.style.color='var(--muted)';td5.style.fontSize='12px';

    tr.append(td1,td2,td3,td4,td5);
    [...tr.cells].forEach((c,i)=>c.dataset.label=headings[i]);
    tr.onclick=()=>void run(async()=>{
     showNotice(drawerNotice,'');
     order=await rpc('adminOrderGet',{id:entry.id});
     renderOrder();openDrawer();highlightSelectedRow();
    },listNotice);
    tbody.append(tr);
   }
   results.replaceChildren(table);
  }

  const prev=el('button','','ก่อนหน้า'),next=el('button','','ถัดไป');
  prev.disabled=data.page<=1;next.disabled=data.page>=data.pages;
  prev.onclick=()=>{dashboard.page--;void loadList()};
  next.onclick=()=>{dashboard.page++;void loadList()};
  footer.replaceChildren(prev,el('span','',data.total+' ออเดอร์ · หน้า '+data.page+'/'+data.pages),next);
 }catch(err){
  if(reqId===listRevision){
   results.replaceChildren(el('div','placeholder',err.message));
   footer.replaceChildren();
  }
 }finally{
  if(reqId===listRevision)results.removeAttribute('aria-busy');
 }
}

searchInput.oninput=()=>{
 dashboard.search=searchInput.value;dashboard.page=1;listRevision++;
 clearTimeout(searchTimer);searchTimer=setTimeout(()=>void loadList(),250);
};
paidFilter.onchange=()=>{dashboard.paid=paidFilter.value;dashboard.page=1;void loadList()};
sortFilter.onchange=()=>{dashboard.sort=sortFilter.value;dashboard.page=1;void loadList()};

syncBtn.onclick=()=>void run(async()=>{
 const {count}=await rpc('adminOrderSync');
 showNotice(listNotice,count?'ซิงก์ออเดอร์ '+count+' รายการลง Google Sheets แล้ว':'ไม่มีออเดอร์ใหม่ให้ซิงก์');
},listNotice);

historyBtn.onclick=()=>void run(async()=>{
 const {url}=await rpc('adminOrderHistory');
 if(!url)throw Error('ยังไม่มีประวัติใน Google Sheets (ลองกดซิงก์ออเดอร์ก่อน)');
 listNotice.replaceChildren();
 listNotice.className='notice';
 const a=el('a','','เปิดประวัติออเดอร์ใน Google Sheets ↗');
 a.href=url;a.target='_blank';a.rel='noopener noreferrer';
 listNotice.append(a);
},listNotice);

function labeledInput(labelText,type,value,opts,onInput){
 const lbl=el('label','',labelText);
 const inp=el('input');
 inp.type=type;inp.value=value??'';
 if(opts?.min!==undefined)inp.min=String(opts.min);
 if(opts?.max!==undefined)inp.max=String(opts.max);
 if(opts?.step!==undefined)inp.step=String(opts.step);
 if(opts?.placeholder)inp.placeholder=opts.placeholder;
 inp.oninput=()=>onInput(inp.value,inp);
 lbl.append(inp);
 return {lbl,inp};
}

function renderStepper(o){
 const wrap=el('div','order-stepper');
 const allPacked=packedStats(o).all;
 const steps=[
  {num:'1',text:'ชำระเงิน',state:o.paid?'done':o.status==='cancelled'?'':'active'},
  {num:'2',text:'แพ็คสินค้า (จัดเตรียมเรียบร้อย)',state:o.status==='packed'||o.status==='shipped'||allPacked?'done':o.paid&&o.status==='preparing'?'active':''},
  {num:'3',text:'นำส่งแล้ว (ไปรษณีย์ไทย)',state:o.status==='shipped'?'done':o.status==='packed'?'active':''}
 ];
 for(const s of steps){
  const node=el('div','order-step '+s.state);
  node.append(el('span','order-step-dot',s.state==='done'?'✓':s.num),el('span','',s.text));
  wrap.append(node);
 }
 return wrap;
}

function renderOrder(){
 if(!order)return;
 const closed=order.status==='shipped'||order.status==='cancelled';
 drawerTitle.textContent='#'+order.id.slice(0,8).toUpperCase();
 drawerStatus.className='order-pill '+order.status;
 drawerStatus.textContent=statusNames[order.status]||order.status;

 drawerCancelBtn.classList.toggle('hidden',closed);
 drawerCancelBtn.onclick=()=>{
  if(confirm('ยืนยันยกเลิกออเดอร์ #'+order.id.slice(0,8).toUpperCase()+' ?'))void save('cancelled',drawerCancelBtn);
 };

 const sections=[];
 sections.push(renderStepper(order));

 // Readiness checklist when preparing
 const readinessBox=el('div','order-readiness');
 const payItem=el('div','order-readiness-item');
 const packItem=el('div','order-readiness-item');
 const refreshReadiness=()=>{
  const ps=packedStats(order);
  const ready=Boolean(order.paid&&ps.all);
  readinessBox.classList.toggle('is-ready',ready);
  payItem.className='order-readiness-item '+(order.paid?'ok':'todo');
  payItem.textContent=order.paid?'✓ ยืนยันรับชำระเงินแล้ว':'○ ยังไม่ได้ยืนยันรับชำระเงิน — ติ๊กช่องด้านล่าง';
  packItem.className='order-readiness-item '+(ps.all?'ok':'todo');
  packItem.textContent=ps.all?'✓ แพ็คสินค้าครบแล้ว ('+ps.done+'/'+ps.total+' ชิ้น)':'○ แพ็คแล้ว '+ps.done+'/'+ps.total+' ชิ้น — กดปุ่ม "แพ็คครบทั้งหมด" หรือกรอกจำนวนที่แพ็ค';
 };
 if(order.status==='preparing'){
  refreshReadiness();
  readinessBox.append(payItem,packItem);
  sections.push(readinessBox);
 }

 // Payment toggle card
 const totalEl=el('strong','',money(calcTotal(order)));
 const refreshTotal=()=>{totalEl.textContent=money(calcTotal(order))};

 if(!closed){
  const payCard=el('div','order-pay-card'+(order.paid?' is-paid':''));
  const payLbl=el('label','',order.paid?'ยืนยันรับชำระเงินแล้ว':'ยืนยันรับชำระเงิน');
  const payCb=el('input');payCb.type='checkbox';payCb.checked=order.paid;
  payCb.onchange=()=>{order.paid=payCb.checked;renderOrder()};
  payLbl.append(payCb);payCard.append(payLbl);
  sections.push(payCard);
 }

 // Items section
 const itemSec=el('div','order-section');
 const itemHead=el('div','order-section-head');
 itemHead.append(el('h3','','รายการสินค้า ('+order.items.length+')'));
 if(!closed){
  const btnGroup=el('div','order-head-actions');
  const packAll=el('button','order-pack-all','แพ็คครบทั้งหมด');
  packAll.type='button';
  packAll.onclick=()=>{
   for(const i of order.items)i.packed=i.quantity;
   renderOrder();
  };
  const addSku=el('button','','+ เพิ่ม SKU');
  addSku.type='button';
  addSku.onclick=()=>void run(async()=>{
   const sku=prompt('กรอก SKU สินค้าที่ต้องการเพิ่ม')?.trim();if(!sku)return;
   const catalog=await rpc('adminList',sku);
   const product=catalog.products?.find(p=>p.SKU.toLowerCase()===sku.toLowerCase());
   if(!product)throw Error('ไม่พบ SKU "'+sku+'"');
   const [item]=await rpc('adminOrderPreview',{items:[{id:product.Product_ID,quantity:1}]});
   if(order.items.some(x=>x.id===item.id))throw Error('สินค้านี้อยู่ในออเดอร์แล้ว');
   order.items.push({...item,price:item.price??0,packed:0});
   renderOrder();
  },drawerNotice);
  btnGroup.append(packAll,addSku);
  itemHead.append(btnGroup);
 }
 itemSec.append(itemHead);

  for(const item of order.items){
  const card=el('div','order-item-card'+(item.packed===item.quantity?' is-packed':''));
  card.dataset.itemId=item.id;
  const head=el('div','order-item-head');
  const titleWrap=el('div');
  titleWrap.append(el('strong','',item.name),el('small','','SKU: '+item.sku));
  head.append(titleWrap);
  if(!closed){
   const del=el('button','danger','ลบ');del.type='button';del.style.padding='5px 9px';del.style.fontSize='11px';
   del.disabled=order.items.length<=1;
   del.onclick=()=>{order.items=order.items.filter(x=>x.id!==item.id);renderOrder()};
   head.append(del);
  }
  card.append(head);

  if(closed){
   card.append(el('div','subtle',item.quantity+' ชิ้น × '+money(item.price)+' = '+money(item.price*item.quantity)+' (แพ็ค '+item.packed+'/'+item.quantity+')'));
  }else{
   const grid=el('div','order-item-fields');
   let packedRef;
   const qtyField=labeledInput('จำนวนสั่ง','number',item.quantity,{min:1,max:999,step:1},v=>{
    const q=Math.max(1,Math.min(999,Math.trunc(Number(v))||1));
    item.quantity=q;
    if(item.packed>q)item.packed=q;
    if(packedRef){packedRef.max=String(q);packedRef.value=String(item.packed)}
    card.classList.toggle('is-packed',item.packed===item.quantity);
    refreshTotal();if(order.status==='preparing')refreshReadiness();
   });
   const priceField=labeledInput('ราคา/ชิ้น (฿)','number',(item.price/100).toFixed(2),{min:0,step:'0.01'},v=>{
    item.price=Math.max(0,Math.round((Number(v)||0)*100));
    refreshTotal();
   });
   const packedField=labeledInput('แพ็คแล้ว','number',item.packed,{min:0,max:item.quantity,step:1},v=>{
    const p=Math.max(0,Math.min(item.quantity,Math.trunc(Number(v))||0));
    item.packed=p;
    card.classList.toggle('is-packed',item.packed===item.quantity);
    if(order.status==='preparing')refreshReadiness();
   });
   packedRef=packedField.inp;
   grid.append(qtyField.lbl,priceField.lbl,packedField.lbl);
   card.append(grid);
  }
  itemSec.append(card);
 }
 sections.push(itemSec);

 // Charges section
 const chargeSec=el('div','order-section');
 const chargeHead=el('div','order-section-head');
 chargeHead.append(el('h3','','ค่าใช้จ่ายเพิ่มเติม'));
 if(!closed){
  const addCharge=el('button','','+ เพิ่มค่าใช้จ่าย');
  addCharge.type='button';addCharge.style.fontSize='12px';addCharge.style.padding='6px 11px';
  addCharge.onclick=()=>{order.charges.push({label:'ค่าจัดส่ง',detail:'ไปรษณีย์ไทย',amount:0});renderOrder()};
  chargeHead.append(addCharge);
 }
 chargeSec.append(chargeHead);

 for(const charge of order.charges){
  const card=el('div','order-item-card');
  if(closed){
   card.append(el('div','subtle',charge.label+(charge.detail?' · '+charge.detail:'')+' — '+money(charge.amount)));
  }else{
   const head=el('div','order-item-head');
   head.append(el('strong','',charge.label||'ค่าใช้จ่าย'));
   const del=el('button','danger','ลบ');del.type='button';del.style.padding='5px 9px';del.style.fontSize='11px';
   del.onclick=()=>{order.charges=order.charges.filter(c=>c!==charge);renderOrder()};
   head.append(del);
   const grid=el('div','order-charge-fields');
   const l1=labeledInput('ชื่อค่าใช้จ่าย','text',charge.label,{placeholder:'เช่น ค่าจัดส่ง'},v=>{charge.label=v});
   const l2=labeledInput('รายละเอียด','text',charge.detail,{placeholder:'เช่น ไปรษณีย์ไทย'},v=>{charge.detail=v});
   const l3=labeledInput('จำนวนเงิน (฿)','number',(charge.amount/100).toFixed(2),{min:0,step:'0.01'},v=>{charge.amount=Math.max(0,Math.round((Number(v)||0)*100));refreshTotal()});
   grid.append(l1.lbl,l2.lbl,l3.lbl);
   card.append(head,grid);
  }
  chargeSec.append(card);
 }
 sections.push(chargeSec);

 // Total summary card
 const totalCard=el('div','order-total-card');
 totalCard.append(el('span','','ยอดรวมสุทธิ'),totalEl);
 sections.push(totalCard);

 // Tracking & Share section
 const trackBox=el('div','order-tracking-box');
 trackBox.id='orderTrackingBox';
 trackBox.append(el('h3','','การจัดส่งและลิงก์ติดตาม'));
 let trackInputEl=null;
 if(order.status==='preparing'||order.status==='packed'){
  if(order.status==='preparing'){
   trackBox.append(el('p','order-guide','แปะสติ๊กเกอร์ไปรษณีย์ไทยบนกล่องแล้ว สามารถสแกนบาร์โค้ดหรือกรอกเลขพัสดุเก็บไว้ได้ทันทีตั้งแต่ขั้นตอนนี้ (ระบบตัดช่องว่างให้อัตโนมัติ) จากนั้นกด "จัดเตรียมเรียบร้อย"'));
  }else if(order.tracking){
   trackBox.append(el('p','order-guide is-done','✓ บันทึกเลขพัสดุ '+order.tracking+' ไว้แล้ว — เมื่อนำพัสดุไปส่งที่ไปรษณีย์ไทยเสร็จ กดปุ่ม "ยืนยันนำส่งแล้ว" ได้ทันที (ไม่ต้องสแกนซ้ำ)'));
  }else{
   trackBox.append(el('p','order-guide is-ship','กรุณาสแกนบาร์โค้ดหรือกรอกเลขพัสดุไปรษณีย์ไทย 13 หลักด้านล่าง จึงจะกดปุ่ม "ยืนยันนำส่งแล้ว" ได้'));
  }
  const lbl=el('label','','เลขพัสดุไปรษณีย์ไทย (ไม่บังคับตอนแพ็ค · บังคับก่อนนำส่ง)');
  const row=el('div','order-tracking-row');
  const trackInput=el('input');trackInput.type='text';trackInput.value=order.tracking||'';trackInput.placeholder='เช่น EL905650210TH หรือ WB124461185TH';
  trackInput.setAttribute('aria-label','เลขพัสดุไปรษณีย์ไทย');
  trackInput.oninput=()=>{order.tracking=trackInput.value.replace(/\s+/g,'').toUpperCase()};
  trackInputEl=trackInput;
  const scanBtn=el('button','','สแกนบาร์โค้ด');scanBtn.type='button';
  const scanHolder=el('div');
  scanBtn.onclick=()=>void run(()=>scanBarcode(trackInput,scanHolder),drawerNotice,'กำลังเปิดกล้องสแกนบาร์โค้ด');
  row.append(trackInput,scanBtn);
  lbl.append(row);
  trackBox.append(lbl,scanHolder);
 }else if(order.status==='shipped'&&order.tracking){
  trackBox.append(el('p','order-guide is-done','✓ นำส่งแล้ว · เลขพัสดุไปรษณีย์ไทย: '+order.tracking+' (สถานะสุดท้ายของออเดอร์)'));
 }else if(order.tracking){
  trackBox.append(el('p','subtle','เลขพัสดุไปรษณีย์ไทย: '+order.tracking));
 }

 const shareBox=el('div','order-share-box');
 const shareLinkHolder=el('div');
 const shareActions=el('div','order-head-actions');
 const shareBtn=el('button','','สร้างและคัดลอกลิงก์ติดตาม');shareBtn.type='button';
 shareBtn.onclick=()=>void run(async()=>{
  const {token}=await rpc('adminOrderShare',{id:order.id});
  const url=location.origin+'/#track='+order.id+'.'+token;
  const input=el('input');input.type='text';input.readOnly=true;input.value=url;input.setAttribute('aria-label','ลิงก์ติดตาม');
  input.onfocus=()=>input.select();
  shareLinkHolder.replaceChildren(input);
  input.select();
  try{await navigator.clipboard.writeText(url);showNotice(drawerNotice,'คัดลอกลิงก์ติดตามใหม่แล้ว (ลิงก์เก่าที่เคยแชร์จะถูกยกเลิกอัตโนมัติ)')}
  catch{showNotice(drawerNotice,'เลือกลิงก์เพื่อคัดลอก (ลิงก์เก่าที่เคยแชร์จะถูกยกเลิกอัตโนมัติ)')}
 },drawerNotice);
 const revokeBtn=el('button','quiet','ยกเลิกลิงก์ที่แชร์');revokeBtn.type='button';
 revokeBtn.onclick=()=>void run(async()=>{
  await rpc('adminOrderRevoke',{id:order.id});
  shareLinkHolder.replaceChildren();
  showNotice(drawerNotice,'ยกเลิกลิงก์ติดตามที่แชร์แล้ว');
 },drawerNotice);
 shareActions.append(shareBtn,revokeBtn);
 shareBox.append(shareActions,el('p','subtle','หมายเหตุ: การสร้างลิงก์ติดตามใหม่จะแทนที่ลิงก์ติดตามเดิมที่เคยสร้างไว้'),shareLinkHolder);
 trackBox.append(shareBox);
 sections.push(trackBox);

 body.replaceChildren(...sections);

 // Sticky footer
 const fNodes=[];
 if(!closed){
  if(order.status==='packed'){
   const revert=el('button','quiet','ย้อนกลับรอจัดเตรียม');revert.type='button';
   revert.onclick=()=>void save('preparing',revert);
   fNodes.push(revert);
  }
  const saveBtn=el('button','','บันทึก');saveBtn.type='button';
  saveBtn.onclick=()=>void save(order.status,saveBtn);
  fNodes.push(saveBtn);
  if(order.status==='preparing'){
   const packBtn=el('button','primary','จัดเตรียมเรียบร้อย');packBtn.type='button';
   packBtn.onclick=()=>void save('packed',packBtn,trackInputEl);
   fNodes.push(packBtn);
  }else if(order.status==='packed'){
   const shipBtn=el('button','primary','ยืนยันนำส่งแล้ว');shipBtn.type='button';
   shipBtn.onclick=()=>void save('shipped',shipBtn,trackInputEl);
   fNodes.push(shipBtn);
  }
 }else{
  const closeBtn=el('button','primary','ปิดหน้าต่าง');closeBtn.type='button';
  closeBtn.onclick=closeDrawer;
  fNodes.push(closeBtn);
 }
 drawerFooter.replaceChildren(...fNodes);
}

async function save(nextStatus,activeBtn=null,trackInputEl=null){
 // Client-side pre-flight validation with immediate popup + visual highlight
 if(nextStatus==='packed'){
  if(!order.paid){
   const msg='กรุณาติ๊ก "ยืนยันรับชำระเงิน" ก่อนเปลี่ยนเป็นจัดเตรียมเรียบร้อย';
   showToast(msg,true);showNotice(drawerNotice,msg,true);
   flashAttention([body.querySelector('.order-pay-card')]);
   return;
  }
  const ps=packedStats(order);
  if(!ps.all){
   const msg='ยังแพ็คสินค้าไม่ครบ (แพ็คแล้ว '+ps.done+'/'+ps.total+' ชิ้น) — กดปุ่ม "แพ็คครบทั้งหมด" หรือกรอกจำนวนที่แพ็คก่อน';
   showToast(msg,true);showNotice(drawerNotice,msg,true);
   const unpacked=[...body.querySelectorAll('.order-item-card[data-item-id]')].filter(c=>{
    const item=order.items.find(i=>i.id===c.dataset.itemId);
    return item&&item.packed<item.quantity;
   });
   flashAttention(unpacked);
   return;
  }
 }
 const tracking=String(order.tracking||'').replace(/\s+/g,'').toUpperCase();
 if(tracking&&!/^[A-Z]{2}[0-9]{9}TH$/.test(tracking)){
  const msg='เลขพัสดุไปรษณีย์ไทยไม่ถูกต้อง (ต้องมี 13 หลัก เช่น EL905650210TH หรือ WB124461185TH)';
  showToast(msg,true);showNotice(drawerNotice,msg,true);
  if(trackInputEl){trackInputEl.focus();flashAttention([trackInputEl.closest('.order-tracking-box')])}
  return;
 }
 if(nextStatus==='shipped'&&!/^[A-Z]{2}[0-9]{9}TH$/.test(tracking)){
  const msg='กรุณาสแกนบาร์โค้ดหรือกรอกเลขพัสดุไปรษณีย์ไทย 13 หลักก่อนเปลี่ยนเป็น "นำส่งแล้ว"';
  showToast(msg,true);showNotice(drawerNotice,msg,true);
  if(trackInputEl){trackInputEl.focus();flashAttention([trackInputEl.closest('.order-tracking-box')])}
  return;
 }
 order.tracking=tracking||null;
 const prevStatus=order.status;
 const label=nextStatus==='packed'?'กำลังอัปเดตเป็นจัดเตรียมเรียบร้อย':nextStatus==='shipped'?'กำลังยืนยันนำส่งแล้ว':nextStatus==='cancelled'?'กำลังยกเลิกออเดอร์':'กำลังบันทึกออเดอร์';
 await run(async()=>{
  order=await rpc('adminOrderSave',{...order,status:nextStatus});
  renderOrder();
  const msg=order.status==='packed'&&prevStatus!=='packed'
   ?(order.tracking?'จัดเตรียมเรียบร้อยแล้ว · บันทึกพัสดุ '+order.tracking+' ไว้แล้ว':'อัปเดตเป็น "จัดเตรียมเรียบร้อย" แล้ว — สแกนหรือกรอกเลขพัสดุก่อนนำส่ง')
   :order.status==='shipped'
   ?'ยืนยันนำส่งแล้ว · พัสดุ '+order.tracking
   :order.status==='cancelled'
   ?'ยกเลิกออเดอร์เรียบร้อยแล้ว'
   :'บันทึกออเดอร์แล้ว ('+(statusNames[order.status]||order.status)+')';
  showNotice(drawerNotice,msg);
  showToast(msg);
  if(order.status==='packed'&&prevStatus!=='packed'){
   document.getElementById('orderTrackingBox')?.scrollIntoView({behavior:'smooth',block:'center'});
  }
  await loadList();
 },drawerNotice,label,activeBtn);
}

async function scanBarcode(input,holder){
 if(activeScanStop){activeScanStop();activeScanStop=null}
 const {BrowserMultiFormatReader}=await import('@zxing/browser');
 const reader=new BrowserMultiFormatReader();
 const box=el('div','order-scanner');
 const viewport=el('div','order-scanner-viewport');
 const video=el('video');video.playsInline=true;video.muted=true;
 const guide=el('div','order-scanner-guide');guide.setAttribute('aria-hidden','true');
 viewport.append(video,guide);
 const hint=el('p','subtle','จัดบาร์โค้ดให้อยู่ในกรอบแนวนอน (รองรับสติ๊กเกอร์ EMS/ไปรษณีย์ไทย 13 หลัก)');
 const cancelBtn=el('button','danger','ปิดกล้อง');cancelBtn.type='button';
 box.append(viewport,hint,cancelBtn);
 holder.replaceChildren(box);
 let controls=null,timer=null,observer=null,settled=false;
 let finish;
 const result=new Promise((resolve,reject)=>{
  finish=(val,err)=>{
   if(settled)return;
   settled=true;
   if(err)reject(err);else resolve(val);
  };
  cancelBtn.onclick=()=>finish(null);
  activeScanStop=()=>finish(null);
  observer=new MutationObserver(()=>{if(viewOrders.classList.contains('hidden')||!viewOrders.classList.contains('order-editing'))finish(null)});
  observer.observe(viewOrders,{attributes:true,attributeFilter:['class']});
  timer=setTimeout(()=>finish(null,Error('ยังไม่พบเลขพัสดุภายใน 20 วินาที กรุณาลองใหม่หรือพิมพ์ด้วยมือ')),20000);
  reader.decodeFromConstraints({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}},video,(res,err,scanner)=>{
   controls=scanner;
   const text=res?.getText().replace(/\s+/g,'').toUpperCase();
   if(text&&/^[A-Z]{2}[0-9]{9}TH$/.test(text))finish(text);
  }).then(scanner=>{controls=scanner;if(!video.isConnected)scanner.stop()}).catch(e=>finish(null,e));
 });
 try{
  const text=await result;
  if(text){
   order.tracking=text;
   input.value=text;
   input.focus();
   showNotice(drawerNotice,'สแกนเลขพัสดุได้แล้ว: '+text);
  }
 }finally{
  clearTimeout(timer);
  observer?.disconnect();
  controls?.stop();
  activeScanStop=null;
  holder.replaceChildren();
 }
}

async function openHashDraft(){
 showNotice(drawerNotice,'');
 let raw;
 try{
  raw=JSON.parse(decodeURIComponent(location.hash.slice(7)));
  if(!raw||typeof raw.id!=='string'||!Array.isArray(raw.items))throw Error('invalid');
 }catch{
  history.replaceState(null,'',location.pathname+location.search);
  drawerTitle.textContent='ลิงก์ออเดอร์ไม่ถูกต้อง';
  drawerStatus.className='order-pill danger';drawerStatus.textContent='เปิดไม่ได้';
  drawerCancelBtn.classList.add('hidden');
  body.replaceChildren(el('p','subtle','ลิงก์คำสั่งซื้อเสียหายหรือไม่ครบถ้วน กรุณาให้ลูกค้าคัดลอกและส่งลิงก์มาใหม่อีกครั้ง'));
  const back=el('button','primary','กลับไปหน้ารายการ');back.type='button';back.onclick=closeDrawer;
  drawerFooter.replaceChildren(back);
  openDrawer();
  return;
 }
 requestDraft=raw;
 const previewItems=await rpc('adminOrderPreview',requestDraft);
 drawerTitle.textContent='ตรวจสอบออเดอร์ #'+requestDraft.id.slice(0,8).toUpperCase();
 drawerStatus.className='order-pill preparing';drawerStatus.textContent='รอรับออเดอร์';
 drawerCancelBtn.classList.add('hidden');

 const nodes=[];
 let hasWarn=false;
 for(const p of previewItems){
  const card=el('div','order-preview-card');
  card.append(el('strong','',p.name),el('small','subtle','SKU: '+p.sku+' · จำนวน '+p.quantity+' ชิ้น'));
  const badges=el('div','order-preview-badges');
  badges.append(el('span','order-pill '+(p.availability==='out_of_stock'?'danger':'packed'),availNames[p.availability]||p.availability));
  badges.append(el('span','order-pill '+(p.publication==='published'?'paid':'warn'),pubNames[p.publication]||p.publication));
  if(p.availability==='out_of_stock'||p.publication!=='published')hasWarn=true;
  card.append(badges);
  if(p.price===null){
   const pf=labeledInput('ราคาต่อชิ้น (฿) *','number','',{min:0,step:'0.01',placeholder:'ระบุราคาก่อนรับออเดอร์'},v=>{
    const entry=requestDraft.items.find(i=>i.id===p.id);
    if(entry)entry.price=v===''?undefined:Math.max(0,Math.round((Number(v)||0)*100));
   });
   card.append(pf.lbl);
  }else{
   card.append(el('div','subtle','ราคา: '+money(p.price)+' / ชิ้น'));
  }
  nodes.push(card);
 }
 if(hasWarn){
  nodes.unshift(el('div','notice err','คำเตือน: มีสินค้าที่ "สินค้าหมด" หรือ "ยังไม่ได้เผยแพร่" กรุณาตรวจสอบก่อนรับออเดอร์'));
 }
 body.replaceChildren(...nodes);

 const cancelBtn=el('button','','ยกเลิก');cancelBtn.type='button';
 cancelBtn.onclick=()=>{history.replaceState(null,'',location.pathname+location.search);closeDrawer()};
 const acceptBtn=el('button','primary','รับออเดอร์');acceptBtn.type='button';
 acceptBtn.onclick=()=>void run(async()=>{
  order=await rpc('adminOrderAccept',requestDraft);
  history.replaceState(null,'',location.pathname+location.search);
  renderOrder();showNotice(drawerNotice,'รับออเดอร์แล้ว');
  await loadList();
 },drawerNotice);
 drawerFooter.replaceChildren(cancelBtn,acceptBtn);
 openDrawer();
}

async function open(){
 await loadList();
 if(location.hash.startsWith('#order='))await openHashDraft();
}

ordersTab.addEventListener('click',()=>void run(open,listNotice));

// Refresh sidebar badge on boot (and handle incoming #order= link after login)
const gate=document.getElementById('loginGate');
function initOrdersOnReady(){
 if(gate.style.display!=='none')return false;
 if(location.hash.startsWith('#order=')){
  ordersTab.click();
 }else{
  rpc('adminOrderList',{page:1}).then(d=>updateBadge(d.counts)).catch(()=>{});
 }
 return true;
}
if(!initOrdersOnReady()){
 const observer=new MutationObserver(()=>{if(initOrdersOnReady())observer.disconnect()});
 observer.observe(gate,{attributes:true,attributeFilter:['style']});
}
