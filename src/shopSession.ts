import type {ShopFilters,View} from './shopHistory.svelte';
const KEY='minirc-shop-session-v1',TTL=24*60*60*1000;
export const DEFAULT_FILTERS:ShopFilters={q:'',category:'',brand:'',stock:false,hasVideo:false,max:'',spec:'',sort:'featured'};
export type ShopSession={view:View;filters:ShopFilters;page:number;scrollY:number;productSku:string;postId:string;galleryIndex:number};
const views=new Set<View>(['home','catalog','downloads','combos','location']);
const sorts=new Set<ShopFilters['sort']>(['featured','price-asc','price-desc','name']);
const str=(v:unknown,max=300)=>typeof v==='string'?v.slice(0,max):'';
const num=(v:unknown,min:number,max:number,fallback:number)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,Math.floor(v))):fallback;
export function readShopSession():ShopSession|null{
 try{
  const raw=sessionStorage.getItem(KEY);
  if(!raw)return null;
  if(raw.length>5000)throw Error('oversize');
  const obj=JSON.parse(raw);
  if(obj?.v!==1||!Number.isFinite(obj.at)||obj.at>Date.now()+60000||Date.now()-obj.at>=TTL||!views.has(obj.view))throw Error('expired or invalid');
  const f=obj.filters||{};
  return {view:obj.view,filters:{q:str(f.q),category:str(f.category),brand:str(f.brand),stock:f.stock===true,hasVideo:f.hasVideo===true,max:str(f.max,30),spec:str(f.spec,500),sort:sorts.has(f.sort)?f.sort:'featured'},page:num(obj.page,1,100000,1),scrollY:num(obj.scrollY,0,10000000,0),productSku:str(obj.productSku),postId:str(obj.postId),galleryIndex:num(obj.galleryIndex,0,1000,0)};
 }catch{try{sessionStorage.removeItem(KEY)}catch{}return null}
}
export function writeShopSession(state:ShopSession){
 try{
  const f=state.filters;
  const raw=JSON.stringify({v:1,at:Date.now(),view:state.view,filters:{q:str(f.q),category:str(f.category),brand:str(f.brand),stock:f.stock,hasVideo:f.hasVideo,max:str(f.max,30),spec:str(f.spec,500),sort:f.sort},page:state.page,scrollY:num(state.scrollY,0,10000000,0),productSku:str(state.productSku),postId:str(state.postId),galleryIndex:num(state.galleryIndex,0,1000,0)});
  if(raw.length<=5000)sessionStorage.setItem(KEY,raw);
 }catch{}
}
