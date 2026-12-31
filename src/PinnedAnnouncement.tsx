import {useEffect,useRef,useState} from 'react';
import {ChevronLeft,ChevronRight,Pin,Pause,Play, X} from 'lucide-react';
import type {BoardPost,Lang} from './types';

export default function PinnedAnnouncement({posts,lang,onClose,onRead}:{posts:BoardPost[];lang:Lang;onClose:()=>void;onRead:(post:BoardPost)=>void}){
 const ref=useRef<HTMLDialogElement>(null),[index,setIndex]=useState(0),[paused,setPaused]=useState(false);
 const last=useRef(Date.now()),held=useRef(false),start=useRef<{x:number;y:number;id:number}|null>(null);
 const count=posts.length,post=posts[index%count],th=lang==='th';
 const activity=()=>{last.current=Date.now()};
 const step=(delta:number)=>{activity();setIndex(i=>(i+delta+count)%count)};
 useEffect(()=>{
  const d=ref.current;if(!d)return;
  const old=document.body.style.overflow;document.body.style.overflow='hidden';
  if(!d.open)d.showModal();
  return()=>{if(d.open)d.close();document.body.style.overflow=old};
 },[]);
 useEffect(()=>{
  if(count<2||paused)return;
  let timer=0;
  const tick=()=>{
   if(document.hidden||held.current){last.current=Date.now();timer=window.setTimeout(tick,500);return}
   const remaining=2000-(Date.now()-last.current);
   if(remaining<=0){last.current=Date.now();setIndex(i=>(i+1)%count)}
   timer=window.setTimeout(tick,remaining<=0?2000:Math.max(50,remaining));
  };
  activity();timer=window.setTimeout(tick,2000);
  return()=>clearTimeout(timer);
 },[count,paused]);
 if(!post)return null;
 return <dialog ref={ref} className="pinned-announcement" aria-label={th?'ประกาศปักหมุด':'Pinned announcements'} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===ref.current)onClose()}} onPointerMove={activity} onWheel={activity} onKeyDown={e=>{activity();if(count>1&&e.key==='ArrowLeft'){e.preventDefault();step(-1)}if(count>1&&e.key==='ArrowRight'){e.preventDefault();step(1)}}}>
  <div className="pinned-header"><span><Pin size={17}/>{th?'ประกาศปักหมุด':'Pinned announcements'}</span><button type="button" autoFocus className="pinned-icon" aria-label={th?'ปิดประกาศ':'Close announcements'} onClick={onClose}><X size={22}/></button></div>
  <div className="pinned-slide-area" onPointerDown={e=>{held.current=true;activity();if((e.target as HTMLElement).closest('button,a'))return;start.current={x:e.clientX,y:e.clientY,id:e.pointerId};e.currentTarget.setPointerCapture(e.pointerId)}} onPointerUp={e=>{held.current=false;activity();const s=start.current;start.current=null;if(s?.id===e.pointerId&&Math.abs(e.clientX-s.x)>45&&Math.abs(e.clientX-s.x)>Math.abs(e.clientY-s.y))step(e.clientX<s.x?1:-1)}} onPointerCancel={()=>{held.current=false;start.current=null;activity()}} onLostPointerCapture={()=>{held.current=false;start.current=null;activity()}}>
   <article key={post.id} className="pinned-slide">
    {(post.imageThumb||post.imageUrl)&&<img className="pinned-image" src={post.imageUrl||post.imageThumb} alt={post.title[lang]} decoding="async" draggable={false}/>}
    <div className="pinned-copy"><h2>{post.title[lang]}</h2>{post.body[lang]&&<p>{post.body[lang]}</p>}</div>
   </article>
  </div>
  {count>1&&<div className="pinned-navigation"><button type="button" className="pinned-icon" aria-label={th?'ประกาศก่อนหน้า':'Previous announcement'} onClick={()=>step(-1)}><ChevronLeft size={23}/></button><div className="pinned-dots">{posts.map((p,i)=><button key={p.id} type="button" aria-label={(th?'ประกาศ ':'Announcement ')+(i+1)} aria-current={i===index%count?'true':undefined} onClick={()=>{activity();setIndex(i)}}/>)}</div><span className="pinned-count">{index%count+1}/{count}</span><button type="button" className="pinned-icon" aria-label={th?'ประกาศถัดไป':'Next announcement'} onClick={()=>step(1)}><ChevronRight size={23}/></button><button type="button" className="pinned-icon" aria-label={paused?(th?'เล่นอัตโนมัติ':'Resume autoplay'):(th?'หยุดเลื่อนอัตโนมัติ':'Pause autoplay')} onClick={()=>{activity();setPaused(p=>!p)}}>{paused?<Play size={17}/>:<Pause size={17}/>}</button></div>}
  <div className="pinned-actions"><button type="button" className="primary" onClick={()=>onRead(post)}>{th?'อ่านรายละเอียด':'Read details'}</button></div>
 </dialog>
}
