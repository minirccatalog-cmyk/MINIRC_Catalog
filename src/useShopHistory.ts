import {useEffect,useRef,useState} from 'react';
import type {BoardPost,Product} from './types';
import type {ResourceView} from './ShopResources';

export type View='home'|'catalog'|ResourceView;
type DrawerMode='categories'|'filters';
export type ShopFilters={q:string;category:string;brand:string;stock:boolean;hasVideo:boolean;max:string;spec:string;sort:'featured'|'price-asc'|'price-desc'|'name'};
type Nav={filters:ShopFilters;view:View;page:number;drawer:boolean;drawerMode:DrawerMode;active:Product|null;captureProduct:Product|null;boardPost:BoardPost|null;galleryFull:boolean;boardFull:boolean};
const KEY='minircNavigation';
const empty={drawer:false,active:null,captureProduct:null,boardPost:null,galleryFull:false,boardFull:false} as const;

export function useShopHistory(initialView:View,initialPage:number,filters:ShopFilters,onPop:(filters:ShopFilters)=>void){
 const [state,setState]=useState<Nav>(()=>({filters,view:initialView,page:initialPage,drawerMode:'categories',...empty}));
 const current=useRef(state),callback=useRef(onPop),original=useRef(history.state?.[KEY] as Nav|undefined);
 callback.current=onPop;
 const write=(next:Nav,mode:'push'|'replace')=>{
  try{history[mode==='push'?'pushState':'replaceState']({...history.state,[KEY]:next},'')}catch{}
  current.current=next;setState(next);
 };
 useEffect(()=>{
  try{history.replaceState({...history.state,[KEY]:current.current},'')}catch{}
  const pop=(e:PopStateEvent)=>{
   const stored=e.state?.[KEY] as Nav|undefined;
   if(!stored)return;
   const old=current.current;
   // Retain the closing panel's axis when returning to the pre-drawer history entry.
   const next=old.drawer&&old.view===stored.view&&!stored.drawer?{...stored,page:old.page,filters:old.filters,drawerMode:old.drawerMode}:stored;
   if(next!==stored){try{history.replaceState({...e.state,[KEY]:next},'')}catch{}}
   callback.current(next.filters);current.current=next;setState(next);
  };
  window.addEventListener('popstate',pop);
  return()=>window.removeEventListener('popstate',pop);
 },[]);
 const close=(patch:Partial<Nav>)=>{
  if(history.state?.[KEY]){history.back();return}
  write({...current.current,...patch},'replace');
 };
 function setView(view:View,preserveDrawer=false){
  const n=current.current;
  if(n.view===view){if(n.drawer&&!preserveDrawer)close({drawer:false});return}
  if(n.drawer&&preserveDrawer){const base={...n,...empty,view};write(base,'replace');write({...base,drawer:true},'push');return}
  write({...n,...empty,view},n.drawer||n.boardPost?'replace':'push');
 }
 function syncFilters(filters:ShopFilters){const n=current.current;if(JSON.stringify(n.filters)!==JSON.stringify(filters))write({...n,filters},'replace')}
 function setPage(page:number){const n=current.current;if(n.page!==page)write({...n,page},'replace')}
 function goPage(page:number){const n=current.current;if(n.page!==page)write({...n,page},'push')}
 function openDrawer(drawerMode:DrawerMode){const n=current.current;write({...n,drawerMode,drawer:true},n.drawer?'replace':'push')}
 function closeDrawer(){if(current.current.drawer)close({drawer:false})}
 function setActive(active:Product|null){
  const n=current.current;
  if(active){if(n.active?.id===active.id)return;write({...n,...empty,active},n.boardPost||n.drawer||n.active?'replace':'push')}
  else if(n.active){if(n.galleryFull)close({galleryFull:false});else close({active:null,captureProduct:null})}
 }
 function restoreActive(active:Product){
  const n=current.current,o=original.current;
  write({...n,...empty,active},o?.active?.sku===active.sku&&!o.galleryFull&&!o.captureProduct?'replace':'push');
 }
 function restorePost(boardPost:BoardPost){
  const n=current.current,o=original.current;
  write({...n,...empty,boardPost},o?.boardPost?.id===boardPost.id&&!o.boardFull?'replace':'push');
 }
 function setCaptureProduct(captureProduct:Product|null){
  const n=current.current;if(captureProduct){if(!n.captureProduct)write({...n,captureProduct},'push')}
  else if(n.captureProduct)close({captureProduct:null})
 }
 function setActivePost(boardPost:BoardPost|null){
  const n=current.current;if(boardPost){if(n.boardPost?.id!==boardPost.id)write({...n,...empty,boardPost},n.boardPost?'replace':'push')}
  else if(n.boardPost){if(n.boardFull)close({boardFull:false});else close({boardPost:null})}
 }
 function setGalleryFull(galleryFull:boolean){const n=current.current;if(galleryFull&&!n.galleryFull)write({...n,galleryFull:true},'push');else if(!galleryFull&&n.galleryFull)close({galleryFull:false})}
 function setBoardFull(boardFull:boolean){const n=current.current;if(boardFull&&!n.boardFull)write({...n,boardFull:true},'push');else if(!boardFull&&n.boardFull)close({boardFull:false})}
 return {...state,syncFilters,setView,setPage,goPage,openDrawer,closeDrawer,setActive,restoreActive,restorePost,setCaptureProduct,setActivePost,setGalleryFull,setBoardFull};
}
