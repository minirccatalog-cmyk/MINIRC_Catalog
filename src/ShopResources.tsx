import {lazy,Suspense,useEffect,useRef,useState} from 'react';
import {ArrowUpRight,BookOpen,Check,Copy,Download,MapPin,MessageCircle,Navigation,Package,Plane,Search} from 'lucide-react';
import type {Lang,ShopInfo} from './types';
import {combos as defaultCombos,downloads as defaultDownloads,SHOP_ADDRESS,SHOP_DIRECTIONS_URL,SHOP_MAP_EMBED,SHOP_MAP_URL} from './shopResourceData';

import {resolveShopPoint} from './shopMapLocation';
const ShopMap=lazy(()=>import('./ShopMap'));
export type ResourceView='downloads'|'combos'|'location';
const labels={
 th:{downloads:'ศูนย์ดาวน์โหลด',combos:'ชุดสินค้า Combo Set',location:'แผนที่ร้าน',simulator:'โปรแกรมจำลองการบิน',manual:'คู่มือและไฟล์ผู้ผลิต',all:'ทั้งหมด',official:'เปิดเว็บไซต์ทางการ',search:'ค้นหาไฟล์และโปรแกรม',empty:'ไม่พบรายการ',inquire:'สอบถามราคาชุด / สต็อก',copy:'คัดลอกรายการ',copied:'คัดลอกแล้ว',browse:'ค้นหาสินค้า',openMap:'เปิด Google Maps',directions:'นำทางไปยังร้าน',showMap:'แสดงแผนที่',mapNote:'แนะนำโทรหรือแชทกับร้านก่อนเดินทาง',comboNote:'ชุดอ้างอิงจากรายการเดิมของร้าน กรุณายืนยันราคา สต็อก และความเหมาะสมก่อนสั่งซื้อ',downloadNote:'ดาวน์โหลดจากผู้ผลิตโดยตรง บางโปรแกรมต้องมีสิทธิ์ใช้งาน'},
 en:{downloads:'Download center',combos:'Combo sets',location:'Shop location',simulator:'Flight simulators',manual:'Manuals & manufacturer files',all:'All',official:'Official website',search:'Search downloads',empty:'No resources found',inquire:'Ask for current price / stock',copy:'Copy set',copied:'Copied',browse:'Browse products',openMap:'Open Google Maps',directions:'Get directions',showMap:'Show map',mapNote:'Please contact the shop before visiting',comboNote:'Sets from the previous catalogue. Confirm price, availability and suitability with the shop before ordering.',downloadNote:'Manufacturer sources. Some software requires a license.'}
};
const menu=[{id:'downloads',icon:Download},{id:'location',icon:MapPin}] as const;

