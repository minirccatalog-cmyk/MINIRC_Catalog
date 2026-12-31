import {useEffect,useLayoutEffect,useRef,useState,type FormEvent,type PointerEvent as ReactPointerEvent} from 'react';
import {ChevronsLeft,ChevronsRight,ChevronDown} from 'lucide-react';
import type {Lang} from './types';
import {parsePageInput} from './shared/pagination.js';

type Props={page:number;totalPages:number;loading?:boolean;lang:Lang;onChange:(page:number)=>void};
const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const mod=(n:number,m:number)=>((n%m)+m)%m;

export default function WheelPagination({page,totalPages,loading=false,lang,onChange}:Props){
 const track=useRef<HTMLDivElement>(null),buttons=useRef<(HTMLButtonElement|null)[]>([]);
 const step=useRef(52),frame=useRef(0),fallback=useRef<ReturnType<typeof setTimeout>|null>(null);
 const lastPaint=useRef<number[]>([]),lastNear=useRef(-1);
 const pointer=useRef<{id:number;x:number;left:number;drag:boolean;touch:boolean}|null>(null),suppressClick=useRef(false);
 const sideCopies=Math.max(2,Math.ceil(12/Math.max(1,totalPages)));
 const center=sideCopies*totalPages,count=(2*sideCopies+1)*totalPages;
 const latest=useRef({page,totalPages,loading,onChange,center,count});latest.current={page,totalPages,loading,onChange,center,count};
 const [jump,setJump]=useState(false),[raw,setRaw]=useState(String(page));
 const root=useRef<HTMLElement>(null),input=useRef<HTMLInputElement>(null);
 const th=lang==='th',labels={first:th?'หน้าแรก':'First page',last:th?'หน้าสุดท้าย':'Last page',nav:th?'วงล้อเลือกหน้าสินค้า':'Product page wheel',go:th?'ไปหน้า':'Go to page',hint:th?'ปัดซ้ายหรือขวา แล้วแตะเลขหน้าเพื่อเปลี่ยนหน้า':'Swipe to browse, then tap a page number to change page'};
 const clamp=(n:number)=>Math.max(1,Math.min(latest.current.totalPages,n));
 const pageAt=(i:number)=>mod(i,latest.current.totalPages)+1;
 const nearest=()=>Math.max(0,Math.min(latest.current.count-1,Math.round((track.current?.scrollLeft||0)/step.current)));
 const clearTimer=()=>{if(fallback.current!==null){clearTimeout(fallback.current);fallback.current=null}};
 function paint(){
  frame.current=0;const el=track.current;if(!el)return;
  const pos=el.scrollLeft/step.current,near=nearest(),radius=Math.ceil(el.clientWidth/step.current/2)+1;
  const next:number[]=[];
  for(let i=Math.max(0,near-radius);i<=Math.min(latest.current.count-1,near+radius);i++){
   const b=buttons.current[i];if(!b)continue;const dist=i-pos,d=Math.min(3,Math.abs(dist));
   b.style.transform='perspective(420px) rotateY('+(-dist*8)+'deg) scale('+Math.max(.74,1-d*.088)+')';
   b.style.opacity=String(Math.max(.46,1-d*.17));next.push(i);
  }
  for(const i of lastPaint.current)if(!next.includes(i)){const b=buttons.current[i];if(b){b.style.opacity='0.46';b.style.transform='scale(.74)'}}
  lastPaint.current=next;
  if(lastNear.current!==near){
   const old=buttons.current[lastNear.current];old?.removeAttribute('data-near');if(old)old.tabIndex=-1;
   const current=buttons.current[near];current?.setAttribute('data-near','');if(current)current.tabIndex=0;
   lastNear.current=near;
  }
 }
 function alignIndex(i:number){
  const el=track.current;if(!el)return;clearTimer();
  el.scrollTo({left:i*step.current,behavior:'instant'});paint();
 }
 function alignPage(n:number){
  step.current=buttons.current[0]?parseFloat(getComputedStyle(buttons.current[0]).width)||52:52;alignIndex(latest.current.center+clamp(n)-1);
 }
 function commit(n:number){
  const a=latest.current,target=clamp(n);
  if(a.loading)return;
  alignPage(target);
  if(target!==a.page){latest.current={...a,page:target};a.onChange(target)}
 }
 // Recenter the repeated track only after scrolling settles. This is visual only:
 // no pagination, request, history update or product render occurs here.
 function finish(){
  if(pointer.current)return;
  const el=track.current;if(!el)return;
  const i=nearest(),canonical=latest.current.center+pageAt(i)-1;
  clearTimer();
  if(i!==canonical||Math.abs(el.scrollLeft-i*step.current)>1)alignIndex(canonical);
  else paint();
 }
 function browseIndex(i:number){
  const el=track.current;if(!el||latest.current.loading)return;
  const target=Math.max(0,Math.min(latest.current.count-1,i));
  if(reduced())alignIndex(target);
  else el.scrollTo({left:target*step.current,behavior:'smooth'});
 }
 function scheduleFinish(){clearTimer();fallback.current=setTimeout(finish,180)}
 useLayoutEffect(()=>{const old=buttons.current[lastNear.current];old?.removeAttribute('data-near');if(old)old.tabIndex=-1;lastNear.current=-1;lastPaint.current=[];alignPage(page);setRaw(String(page));setJump(false)},[page,totalPages]);
 useEffect(()=>{
  const el=track.current;if(!el)return;
  let width=el.clientWidth;
  const resize=new ResizeObserver(()=>{
   if(el.clientWidth===width)return;width=el.clientWidth;
   const n=pageAt(nearest());alignPage(n);
  });resize.observe(el);
  const onScroll=()=>{if(!frame.current)frame.current=requestAnimationFrame(paint);scheduleFinish()};
  el.addEventListener('scroll',onScroll,{passive:true});el.addEventListener('scrollend',finish);
  return()=>{resize.disconnect();el.removeEventListener('scroll',onScroll);el.removeEventListener('scrollend',finish);clearTimer();cancelAnimationFrame(frame.current);frame.current=0};
 },[]);
 useEffect(()=>{if(!jump)return;input.current?.focus({preventScroll:true});input.current?.select();const close=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))setJump(false)};document.addEventListener('pointerdown',close,true);return()=>document.removeEventListener('pointerdown',close,true)},[jump]);
 function down(e:ReactPointerEvent<HTMLDivElement>){
  if(latest.current.loading||e.button!==0&&e.pointerType!=='touch')return;
  clearTimer();suppressClick.current=false;
  pointer.current={id:e.pointerId,x:e.clientX,left:e.currentTarget.scrollLeft,drag:false,touch:e.pointerType==='touch'};
 }
 function move(e:ReactPointerEvent<HTMLDivElement>){
  const p=pointer.current;if(!p||p.id!==e.pointerId)return;
  const dx=e.clientX-p.x;
  if(!p.drag&&Math.abs(dx)>6){p.drag=true;suppressClick.current=true;if(!p.touch){e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.dataset.dragging='true'}}
  if(p.drag&&!p.touch){e.preventDefault();e.currentTarget.scrollLeft=p.left-dx}
 }
 function up(e:ReactPointerEvent<HTMLDivElement>){
  const p=pointer.current;if(!p||p.id!==e.pointerId)return;pointer.current=null;
  delete e.currentTarget.dataset.dragging;
  if(p.drag&&!p.touch)browseIndex(nearest());
  scheduleFinish();
 }
 function cancel(e:ReactPointerEvent<HTMLDivElement>){
  const p=pointer.current;pointer.current=null;delete e.currentTarget.dataset.dragging;
  suppressClick.current=true;if(p?.drag&&!p.touch)browseIndex(nearest());scheduleFinish();
 }
 function submit(e:FormEvent){e.preventDefault();const n=parsePageInput(raw,totalPages);if(n!==null){setJump(false);commit(n)}}
 if(totalPages<=1)return null;
 return <nav className="wheel-pagination" ref={root} aria-label={labels.nav}>
  <div className="wheel-row">
   <button className="wheel-edge" type="button" disabled={page===1||loading} aria-label={labels.first} title={labels.first} onClick={()=>commit(1)}><ChevronsLeft size={20}/></button>
   <div className="wheel-shell">
    <div className="wheel-track" ref={track} role="group" aria-label={labels.hint} tabIndex={0}
     onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}
     onClickCapture={e=>{if(suppressClick.current&&e.detail!==0){e.preventDefault();e.stopPropagation();suppressClick.current=false}}}
     onKeyDown={e=>{
      if((e.key==='Enter'||e.key===' ')&&e.target===e.currentTarget){e.preventDefault();commit(pageAt(nearest()));return}
      const keys=['ArrowRight','ArrowLeft','Home','End','PageUp','PageDown'];if(!keys.includes(e.key))return;e.preventDefault();
      const i=e.key==='Home'?center:e.key==='End'?center+totalPages-1:nearest()+(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:e.key==='PageDown'?5:-5);
      e.currentTarget.focus({preventScroll:true});browseIndex(i);
     }}>
     {Array.from({length:count},(_,i)=>{const n=i%totalPages+1;return <button key={i} ref={el=>{buttons.current[i]=el}} type="button" className="wheel-number" tabIndex={i===center+page-1?0:-1} aria-label={(th?'หน้า ':'Page ')+n} aria-current={i===center+page-1?'page':undefined} data-current={n===page?'':undefined} data-page={n} disabled={loading} onClick={()=>commit(n)}>{n}</button>})}
    </div>
   </div>
   <button className="wheel-edge" type="button" disabled={page===totalPages||loading} aria-label={labels.last} title={labels.last} onClick={()=>commit(totalPages)}><ChevronsRight size={20}/></button>
  </div>
  <button type="button" className="wheel-count" aria-expanded={jump} aria-label={labels.go} disabled={loading} onClick={()=>{setRaw(String(page));setJump(v=>!v)}}><span>{page} / {totalPages}</span><ChevronDown size={13}/></button>
  {jump&&<form className="wheel-jump" onSubmit={submit} onKeyDown={e=>{if(e.key==='Escape')setJump(false)}}><input ref={input} inputMode="numeric" type="text" value={raw} aria-label={labels.go} onChange={e=>setRaw(e.target.value.replace(/\D/g,''))}/><button className="primary" type="submit">{th?'ไป':'Go'}</button></form>}
 </nav>
}
