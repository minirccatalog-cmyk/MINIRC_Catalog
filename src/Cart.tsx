import {useEffect,useRef,useState} from 'react';
import {Check,Copy,ExternalLink,ShoppingCart,X} from 'lucide-react';
import type {Lang,Product} from './types';

type Item={id:string;name:Product['name'];price:number|null;quantity:number};
type Ticket={id:string;token:string;submitted?:Item[];link?:string};
type Status={status:string;total:number;tracking:string|null;items:{id:string;name:string;nameEn?:string;quantity:number;price:number}[];charges:{label:string;amount:number}[]};
const prefix='minirc.orders.';
const random=(size:number)=>Array.from(crypto.getRandomValues(new Uint8Array(size)),x=>x.toString(16).padStart(2,'0')).join('');
function read<T>(key:string,fallback:T):T{
 try{return JSON.parse(localStorage.getItem(prefix+key)||'null')??fallback}catch{return fallback}
}
export function useCart(){
 const [items,setItems]=useState(()=>read<Item[]>('cart',[]));
 const [tickets,setTickets]=useState(()=>read<Ticket[]>('tickets',[]));
 useEffect(()=>{try{localStorage.setItem(prefix+'cart',JSON.stringify(items))}catch{}},[items]);
 useEffect(()=>{try{localStorage.setItem(prefix+'tickets',JSON.stringify(tickets))}catch{}},[tickets]);
 function add(product:Product){
  setItems(previous=>previous.some(item=>item.id===product.id)
   ?previous.map(item=>item.id===product.id?{...item,quantity:Math.min(999,item.quantity+1)}:item)
   :previous.length<40?[...previous,{id:product.id,name:product.name,price:product.price,quantity:1}]:previous);
 }
 return {items,setItems,tickets,setTickets,add};
}
export default function Cart({cart,lang,line}:{cart:ReturnType<typeof useCart>;lang:Lang;line:string}){
 const {items,setItems,tickets,setTickets}=cart;
 const dialog=useRef<HTMLDialogElement>(null);
 const [mode,setMode]=useState<'cart'|'orders'>('cart');
 const [link,setLink]=useState('');
 const [notice,setNotice]=useState('');
 const [copiedTicket,setCopiedTicket]=useState<string|null>(null);
 const copiedTimer=useRef<number|undefined>(undefined);
 useEffect(()=>()=>{if(copiedTimer.current)clearTimeout(copiedTimer.current)},[]);
 const [approved,setApproved]=useState<Record<string,Status>>({});
 const approvedRef=useRef(approved);
 useEffect(()=>{approvedRef.current=approved},[approved]);
 const th=lang==='th', t=(thai:string,en:string)=>th?thai:en;
 const money=(value:number)=>new Intl.NumberFormat(th?'th-TH':'en-TH',{style:'currency',currency:'THB'}).format(value);
 function open(next:'cart'|'orders'){setMode(next);if(!dialog.current?.open)dialog.current?.showModal()}
 useEffect(()=>{
  function consumeTrackHash(){
   const match=location.hash.match(/^#track=([a-f0-9]{32})\.([a-f0-9]{64})$/);
   if(!match)return;
   const [,id,token]=match;
   setTickets(previous=>previous.some(ticket=>ticket.id===id&&ticket.token===token)?previous:[...previous.filter(ticket=>ticket.id!==id),{id,token}]);
   history.replaceState(null,'',location.pathname+location.search);
   open('orders');
  }
  consumeTrackHash();
  window.addEventListener('hashchange',consumeTrackHash);
  return ()=>window.removeEventListener('hashchange',consumeTrackHash);
 },[setTickets]);
 useEffect(()=>{
  const controller=new AbortController();
  async function refresh(){
   if(document.hidden)return;
   for(const ticket of tickets){
    const current=approvedRef.current[ticket.id]?.status;
    if(current==='shipped'||current==='cancelled')continue;
    try{
     const response=await fetch('/api/orders/status',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:ticket.id,token:ticket.token}),signal:controller.signal});
     if(!response.ok)continue;
     const {order}=await response.json() as {order:Status|null};
     if(!order||controller.signal.aborted)continue;
     setApproved(previous=>({...previous,[ticket.id]:order}));
     if(ticket.submitted){
      setTickets(previous=>previous.map(entry=>entry.id===ticket.id?{id:entry.id,token:entry.token}:entry));
     }
    }catch{continue}
   }
  }
  void refresh();
  const timer=window.setInterval(refresh,45000);
  window.addEventListener('focus',refresh);
  return ()=>{controller.abort();clearInterval(timer);window.removeEventListener('focus',refresh)};
 },[tickets,setTickets]);
 async function copyText(value:string){
  try{
   await navigator.clipboard.writeText(value);
   return true;
  }catch{
   try{
    const ta=document.createElement('textarea');
    ta.value=value;ta.readOnly=true;ta.style.position='fixed';ta.style.opacity='0';
    document.body.append(ta);ta.select();
    const ok=document.execCommand('copy');
    ta.remove();
    return ok;
   }catch{return false}
  }
 }
 async function copy(value:string){
  if(await copyText(value)){setNotice(t('คัดลอกลิงก์แล้ว กดปุ่มเปิด LINE แล้ววางส่งให้ร้านได้เลย','Link copied. Open LINE and paste it to the shop.'));return true}
  setNotice(t('เบราว์เซอร์ไม่อนุญาตคัดลอกอัตโนมัติ กรุณากดคัดลอกลิงก์ด้านล่าง','Please select and copy the link below'));return false;
 }
 async function copyTracking(ticketId:string,tracking:string){
  await copyText(tracking);
  setCopiedTicket(ticketId);
  if(copiedTimer.current)clearTimeout(copiedTimer.current);
  copiedTimer.current=window.setTimeout(()=>setCopiedTicket(prev=>prev===ticketId?null:prev),2200);
 }
 function updateQty(id:string,qty:number){
  const quantity=Math.max(1,Math.min(999,Math.trunc(qty)||1));
  setItems(previous=>previous.map(row=>row.id===id?{...row,quantity}:row));
 }
 async function submit(){
  if(!items.length)return;
  const id=random(16),token=random(32);
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),x=>x.toString(16).padStart(2,'0')).join('');
  const value=location.origin+'/admin#order='+encodeURIComponent(JSON.stringify({id,hash,createdAt:Date.now(),items:items.map(({id,quantity})=>({id,quantity}))}));
  setTickets(previous=>[{id,token,submitted:items,link:value},...previous]);
  setItems([]);
  setLink(value);
  await copy(value);
 }
 const labels:Record<string,string>={preparing:t('รอจัดเตรียมสินค้า','Preparing'),packed:t('จัดเตรียมเรียบร้อย (รอนำส่งไปรษณีย์ไทย)','Packed (ready for Thailand Post)'),shipped:t('นำส่งแล้ว','Handed to carrier / Shipped'),cancelled:t('ยกเลิก','Cancelled')};
 const totalQty=items.reduce((n,item)=>n+item.quantity,0);
 const pricedItems=items.filter(item=>item.price!==null);
 const hasUnpriced=pricedItems.length<items.length;
 const allUnpriced=items.length>0&&pricedItems.length===0;
 const subtotal=pricedItems.reduce((n,item)=>n+(item.price??0)*item.quantity,0);
 return <>
 <button type="button" className="icon-button cart-trigger" onClick={()=>open('cart')} aria-label={t('ตะกร้าสินค้า','Cart')}>
  <ShoppingCart size={18} aria-hidden="true"/>
  {totalQty>0&&<span className="cart-count">{totalQty}</span>}
 </button>
 <dialog className="order-dialog" ref={dialog} onClick={e=>{if(e.target===dialog.current)dialog.current?.close()}}>
  <div className="order-shell">
   <div className="order-bar" role="tablist">
    <button type="button" role="tab" aria-selected={mode==='cart'} className={'order-tab'+(mode==='cart'?' active':'')} onClick={()=>setMode('cart')}>{t('ตะกร้า','Cart')}{totalQty>0?' ('+totalQty+')':''}</button>
    <button type="button" role="tab" aria-selected={mode==='orders'} className={'order-tab'+(mode==='orders'?' active':'')} onClick={()=>setMode('orders')}>{t('คำสั่งซื้อของฉัน','My orders')}{tickets.length>0?' ('+tickets.length+')':''}</button>
    <button type="button" className="order-close" onClick={()=>dialog.current?.close()} aria-label={t('ปิด','Close')}><X size={18}/></button>
   </div>
   {mode==='cart'?<>
    <h2>{t('ตะกร้าสินค้า','Shopping cart')}</h2>
    {items.map(item=><div className="order-line" key={item.id}>
     <div className="order-line-info">
      <strong>{item.name[lang]}</strong>
      <small>{item.price===null?t('สอบถามราคา','Ask for price'):money(item.price)}</small>
     </div>
     <div className="qty-stepper">
      <button type="button" aria-label={t('ลดจำนวน','Decrease quantity')} disabled={item.quantity<=1} onClick={()=>updateQty(item.id,item.quantity-1)}>−</button>
      <input aria-label={t('จำนวน','Quantity')} type="number" min={1} max={999} step={1} value={item.quantity} onChange={e=>updateQty(item.id,+e.target.value)}/>
      <button type="button" aria-label={t('เพิ่มจำนวน','Increase quantity')} disabled={item.quantity>=999} onClick={()=>updateQty(item.id,item.quantity+1)}>+</button>
     </div>
     <button type="button" className="order-remove" onClick={()=>setItems(previous=>previous.filter(row=>row.id!==item.id))}>{t('ลบ','Remove')}</button>
    </div>)}
    {!items.length&&!link&&<p className="order-note">{t('ตะกร้ายังว่าง — กดเลือกสินค้าแล้วเพิ่มลงตะกร้าได้เลย','Your cart is empty')}</p>}
    {!!items.length&&<div className="order-summary-box">
     <div className="order-summary-row">
      <span>{t('ยอดสินค้าโดยประมาณ','Estimated subtotal')}</span>
      <strong>{allUnpriced?t('สอบถามราคา','Ask for price'):money(subtotal)}</strong>
     </div>
     {hasUnpriced&&<p className="order-note">{allUnpriced?t('สินค้าในตะกร้าต้องสอบถามราคากับร้านก่อนยืนยัน','Prices will be confirmed by the shop'):t('ไม่รวมสินค้าที่ต้องสอบถามราคา','Excludes ask-for-price items')}</p>}
     <button type="button" className="primary" onClick={()=>void submit()}>{t('สร้างลิงก์คำสั่งซื้อสำหรับส่งทาง LINE','Create order link for LINE')}</button>
    </div>}
    {link&&<div className="order-link-card">
     <p><strong>{t('ขั้นตอนถัดไป:','Next step:')}</strong> {t('กดเปิด LINE แล้ววางลิงก์นี้ในแชทส่งให้ร้านค้า','Open LINE and paste this link in chat to send your order.')}</p>
     <input readOnly value={link} onFocus={e=>e.target.select()} aria-label={t('ลิงก์คำสั่งซื้อ','Order link')}/>
     <div className="order-link-actions">
      <a className="order-line-btn" href={line} target="_blank" rel="noopener noreferrer">{t('เปิด LINE เพื่อส่งให้ร้าน','Open LINE')}</a>
      <button type="button" className="order-secondary-btn" onClick={()=>void copy(link)}>{t('คัดลอกลิงก์อีกครั้ง','Copy again')}</button>
     </div>
     {notice&&<p className="order-note" role="status">{notice}</p>}
    </div>}
   </>:<>
    <h2>{t('คำสั่งซื้อของฉัน','My orders')}</h2>
    {!tickets.length&&<p className="order-note">{t('ยังไม่มีคำสั่งซื้อที่บันทึกในอุปกรณ์นี้','No orders saved on this device yet')}</p>}
    {tickets.map(ticket=>{
     const order=approved[ticket.id];
     const statusKey=order?.status||'';
     return <article key={ticket.id} className="order-ticket">
      <div className="order-ticket-head">
       <strong>#{ticket.id.slice(0,8).toUpperCase()}</strong>
       <span className={'order-status-pill '+statusKey}>{order?labels[order.status]:ticket.submitted?t('รอร้านรับออเดอร์','Waiting for shop'):t('กำลังตรวจสอบสถานะ','Checking status')}</span>
      </div>
      {!order&&ticket.link&&<>
       <ul>{ticket.submitted?.map(item=><li key={item.id}>{item.name[lang]} × {item.quantity}</li>)}</ul>
       <div className="order-link-actions">
        <button type="button" className="order-secondary-btn" onClick={()=>{setLink(ticket.link||'');setMode('cart')}}>{t('เปิดลิงก์ที่เตรียมส่ง','Open order link')}</button>
        <button type="button" className="order-remove" onClick={()=>setTickets(previous=>previous.filter(entry=>entry.id!==ticket.id))}>{t('ลบรายการ','Remove')}</button>
       </div>
      </>}
      {order&&<>
       <ul>
        {order.items.map(item=><li key={item.id}>{th?item.name:item.nameEn||item.name} × {item.quantity}</li>)}
        {order.charges.map((charge,index)=><li key={index}>{charge.label} · {money(charge.amount/100)}</li>)}
       </ul>
       <p><strong>{t('ยอดรวม','Total')}: {money(order.total/100)}</strong></p>
       {order.tracking&&<div className="order-tracking-card">
        <div className="order-tracking-label">{t('เลขพัสดุไปรษณีย์ไทย','Thailand Post tracking')}</div>
        <div className="order-tracking-main">
         <button type="button" className="order-tracking-code" onClick={()=>void copyTracking(ticket.id,order.tracking!)} title={t('แตะเพื่อคัดลอกเลขพัสดุ','Tap to copy tracking number')}>{order.tracking}</button>
         <button type="button" className={'order-copy-btn'+(copiedTicket===ticket.id?' is-copied':'')} onClick={()=>void copyTracking(ticket.id,order.tracking!)}>
          {copiedTicket===ticket.id?<><Check size={15} aria-hidden="true"/><span>{t('คัดลอกแล้ว','Copied')}</span></>:<><Copy size={15} aria-hidden="true"/><span>{t('คัดลอกเลขพัสดุ','Copy')}</span></>}
         </button>
        </div>
        <a className="order-track-web" href={'https://track.thailandpost.co.th/?trackNumber='+encodeURIComponent(order.tracking)} target="_blank" rel="noopener noreferrer" onClick={()=>void copyTracking(ticket.id,order.tracking!)}>
         <span>{t('คัดลอก & เปิดเว็บเช็กพัสดุไปรษณีย์ไทย','Copy & track on Thailand Post')}</span>
         <ExternalLink size={14} aria-hidden="true"/>
        </a>
       </div>}
       <div className="order-link-actions">
        <button type="button" className="order-remove" onClick={()=>setTickets(previous=>previous.filter(entry=>entry.id!==ticket.id))}>{t('ลบรายการออกจากเครื่อง','Remove from device')}</button>
       </div>
      </>}
      {!order&&!ticket.link&&<div className="order-link-actions">
       <button type="button" className="order-remove" onClick={()=>setTickets(previous=>previous.filter(entry=>entry.id!==ticket.id))}>{t('ลบรายการ','Remove')}</button>
      </div>}
     </article>;
    })}
   </>}
  </div>
 </dialog>
 </>;
}
