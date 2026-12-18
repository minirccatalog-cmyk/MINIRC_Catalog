import {useEffect,useRef,useState} from 'react';
import {ShoppingCart} from 'lucide-react';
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
 const [approved,setApproved]=useState<Record<string,Status>>({});
 const th=lang==='th', t=(thai:string,en:string)=>th?thai:en;
 const money=(value:number)=>new Intl.NumberFormat(lang,{style:'currency',currency:'THB'}).format(value);
 function open(next:'cart'|'orders'){setMode(next);if(!dialog.current?.open)dialog.current?.showModal()}
 useEffect(()=>{
  const match=location.hash.match(/^#track=([a-f0-9]{32})\.([a-f0-9]{64})$/);
  if(!match)return;
  const [,id,token]=match;
  setTickets(previous=>previous.some(ticket=>ticket.id===id&&ticket.token===token)?previous:[...previous.filter(ticket=>ticket.id!==id),{id,token}]);
  history.replaceState(null,'',location.pathname+location.search);
  open('orders');
 },[setTickets]);
 useEffect(()=>{
  const controller=new AbortController();
  async function refresh(){
   if(document.hidden)return;
   for(const ticket of tickets){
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
 async function copy(value:string){
  try{await navigator.clipboard.writeText(value);setNotice(t('คัดลอกลิงก์แล้ว','Link copied'));return true}
  catch{setNotice(t('เลือกและคัดลอกลิงก์ด้านล่าง','Select and copy the link below'));return false}
 }
 async function submit(){
  const id=random(16),token=random(32);
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),x=>x.toString(16).padStart(2,'0')).join('');
  const value=location.origin+'/admin#order='+encodeURIComponent(JSON.stringify({id,hash,createdAt:Date.now(),items:items.map(({id,quantity})=>({id,quantity}))}));
  setTickets(previous=>[...previous,{id,token,submitted:items,link:value}]);
  setItems([]);
  setLink(value);
  if(await copy(value))location.assign(line);
 }
 const labels:Record<string,string>={preparing:t('รอจัดเตรียมสินค้า','Preparing'),packed:t('จัดเตรียมเรียบร้อย','Packed'),shipped:t('จัดส่งแล้ว','Shipped'),cancelled:t('ยกเลิก','Cancelled')};
 return <><button type="button" className="icon-button" onClick={()=>open('cart')} aria-label={t('ตะกร้าสินค้า','Cart')}><ShoppingCart size={20}/><span>{items.reduce((n,item)=>n+item.quantity,0)}</span></button>
 <dialog className="order-dialog" ref={dialog}><div className="order-shell">
 <div className="order-bar"><button onClick={()=>setMode('cart')}>{t('ตะกร้า','Cart')}</button><button onClick={()=>setMode('orders')}>{t('คำสั่งซื้อของฉัน','My orders')}</button><button onClick={()=>dialog.current?.close()} aria-label={t('ปิด','Close')}>✕</button></div>
 {mode==='cart'?<>
 <h2>{t('ตะกร้าสินค้า','Shopping cart')}</h2>
 {items.map(item=><div className="order-line" key={item.id}><strong>{item.name[lang]}</strong><span>{item.price===null?t('สอบถามราคา','Ask for price'):money(item.price)}</span><input aria-label={t('จำนวน','Quantity')} type="number" min={1} max={999} value={item.quantity} onChange={e=>{const quantity=Math.max(1,Math.min(999,Math.trunc(+e.target.value)||1));setItems(previous=>previous.map(row=>row.id===item.id?{...row,quantity}:row))}}/><button onClick={()=>setItems(previous=>previous.filter(row=>row.id!==item.id))}>{t('ลบ','Remove')}</button></div>)}
 {!items.length&&!link&&<p>{t('ตะกร้ายังว่าง','Your cart is empty')}</p>}
 {!!items.length&&<><p>{t('ยอดสินค้าโดยประมาณ','Estimated subtotal')} <strong>{money(items.reduce((n,item)=>n+(item.price??0)*item.quantity,0))}</strong></p><button onClick={()=>void submit()}>{t('สร้างลิงก์และเปิด LINE','Create link and open LINE')}</button></>}
 {link&&<div className="order-link"><p>{t('วางลิงก์ในแชท LINE แล้วส่งให้ร้าน','Paste this link into the LINE chat and send it.')}</p><input readOnly value={link} onFocus={e=>e.target.select()} aria-label={t('ลิงก์คำสั่งซื้อ','Order link')}/><button onClick={()=>void copy(link)}>{t('คัดลอกลิงก์อีกครั้ง','Copy again')}</button> <a href={line}>{t('เปิด LINE','Open LINE')}</a><p role="status">{notice}</p></div>}
 </>:<><h2>{t('คำสั่งซื้อของฉัน','My orders')}</h2>{!tickets.length&&<p>{t('ยังไม่มีคำสั่งซื้อ','No orders yet')}</p>}{tickets.map(ticket=>{
  const order=approved[ticket.id];
  return <article key={ticket.id} className="order-ticket"><strong>#{ticket.id.slice(0,8).toUpperCase()}</strong><p>{order?labels[order.status]:ticket.submitted?t('รอร้านรับออเดอร์','Waiting for the shop'):t('ยังดูสถานะไม่ได้','Status unavailable')}</p>{!order&&ticket.link&&<><ul>{ticket.submitted?.map(item=><li key={item.id}>{item.name[lang]} × {item.quantity}</li>)}</ul><button onClick={()=>{setLink(ticket.link||'');setMode('cart')}}>{t('เปิดลิงก์ที่เตรียมส่ง','Open order link')}</button></>}{order&&<><ul>{order.items.map(item=><li key={item.id}>{th?item.name:item.nameEn||item.name} × {item.quantity}</li>)}{order.charges.map((charge,index)=><li key={index}>{charge.label} · {money(charge.amount/100)}</li>)}</ul><p>{money(order.total/100)}</p>{order.tracking&&<p>{t('เลขพัสดุไปรษณีย์ไทย','Thailand Post tracking')} <strong>{order.tracking}</strong></p>}</>}</article>
 })}</>}
 </div></dialog></>;
}
