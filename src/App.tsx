import {useEffect,useLayoutEffect,useMemo,useRef,useState,type CSSProperties} from 'react';
import {flushSync} from 'react-dom';
import {Search,SlidersHorizontal,Menu,X,ChevronDown,ChevronRight,Sun,Moon,Grid3X3,Package,Plane,Battery,Radio,Car,Settings,Wind,ArrowLeft,ArrowRight,Info,Check,MessageCircle,Phone,MoreVertical,Globe,Camera,Home,LayoutGrid,Flame,Clock,Download,MapPin} from 'lucide-react';
import type {BoardData,Catalog,Lang,Localized,Product,ShopInfo} from './types';
import {defaultSite,demo,demoBoard} from './demo';
import Gallery,{Pic,ProductVideoBadge} from './Gallery';
import Board from './Board';
import PinnedAnnouncement from './PinnedAnnouncement';
import {readShopSession,writeShopSession,DEFAULT_FILTERS,type ShopSession} from './shopSession';
import ShareCard from './ShareCard';
import Pagination from './Pagination';
import AppSelect from './AppSelect';
import WheelPagination from './WheelPagination';
import ShopResources,{ResourceNav,type ResourceView} from './ShopResources';
import {useShopHistory} from './useShopHistory';
import {getCachedCatalogSnapshot,loadCatalogSnapshot,snapshotPage} from './catalogSnapshot';
import {loadFuzzyWasm,loadSearchIndex,runFuzzySearch,type SearchHit,type SearchItem} from './fuzzySearch';
import {ENABLE_3D_HERO,ViperJetHero} from './ViperJetHero';

type Theme='liquidglass'|'obsidian';
const THEME_ORDER:Theme[]=['liquidglass','obsidian'];
const nextTheme=(theme:Theme)=>THEME_ORDER[(THEME_ORDER.indexOf(theme)+1)%THEME_ORDER.length];
type GridCols=2|3|4;
type Sort='featured'|'price-asc'|'price-desc'|'name';
type Data=Catalog&{source?:string;pageSize?:number;total?:number;brands?:string[];categoryBrands?:Record<string,string[]>;facets?:{label:Localized;values:Localized[]}[]};

const PAGE=12;
const CACHE_TTL=120000;
const CACHE_MAX=40;
const SHEET_FALLBACK_URL=(import.meta.env.VITE_SHEET_FALLBACK_URL as string|undefined)||'https://script.google.com/macros/s/AKfycbwUud5FstMpJzBdB3E1cixY4MaY4t7wQtXe-6F75y5Hcr16vsuXA_cvvI5E4nOyToDP/exec';
function useIdlePrefetch(run:()=>void|(()=>void),deps:unknown[]){
  useEffect(()=>{
    const w=window as Window&{requestIdleCallback?:(cb:()=>void,opts?:{timeout:number})=>number;cancelIdleCallback?:(h:number)=>void};
    let cancel:void|(()=>void);
    const start=()=>{cancel=run()};
    if(typeof w.requestIdleCallback==='function'){
      const id=w.requestIdleCallback(start);
      return()=>{w.cancelIdleCallback?.(id);cancel?.()};
    }
    const id=globalThis.setTimeout(start,650);
    return()=>{globalThis.clearTimeout(id);cancel?.()};
  },deps);
}
const SHOP_LINE_URL='https://line.me/R/ti/p/@kcv3426r';
const SHOP_LINE_ID='@MINIRC1';
const SHOP_TEL='085-9001129';
const SHOP_TEL_URL='tel:+66859001129';
const SHOP_TEL_ALT='081-4452649';
const SHOP_TEL_ALT_URL='tel:+66814452649';
const SHOP_FB_URL='https://www.facebook.com/minirc.kai.sonthaya.thongdee/';
const SHOP_HOURS={
  th:'จ.–ศ. 09:00–17:00 · ส. 09:00–15:00 · หยุดวันอาทิตย์',
  en:'Mon–Fri 09:00–17:00 · Sat 09:00–15:00 · Closed Sun',
};
const SHOP_HOURS_NOTE={
  th:'นอกเวลาทำการสามารถฝากข้อความไว้ได้ ทางร้านจะตอบกลับในเวลาทำการ',
  en:'Feel free to leave a message anytime — we will reply during business hours.',
};
const SHOP_FB_ICON=<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.78-3.91 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.77-1.63 1.56v1.89h2.78l-.44 2.91h-2.34V22c4.78-.76 8.43-4.92 8.43-9.94z"/></svg>;

function ContactLinks({lang,compact=false,info}:{lang:Lang;compact?:boolean;info?:ShopInfo['contact']}){
  const lineId=info?.lineId||SHOP_LINE_ID,lineUrl=info?.lineUrl||SHOP_LINE_URL;
  const fbName=info?.facebookName||'MINI RC',fbUrl=info?.facebookUrl||SHOP_FB_URL;
  const tel=info?.phonePrimary??SHOP_TEL,telAlt=info?.phoneBackup??SHOP_TEL_ALT;
  const toTelHref=(n:string)=>{const d=n.replace(/[^0-9+]/g,'');return 'tel:'+(d.startsWith('0')?'+66'+d.slice(1):d)};
  const telHref=toTelHref(tel),telAltHref=toTelHref(telAlt);
  return <div className={'shop-contacts'+(compact?' compact':'')}><a className="shop-line" href={lineUrl} target="_blank" rel="noopener noreferrer" aria-label={(lang==='th'?'ติดต่อผ่าน LINE ':'Contact on LINE ')+lineId}><MessageCircle size={19} aria-hidden="true"/><span><strong>{lang==='th'?'แชท LINE':'Chat on LINE'}</strong><small>{lineId}</small></span></a><a className="shop-fb" href={fbUrl} target="_blank" rel="noopener noreferrer" aria-label={lang==='th'?'ติดตาม Facebook '+fbName:'Follow Facebook '+fbName}>{SHOP_FB_ICON}<span><strong>Facebook</strong><small>{fbName}</small></span></a>{tel&&<a className="shop-phone" href={telHref} aria-label={(lang==='th'?'โทรหาร้าน ':'Call shop ')+tel}><Phone size={18} aria-hidden="true"/><span><strong>{lang==='th'?'โทรหาร้าน':'Call shop'}</strong><small>{tel}</small></span></a>}{telAlt&&<a className="shop-phone shop-phone-alt" href={telAltHref} aria-label={(lang==='th'?'เบอร์สำรอง ':'Alternate phone ')+telAlt}><Phone size={18} aria-hidden="true"/><span><strong>{lang==='th'?'เบอร์สำรอง':'Alternate phone'}</strong><small>{telAlt}</small></span></a>}</div>;
}
function useDismissDetails(){
  const ref=useRef<HTMLDetailsElement>(null);
  useEffect(()=>{
    const dismiss=(event:Event)=>{
      const menu=ref.current;
      if(menu?.open&&!(event.target instanceof Node&&menu.contains(event.target)))menu.open=false;
    };
    document.addEventListener('pointerdown',dismiss,true);
    document.addEventListener('focusin',dismiss,true);
    window.addEventListener('scroll',dismiss,{capture:true,passive:true});
    return()=>{
      document.removeEventListener('pointerdown',dismiss,true);
      document.removeEventListener('focusin',dismiss,true);
      window.removeEventListener('scroll',dismiss,true);
    };
  },[]);
  return ref;
}
function ContactMenu({lang,info}:{lang:Lang;info?:ShopInfo['contact']}){const ref=useDismissDetails();const label=lang==='th'?'ติดต่อร้าน':'Contact shop';return <details ref={ref} className="contact-menu" onKeyDown={e=>{if(e.key==='Escape'){e.currentTarget.open=false;e.currentTarget.querySelector('summary')?.focus()}}}><summary aria-label={label} title={label}><MessageCircle size={21} aria-hidden="true"/><span>{label}</span></summary><div className="contact-popover"><ContactLinks lang={lang} info={info}/></div></details>}

