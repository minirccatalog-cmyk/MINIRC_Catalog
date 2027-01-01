import {Component,useEffect,useRef,useState,type ReactNode} from 'react';
import {Crosshair,LocateFixed,MapPin,Maximize2,Minimize2,Minus,Navigation,Plus,LoaderCircle} from 'lucide-react';
import type {Lang} from './types';
import {Map,MapMarker,MarkerContent,MarkerPopup,useMap} from './mapcn';
import {straightDistanceKm,type ShopPoint} from './shopMapLocation';
import {requestShopRoute,routeBounds,type ShopRoute} from './shopRoute';
import './shop-map.css';

const words={
 th:{loading:'กำลังโหลดแผนที่',unavailable:'ไม่สามารถโหลดแผนที่ได้',fallback:'ใช้แผนที่ Google Maps',zoomIn:'ซูมเข้า',zoomOut:'ซูมออก',shop:'กลับไปที่ร้าน',me:'ตำแหน่งของฉัน',locating:'กำลังหาตำแหน่ง',locationError:'ไม่สามารถเข้าถึงตำแหน่งของคุณได้',full:'ขยายเต็มหน้าจอ',exit:'ออกจากเต็มหน้าจอ',distance:'ระยะทางเส้นตรง',driveDistance:'ระยะทางขับรถ',driveTime:'เวลาโดยประมาณ',routing:'กำลังคำนวณเส้นทาง',routeError:'ยังไม่สามารถคำนวณเส้นทางถนนได้',routeHint:'กดตำแหน่งของฉันเพื่อคำนวณเส้นทางผ่าน Geoapify',directions:'นำทางด้วย Google Maps',close:'ปิดข้อมูลร้าน',map:'แผนที่ร้าน MINI RC'},
 en:{loading:'Loading map',unavailable:'Map unavailable',fallback:'Use Google Maps',zoomIn:'Zoom in',zoomOut:'Zoom out',shop:'Center on shop',me:'My location',locating:'Finding your location',locationError:'Unable to get your location',full:'Full screen',exit:'Exit full screen',distance:'Straight-line distance',driveDistance:'Driving distance',driveTime:'Estimated time',routing:'Calculating route',routeError:'Road route unavailable',routeHint:'Find my location to calculate directions via Geoapify',directions:'Directions in Google Maps',close:'Close shop details',map:'MINI RC shop map'}
};
type Props={lang:Lang;point:ShopPoint;name:string;address:string;directionsUrl:string;theme:'liquidglass'|'obsidian';onFallback:()=>void};
class MapBoundary extends Component<{fallback:ReactNode;children:ReactNode},{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true}}
 render(){return this.state.failed?this.props.fallback:this.props.children}
}
function MapFailure({lang,onFallback}:{lang:Lang;onFallback:()=>void}){
 const t=words[lang];
 return <div className="shop-map-failure" role="status"><MapPin size={28}/><strong>{t.unavailable}</strong><button type="button" className="resource-action" onClick={onFallback}>{t.fallback}</button></div>;
}
function Contents({lang,point,name,address,directionsUrl,onReady,expanded,onExpand}:{lang:Lang;point:ShopPoint;name:string;address:string;directionsUrl:string;onReady:(ready:boolean)=>void;expanded:boolean;onExpand:()=>void}){
 const t=words[lang],{map,isLoaded}=useMap();
 const [me,setMe]=useState<ShopPoint|null>(null),[locating,setLocating]=useState(false),[problem,setProblem]=useState(false);
 const [route,setRoute]=useState<ShopRoute|null>(null),[routing,setRouting]=useState(false),[routeError,setRouteError]=useState(false);
 const routeAbort=useRef<AbortController|null>(null);
 const alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;routeAbort.current?.abort()}},[]);
 useEffect(()=>onReady(isLoaded),[isLoaded,onReady]);
 useEffect(()=>{if(!map)return;if(expanded)map.cooperativeGestures.disable();else map.cooperativeGestures.enable()},[map,expanded]);
 useEffect(()=>{
  if(!map)return;
  const observer=new ResizeObserver(()=>map.resize());
  observer.observe(map.getContainer());
  return()=>observer.disconnect();
 },[map]);
 useEffect(()=>{
  if(!map||!isLoaded||!route)return;
  const source='shop-driving-route',outline='shop-route-outline',line='shop-route-line';
  map.addSource(source,{type:'geojson',data:{type:'Feature',properties:{},geometry:route.geometry}});
  map.addLayer({id:outline,type:'line',source,layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#fff','line-width':9,'line-opacity':.86}});
  map.addLayer({id:line,type:'line',source,layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#e9651b','line-width':5}});
  return()=>{try{if(map.getLayer(line))map.removeLayer(line);if(map.getLayer(outline))map.removeLayer(outline);if(map.getSource(source))map.removeSource(source)}catch{}};
 },[map,isLoaded,route]);
 const duration=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:400;
 const locate=()=>{
  if(!map||!navigator.geolocation){setProblem(true);return}
  routeAbort.current?.abort();setRoute(null);setRouteError(false);setRouting(false);
  setLocating(true);setProblem(false);
  navigator.geolocation.getCurrentPosition(async position=>{
    if(!alive.current)return;
    const p:ShopPoint=[position.coords.longitude,position.coords.latitude];
    setMe(p);setLocating(false);
    const west=Math.min(point[0],p[0]),east=Math.max(point[0],p[0]),south=Math.min(point[1],p[1]),north=Math.max(point[1],p[1]);
    map.fitBounds([[west,south],[east,north]],{padding:48,maxZoom:16,duration:duration()});
    // Show both points immediately, then replace straight-line info with a real road route.
    const controller=new AbortController();routeAbort.current=controller;setRouting(true);
    try{
      const result=await requestShopRoute(p,point,controller.signal);
      if(!alive.current||controller.signal.aborted)return;
      setRoute(result);
      map.fitBounds(routeBounds(result,p,point),{padding:{top:115,right:65,bottom:48,left:48},maxZoom:16,duration:duration()});
    }catch{if(alive.current&&!controller.signal.aborted)setRouteError(true)}
    finally{if(alive.current&&!controller.signal.aborted)setRouting(false)}
  },()=>{if(alive.current){setLocating(false);setProblem(true)}},{enableHighAccuracy:false,timeout:12000,maximumAge:30000});
 };
 if(!map)return null;
 return <>
  <MapMarker longitude={point[0]} latitude={point[1]} anchor="bottom">
   <MarkerContent><button type="button" className="shop-map-pin" aria-label={name}><MapPin size={19}/><span>MINI <b>RC</b></span></button></MarkerContent>
   <MarkerPopup closeButton closeLabel={t.close} offset={42} maxWidth="245px"><strong>{name}</strong><p>{address}</p><a href={directionsUrl} target="_blank" rel="noopener noreferrer"><Navigation size={15}/>{t.directions}</a></MarkerPopup>
  </MapMarker>
  {me&&<MapMarker longitude={me[0]} latitude={me[1]} anchor="center"><MarkerContent><span className="shop-map-me" role="img" aria-label={t.me}/></MarkerContent></MapMarker>}
  <div className="shop-map-toolbar" role="group" aria-label={t.map}>
    <div className="shop-map-control-group"><button type="button" aria-label={t.zoomIn} title={t.zoomIn} disabled={!isLoaded} onClick={()=>map.zoomTo(map.getZoom()+1,{duration:duration()})}><Plus size={19}/></button><button type="button" aria-label={t.zoomOut} title={t.zoomOut} disabled={!isLoaded} onClick={()=>map.zoomTo(map.getZoom()-1,{duration:duration()})}><Minus size={19}/></button></div>
    <div className="shop-map-control-group"><button type="button" aria-label={t.shop} title={t.shop} disabled={!isLoaded} onClick={()=>map.easeTo({center:point,zoom:16,bearing:0,pitch:0,duration:duration()})}><Crosshair size={19}/></button><button type="button" aria-label={locating?t.locating:t.me} title={t.me} disabled={!isLoaded||locating||routing} onClick={locate}>{locating?<LoaderCircle size={19} className="shop-map-spin"/>:<LocateFixed size={19}/>}</button><button type="button" aria-label={expanded?t.exit:t.full} title={expanded?t.exit:t.full} onClick={onExpand}>{expanded?<Minimize2 size={19}/>:<Maximize2 size={19}/>}</button></div>
  </div>
  {me&&<div className="shop-map-distance" data-route={route?'ready':routing?'loading':routeError?'failed':'idle'} role="status">
   <span>{route?t.driveDistance:t.distance}</span>
   <strong>{new Intl.NumberFormat(lang==='th'?'th-TH':'en-US',{maximumFractionDigits:1}).format(route?route.distanceM/1000:straightDistanceKm(me,point))} km</strong>
   {route&&<><span>{t.driveTime}</span><strong className="shop-map-time">{Math.max(1,Math.round(route.durationS/60))} {lang==='th'?'นาที':'min'}</strong><a className="shop-route-attribution" href="https://www.geoapify.com/" target="_blank" rel="noopener">© Geoapify</a></>}
   {routing&&<span>{t.routing}</span>}
   {routeError&&<><span>{t.routeError}</span><a className="shop-route-attribution" href={directionsUrl} target="_blank" rel="noopener noreferrer">{t.directions}</a></>}
  </div>}
  {problem&&<div role="alert" className="shop-map-message">{t.locationError}</div>}
 </>;
}
export default function ShopMap(props:Props){
 const {lang,point,theme,onFallback}=props,t=words[lang];
 const [ready,setReady]=useState(false),[failed,setFailed]=useState(false),[expanded,setExpanded]=useState(false);
 useEffect(()=>{if(ready)return;const timer=window.setTimeout(()=>setFailed(true),18000);return()=>clearTimeout(timer)},[ready]);
 useEffect(()=>{
  if(!expanded)return;
  const previous=document.body.style.overflow;document.body.style.overflow='hidden';
  const key=(ev:KeyboardEvent)=>{if(ev.key==='Escape')setExpanded(false)};
  window.addEventListener('keydown',key);
  return()=>{document.body.style.overflow=previous;window.removeEventListener('keydown',key)};
 },[expanded]);
 const fallback=()=>{setExpanded(false);onFallback()};
 const failure=<MapFailure lang={lang} onFallback={fallback}/>;
 return <section className={'shop-map-frame shop-mapcn'+(expanded?' is-full':'')} aria-label={t.map} data-map-ready={ready} data-map-theme={theme}>
   {failed?failure:<MapBoundary fallback={failure}>
     <Map center={point} zoom={16} minZoom={3} maxZoom={20} theme={theme==='obsidian'?'dark':'light'} cooperativeGestures={!expanded} dragRotate={false} pitchWithRotate={false} touchPitch={false}>
       <Contents {...props} onReady={setReady} expanded={expanded} onExpand={()=>setExpanded(v=>!v)}/>
     </Map>
     {!ready&&<div className="shop-map-loading" role="status"><LoaderCircle className="shop-map-spin" size={18}/>{t.loading}</div>}
   </MapBoundary>}
 </section>;
}