export function ResourceNav({lang,onOpen,current}:{lang:Lang;onOpen:(v:ResourceView)=>void;current?:ResourceView}){
 const w=labels[lang];
 return <nav className="resource-nav" aria-label={lang==='th'?'บริการและข้อมูลร้าน':'Shop resources'}>{menu.map(({id,icon:Icon})=><button key={id} type="button" aria-current={current===id?'page':undefined} className={current===id?'is-active':''} onClick={()=>onOpen(id)}><Icon size={20}/><span>{w[id]}</span><ArrowUpRight className="resource-nav-arrow" size={15}/></button>)}</nav>
}
export default function ShopResources({view,lang,lineUrl,shopInfo,theme,onOpen,onSearch}:{view:ResourceView;lang:Lang;lineUrl:string;shopInfo?:ShopInfo;theme:'liquidglass'|'obsidian';onOpen:(v:ResourceView)=>void;onSearch:(v:string)=>void}){
 const w=labels[lang], [filter,setFilter]=useState<'all'|'simulator'|'manual'>('all'),[query,setQuery]=useState(''),[copied,setCopied]=useState(''),[mapVisible,setMapVisible]=useState(false);
 const activeDownloads=Array.isArray(shopInfo?.downloads)?shopInfo.downloads:defaultDownloads;
 const activeCombos=Array.isArray(shopInfo?.combos)?shopInfo.combos:defaultCombos;
 const [copyText,setCopyText]=useState(''),copyDialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{if(copyText)copyDialog.current?.showModal();else copyDialog.current?.close()},[copyText]);
 const loc=shopInfo?.location;
 const mapName=loc?.shopName||'MINI RC Shop';
 const mapAddr=loc?.address?.[lang]||SHOP_ADDRESS[lang];
 const mapNote=loc?.note?.[lang]||w.mapNote;
 const mapUrl=loc?.mapUrl||SHOP_MAP_URL;
 const dirUrl=loc?.directionsUrl||SHOP_DIRECTIONS_URL;
 const mapEmbed=loc?.mapEmbed||SHOP_MAP_EMBED;
 const point=resolveShopPoint(loc);
 const resources=activeDownloads.filter(d=>(filter==='all'||d.kind===filter)&&[d.name,d.provider,d.description[lang]].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 async function copy(id:string,message:string){try{await navigator.clipboard.writeText(message);setCopied(id)}catch{setCopied('');setCopyText(message)}}
 return <section className="resource-page">
 <dialog ref={copyDialog} className="resource-copy-dialog" onCancel={e=>{e.preventDefault();setCopyText('')}} onClick={e=>{if(e.target===copyDialog.current)setCopyText('')}}><div className="resource-copy-body"><h2>{w.copy}</h2><p>{lang==='th'?'แตะค้างหรือเลือกข้อความเพื่อคัดลอก':'Select the text to copy it.'}</p><textarea readOnly value={copyText} aria-label={w.copy} onFocus={e=>e.currentTarget.select()}/><button type="button" className="primary" onClick={()=>setCopyText('')}>{lang==='th'?'ปิด':'Close'}</button></div></dialog>
 <ResourceNav lang={lang} onOpen={onOpen} current={view}/>
 <h1>{w[view]}</h1>
 {view==='downloads'&&<>
 <p className="resource-note">{w.downloadNote}</p>
 <div className="resource-filters"><label><Search size={17}/><input aria-label={w.search} placeholder={w.search} value={query} onChange={e=>setQuery(e.target.value)}/></label><div className="resource-tabs">{(['all','simulator','manual'] as const).map(k=><button key={k} type="button" aria-pressed={filter===k} onClick={()=>setFilter(k)}>{w[k]}</button>)}</div></div>
 <div className="resource-grid">{resources.map((d,i)=><article key={d.name+'-'+i} className="resource-card download-card"><div className="resource-symbol">{d.kind==='simulator'?<Plane/>:<BookOpen/>}</div><div><small>{d.provider} · {w[d.kind]}</small><h2>{d.name}</h2><p>{d.description[lang]}</p></div><a className="resource-action" href={d.url} target="_blank" rel="noopener noreferrer">{w.official}<ArrowUpRight size={16}/></a></article>)}</div>
 {resources.length===0&&<p role="status">{w.empty}</p>}</>}
 {view==='combos'&&<>
 <p className="resource-note">{w.comboNote}</p>
 <div className="resource-grid">{activeCombos.map(c=>{const text=[c.name,...c.parts.map(p=>p[lang]),w.inquire].join('\n');return <article key={c.id} className="resource-card combo-card"><div className="resource-symbol"><Package/></div><div><small>COMBO SET</small><h2>{c.name}</h2><ul>{c.parts.map((part,i)=><li key={i}><span>{part[lang]}</span><button type="button" onClick={()=>onSearch(c.searchTerms[i]||part[lang])} aria-label={w.browse+' '+part[lang]}><Search size={16}/></button></li>)}</ul></div><div className="resource-actions"><button className="resource-action secondary" type="button" onClick={()=>copy(c.id,text)}>{copied===c.id?<Check size={17}/>:<Copy size={17}/>} {copied===c.id?w.copied:w.copy}</button><a className="resource-action" href={lineUrl} target="_blank" rel="noopener noreferrer"><MessageCircle size={17}/>{w.inquire}</a></div></article>})}</div>{activeCombos.length===0&&<p role="status">{w.empty}</p>}</>}
 {view==='location'&&<article className="resource-card location-card"><div className="location-copy"><div className="resource-symbol"><MapPin/></div><div><h2>{mapName}</h2><p>{mapAddr}</p><p className="resource-note">{mapNote}</p></div></div>
 {point&&!mapVisible?<Suspense fallback={<div className="shop-map-placeholder" role="status"><MapPin size={28}/>{lang==='th'?'กำลังโหลดแผนที่':'Loading map'}</div>}><ShopMap key={point.join(',')} lang={lang} point={point} name={mapName} address={mapAddr} directionsUrl={dirUrl} theme={theme} onFallback={()=>setMapVisible(true)}/></Suspense>:mapVisible?<iframe className="shop-map-frame" title={w.location} src={mapEmbed} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen/>:<button type="button" className="shop-map-placeholder" onClick={()=>setMapVisible(true)}><MapPin size={34}/><strong>{w.showMap}</strong></button>}
 {point&&!mapVisible&&<p className="resource-note shop-route-hint">{lang==='th'?'กดตำแหน่งของฉันบนแผนที่เพื่อคำนวณเส้นทางผ่าน Geoapify':'Use My location to calculate directions via Geoapify.'}</p>}
 <div className="resource-actions"><a className="resource-action secondary" href={mapUrl} target="_blank" rel="noopener noreferrer"><MapPin size={17}/>{w.openMap}</a><a className="resource-action" href={dirUrl} target="_blank" rel="noopener noreferrer"><Navigation size={17}/>{w.directions}</a></div></article>}
 </section>
}