const words={
  th:{catalog:'แคตตาล็อกสินค้า',products:'สินค้า',all:'สินค้าทั้งหมด',categories:'หมวดหมู่',filters:'ตัวกรอง',search:'ค้นหาชื่อสินค้า รุ่น หรือรหัส...',clear:'ล้างตัวกรอง',brand:'แบรนด์',stock:'เฉพาะสินค้าพร้อมจำหน่าย',max:'ราคาสูงสุด (บาท)',sort:'จัดเรียง',featured:'แนะนำ',priceAsc:'ราคาต่ำ – สูง',priceDesc:'ราคาสูง – ต่ำ',name:'ชื่อสินค้า',count:'รายการ',in_stock:'พร้อมจำหน่าย',out_of_stock:'สินค้าหมด',preorder:'สั่งจอง',unknown:'สอบถามสถานะ',contact:'สอบถามราคา',details:'รายละเอียด',specs:'ข้อมูลทางเทคนิค',close:'ปิด',empty:'ไม่พบสินค้า',emptySub:'ลองเปลี่ยนคำค้นหาหรือตัวกรอง',noInventory:'ยังไม่มีสินค้าเผยแพร่',noInventorySub:'รายการสินค้าจะปรากฏเมื่อได้รับการเผยแพร่',error:'โหลดข้อมูลไม่สำเร็จ',retry:'ลองอีกครั้ง',demo:'ข้อมูลและราคาสาธิต',page:'หน้า',next:'ถัดไป',prev:'ก่อนหน้า',apply:'แสดงสินค้า',theme:'เปลี่ยนธีม',language:'ภาษา',view:'ดูรายละเอียด',loading:'กำลังโหลดสินค้า',home:'หน้าแรก',capture:'แคปภาพส่ง LINE / บันทึกภาพ',share:'แชร์ลิงก์สินค้า'},
  en:{catalog:'Product catalogue',products:'Products',all:'All RC products',categories:'Categories',filters:'Filters',search:'Search products, models or SKU…',clear:'Clear filters',brand:'Brand',stock:'In stock only',max:'Maximum price (THB)',sort:'Sort by',featured:'Featured',priceAsc:'Price: low to high',priceDesc:'Price: high to low',name:'Product name',count:'products',in_stock:'In stock',out_of_stock:'Out of stock',preorder:'Preorder',unknown:'Check availability',contact:'Contact for price',details:'Details',specs:'Technical specifications',close:'Close',empty:'No products found',emptySub:'Try another search or adjust the filters',noInventory:'No products published yet',noInventorySub:'Products will appear once published',error:'Unable to load catalogue',retry:'Retry',demo:'Demo products and prices',page:'Page',next:'Next',prev:'Previous',apply:'Show products',theme:'Change theme',language:'Language',view:'View details',loading:'Loading products',home:'Home',capture:'Capture for LINE / Save PNG',share:'Share product link'}
};

const local=(key:string)=>{try{return localStorage.getItem(key)}catch{return null}};
const save=(key:string,value:string)=>{try{localStorage.setItem(key,value)}catch{}};
const icons:Record<string,typeof Package>={aircraft:Plane,motor:Settings,engine:Flame,propeller:Wind,servo:Settings,radio:Radio,battery:Battery,esc:Settings,cars:Car,fpv:Wind};
const money=(p:Product,lang:Lang,contact:string)=>p.price===null?contact:new Intl.NumberFormat(lang==='th'?'th-TH':'en-TH',{style:'currency',currency:p.currency||'THB',maximumFractionDigits:p.price%1?2:0}).format(p.price);

