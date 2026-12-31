import {useEffect,useLayoutEffect,useRef,useState,type FormEvent,type PointerEvent as ReactPointerEvent} from 'react';
import {ChevronsLeft,ChevronsRight,ChevronDown} from 'lucide-react';
import type {Lang} from './types';
import {parsePageInput} from './shared/pagination.js';

type Props={page:number;totalPages:number;loading?:boolean;lang:Lang;onChange:(page:number)=>void};
const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function WheelPagination({page,totalPages,loading=false,lang,onChange}:Props){
 const track=useRef<HTMLDivElement>(null),buttons=useRef<(HTMLButtonElement|null)[]>([]);
 const step=useRef(52),frame=useRef(0),fallback=useRef<ReturnType<typeof setTimeout>|null>(null);
 const lastPaint=useRef<number[]>([]),lastNear=useRef(-1),requested=useRef<number|null>(null);
 const pointer=useRef<{id:number;x:number;left:number;drag:boolean}|null>(null),touchActive=useRef(false),suppressClick=useRef(false);
 const latest=useRef({page,totalPages,loading,onChange});latest.current={page,totalPages,loading,onChange};
 const [jump,setJump]=useState(false),[raw,setRaw]=useState(String(page));
 const root=useRef<HTMLElement>(null),input=useRef<HTMLInputElement>(null);
 const th=lang==='th',labels={first:th?'หน้าแรก':'First page',last:th?'หน้าสุดท้าย':'Last page',nav:th?'วงล้อเลือกหน้าสินค้า':'Product page wheel',go:th?'ไปหน้า':'Go to page',hint:th?'ปัดซ้ายหรือขวาเพื่อเลือกหน้า':'Swipe left or right to choose a page'};
 const clamp=(n:number)=>Math.max(1,Math.min(latest.current.totalPages,n));
 const nearest=()=>clamp(Math.round((track.current?.scrollLeft||0)/step.current)+1);
 const clearTimer=()=>{if(fallback.current!==null){clearTimeout(fallback.current);fallback.current=null}};
 function paint(){
  frame.current=0;const el=track.current;if(!el)return;
  const pos=el.scrollLeft/step.current,near=Math.round(pos),radius=Math.ceil(el.clientWidth/step.current/2)+1;
  const next:number[]=[];
  for(let i=Math.max(0,near-radius);i<=Math.min(latest.current.totalPages-1,near+radius);i++){
   const b=buttons.current[i];if(!b)continue;const dist=i-pos,d=Math.min(3,Math.abs(dist));
   b.style.transform='perspective(420px) rotateY('+(-dist*8)+'deg) scale('+Math.max(.70,1-d*.105)+')';
   b.style.opacity=String(Math.max(.28,1-d*.235));next.push(i);
  }
  for(const i of lastPaint.current)if(!next.includes(i)){const b=buttons.current[i];if(b){b.style.opacity='0.28';b.style.transform='scale(.7)'}}
  lastPaint.current=next;
  if(lastNear.current!==near){buttons.current[lastNear.current]?.removeAttribute('data-near');buttons.current[near]?.setAttribute('data-near','');lastNear.current=near}
 }
 function align(n:number){
  const el=track.current;if(!el)return;clearTimer();requested.current=null;
  step.current=buttons.current[0]?.offsetWidth||52;el.scrollLeft=(clamp(n)-1)*step.current;paint();
 }
 function commit(n:number){
  const a=latest.current;const target=clamp(n);clearTimer();requested.current=null;
  if(!a.loading&&target!==a.page){latest.current={...a,page:target};a.onChange(target)}
  else if(a.loading)align(a.page);
 }
 function finish(){
  if(pointer.current?.drag||touchActive.current)return;
  const el=track.current;if(!el)return;
  const n=requested.current??nearest();if(Math.abs(el.scrollLeft-(n-1)*step.current)>2){el.scrollTo({left:(n-1)*step.current,behavior:'instant'});}
  commit(n);
 }
 function scrollTo(n:number){
  if(latest.current.loading)return;
  const el=track.current;if(!el)return;const target=clamp(n);
  if(reduced()){align(target);commit(target);return}
  requested.current=target;
  if(Math.abs(el.scrollLeft-(target-1)*step.current)<1){commit(target);return}
  el.scrollTo({left:(target-1)*step.current,behavior:'smooth'});
 }
 useLayoutEffect(()=>{align(page);setRaw(String(page));setJump(false)},[page,totalPages]);
 useEffect(()=>{
  const el=track.current;if(!el)return;
  const resize=new ResizeObserver(()=>align(latest.current.page));resize.observe(el);
  const nativeEnd='onscrollend' in el;
  const onScroll=()=>{if(!frame.current)frame.current=requestAnimationFrame(paint);clearTimer();fallback.current=setTimeout(finish,nativeEnd?220:160)};
  el.addEventListener('scroll',onScroll,{passive:true});el.addEventListener('scrollend',finish);
  return()=>{resize.disconnect();el.removeEventListener('scroll',onScroll);el.removeEventListener('scrollend',finish);clearTimer();cancelAnimationFrame(frame.current);frame.current=0};
 },[]);
 useEffect(()=>{if(!jump)return;input.current?.focus({preventScroll:true});input.current?.select();const close=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))setJump(false)};document.addEventListener('pointerdown',close,true);return()=>document.removeEventListener('pointerdown',close,true)},[jump]);
 function down(e:ReactPointerEvent<HTMLDivElement>){
  if(loading)return;
  requested.current=null;clearTimer();suppressClick.current=false;
  if(e.pointerType==='touch'){touchActive.current=true;return}
  if(e.button!==0)return;pointer.current={id:e.pointerId,x:e.clientX,left:e.currentTarget.scrollLeft,drag:false};
 }
 function move(e:ReactPointerEvent<HTMLDivElement>){
  const p=pointer.current;if(!p||p.id!==e.pointerId)return;
  const dx=e.clientX-p.x;
  if(!p.drag&&Math.abs(dx)>5){p.drag=true;e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.dataset.dragging='true';suppressClick.current=true}
  if(p.drag){e.preventDefault();e.currentTarget.scrollLeft=p.left-dx}
 }
 function up(e:ReactPointerEvent<HTMLDivElement>){
  if(e.pointerType==='touch'){touchActive.current=false;if(!('onscrollend' in e.currentTarget)){clearTimer();fallback.current=setTimeout(finish,160)}return}
  const p=pointer.current;pointer.current=null;if(!p||p.id!==e.pointerId||!p.drag)return;
  delete e.currentTarget.dataset.dragging;scrollTo(nearest());
 }
 function submit(e:FormEvent){e.preventDefault();const n=parsePageInput(raw,totalPages);if(n!==null){setJump(false);align(n);commit(n)}}
 if(totalPages<=1)return null;
 return <nav className="wheel-pagination" ref={root} aria-label={labels.nav}>
  <div className="wheel-row">
   <button className="wheel-edge" type="button" disabled={page===1||loading} aria-label={labels.first} title={labels.first} onClick={()=>{align(1);commit(1)}}><ChevronsLeft size={20}/></button>
   <div className="wheel-shell">
    <div className="wheel-track" ref={track} role="group" aria-label={labels.hint} tabIndex={0}
     onWheel={()=>{requested.current=null}} onPointerDown={down} onPointerMove={move} onPointerUp={up}
     onPointerCancel={e=>{touchActive.current=false;const p=pointer.current;pointer.current=null;delete e.currentTarget.dataset.dragging;if(p?.drag)scrollTo(nearest());else if(!('onscrollend' in e.currentTarget)){clearTimer();fallback.current=setTimeout(finish,160)}}}
     onClickCapture={e=>{if(suppressClick.current){e.preventDefault();e.stopPropagation();suppressClick.current=false}}}
     onKeyDown={e=>{const keys=['ArrowRight','ArrowLeft','Home','End','PageUp','PageDown'];if(!keys.includes(e.key))return;e.preventDefault();const n=e.key==='Home'?1:e.key==='End'?totalPages:nearest()+(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:e.key==='PageDown'?5:-5);scrollTo(n)}}>
     {Array.from({length:totalPages},(_,i)=><button key={i} ref={el=>{buttons.current[i]=el}} type="button" className="wheel-number" tabIndex={i===page-1?0:-1} aria-label={(th?'หน้า ':'Page ')+(i+1)} aria-current={i===page-1?'page':undefined} disabled={loading} onClick={()=>scrollTo(i+1)}>{i+1}</button>)}
    </div>
   </div>
   <button className="wheel-edge" type="button" disabled={page===totalPages||loading} aria-label={labels.last} title={labels.last} onClick={()=>{align(totalPages);commit(totalPages)}}><ChevronsRight size={20}/></button>
  </div>
  <button type="button" className="wheel-count" aria-expanded={jump} aria-label={labels.go} disabled={loading} onClick={()=>{setRaw(String(page));setJump(v=>!v)}}><span>{page} / {totalPages}</span><ChevronDown size={13}/></button>
  {jump&&<form className="wheel-jump" onSubmit={submit} onKeyDown={e=>{if(e.key==='Escape')setJump(false)}}><input ref={input} inputMode="numeric" type="text" value={raw} aria-label={labels.go} onChange={e=>setRaw(e.target.value.replace(/\D/g,''))}/><button className="primary" type="submit">{th?'ไป':'Go'}</button></form>}
 </nav>
}
