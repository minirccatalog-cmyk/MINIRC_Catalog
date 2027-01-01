import {useEffect,useRef,useState,type CSSProperties,type PointerEvent as ReactPointerEvent} from 'react';
import type {Lang,Product} from './types';
import {loadCatalogSnapshot} from './catalogSnapshot';
import {buildAircraft,drawAircraft,partTarget,type FlightCamera,type Part,type Vec} from './aircraftModel';
import {clamp,flightFrame,fractionForPart,FLIGHT_PARTS,OVERVIEW,type FlightFrame} from './flightTour';
import type {FlightRenderer} from './flightThree';
import './ExplodedHero.css';

const imageRoot='https://ik.imagekit.io/minirccatalog/tr:w-500,q-75,f-auto/minirc/products/';
const parts:{key:Part;sku:string;label:{th:string;en:string};name:string;image:string}[]=[
 {key:'kit',sku:'PH254',label:{th:'ตัวเครื่อง',en:'Airframe'},name:'Phoenix Model EXTRA NG 60″',image:'mrc-168201034db0a385/dd7239d3-f91e-4fcf-8805-9d17f06f2f5a.webp'},
 {key:'motor',sku:'MRC-MOT-2AA382',label:{th:'มอเตอร์',en:'Motor'},name:'X4130',image:'mrc-2aa3827590ae1221/5ca6fd52-2f31-431c-8ece-0c68819aba01.webp'},
 {key:'prop',sku:'MRC-PRO-DC224B',label:{th:'ใบพัด',en:'Propeller'},name:'SAIL 15×6',image:'mrc-dc224bcb3c7df226/f17fa149-712e-4a2d-967c-01aafe0d75cc.webp'},
 {key:'esc',sku:'MRC-ESC-0E7E2E',label:{th:'สปีดคอนโทรล',en:'ESC'},name:'SkyWalker 80A UBEC V2',image:'mrc-0e7e2e6af9feb7f0/4e2dde0e-e05a-4736-b919-7938e64a5b42.webp'},
 {key:'battery',sku:'MRC-BAT-ACC476',label:{th:'แบตเตอรี่',en:'Battery'},name:'VINNER Best 5200mAh 6S 75C',image:'mrc-acc476aebd94fdda/f2b05ea6-9c44-46c1-b9c9-23229fe16f79.webp'},
 {key:'servo',sku:'PTK-8862MG-D',label:{th:'เซอร์โว',en:'Servo'},name:'PTK-8862 MG-D',image:'bkk-ptk-8862mg-d/PTK-8862MG-D_A5yd_jNcO.webp'},
 {key:'receiver',sku:'MRC-RAD-3FD631',label:{th:'รีซีฟเวอร์',en:'Receiver'},name:'Beta FPV SuperP 14CH',image:'mrc-3fd6314b72d7d6c0/d9828b8f-a904-4303-93ff-c4692ad7888b.webp'}
];
type Props={lang:Lang;products:Product[];onBrowse:()=>void;onOpenSku:(sku:string)=>void};
export default function ExplodedHero({lang,products,onBrowse,onOpenSku}:Props){
 const root=useRef<HTMLElement>(null),stage=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null),webgl=useRef<HTMLCanvasElement>(null),progressBar=useRef<HTMLDivElement>(null),headerRef=useRef(64);
 const hotspots=useRef<Partial<Record<Part,HTMLButtonElement|null>>>({});
 const frame=useRef({offset:0,target:0,yaw:.70,targetYaw:.70,pitch:.35,targetPitch:.35,manual:false,visible:true,selected:'kit' as Part,focus:null as Part|null,blend:0,targetBlend:0,zoom:1,targetZoom:1,center:[0,0,0] as Vec,progress:0});
 const wake=useRef<()=>void>(()=>{});
 const drag=useRef<{id:number;x:number;y:number;touch:boolean}|null>(null);
 const [ready,setReady]=useState(false),[engine,setEngine]=useState<'canvas'|'three'>('canvas'),[selected,setSelected]=useState<Part>('kit'),[phase,setPhase]=useState<FlightFrame['phase']>('assembled'),[headerHeight,setHeaderHeight]=useState(64);
 const [reduced,setReduced]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches);
 const [snapshot,setSnapshot]=useState<Product[]>([]);
 useEffect(()=>{let active=true;void loadCatalogSnapshot().then(s=>{if(active&&s)setSnapshot(s.products)}).catch(()=>{});return()=>{active=false}},[]);
 useEffect(()=>{const media=window.matchMedia('(prefers-reduced-motion: reduce)');const change=()=>setReduced(media.matches);media.addEventListener?.('change',change);return()=>media.removeEventListener?.('change',change)},[]);
 useEffect(()=>{
  const header=document.querySelector('.topbar');if(!header)return;
  const update=()=>{headerRef.current=Math.ceil(header.getBoundingClientRect().height);setHeaderHeight(headerRef.current);wake.current()};
  update();const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(update):null;observer?.observe(header);window.addEventListener('resize',update);return()=>{observer?.disconnect();window.removeEventListener('resize',update)};
 },[]);
 const apply=(f:FlightFrame)=>{
  const s=frame.current;
  if(s.focus!==f.focus){s.manual=false;s.focus=f.focus}
  s.target=f.amount;s.targetBlend=f.blend;s.targetZoom=f.zoom;s.progress=f.progress;
  if(!s.manual){s.targetYaw=f.yaw;s.targetPitch=f.pitch}
  if(f.focus&&s.selected!==f.focus){s.selected=f.focus;setSelected(f.focus)}
  else if(f.phase==='assembled'||f.phase==='reassembling'){s.selected='kit';setSelected('kit')}
  setPhase(f.phase);
  if(progressBar.current)progressBar.current.style.width=(f.progress*100)+'%';
  wake.current();
 };
 useEffect(()=>{
  const el=canvas.current,glEl=webgl.current,section=root.current,sticky=stage.current;if(!el||!glEl||!section||!sticky)return;
  let ctx:CanvasRenderingContext2D|null=null;try{ctx=el.getContext('2d')}catch{}
  const model=buildAircraft(),s=frame.current;
  let raf=0,last=0,w=0,h=0,dpr=1,alive=true,painted=false,renderer:FlightRenderer|null=null,usingThree=false;
  const fallback=()=>{if(renderer){try{renderer.dispose()}catch{}renderer=null}usingThree=false;setEngine('canvas');request()};
  const render=(now:number)=>{
   raf=0;if(!alive||!s.visible||!w||!h)return;
   const gain=reduced?1:1-Math.exp(-Math.min(60,last?now-last:16)/115);last=now;
   s.offset+=(s.target-s.offset)*gain;s.yaw+=(s.targetYaw-s.yaw)*gain;s.pitch+=(s.targetPitch-s.pitch)*gain;
   s.zoom+=(s.targetZoom-s.zoom)*gain;s.blend+=(s.targetBlend-s.blend)*gain;
   const anchor=partTarget(model,s.focus,s.target);
   const target=anchor.map(x=>x*s.targetBlend);
   for(let i=0;i<3;i++)s.center[i]+=(target[i]-s.center[i])*gain;
   const view:FlightCamera={target:s.center,zoom:s.zoom,blend:s.blend,focus:s.focus};
   section.dataset.zoom=s.zoom.toFixed(2);section.dataset.explosion=s.offset.toFixed(2);
   let anchors:ReturnType<typeof drawAircraft>|undefined;
   if(renderer){try{renderer.resize(w,h,dpr);anchors=renderer.draw(s.offset,s.yaw,s.pitch,s.selected,view);if(!usingThree){usingThree=true;setEngine('three')}}catch{fallback()}}
   if(!anchors&&ctx){try{ctx.setTransform(dpr,0,0,dpr,0,0);anchors=drawAircraft(ctx,model,w,h,s.offset,s.yaw,s.pitch,s.selected,view)}catch{setReady(false)}}
   if(!anchors){setReady(false);return}
   for(const p of parts){const b=hotspots.current[p.key],a=anchors[p.key];if(!b)continue;
    const visible=!!a&&s.offset>.55&&s.blend<.24&&a[0]>=-10&&a[0]<=w+10&&a[1]>=-10&&a[1]<=h+10;b.hidden=!visible;
    if(a&&visible){b.style.left=Math.max(18,Math.min(w-18,a[0]))+'px';b.style.top=Math.max(18,Math.min(h-18,a[1]))+'px'}
   }
   if(!painted){painted=true;setReady(true)}
   if(Math.abs(s.offset-s.target)+Math.abs(s.yaw-s.targetYaw)+Math.abs(s.pitch-s.targetPitch)+Math.abs(s.zoom-s.targetZoom)+Math.abs(s.blend-s.targetBlend)+Math.hypot(...s.center.map((x,i)=>x-target[i]))>.003)raf=requestAnimationFrame(render);
  };
  function request(){if(!raf&&s.visible)raf=requestAnimationFrame(render)}
  wake.current=request;
  const resize=()=>{const rect=el.getBoundingClientRect();w=Math.round(rect.width);h=Math.round(rect.height);dpr=Math.max(1,Math.min(window.devicePixelRatio||1,1.6));if(w&&h){const width=Math.round(w*dpr),height=Math.round(h*dpr);if(el.width!==width||el.height!==height){el.width=width;el.height=height}request()}};
  const scroll=()=>{
   if(reduced)return;
   const travel=Math.max(1,section.offsetHeight-sticky.offsetHeight);
   apply(flightFrame(clamp((headerRef.current-section.getBoundingClientRect().top)/travel)));
  };
  const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(resize):null;ro?.observe(el);
  const io=typeof IntersectionObserver!=='undefined'?new IntersectionObserver(entries=>{s.visible=entries[0]?.isIntersecting??true;if(s.visible){last=0;resize();scroll();request()}else if(raf){cancelAnimationFrame(raf);raf=0}}, {rootMargin:'100px'}):null;io?.observe(section);
  s.visible=true;resize();scroll();
  // WebGL is progressively enhanced. Canvas always renders first and remains the fallback.
  if(new URLSearchParams(location.search).get('rcRenderer')!=='canvas'){
   void import('./flightThree').then(m=>{if(!alive)return;try{renderer=m.createFlightRenderer(glEl,model,request,fallback);request()}catch{setEngine('canvas')}}).catch(()=>{});
  }
  window.addEventListener('resize',resize);window.addEventListener('scroll',scroll,{passive:true});
  return()=>{alive=false;wake.current=()=>{};if(raf)cancelAnimationFrame(raf);ro?.disconnect();io?.disconnect();renderer?.dispose();window.removeEventListener('resize',resize);window.removeEventListener('scroll',scroll)};
 },[reduced]);
 const goto=(p:number)=>{
  const s=frame.current;s.manual=false;
  if(reduced||!root.current||!stage.current||root.current.offsetHeight<=stage.current.offsetHeight+1){apply(flightFrame(p));return}
  const top=window.scrollY+root.current.getBoundingClientRect().top-headerRef.current;
  const travel=root.current.offsetHeight-stage.current.offsetHeight;
  window.scrollTo({top:Math.max(0,top+p*travel),behavior:'smooth'});
 };
 const choose=(part:Part)=>{frame.current.selected=part;setSelected(part);goto(fractionForPart(part))};
 const next=()=>{const i=frame.current.focus?FLIGHT_PARTS.indexOf(frame.current.focus):-1;goto(i===FLIGHT_PARTS.length-1?1:fractionForPart(FLIGHT_PARTS[i+1]))};
 const pointerDown=(e:ReactPointerEvent<HTMLCanvasElement>)=>{drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,touch:e.pointerType==='touch'};if(e.pointerType!=='touch')e.currentTarget.setPointerCapture(e.pointerId)};
 const pointerMove=(e:ReactPointerEvent<HTMLCanvasElement>)=>{
  const d=drag.current;if(!d||d.id!==e.pointerId)return;
  const dx=e.clientX-d.x,dy=e.clientY-d.y;
  if(d.touch&&Math.abs(dy)>Math.abs(dx)){drag.current=null;return}
  const s=frame.current;s.manual=true;s.targetYaw+=dx*.009;s.targetPitch=Math.max(-.20,Math.min(.9,s.targetPitch+dy*.005));d.x=e.clientX;d.y=e.clientY;wake.current()
 };
 const pointerProps={onPointerDown:pointerDown,onPointerMove:pointerMove,onPointerUp:()=>{drag.current=null},onPointerCancel:()=>{drag.current=null},onPointerLeave:()=>{drag.current=null}};
 const p=parts.find(x=>x.key===selected)!;
 const product=snapshot.find(x=>x.sku===p.sku)||products.find(x=>x.sku===p.sku);
 const name=product?.name[lang]||p.name,img=product?.images[0]?.thumb||product?.images[0]?.url||imageRoot+p.image;
 const th=lang==='th';
 const price=product?(product.price!=null?new Intl.NumberFormat(th?'th-TH':'en-US',{style:'currency',currency:'THB',maximumFractionDigits:0}).format(product.price):(th?'สอบถามราคา':'Contact for price')):'';
 const style={'--rc-header':headerHeight+'px'} as CSSProperties;
 const focusLabel=phase==='detail'?(th?'สำรวจ '+(FLIGHT_PARTS.indexOf(selected)+1)+' / '+FLIGHT_PARTS.length:'Explore '+(FLIGHT_PARTS.indexOf(selected)+1)+' / '+FLIGHT_PARTS.length):phase==='reassembling'?(th?'ประกอบกลับ':'Reassembling'):phase==='separating'?(th?'กำลังแยกชิ้นส่วน':'Separating'):phase==='exploded'?(th?'มุมมองแยกชิ้นส่วน':'Exploded overview'):(th?'เครื่องบินสมบูรณ์':'Assembled');
 return <section className={'rc-flight'+(reduced?' rc-reduced':'')} ref={root} style={style} data-renderer={engine} data-phase={phase} data-part={selected} aria-label={th?'สำรวจเครื่องบินและชิ้นส่วน MINI RC':'Explore MINI RC aircraft and parts'}>
  <div className="rc-flight-stage" ref={stage}>
   <div className="rc-flight-top">
    <div><p className="rc-flight-brand">PHOENIX MODEL / PH254</p><h1>EXTRA <span>NG 60″</span></h1><p className="rc-flight-sub">{th?'เลื่อนเพื่อแยกชิ้นส่วนและซูมสำรวจสินค้า':'Scroll to disassemble and explore each product'}</p></div>
    <button type="button" onClick={onBrowse} className="rc-flight-browse">{th?'ดูแคตตาล็อกสินค้า':'Browse catalogue'}</button>
   </div>
   <div className="rc-flight-content">
    <div className="rc-flight-visual">
     <img className={'rc-flight-fallback'+(ready?' is-rendered':'')} src={imageRoot+parts[0].image} alt="Phoenix Model EXTRA NG 60 inch" onError={e=>{if(!e.currentTarget.src.endsWith('/hero-banner.jpg'))e.currentTarget.src='/hero-banner.jpg'}}/>
     <canvas ref={canvas} className={'rc-flight-canvas'+(ready&&engine==='canvas'?' is-rendered':'')} role="img" aria-label={th?'โมเดลเครื่องบินสามมิติจำลอง ลากเพื่อหมุน':'Illustrative aircraft 3D model; drag to rotate'} {...pointerProps}/>
     <canvas ref={webgl} className={'rc-flight-canvas rc-flight-webgl'+(ready&&engine==='three'?' is-rendered':'')} role="img" aria-label={th?'โมเดลสามมิติ Three.js ลากเพื่อหมุน':'Three.js aircraft model; drag to rotate'} {...pointerProps}/>
     <div className="rc-flight-hotspots">{parts.map((x,i)=><button type="button" key={x.key} hidden ref={e=>{hotspots.current[x.key]=e}} className={'rc-flight-point'+(selected===x.key?' is-active':'')} aria-label={x.label[lang]+' — '+x.name} title={x.label[lang]} onClick={()=>choose(x.key)}>{i+1}</button>)}</div>
     <span className="rc-flight-chapter">{focusLabel}</span>
     <span className="rc-flight-drag">{ready?(th?'ลากเพื่อหมุน • โมเดลจำลอง':'Drag to rotate • Illustrative model'):(th?'ภาพสินค้าจริง':'Product reference')}</span>
    </div>
    <aside className="rc-flight-product" key={p.sku}>
     <img src={img} alt={name} loading="lazy" onError={e=>{const backup=imageRoot+p.image;if(e.currentTarget.src.endsWith('/hero-banner.jpg'))return;if(e.currentTarget.src!==backup)e.currentTarget.src=backup;else e.currentTarget.src='/hero-banner.jpg'}}/>
     <div className="rc-flight-product-info"><span className="rc-flight-sku">{p.sku}</span><h2>{name}</h2>{price&&<strong>{price}</strong>}<button type="button" onClick={()=>onOpenSku(p.sku)}>{th?'ดูสินค้าจริง':'View product'}</button></div>
    </aside>
   </div>
   <div className="rc-flight-controls">
    <div className="rc-flight-modes" aria-label={th?'โหมดการแสดงผล':'Display mode'}><button type="button" aria-pressed={phase==='assembled'||phase==='reassembling'} onClick={()=>goto(0)}>{th?'ประกอบ':'Assembled'}</button><button type="button" aria-pressed={phase==='exploded'||phase==='separating'||phase==='detail'} onClick={()=>goto(OVERVIEW)}>{th?'แยกชิ้นส่วน':'Exploded'}</button><button type="button" onClick={next}>{phase==='detail'&&selected==='receiver'?(th?'ประกอบกลับ':'Reassemble'):(th?'ถัดไป':'Next')}</button></div>
    <div className="rc-flight-part-list" aria-label={th?'ชิ้นส่วนสินค้า':'Product components'}>{parts.map((x,i)=><button type="button" key={x.key} aria-pressed={selected===x.key} onClick={()=>choose(x.key)}><span>{i+1}</span>{x.label[lang]}</button>)}</div>
   </div>
   <div className="rc-flight-progress" aria-hidden="true"><div ref={progressBar}/></div>
   <p className="rc-flight-note">{th?'โมเดลอ้างอิงสินค้าจริง ไม่ใช่ CAD ผู้ผลิต โปรดสอบถามร้านเพื่อยืนยันความเข้ากันได้':'Model references real products, not manufacturer CAD. Confirm compatibility with the shop.'}</p>
  </div>
 </section>
}