type LoadMotion='initial'|'filter'|'search'|'next'|'prev'|'refresh';
function useDelayedLoading(active:boolean,delay=200){
  const [visible,setVisible]=useState(false);
  useEffect(()=>{if(!active){setVisible(false);return}const t=setTimeout(()=>setVisible(true),delay);return()=>clearTimeout(t)},[active,delay]);
  return active&&visible;
}
function HeroArtwork({pending,src,mobileSrc,alt}:{pending:boolean;src:string;mobileSrc:string;alt:string}){
  const [loaded,setLoaded]=useState(false);
  const [fallback,setFallback]=useState(false);
  const [failed,setFailed]=useState(false);
  const start=useRef(Date.now());
  const revealTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  useEffect(()=>()=>{if(revealTimer.current!==null)clearTimeout(revealTimer.current)},[]);
  const loading=pending||(!loaded&&!failed);
  const ready=()=>{
    if(revealTimer.current!==null)return;
    // A short minimum visual duration prevents a flash on a quick first load.
    revealTimer.current=setTimeout(()=>setLoaded(true),Math.max(0,240-(Date.now()-start.current)));
  };
  const actualSrc=fallback?'/hero-banner.jpg':src;
  const actualMobile=fallback?'/hero-banner-mobile.jpg':mobileSrc;
  return <div className={'hero-art-wrap'+(loading?' is-hero-loading':'')} aria-busy={loading}>
    {loading&&<div className="hero-loading-placeholder motion-shimmer" aria-hidden="true"/>}
    {!pending&&!failed&&<picture className={'hero-picture'+(loading?' hero-picture-pending':' hero-reveal')}>
      <source media="(max-width: 720px)" srcSet={actualMobile}/>
      <img className="hero-art" src={actualSrc} alt={alt} onLoad={ready} onError={()=>{if(!fallback&&(src!=='/hero-banner.jpg'||mobileSrc!=='/hero-banner-mobile.jpg')){setFallback(true);return}setFailed(true)}}/>
    </picture>}
    {!pending&&failed&&<div className="hero-loading-placeholder hero-unavailable" role="img" aria-label={alt}>MINI RC</div>}
  </div>;
}
function App(){
  const [lang,setLang]=useState<Lang>(()=>local('minirc-lang')==='en'?'en':local('minirc-lang')==='th'?'th':navigator.language.toLowerCase().startsWith('en')?'en':'th');
  const [theme,setTheme]=useState<Theme>(()=>{const saved=local('minirc-theme');return saved==='obsidian'||saved==='performance'?'obsidian':'liquidglass'});
  const [gridCols,setGridCols]=useState<GridCols>(()=>{const s=local('minirc-mobile-cols');return s==='2'?2:s==='4'?4:3});
  const deepLink=useRef(new URLSearchParams(location.search).get('product'));
  const [resume]=useState(()=>deepLink.current?null:readShopSession());
  const base=resume?.filters||DEFAULT_FILTERS;
  const [q,setQ]=useState(deepLink.current||base.q),[category,setCategory]=useState(base.category),[brand,setBrand]=useState(base.brand),[stock,setStock]=useState(base.stock),[hasVideo,setHasVideo]=useState(base.hasVideo),[max,setMax]=useState(base.max),[sort,setSort]=useState<Sort>(base.sort),[spec,setSpec]=useState(base.spec);
  const nav=useShopHistory(deepLink.current?'catalog':resume?.view||'home',resume?.page||1,{q,category,brand,stock,hasVideo,max,spec,sort},f=>{deepLink.current=null;setFuzzyOpen(false);setQ(f.q);setCategory(f.category);setBrand(f.brand);setStock(f.stock);setHasVideo(!!f.hasVideo);setMax(f.max);setSpec(f.spec);setSort(f.sort)});
  const {view,setView,captureProduct,setCaptureProduct,page,setPage,goPage,drawer,drawerMode,active,setActive,openDrawer,closeDrawer}=nav;
  const [shareStatus,setShareStatus]=useState('');
  const [restored,setRestored]=useState(!resume);
  const [galleryState,setGalleryState]=useState({sku:resume?.productSku||'',index:resume?.galleryIndex||0});
  const [pinnedOpen,setPinnedOpen]=useState(false);
  const announcedOnce=useRef(false);
  const latestSession=useRef<ShopSession>({view,filters:{q,category,brand,stock,hasVideo,max,spec,sort},page,scrollY:0,productSku:'',postId:'',galleryIndex:0});
  const persistTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  latestSession.current={view,filters:{q,category,brand,stock,hasVideo,max,spec,sort},page,scrollY:0,productSku:active?.sku||'',postId:nav.boardPost?.id||'',galleryIndex:active?.sku===galleryState.sku?galleryState.index:0};
  useEffect(()=>{
    if(!restored)return;
    const flush=()=>{if(persistTimer.current!==null){clearTimeout(persistTimer.current);persistTimer.current=null}writeShopSession({...latestSession.current,scrollY:window.scrollY||0})};
    const schedule=()=>{if(persistTimer.current!==null)return;persistTimer.current=setTimeout(flush,200)};
    const visibility=()=>{if(document.hidden)flush()};
    schedule();
    window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('pagehide',flush);document.addEventListener('visibilitychange',visibility);
    return()=>{window.removeEventListener('scroll',schedule);window.removeEventListener('pagehide',flush);document.removeEventListener('visibilitychange',visibility);if(persistTimer.current!==null){clearTimeout(persistTimer.current);persistTimer.current=null}};
  },[restored,view,q,category,brand,stock,hasVideo,max,spec,sort,page,active?.sku,nav.boardPost?.id,galleryState]);
  useEffect(()=>nav.syncFilters({q,category,brand,stock,hasVideo,max,spec,sort}),[q,category,brand,stock,hasVideo,max,spec,sort]);

  const catalogTopRef=useRef<HTMLDivElement>(null);
  const wheelScroll=useRef<number|null>(null);
  const [mobileWheel,setMobileWheel]=useState(()=>window.matchMedia('(max-width:720px)').matches);
  useEffect(()=>{const mq=window.matchMedia('(max-width:720px)');const update=()=>setMobileWheel(mq.matches);if(mq.addEventListener){mq.addEventListener('change',update);return()=>mq.removeEventListener('change',update)}mq.addListener(update);return()=>mq.removeListener(update)},[]);
  const [loadedPage,setLoadedPage]=useState(page);
  const [snapshotPageSize,setSnapshotPageSize]=useState(()=>window.matchMedia('(min-width:901px)').matches?35:36);
  useEffect(()=>{const mq=window.matchMedia('(min-width:901px)');const change=()=>{setSnapshotPageSize(mq.matches?35:36);setPage(1)};if(mq.addEventListener){mq.addEventListener('change',change);return()=>mq.removeEventListener('change',change)}mq.addListener(change);return()=>mq.removeListener(change)},[]);
  useEffect(()=>{try{sessionStorage.removeItem('minirc-catalog-page')}catch{}},[]);
  const [data,setData]=useState<Data>(import.meta.env.DEV?demo:{revision:0,products:[],categories:[]});
  const [board,setBoard]=useState<BoardData>(import.meta.env.DEV?demoBoard:{site:defaultSite,posts:[]});
  const [boardLoading,setBoardLoading]=useState(!import.meta.env.DEV);
  const [boardReady,setBoardReady]=useState(import.meta.env.DEV);
  const [loading,setLoading]=useState(!import.meta.env.DEV),[error,setError]=useState(false),[usingFallback,setUsingFallback]=useState(false),[retry,setRetry]=useState(0),[hasLoaded,setHasLoaded]=useState(import.meta.env.DEV);
  const [search,setSearch]=useState({q,max});
  const [pendingMotion,setPendingMotion]=useState<LoadMotion>('initial');
  const [motion,setMotion]=useState<{id:number;kind:LoadMotion}>({id:0,kind:'initial'});
  const presented=useRef<{filters:string;q:string;page:number}|null>(null);
  const showSkeleton=useDelayedLoading(loading);
  const boardInitial=boardLoading&&!boardReady;
  const showBoardSkeleton=useDelayedLoading(boardInitial);
  const cache=useRef(new Map<string,{time:number;data:Data}>());
  const cacheRevision=useRef<string|null>(null);
  const retrySeen=useRef(0);
  const [expandedCat,setExpandedCat]=useState<string|null>(null);
  const [scrolled,setScrolled]=useState(false);
  const [heroProgress,setHeroProgress]=useState(0);
  const [fuzzyOpen,setFuzzyOpen]=useState(false);
  const [showSearchFab,setShowSearchFab]=useState(false);
  const [searchFocused,setSearchFocused]=useState(false);
  const [searchReturnPhase,setSearchReturnPhase]=useState<'idle'|'scrolling'|'opening'>('idle');
  const searchReturnCancelRef=useRef<(()=>void)|null>(null);
  const searchInputRef=useRef<HTMLInputElement>(null);
  const [fuzzyMeta,setFuzzyMeta]=useState<{ms:number;engine:'wasm'|'js'}>({ms:0,engine:'wasm'});
  const [fuzzyHits,setFuzzyHits]=useState<SearchHit[]>([]);
  const searchWasmRef=useRef<Awaited<ReturnType<typeof loadFuzzyWasm>>|null>(null);
  const searchItemsRef=useRef<SearchItem[]>([]);
  const searchWrapRef=useRef<HTMLDivElement>(null);
  const utilityMenuRef=useDismissDetails();
  useEffect(()=>{
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    const nav=navigator as Navigator&{deviceMemory?:number;connection?:{saveData?:boolean}};
    const update=()=>{document.documentElement.dataset.renderProfile=motion.matches||nav.connection?.saveData||((nav.deviceMemory??Infinity)<=4)||((nav.hardwareConcurrency||Infinity)<=4)?'lite':'standard'};
    update();
    if(motion.addEventListener){motion.addEventListener('change',update);return()=>motion.removeEventListener('change',update)}
    motion.addListener(update);return()=>motion.removeListener(update);
  },[]);

  const sidebarRef=useRef<HTMLElement>(null);
  const sheetDrag=useRef<{id:number;y:number}|null>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    if(!drawer){sheetDrag.current=null;sidebarRef.current?.classList.remove('is-dragging');sidebarRef.current?.style.removeProperty('transform')}
  },[drawer,drawerMode]);

  const w=words[lang];

  function primeSearch(){
    if(!searchWasmRef.current)loadFuzzyWasm().then(mod=>{searchWasmRef.current=mod}).catch(()=>{});
    if(!searchItemsRef.current.length){
      loadCatalogSnapshot().then(s=>loadSearchIndex(import.meta.env.DEV?demo.products:s?.products)).then(items=>{
        searchItemsRef.current=items;
        if(q.trim()){
          const res=runFuzzySearch(q,items,searchWasmRef.current,8);
          setFuzzyHits(res.hits);
          setFuzzyMeta({ms:res.ms,engine:res.engine});
        }
      }).catch(()=>{});
    }
  }

  useEffect(()=>{
    const term=q.trim();
    if(!term){setFuzzyHits([]);return}
    if(searchItemsRef.current.length){
      const res=runFuzzySearch(term,searchItemsRef.current,searchWasmRef.current,8);
      setFuzzyHits(res.hits);
      setFuzzyMeta({ms:res.ms,engine:res.engine});
    }else{
      primeSearch();
    }
  },[q]);

  useEffect(()=>{
    const onDocClick=(e:MouseEvent)=>{
      if(searchWrapRef.current&&!searchWrapRef.current.contains(e.target as Node))setFuzzyOpen(false);
    };
    document.addEventListener('mousedown',onDocClick);
    return()=>document.removeEventListener('mousedown',onDocClick);
  },[]);

  useEffect(()=>{
    let raf=0,lastScrolled:boolean|undefined;
    const update=()=>{
      raf=0;
      const y=window.scrollY||0;
      const next=y>12;
      if(next!==lastScrolled){lastScrolled=next;setScrolled(next)}
      if(view==='home')setHeroProgress(Math.min(1,Math.max(0,y/220)));
    };
    const onScroll=()=>{if(!raf)raf=requestAnimationFrame(update)};
    update();
    window.addEventListener('scroll',onScroll,{passive:true});
    return()=>{window.removeEventListener('scroll',onScroll);if(raf)cancelAnimationFrame(raf)};
  },[view]);

  useEffect(()=>{const t=setTimeout(()=>setSearch(current=>current.q===q&&current.max===max?current:{q,max}),220);return()=>clearTimeout(t)},[q,max]);

  useEffect(()=>{
    if(!drawer||!window.matchMedia('(max-width:720px)').matches)return;
    const previous=document.activeElement as HTMLElement|null;
    const panel=sidebarRef.current;
    const oldOverflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    panel?.querySelector<HTMLElement>('.drawer-close')?.focus({preventScroll:true});
    function key(e:KeyboardEvent){
      if(e.key==='Escape'&&!e.defaultPrevented){e.preventDefault();closeDrawer()}
      if(e.key==='Tab'&&panel){
        const items=[...panel.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),a[href]')].filter(n=>n.getClientRects().length);
        const first=items[0],last=items[items.length-1];
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}
      }
    }
    window.addEventListener('keydown',key);
    return()=>{window.removeEventListener('keydown',key);document.body.style.overflow=oldOverflow;previous?.focus({preventScroll:true})};
  },[drawer]);

  useEffect(()=>{
    const onScroll=()=>setShowSearchFab(window.scrollY>90);
    onScroll();
    window.addEventListener('scroll',onScroll,{passive:true});
    return()=>window.removeEventListener('scroll',onScroll);
  },[]);
  useEffect(()=>()=>searchReturnCancelRef.current?.(),[view]);
  const openTopSearch=()=>{
    if(searchReturnCancelRef.current)return;
    const input=searchInputRef.current;
    const wrap=searchWrapRef.current;
    if(!input||!wrap)return;
    const finish=()=>{
      flushSync(()=>{
        setSearchReturnPhase('idle');
        setSearchFocused(true);
        setScrolled(false);
        setHeroProgress(0);
        setShowSearchFab(false);
        setFuzzyOpen(true);
      });
      input.focus({preventScroll:true});
    };
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){
      window.scrollTo({top:0,behavior:'instant'});
      finish();
      return;
    }
    // Keep the header collapsed while the browser scrolls. Opening it during
    // the smooth scroll changes layout; focusing it early competes with the IME.
    flushSync(()=>{setSearchReturnPhase('scrolling');setFuzzyOpen(false)});
    let raf=0,topFrames=0,openingAt=0;
    const started=performance.now();
    const interrupts=['pointerdown','touchstart','wheel','keydown'] as const;
    const cleanup=()=>{
      if(raf)cancelAnimationFrame(raf);
      for(const event of interrupts)window.removeEventListener(event,cancel,true);
      searchReturnCancelRef.current=null;
    };
    const cancel=()=>{cleanup();setSearchReturnPhase('idle')};
    searchReturnCancelRef.current=cancel;
    for(const event of interrupts)window.addEventListener(event,cancel,{capture:true,passive:true});
    const step=(now:number)=>{
      if(!input.isConnected||!wrap.isConnected){cancel();return}
      if(!openingAt){
        topFrames=window.scrollY<=1?topFrames+1:0;
        if(topFrames>=2){
          openingAt=now;
          flushSync(()=>{setScrolled(false);setHeroProgress(0);setSearchReturnPhase('opening')});
          // Wait for actual CSS reveal before focusing the field.
        }else if(now-started>2500){cancel();return}
      }else{
        const css=getComputedStyle(wrap);
        if(Number(css.opacity)>=.999&&parseFloat(css.maxHeight)>=59.5&&wrap.getBoundingClientRect().height>20){
          cleanup();
          finish();
          return;
        }
        if(now-openingAt>800){cancel();return}
      }
      raf=requestAnimationFrame(step);
    };
    window.scrollTo({top:0,behavior:'smooth'});
    raf=requestAnimationFrame(step);
  };

  useEffect(()=>{if(!deepLink.current)return;const product=data.products.find(p=>p.sku===deepLink.current);if(product){deepLink.current=null;setView('catalog');setActive(product)}},[data]);

  useEffect(()=>{document.documentElement.lang=lang;document.documentElement.dataset.theme=theme;document.querySelector('meta[name=theme-color]')?.setAttribute('content',theme==='liquidglass'?'#f5f7fa':'#222629');document.documentElement.dataset.mobileCols=String(gridCols);save('minirc-lang',lang);save('minirc-theme',theme);save('minirc-mobile-cols',String(gridCols))},[lang,theme,gridCols]);

  // Fetch Update Board & Site Banner Settings
  useEffect(()=>{
    if(import.meta.env.DEV)return;
    const c=new AbortController();
    setBoardLoading(true);
    (async()=>{
      try{
        let json;
        for(const path of ['/api/snapshot/board.json','/api/board']){
          try{const r=await fetch(path,{signal:AbortSignal.any([c.signal,AbortSignal.timeout(8000)])});if(r.ok){const candidate=await r.json();if(candidate?.site&&Array.isArray(candidate.posts)){json=candidate;break}}}catch{}
        }
        if(!json)throw Error('board unavailable');
        if(!c.signal.aborted&&json?.site&&Array.isArray(json.posts)){
          setBoard({site:json.site,shopInfo:json.shopInfo,posts:json.posts});setBoardReady(true);
          return;
        }
        throw Error('board shape');
      }catch{
        if(c.signal.aborted)return;
        try{
          const fb=await fetch(SHEET_FALLBACK_URL+'?action=board',{signal:c.signal});
          if(!fb.ok)throw Error('board fallback');
          const fbJson=await fb.json();
          if(!c.signal.aborted&&fbJson?.site&&Array.isArray(fbJson.posts)){
            setBoard({site:fbJson.site,shopInfo:fbJson.shopInfo,posts:fbJson.posts});setBoardReady(true);
          }
        }catch{}
      }
      finally{if(!c.signal.aborted)setBoardLoading(false)}
    })();
    return()=>c.abort();
  },[retry]);

  // Present cached pages before browser paint; preserve asynchronous fallback.
  useLayoutEffect(()=>{
    if(import.meta.env.DEV||search.q!==q||search.max!==max)return;
    const c=new AbortController();
    const params=new URLSearchParams({q:search.q,category,brand,stock:stock?'1':'0',video:hasVideo?'1':'0',max:search.max,sort,spec,page:String(page),lang});
    const key=params.toString();
    const cacheKey=key+'&snapshotSize='+snapshotPageSize;
    const hit=cache.current.get(cacheKey);
    const filters=JSON.stringify([category,brand,stock,hasVideo,search.max,sort,spec,lang]);
    const previous=presented.current;
    const kind:LoadMotion=!previous?'initial':previous.q!==search.q?'search':previous.filters!==filters?'filter':previous.page!==page?(page>previous.page?'next':'prev'):'refresh';
    setPendingMotion(kind);
    const present=(result:Data&{source?:string})=>{
      presented.current={filters,q:search.q,page};
      setData(result);setLoadedPage(page);setUsingFallback(result.source==='sheet');setHasLoaded(true);
      setMotion(m=>({id:m.id+1,kind}));
    };
    const force=retrySeen.current!==retry;
    retrySeen.current=retry;
    setError(false);
    if(hit&&Date.now()-hit.time<CACHE_TTL&&!force){
      cache.current.delete(cacheKey);cache.current.set(cacheKey,hit);
      present(hit.data);setLoading(false);return
    }
    const remember=(result:Data)=>{
      const identity=(result.source||'d1')+':'+result.revision;
      if(cacheRevision.current!==identity){cache.current.clear();cacheRevision.current=identity}
      cache.current.set(cacheKey,{time:Date.now(),data:result});
      if(cache.current.size>CACHE_MAX)cache.current.delete(cache.current.keys().next().value!);
      present(result);
    };
    const local=force?null:getCachedCatalogSnapshot();
    if(local){
      remember(snapshotPage(local,{q:search.q,category,brand,stock,video:hasVideo,max:search.max,sort,spec,page,lang},snapshotPageSize));
      setLoading(false);return
    }
    setLoading(true);
    (async()=>{
      let result: (Data&{source?:string})|null=null;
      const snapshot=await loadCatalogSnapshot(force);
      if(c.signal.aborted)return;
      if(snapshot){result=snapshotPage(snapshot,{q:search.q,category,brand,stock,video:hasVideo,max:search.max,sort,spec,page,lang},snapshotPageSize);}
      if(!result)try{
        const response=await fetch('/api/catalog?'+key,{signal:c.signal});
        if(!response.ok)throw Error('API '+response.status);
        const json=await response.json();
        if(!Array.isArray(json.products)||!Array.isArray(json.categories))throw Error('shape');
        result=json;
      }catch{
        if(c.signal.aborted)return;
        try{
          const fbRes=await fetch(SHEET_FALLBACK_URL+'?action=catalog&'+key,{signal:c.signal});
          if(!fbRes.ok)throw Error('fallback '+fbRes.status);
          const fbJson=await fbRes.json();
          if(!Array.isArray(fbJson.products)||!Array.isArray(fbJson.categories))throw Error('fallback shape');
          result={...fbJson,source:'sheet'};
        }catch{
          if(!c.signal.aborted)setError(true);
          return;
        }
      }
      if(!result||c.signal.aborted)return;
      remember(result);
    })().finally(()=>{if(!c.signal.aborted)setLoading(false)});
    return()=>c.abort();
  },[search,q,max,category,brand,stock,hasVideo,sort,spec,page,retry,lang,snapshotPageSize]);

  useLayoutEffect(()=>{
    if(wheelScroll.current!==page)return;
    wheelScroll.current=null;
    const top=catalogTopRef.current;
    if(!top)return;
    const offset=(document.querySelector('.topbar')?.getBoundingClientRect().height??74)+10;
    window.scrollTo({top:Math.max(0,window.scrollY+top.getBoundingClientRect().top-offset),behavior:'auto'});
  },[page]);

  // Only prefetch the next page after the visitor actually starts paging.
  useIdlePrefetch(()=>{
    if(import.meta.env.DEV||view!=='catalog'||loading||error||usingFallback||data.source==='snapshot'||!hasLoaded||page<2||search.q||search.max||spec)return;
    const connection=(navigator as Navigator&{connection?:{saveData?:boolean;effectiveType?:string}}).connection;
    if(connection?.saveData||connection?.effectiveType?.includes('2g'))return;
    const totalPages=Math.max(1,Math.ceil((data.total??data.products.length)/PAGE));
    if(page>=totalPages)return;
    const params=new URLSearchParams({q:search.q,category,brand,stock:stock?'1':'0',video:hasVideo?'1':'0',max:search.max,sort,spec,page:String(page+1),lang});
    const k=params.toString(),cacheKey=k+'&snapshotSize='+snapshotPageSize,hit=cache.current.get(cacheKey);
    if(hit&&Date.now()-hit.time<CACHE_TTL)return;
    const controller=new AbortController(),identity=cacheRevision.current;
    fetch('/api/catalog?'+k,{priority:'low' as RequestPriority,signal:controller.signal}).then(r=>r.ok?r.json():null).then(res=>{
      if(!controller.signal.aborted&&identity===cacheRevision.current&&res&&res.revision===data.revision&&Array.isArray(res.products)&&Array.isArray(res.categories)){
        cache.current.set(cacheKey,{time:Date.now(),data:res});
        if(cache.current.size>CACHE_MAX)cache.current.delete(cache.current.keys().next().value!);
      }
    }).catch(()=>{});
    return()=>controller.abort();
  },[view,page,loading,error,hasLoaded,usingFallback,data.total,data.revision,data.source,snapshotPageSize,search.q,search.max,category,brand,stock,hasVideo,sort,spec,lang]);

  useEffect(()=>{if(active){setShareStatus('');dialog.current?.showModal()}else dialog.current?.close()},[active]);

  const topCategories=useMemo(()=>data.categories.filter(c=>!c.parent),[data.categories]);
  const childCategories=useMemo(()=>{
    const map:Record<string,typeof data.categories>={};
    for(const c of data.categories){
      if(!c.parent)continue;
      if(!map[c.parent])map[c.parent]=[];
      map[c.parent].push(c);
    }
    return map;
  },[data.categories]);
  const categoryName=(id:string)=>data.categories.find(c=>c.id===id)?.name[lang]||id;
  const allowed=(x:Product)=>{const term=q.trim().toLocaleLowerCase();return (!category||x.category===category)&&(!brand||x.brand===brand)&&(!stock||x.availability==='in_stock')&&(!hasVideo||!!x.videoUrl?.trim())&&(!max||(x.price!==null&&x.price<=Number(max)))&&(!spec||x.specs.some(s=>s.label.en+'|||'+s.value.en===spec))&&(!term||[x.name.th,x.name.en,x.sku,x.brand,...x.specs.flatMap(s=>[s.value.th,s.value.en])].join(' ').toLocaleLowerCase().includes(term))};
  const demoFiltered=useMemo(()=>{const list=data.products.filter(allowed);if(sort==='price-asc')list.sort((a,b)=>(a.price??Infinity)-(b.price??Infinity));if(sort==='price-desc')list.sort((a,b)=>(b.price??-1)-(a.price??-1));if(sort==='name')list.sort((a,b)=>a.name[lang].localeCompare(b.name[lang],lang));return list},[data,q,category,brand,stock,hasVideo,max,sort,spec,lang]);
  const total=import.meta.env.DEV?demoFiltered.length:(data.total??data.products.length);
  const products=import.meta.env.DEV?demoFiltered.slice((page-1)*PAGE,page*PAGE):data.products;
  const pageSize=data.pageSize??PAGE;
  const pages=Math.max(1,Math.ceil(total/pageSize));
  useEffect(()=>{if(hasLoaded&&!loading&&page>pages)setPage(pages)},[hasLoaded,loading,page,pages]);
  useEffect(()=>{
    if(restored||!resume)return;
    if(view!==resume.view){setRestored(true);return}
    if(view==='catalog'&&(loading||(!hasLoaded&&!error)||loadedPage!==page&&!error||page>pages&&!error))return;
    if(view!=='catalog'&&(boardLoading||view==='home'&&loading))return;
    let frame=0;
    frame=requestAnimationFrame(()=>{
      const oldScrollRestoration=history.scrollRestoration;
      history.scrollRestoration='manual';
      window.scrollTo({top:resume.scrollY,behavior:'instant'});
      if(resume.productSku&&!active){
        const source=getCachedCatalogSnapshot()?.products||data.products;
        const product=source.find(p=>p.sku===resume.productSku);
        if(product)nav.restoreActive(product);
      }else if(resume.postId&&view==='home'&&!nav.boardPost){
        const post=board.posts.find(p=>p.id===resume.postId);
        if(post)nav.restorePost(post);
      }
      if(view==='home'&&(resume.productSku||resume.postId))announcedOnce.current=true;
      setRestored(true);
      history.scrollRestoration=oldScrollRestoration;
    });
    return()=>cancelAnimationFrame(frame);
  },[restored,resume,view,loading,hasLoaded,error,loadedPage,page,pages,boardLoading,board.posts,data,active,nav.boardPost]);
  const pinnedPosts=useMemo(()=>board.posts.filter(p=>p.pinned&&(!p.status||p.status==='published')&&(!p.expiresAt||Date.parse(p.expiresAt)>Date.now())),[board.posts]);
  useEffect(()=>{
    if(view!=='home'){setPinnedOpen(false);return}
    if(!restored||!boardReady||!pinnedPosts.length||active||nav.boardPost||drawer||announcedOnce.current)return;
    announcedOnce.current=true;setPinnedOpen(true);
  },[view,restored,boardReady,pinnedPosts,active,nav.boardPost,drawer]);
  const changingPage=!import.meta.env.DEV&&hasLoaded&&loadedPage!==page;
  const skeletonCount=changingPage?Math.max(1,Math.min(pageSize,total-(page-1)*pageSize)):hasLoaded?Math.min(pageSize,Math.max(1,products.length||6)):6;
  const brands=data.brands||[...new Set(data.products.map(p=>p.brand))].filter(Boolean);
  const categoryBrands=useMemo(()=>{
    if(data.categoryBrands)return data.categoryBrands;
    const map:Record<string,string[]>={};
    for(const p of data.products){
      if(!p.brand)continue;
      if(!map[p.category])map[p.category]=[];
      if(!map[p.category].includes(p.brand))map[p.category].push(p.brand);
    }
    for(const key of Object.keys(map))map[key].sort((a,b)=>a.localeCompare(b));
    return map;
  },[data]);
  const facets=data.facets||(()=>{const m=new Map<string,{label:Localized;values:Localized[]}>();if(!category)return [];for(const p of data.products.filter(p=>p.category===category))for(const s of p.specs){let g=m.get(s.label.en);if(!g){g={label:s.label,values:[]};m.set(s.label.en,g)}if(!g.values.some(v=>v.en===s.value.en))g.values.push(s.value)}return [...m.values()]})();

  function goHome(){setView('home');window.scrollTo({top:0,behavior:'smooth'})}
  function goCatalog(){setView('catalog');window.scrollTo({top:0,behavior:'smooth'})}
  function goResources(v:ResourceView){setView(v);setFuzzyOpen(false);window.scrollTo({top:0,behavior:'smooth'})}
  function searchResourceProduct(term:string){setQ(term);setCategory('');setBrand('');setStock(false);setHasVideo(false);setMax('');setSpec('');setPage(1);setFuzzyOpen(false);goCatalog()}
  function openSku(sku:string){
    const hit=data.products.find(p=>p.sku.toLowerCase()===sku.toLowerCase());
    if(hit){setActive(hit);return}
    setQ(sku);setCategory('');setBrand('');setStock(false);setHasVideo(false);setMax('');setSpec('');setPage(1);
    deepLink.current=sku;
    setView('catalog');
    window.scrollTo({top:0,behavior:'smooth'});
  }
  async function shareProduct(p:Product){const url=new URL(location.href);url.search='';url.searchParams.set('product',p.sku);url.hash='';try{if(navigator.share){await navigator.share({title:p.name[lang],url:url.href});return}await navigator.clipboard.writeText(url.href);setShareStatus(lang==='th'?'คัดลอกลิงก์แล้ว':'Link copied')}catch(e){if((e as Error).name!=='AbortError')setShareStatus(url.href)}}
  function choose(id:string,selectedBrand=''){setPage(1);setCategory(id);setBrand(selectedBrand);setSpec('');setView('catalog');if(!id)setExpandedCat(null)}
  function toggleCategory(id:string,hasBrands:boolean){
    if(!hasBrands){setExpandedCat(null);choose(id,'');return}
    const isSame=category===id;
    setPage(1);setCategory(id);setBrand('');setSpec('');setView('catalog',true);
    setExpandedCat(prev=>isSame&&prev===id?null:id);
  }
  function clear(){deepLink.current=null;const u=new URL(location.href);if(u.searchParams.has('product')){u.searchParams.delete('product');history.replaceState(history.state,'',u)}setQ('');setCategory('');setBrand('');setStock(false);setHasVideo(false);setMax('');setSpec('');setSort('featured');setPage(1)}
  const any=Boolean(q||category||brand||stock||hasVideo||max||spec);
  const chips:[string,()=>void][]=[];
  if(category)chips.push([categoryName(category),()=>choose('')]);
  if(brand)chips.push([brand,()=>setBrand('')]);
  if(stock)chips.push([w.stock,()=>setStock(false)]);
  if(hasVideo)chips.push([lang==='th'?'มีวิดีโอ':'Has video',()=>setHasVideo(false)]);
  if(max)chips.push(['≤ ฿'+max,()=>setMax('')]);
  if(spec)chips.push([spec.split('|||')[1],()=>setSpec('')]);
  const status=(p:Product)=>w[p.availability as 'in_stock'|'out_of_stock'|'preorder']||w.unknown;
  // Keep identical layout and content across Light & Dark; toggling changes only theme styling.
  // All storefront contact surfaces share the same settings payload.
  const shopContact=board.shopInfo?.contact;
  const shopLineId=shopContact?.lineId||SHOP_LINE_ID;
  const shopLineUrl=shopContact?.lineUrl||SHOP_LINE_URL;
  const shopFacebookName=shopContact?.facebookName||'MINI RC';
  const shopFacebookUrl=shopContact?.facebookUrl||SHOP_FB_URL;
  const shopPhone=shopContact?.phonePrimary??SHOP_TEL;
  const shopHours=board.shopInfo?.hours;
  const weekdayHours=shopHours?.weekdays?.[lang]||'09:00–17:00';
  const saturdayHours=shopHours?.saturday?.[lang]||'09:00–15:00';
  const sundayHours=shopHours?.sunday?.[lang]||(lang==='th'?'หยุดทำการ':'Closed');
  const hoursSummary=shopHours?(lang==='th'?`จ.–ศ. ${weekdayHours} · ส. ${saturdayHours} · อา. ${sundayHours}`:`Mon–Fri ${weekdayHours} · Sat ${saturdayHours} · Sun ${sundayHours}`):SHOP_HOURS[lang];
  const heroSrc=board.site.heroImageUrl||'/hero-banner.jpg';
  const heroMobileSrc=board.site.heroImageKey&&board.site.heroImageUrl?board.site.heroImageUrl:'/hero-banner-mobile.jpg';
  const heroStyle={
    '--hero-img':`url("${board.site.heroImageUrl||'/hero-banner.jpg'}")`,
    '--hero-shift':`${Math.round(heroProgress*26)}px`,
    '--hero-opacity':String(Math.max(0.25,1-heroProgress*0.85)),
  } as CSSProperties;

  return <div className="app">
    <header className={'topbar is-slim'+(scrolled?' is-scrolled':'')+(searchFocused?' is-search-active':'')+(searchReturnPhase==='scrolling'?' is-search-returning':searchReturnPhase==='opening'?' is-search-opening':'')}>
      <div className="top-inner">
        <button className="icon-button mobile-menu" onClick={()=>openDrawer('categories')} aria-controls="catalog-sidebar" aria-expanded={drawer&&drawerMode==='categories'} aria-label={w.categories}><Menu/></button>
        <a className="brandmark" href="#" onClick={e=>{e.preventDefault();goHome()}} aria-label="MINI RC home">MINI <span>RC</span></a>
        <nav className="top-nav" aria-label={lang==='th'?'เมนูหลัก':'Main navigation'}>
          <button type="button" className={view==='home'?'is-active':''} onClick={goHome}><Home size={15}/><span>{w.home}</span></button>
          <button type="button" className={view==='catalog'||view==='combos'?'is-active':''} onClick={goCatalog}><LayoutGrid size={15}/><span>{w.products}</span></button>
        </nav>
        <div className="search-wrap" ref={searchWrapRef}>
          <label className="search"><Search size={19}/><input ref={searchInputRef} value={q} onFocus={()=>{setSearchFocused(true);primeSearch();setFuzzyOpen(true)}} onBlur={()=>setSearchFocused(false)} onKeyDown={e=>{if(e.key==='Escape')setFuzzyOpen(false);if(e.key==='Enter'){setFuzzyOpen(false);if(q.trim())setView('catalog')}}} onChange={e=>{setPage(1);setQ(e.target.value);setFuzzyOpen(true);if(e.target.value.trim()&&view!=='catalog')setView('catalog')}} placeholder={w.search} aria-label={w.search}/>{q&&<button className="icon-button" onClick={()=>{setPage(1);setQ('');setFuzzyHits([]);setFuzzyOpen(false)}} aria-label={w.clear}><X size={17}/></button>}</label>
          {fuzzyOpen&&q.trim()&&fuzzyHits.length>0&&<div className="fuzzy-dropdown" role="listbox" aria-label={lang==='th'?'ผลลัพธ์แนะนำ':'Suggested products'}>
            <div className="fuzzy-head"><span>{lang==='th'?'ค้นหาด่วน (พิมพ์ผิดได้)':'Instant fuzzy search'}</span><small>{fuzzyMeta.engine==='wasm'?'Rust/WASM':'JS'} · {fuzzyMeta.ms} ms</small></div>
            {fuzzyHits.map(hit=><button key={hit.id} type="button" role="option" className="fuzzy-item" onClick={()=>{setFuzzyOpen(false);openSku(hit.sku)}}>
              <div className="fuzzy-thumb">{hit.thumb?<img src={hit.thumb} alt="" loading="lazy"/>:<Package size={16}/>}</div>
              <div className="fuzzy-info">
                <strong>{hit.name[lang]}</strong>
                <small>{hit.sku}{hit.brand?' · '+hit.brand:''}</small>
              </div>
              <span className="fuzzy-price">{hit.price===null?w.contact:'฿'+new Intl.NumberFormat('th-TH',{maximumFractionDigits:hit.price%1?2:0}).format(hit.price)}</span>
            </button>)}
          </div>}
        </div>
        <div className="header-actions">
          {view!=='home'&&<ContactMenu lang={lang} info={shopContact}/>}
          <details ref={utilityMenuRef} className="utility-menu" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();e.currentTarget.open=false;e.currentTarget.querySelector('summary')?.focus()}}}>
            <summary aria-label={lang==='th'?'การตั้งค่า':'Settings'} title={lang==='th'?'การตั้งค่า':'Settings'}><MoreVertical size={22}/></summary>
            <div className="utility-popover">
              <button onClick={()=>{setPage(1);setLang(lang==='th'?'en':'th')}} aria-label={w.language}><Globe size={19}/><span>{w.language}</span><strong>{lang==='th'?'TH':'EN'}</strong><ChevronRight size={15}/></button>
              <div className="utility-cols" role="group" aria-label={lang==='th'?'จำนวนคอลัมน์บนมือถือ':'Mobile grid columns'}>
                <div className="utility-cols-label"><Grid3X3 size={18}/><span>{lang==='th'?'คอลัมน์ (มือถือ)':'Grid (mobile)'}</span></div>
                <div className="utility-cols-options">{([2,3,4] as GridCols[]).map(n=><button key={n} type="button" className={gridCols===n?'is-active':''} aria-pressed={gridCols===n} onClick={()=>setGridCols(n)}>{n}</button>)}</div>
              </div>
              <button type="button" onClick={()=>setTheme(nextTheme)} aria-label={w.theme}>{theme==='liquidglass'?<Moon size={19}/>:<Sun size={19}/>}<span>{lang==='th'?'ธีม':'Theme'}</span><strong>{theme==='liquidglass'?(lang==='th'?'สว่าง':'Light'):(lang==='th'?'มืด':'Dark')}</strong><ChevronRight size={15}/></button>
            </div>
          </details>
        </div>
      </div>
    </header>
    {view==='home'&&(ENABLE_3D_HERO?<ViperJetHero
      lang={lang}
      hoursSummary={hoursSummary}
      shopLineId={shopLineId}
      shopLineUrl={shopLineUrl}
      shopFacebookName={shopFacebookName}
      shopFacebookUrl={shopFacebookUrl}
      facebookIcon={SHOP_FB_ICON}
      onBrowseCatalog={goCatalog}
      onOpenSku={(sku)=>openSku(sku)}
    />:<section className="hero-banner" style={heroStyle} aria-label={board.site.heroTitle[lang]}>
      <HeroArtwork
        key={heroSrc+'|'+heroMobileSrc+'|'+(board.site.heroImageKey||'')+'|'+(boardInitial?'pending':'ready')}
        pending={boardInitial}
        src={heroSrc}
        mobileSrc={heroMobileSrc}
        alt={board.site.heroTitle[lang]}
      />
      <div className="hero-bar">
        <div className="hero-bar-inner">
          <div className="hero-bar-copy">
            <p className="hero-bar-sub">{board.site.heroSubtitle[lang]}</p>
            <p className="hero-bar-hours"><Clock size={13} aria-hidden="true"/><span>{lang==='th'?'เปิดทำการ: ':'Hours: '}{hoursSummary}</span></p>
          </div>
          <div className="hero-ctas">
            <button type="button" className="primary hero-btn-primary" onClick={goCatalog}><span>{lang==='th'?'ดูแคตตาล็อกสินค้า':'Browse catalogue'}</span><ArrowRight size={17}/></button>
            <a className="hero-btn-line" href={shopLineUrl} target="_blank" rel="noopener noreferrer"><MessageCircle size={17}/><span>{lang==='th'?'แชท LINE':'LINE'} {shopLineId}</span></a>
            <a className="hero-btn-fb" href={shopFacebookUrl} target="_blank" rel="noopener noreferrer" aria-label={'Facebook '+shopFacebookName}>{SHOP_FB_ICON}<span>Facebook</span></a>
          </div>
        </div>
      </div>
    </section>)}

    <div className={'shell'+(view!=='catalog'&&view!=='combos'?' is-home':'')}>
      <aside key={drawerMode} ref={sidebarRef} id="catalog-sidebar" className={'sidebar drawer-'+drawerMode+(drawer?' is-open':'')} aria-label={drawer&&drawerMode==='categories'?w.categories:w.filters} role={drawer&&mobileWheel?'dialog':undefined} aria-modal={drawer&&mobileWheel?true:undefined}>
        <div className="filter-sheet-grip" aria-hidden="true" onPointerDown={e=>{if(!drawer||drawerMode!=='filters')return;sheetDrag.current={id:e.pointerId,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);sidebarRef.current?.classList.add('is-dragging')}} onPointerMove={e=>{const drag=sheetDrag.current;if(drag?.id===e.pointerId&&sidebarRef.current)sidebarRef.current.style.transform='translateY('+Math.max(0,e.clientY-drag.y)+'px)'}} onPointerUp={e=>{const drag=sheetDrag.current;sheetDrag.current=null;const panel=sidebarRef.current;panel?.classList.remove('is-dragging');if(drag?.id===e.pointerId&&e.clientY-drag.y>55){closeDrawer()}else{panel?.style.removeProperty('transform')}}} onPointerCancel={()=>{sheetDrag.current=null;sidebarRef.current?.classList.remove('is-dragging');sidebarRef.current?.style.removeProperty('transform')}}/>
        <div className="sidebar-head"><Menu className="drawer-category-icon" size={19}/><SlidersHorizontal className="drawer-filter-icon" size={19}/><strong className="drawer-category-label">{w.categories}</strong><strong className="drawer-filter-label">{w.filters}</strong><button className="icon-button drawer-close" onClick={()=>closeDrawer()} aria-label={w.close}><X size={19}/></button></div>
        <nav className="categories">
          <button className={'category '+(view==='home'?'selected':'')} onClick={goHome}><Home size={19}/><span>{w.home}</span><ChevronRight size={16}/></button>
          <button className={'category '+(view==='catalog'&&!category?'selected':'')} onClick={()=>choose('')}><Grid3X3 size={19}/><span>{w.all}</span><ChevronRight size={16}/></button>
          <button type="button" className={'category category-combos '+(view==='combos'?'selected':'')} aria-current={view==='combos'?'page':undefined} onClick={()=>goResources('combos')}><Package size={19}/><span>{lang==='th'?'ชุดสินค้า Combo Set':'Combo sets'}</span><ChevronRight size={16}/></button>
          {topCategories.map(c=>{const Icon=icons[c.id]||Package;const subCats=childCategories[c.id]||[];const subBrands=categoryBrands[c.id]||[];const hasSub=subCats.length>0||subBrands.length>0;const isChildActive=subCats.some(sc=>sc.id===category);const isOpen=hasSub&&(expandedCat===c.id||isChildActive);return <div key={c.id} className={'category-group'+(isOpen?' is-open':'')}><button type="button" className={'category '+(view==='catalog'&&(category===c.id||isChildActive)?'selected':'')} aria-expanded={hasSub?isOpen:undefined} onClick={()=>toggleCategory(c.id,hasSub)}><Icon size={19}/><span>{c.name[lang]}</span>{hasSub?<ChevronDown size={16} className="cat-chevron"/>:<ChevronRight size={15}/>}</button>{isOpen&&<div className="category-sub" role="group" aria-label={c.name[lang]}><button type="button" className={category===c.id&&!brand?'selected':''} onClick={()=>choose(c.id,'')}>{lang==='th'?'ทั้งหมดในหมวดนี้':'All in category'}</button>{subCats.map(sc=><button key={sc.id} type="button" className={category===sc.id?'selected':''} onClick={()=>choose(sc.id,'')}>{sc.name[lang]}</button>)}{subBrands.map(b=><button key={b} type="button" className={category===c.id&&brand===b?'selected':''} onClick={()=>choose(c.id,b)}>{b}</button>)}</div>}</div>})}
        </nav>
        {view==='catalog'&&<>
          <div className="filter-content" key={drawer&&drawerMode==='filters'?'filters-open':'filters-closed'}><div className="filter-head"><SlidersHorizontal size={19}/><strong>{w.filters}</strong>{any&&<button className="clear-link" onClick={clear}>{w.clear}</button>}</div>
          <div className="filter-group"><div className="filter-field"><span>{w.brand}</span><AppSelect label={w.brand} value={brand} onChange={v=>{setPage(1);setBrand(v)}} options={[{value:'',label:lang==='th'?'ทั้งหมด':'All'},...brands.map(b=>({value:b,label:b}))]} inline/></div><label>{w.max}<input type="number" min="0" step="100" value={max} onChange={e=>{setPage(1);setMax(e.target.value)}} placeholder="฿ —"/></label><label className="check"><input type="checkbox" checked={stock} onChange={e=>{setPage(1);setStock(e.target.checked)}}/>{w.stock}</label><label className="check"><input type="checkbox" checked={hasVideo} onChange={e=>{setPage(1);setHasVideo(e.target.checked)}}/>{lang==='th'?'เฉพาะสินค้าที่มีวิดีโอ':'Products with video only'}</label></div>
          {facets.map(f=><div className="filter-group" key={f.label.en}><div className="filter-field"><span>{f.label[lang]}</span><AppSelect label={f.label[lang]} value={spec.startsWith(f.label.en+'|||')?spec:''} onChange={v=>{setPage(1);setSpec(v)}} options={[{value:'',label:lang==='th'?'ทั้งหมด':'All'},...f.values.map(v=>({value:f.label.en+'|||'+v.en,label:v[lang]}))]} inline/></div></div>)}
          </div><div className="filter-sheet-actions"><button className="apply" onClick={()=>closeDrawer()}>{w.apply}</button></div>
        </>}
      </aside>
      {drawer&&<button className="overlay" aria-label={w.close} onClick={()=>closeDrawer()}/>}

      <main className="main">
        {view==='home'?<>
          <ResourceNav lang={lang} onOpen={goResources}/><Board
          posts={board.posts}
          products={data.products}
          lang={lang}
          loading={boardInitial}
          skeletonVisible={showBoardSkeleton}
          productsLoading={loading&&!hasLoaded}
          productsSkeletonVisible={showSkeleton}
          onBrowseAll={goCatalog}
          onSelectProduct={p=>setActive(p)}
          activePost={nav.boardPost}
          onActivePost={nav.setActivePost}
          fullView={nav.boardFull}
          onFullView={nav.setBoardFull}
          onOpenSku={openSku}
          money={p=>money(p,lang,w.contact)}
          statusLabel={status}
        /></>:view!=='catalog'?<ShopResources key={view} view={view} lang={lang} lineUrl={shopLineUrl} shopInfo={board.shopInfo} theme={theme} onOpen={goResources} onSearch={searchResourceProduct}/>:<>
          <div className="breadcrumbs"><button onClick={goHome}>{w.home}</button><ChevronRight size={13}/><button onClick={clear}>{w.products}</button>{category&&<><ChevronRight size={13}/><span>{categoryName(category)}</span></>}</div>
          <div className="title-row"><h1>{category?categoryName(category):w.all}<i/></h1>{data.demo&&<span className="demo-label"><Info size={15}/>{w.demo}</span>}</div>
          <div className="toolbar" ref={catalogTopRef}><div className="total"><strong>{loading&&!hasLoaded?'…':total}</strong> {w.count}</div><button className="mobile-filter" onClick={()=>openDrawer('filters')} aria-controls="catalog-sidebar" aria-expanded={drawer&&drawerMode==='filters'}><SlidersHorizontal size={17}/>{w.filters}</button>{any&&<button className="toolbar-clear" onClick={clear}>{w.clear}</button>}<div className="sort"><span className="sort-label">{w.sort}</span><AppSelect label={w.sort} value={sort} onChange={v=>{setPage(1);setSort(v as Sort)}} options={[{value:'featured',label:w.featured},{value:'price-asc',label:w.priceAsc},{value:'price-desc',label:w.priceDesc},{value:'name',label:w.name}]}/></div></div>
          {chips.length>0&&<div className="filter-chips">{chips.map(([label,remove],i)=><button key={i} onClick={()=>{setPage(1);remove()}} aria-label={w.clear+' '+label}>{label}<X size={14}/></button>)}</div>}
          {(loading||changingPage)&&!error&&<span className="motion-sr" role="status">{w.loading}</span>}
          {error&&!changingPage&&products.length>0&&<div className="catalog-error" role="alert">{w.error} <button onClick={()=>setRetry(v=>v+1)}>{w.retry}</button></div>}
          {(!error&&changingPage||loading&&(!hasLoaded||(pendingMotion==='filter'&&showSkeleton)))?<div className={'grid catalog-skeleton-grid'+(changingPage?' catalog-page-skeleton':!showSkeleton?' skeleton-quiet':'')} role="status" aria-label={w.loading} aria-busy="true">{Array.from({length:skeletonCount},(_,i)=><div className="skeleton-card" key={i}><div/><span/><span/><span/></div>)}</div>:error&&(changingPage||!products.length)?<div className="state"><Info/><h2>{w.error}</h2><button className="primary" onClick={()=>setRetry(v=>v+1)}>{w.retry}</button></div>:products.length===0?<div className="state"><Package size={42}/><h2>{any?w.empty:w.noInventory}</h2><p>{any?w.emptySub:w.noInventorySub}</p>{any&&<button className="primary" onClick={clear}>{w.clear}</button>}</div>:<div className={'grid catalog-motion motion-'+motion.kind+(loading?' catalog-retain':'')} aria-busy={loading}>{products.map((p,i)=><button className="card" key={p.id} onClick={()=>setActive(p)}><div className="media"><Pic p={p} priority={i<3} lang={lang} cardColumns={gridCols}/><span className={'status '+p.availability}>{status(p)}</span><ProductVideoBadge p={p} lang={lang}/></div><div className="card-body"><div className="sku">{p.sku}</div><h2 title={p.name[lang]}>{p.name[lang]}</h2><div className="spec-line">{p.specs.slice(0,2).map((s,i)=><span key={i}>{s.value[lang]}</span>)}</div><div className="card-bottom"><strong>{money(p,lang,w.contact)}</strong><span className="details-arrow" aria-label={w.view}><ChevronRight size={20}/></span></div></div></button>)}</div>}
          {!error&&((theme==='obsidian'||theme==='liquidglass')&&mobileWheel?(pages>1&&<WheelPagination page={page} totalPages={pages} loading={loading||changingPage} lang={lang} onChange={next=>{wheelScroll.current=next;goPage(next)}}/>):<Pagination page={page} totalPages={pages} totalItems={total} loading={loading||changingPage} lang={lang} onChange={next=>{wheelScroll.current=next;goPage(next)}}/>)}
        </>}
      </main>
    </div>

    <footer className="catalog-footer">
      <div className="footer-inner">
        <div className="footer-overview">
          <div className="footer-brand"><strong>MINI <span>RC</span></strong><span>{w.catalog}</span></div>
          <nav className="footer-resources" aria-label={lang==='th'?'ข้อมูลร้าน':'Shop information'}>
            <button type="button" onClick={()=>goResources('downloads')}><Download size={18} aria-hidden="true"/><span>{lang==='th'?'ศูนย์ดาวน์โหลด':'Download center'}</span></button>
            <button type="button" onClick={()=>goResources('location')}><MapPin size={18} aria-hidden="true"/><span>{lang==='th'?'แผนที่ร้าน':'Shop location'}</span></button>
          </nav>
          <div className="footer-schedule">
            <div className="footer-section-title"><Clock size={16} aria-hidden="true"/>{lang==='th'?'เวลาให้บริการ':'Business hours'}</div>
            <dl className="footer-hours-list">
              <div><dt>{lang==='th'?'จันทร์–ศุกร์':'Monday–Friday'}</dt><dd>{weekdayHours}</dd></div>
              <div><dt>{lang==='th'?'เสาร์':'Saturday'}</dt><dd>{saturdayHours}</dd></div>
              <div><dt>{lang==='th'?'อาทิตย์':'Sunday'}</dt><dd className="footer-closed">{sundayHours}</dd></div>
            </dl>
            <small className="footer-hours-note">{board.shopInfo?.hours?.note?.[lang]||SHOP_HOURS_NOTE[lang]}</small>
          </div>
        </div>
        <div className="footer-contact"><div className="footer-section-title">{lang==='th'?'ติดต่อร้านค้า':'Contact shop'}</div><ContactLinks lang={lang} compact info={shopContact}/></div>
        <div className="footer-credit"><span>© {new Date().getFullYear()} MINI RC. All rights reserved.</span><span>Designed &amp; Developed by <strong>PHANToM</strong></span></div>
      </div>
    </footer>

    {view==='home'&&pinnedOpen&&pinnedPosts.length>0&&!active&&!nav.boardPost&&<PinnedAnnouncement posts={pinnedPosts} lang={lang} onClose={()=>setPinnedOpen(false)} onRead={p=>{setPinnedOpen(false);nav.setActivePost(p)}}/>}
    <dialog className="detail-dialog" ref={dialog} onCancel={e=>{e.preventDefault();setActive(null)}} onClick={e=>{if(e.target===dialog.current)setActive(null)}}>{active&&<div className="detail"><button className="detail-close icon-button" onClick={()=>setActive(null)} aria-label={w.close}><X size={23}/></button><Gallery key={active.id} p={active} lang={lang} full={nav.galleryFull} onFullChange={nav.setGalleryFull} initialIndex={galleryState.sku===active.sku?galleryState.index:0} onIndexChange={i=>{if(latestSession.current.productSku===active.sku)latestSession.current.galleryIndex=i;setGalleryState(v=>v.sku===active.sku&&v.index===i?v:{sku:active.sku,index:i})}}/><div className="detail-info"><div className="sku">{active.sku} · {categoryName(active.category)}</div><h2>{active.name[lang]}</h2><div className="detail-price">{money(active,lang,w.contact)}</div><div className="capture-row"><button type="button" className="primary capture-btn" onClick={()=>setCaptureProduct(active)}><Camera size={18}/>{w.capture}</button></div><div className="detail-contact"><ContactLinks lang={lang} compact info={shopContact}/></div><button className="share-product" onClick={()=>shareProduct(active)}>{w.share}</button>{shareStatus&&<p className="share-result" role="status">{shareStatus}</p>}<div className="detail-availability"><Check size={16}/>{status(active)}</div><p>{active.description[lang]}</p><h3>{w.specs}</h3><dl>{active.brand&&<div><dt>{w.brand}</dt><dd>{active.brand}</dd></div>}{active.specs.map((s,i)=><div key={i}><dt>{s.label[lang]}</dt><dd>{s.value[lang]}</dd></div>)}</dl></div></div>}</dialog>

    {showSearchFab&&!searchFocused&&searchReturnPhase==='idle'&&!drawer&&!active&&!captureProduct&&!nav.boardPost&&<button type="button" className="mobile-search-fab" onClick={openTopSearch} aria-label={w.search} title={w.search}><Search size={23}/></button>}

    {captureProduct&&<ShareCard
      product={captureProduct}
      categoryName={categoryName(captureProduct.category)}
      statusText={status(captureProduct)}
      priceText={money(captureProduct,lang,w.contact)}
      lang={lang}
      lineId={shopLineId}
      tel={shopPhone}
      onClose={()=>setCaptureProduct(null)}
    />}
  </div>;
}

export default App;
