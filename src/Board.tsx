import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowRight,ChevronRight,Megaphone,Pin,Sparkles,Tag,Calendar,Maximize2,X,ZoomIn,ZoomOut,Package,PlayCircle,BookOpen,Wrench} from 'lucide-react';
import type {BoardPost,Lang,Product} from './types';
import {Pic,ProductVideoBadge,variant} from './Gallery';
import {loadCatalogSnapshot} from './catalogSnapshot';
import {MediaEmbed} from './MediaEmbed';
export {MediaEmbed,parseMediaUrl} from './MediaEmbed';

type Props={
  posts:BoardPost[];
  products:Product[];
  lang:Lang;
  loading:boolean;
  skeletonVisible:boolean;
  productsLoading:boolean;
  productsSkeletonVisible:boolean;
  onBrowseAll:()=>void;
  onSelectProduct:(product:Product)=>void;
  activePost:BoardPost|null;
  onActivePost:(post:BoardPost|null)=>void;
  fullView:boolean;
  onFullView:(full:boolean)=>void;
  onOpenSku:(sku:string)=>void;
  money:(p:Product)=>string;
  statusLabel:(p:Product)=>string;
};

const kindMeta={
  announcement:{th:'ประกาศ',en:'Announcement',Icon:Megaphone},
  new_arrival:{th:'สินค้าเข้าใหม่',en:'New arrival',Icon:Sparkles},
  promo:{th:'โปรโมชั่น',en:'Promotion',Icon:Tag},
  video:{th:'วิดีโอ',en:'Videos',Icon:PlayCircle},
  tutorial:{th:'บทเรียน',en:'Tutorials',Icon:BookOpen},
  technical:{th:'ความรู้และเทคนิค',en:'Knowledge & tips',Icon:Wrench},
};

function formatDate(iso:string|undefined,lang:Lang){
  if(!iso)return '';
  const d=new Date(iso);
  if(Number.isNaN(d.getTime()))return '';
  return new Intl.DateTimeFormat(lang==='th'?'th-TH':'en-GB',{dateStyle:'medium'}).format(d);
}

function RelatedProduct({product,lang,money,onClick,modal=false}:{product?:Product;lang:Lang;money:(p:Product)=>string;onClick:()=>void;modal?:boolean}){
  const [failed,setFailed]=useState(false);
  const image=product?.images[0]?.url;
  useEffect(()=>setFailed(false),[image]);
  return <button type="button" className={'board-sku-btn board-related-product'+(modal?' board-modal-sku':'')} onClick={onClick}>
    <span className="board-related-thumb">{image&&!failed?<img src={variant(image,160)} alt="" loading="lazy" decoding="async" onError={()=>setFailed(true)}/>:<Package size={23} aria-hidden="true"/>}</span>
    <span className="board-related-copy"><small>{lang==='th'?'สินค้าที่เกี่ยวข้อง':'Related product'}</small><strong>{product?(product.name[lang]||product.name.th||product.name.en):(lang==='th'?'ดูสินค้า':'View product')}</strong>{product&&<span className="board-related-price">{money(product)}</span>}</span>
    <ChevronRight size={18} aria-hidden="true"/>
  </button>;
}
function BoardPostModal({post,lang,onClose,onOpenProduct,product,money,fullView,onFullView:setFullView}:{post:BoardPost;lang:Lang;onClose:()=>void;onOpenProduct:()=>void;product?:Product;money:(p:Product)=>string;fullView:boolean;onFullView:(full:boolean)=>void}){
  const ref=useRef<HTMLDialogElement|null>(null);
  const [zoomed,setZoomed]=useState(false);
  useEffect(()=>{if(!fullView)setZoomed(false)},[fullView]);
  const meta=kindMeta[post.kind]||kindMeta.announcement;
  const Icon=meta.Icon;
  const dateStr=formatDate(post.updatedAt||post.createdAt,lang);
  const expStr=post.expiresAt?formatDate(post.expiresAt,lang):'';
  const fullImg=post.imageUrl||post.imageThumb||'';

  useEffect(()=>{
    const d=ref.current;
    if(!d)return;
    if(!d.open)d.showModal();
    const prevOverflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    const onCancel=(e:Event)=>{
      e.preventDefault();
      if(fullView){setFullView(false);setZoomed(false)}
      else onClose();
    };
    d.addEventListener('cancel',onCancel);
    return ()=>{
      document.body.style.overflow=prevOverflow;
      d.removeEventListener('cancel',onCancel);
      if(d.open)d.close();
    };
  },[onClose,fullView]);

  return <dialog ref={ref} className="board-modal" aria-label={post.title[lang]} onClick={e=>{if(e.target===ref.current&&!fullView)onClose()}}>
    <div className="board-modal-shell">
      <button type="button" className="board-modal-close" onClick={onClose} aria-label={lang==='th'?'ปิดหน้าต่าง':'Close'}>
        <X size={20}/>
      </button>

      {post.mediaUrl
        ?<div className="board-modal-media">
          <MediaEmbed url={post.mediaUrl} title={post.title[lang]} lang={lang} expanded/>
        </div>
        :fullImg&&<div className="board-modal-media is-image" onClick={()=>setFullView(true)} role="button" tabIndex={0} aria-label={lang==='th'?'เปิดรูปเต็มจอ':'View image fullscreen'} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setFullView(true)}}}>
          <img src={fullImg} alt={post.title[lang]}/>
          <button type="button" className="board-modal-raw" onClick={e=>{e.stopPropagation();setFullView(true)}} aria-label={lang==='th'?'ดูรูปเต็มจอ':'View image fullscreen'}>
            <ZoomIn size={14}/>
            <span>{lang==='th'?'ดูรูปเต็มจอ':'Fullscreen'}</span>
          </button>
        </div>}

      <div className="board-modal-body">
        <div className="board-card-meta">
          <span className={'board-kind kind-'+post.kind}><Icon size={13}/>{meta[lang]}</span>
          {post.pinned&&<span className="board-pin"><Pin size={12}/>{lang==='th'?'ปักหมุด':'Pinned'}</span>}
          {expStr&&<span className="board-expiry">{lang==='th'?'ถึง ':'Until '}{expStr}</span>}
          {dateStr&&<time dateTime={post.updatedAt||post.createdAt}><Calendar size={12}/>{dateStr}</time>}
        </div>
        <h2>{post.title[lang]}</h2>
        {post.body[lang]&&<p className="board-modal-text">{post.body[lang]}</p>}
        {(post.linkSku||post.mediaUrl)&&<div className="board-modal-actions">
          {post.linkSku&&<RelatedProduct product={product} lang={lang} money={money} onClick={onOpenProduct} modal/>}
          <button type="button" className="board-modal-btn-close" onClick={onClose}>
            {lang==='th'?'ปิด':'Close'}
          </button>
        </div>}
      </div>
    </div>

    {fullView&&fullImg&&<div className={'board-lightbox'+(zoomed?' is-zoomed':'')} role="dialog" aria-modal="true" aria-label={lang==='th'?'รูปประกาศขนาดเต็ม':'Full announcement image'} onClick={()=>{setFullView(false);setZoomed(false)}}>
      <div className="board-lightbox-bar" onClick={e=>e.stopPropagation()}>
        <button type="button" className="board-lightbox-btn" onClick={()=>setZoomed(z=>!z)} aria-label={zoomed?(lang==='th'?'ย่อรูป':'Zoom out'):(lang==='th'?'ซูมรูป':'Zoom in')}>
          {zoomed?<ZoomOut size={18}/>:<ZoomIn size={18}/>}
          <span>{zoomed?(lang==='th'?'ย่อ':'Fit'):(lang==='th'?'ซูม':'Zoom')}</span>
        </button>
        <button type="button" className="board-lightbox-btn is-close" onClick={()=>{setFullView(false);setZoomed(false)}} aria-label={lang==='th'?'ปิดรูปเต็มจอ':'Close fullscreen'}>
          <X size={20}/>
        </button>
      </div>
      <div className="board-lightbox-stage">
        <img src={fullImg} alt={post.title[lang]} onClick={e=>{e.stopPropagation();setZoomed(z=>!z)}}/>
      </div>
    </div>}
  </dialog>;
}

export default function Board({posts,products,lang,loading,skeletonVisible,productsLoading,productsSkeletonVisible,onBrowseAll,onSelectProduct,onOpenSku,money,statusLabel,activePost,onActivePost:setActivePost,fullView,onFullView}:Props){
  const [filter,setFilter]=useState<'all'|BoardPost['kind']>('all');
  const [visibleCount,setVisibleCount]=useState(12);
  const chooseFilter=(kind:'all'|BoardPost['kind'])=>{setFilter(kind);setVisibleCount(12)};
  const filtered=useMemo(()=>filter==='all'?posts:posts.filter(p=>p.kind===filter),[posts,filter]);
  const featured=products.slice(0,6);
  const [linkedProducts,setLinkedProducts]=useState<Product[]>([]);
  const hasLinks=posts.some(p=>p.linkSku);
  useEffect(()=>{if(!hasLinks)return;let active=true;loadCatalogSnapshot().then(s=>{if(active&&s)setLinkedProducts(s.products)});return()=>{active=false}},[hasLinks]);
  const bySku=useMemo(()=>new Map([...linkedProducts,...products].map(p=>[p.sku.trim().toLowerCase(),p])),[linkedProducts,products]);
  const linked=(post:BoardPost)=>bySku.get((post.linkSku||'').trim().toLowerCase());
  const openLinked=(post:BoardPost)=>{const p=linked(post);if(p)onSelectProduct(p);else if(post.linkSku)onOpenSku(post.linkSku)};

  return <section className="board-wrap" aria-label={lang==='th'?'กระดานอัปเดต':'Update board'}>
    <div className="board-head">
      <div>
        <h1 className="board-title">{lang==='th'?'กระดานอัปเดต':'Update board'}<i/></h1>
        <p className="board-sub">{lang==='th'?'ข่าวสาร สินค้าเข้าใหม่ โปรโมชั่น วิดีโอ บทเรียน และเทคนิคจาก MINI RC':'Updates, arrivals, promotions, videos, tutorials and tips from MINI RC'}</p>
      </div>
      <button type="button" className="board-cta-link" onClick={onBrowseAll}>
        <span>{lang==='th'?'ดูสินค้าทั้งหมด':'Browse all products'}</span>
        <ArrowRight size={17}/>
      </button>
    </div>

    <div className="board-filters" role="tablist" aria-label={lang==='th'?'ประเภทประกาศ':'Post categories'}>
      <button type="button" role="tab" aria-selected={filter==='all'} className={filter==='all'?'is-active':''} onClick={()=>chooseFilter('all')}>{lang==='th'?'ทั้งหมด':'All'} <span>{posts.length}</span></button>
      {(['announcement','new_arrival','promo','video','tutorial','technical'] as BoardPost['kind'][]).map(k=>{
        const m=kindMeta[k];
        const count=posts.filter(p=>p.kind===k).length;
        return <button key={k} type="button" role="tab" aria-selected={filter===k} className={filter===k?'is-active':''} onClick={()=>chooseFilter(k)}>{m[lang]} <span>{count}</span></button>;
      })}
    </div>

    {loading?<div className={'board-grid'+(!skeletonVisible?' skeleton-quiet':'')} role="status" aria-label={lang==='th'?'กำลังโหลดประกาศ':'Loading updates'}>
      {Array.from({length:3},(_,i)=><div key={i} className="board-skeleton"><span/><span/><span/></div>)}
    </div>:filtered.length===0?<div className="board-empty">
      <Megaphone size={34}/>
      <h2>{lang==='th'?'ยังไม่มีเนื้อหาในหมวดนี้':'No updates in this category yet'}</h2>
      <p>{lang==='th'?'เลือกดูสินค้าทั้งหมดในแคตตาล็อกได้เลยครับ':'Browse our full product catalogue instead.'}</p>
      <button type="button" className="primary" onClick={onBrowseAll}>{lang==='th'?'ไปหน้าแคตตาล็อกสินค้า':'Open catalogue'}</button>
    </div>:<div className="board-grid board-reveal">
      {filtered.slice(0,visibleCount).map(post=>{
        const meta=kindMeta[post.kind]||kindMeta.announcement;
        const Icon=meta.Icon;
        const dateStr=formatDate(post.updatedAt||post.createdAt,lang);
        const expStr=post.expiresAt?formatDate(post.expiresAt,lang):'';
        const hasMedia=Boolean(post.mediaUrl);
        return <article key={post.id} className={'board-card kind-'+post.kind+(post.pinned?' is-pinned':'')}>
          {hasMedia
            ?<div className="board-card-media-slot">
              <MediaEmbed url={post.mediaUrl!} title={post.title[lang]} lang={lang}/>
            </div>
            :(post.imageThumb||post.imageUrl)&&<button type="button" className="board-card-media is-zoomable" onClick={()=>setActivePost(post)} aria-label={(lang==='th'?'ขยายดูประกาศ ':'Expand post ')+post.title[lang]}>
              <img src={post.imageThumb||post.imageUrl} alt={post.title[lang]} loading="lazy"/>
              <span className="board-zoom-badge" aria-hidden="true"><Maximize2 size={14}/></span>
            </button>}
          <div className="board-card-body">
            <div className="board-card-meta">
              <span className={'board-kind kind-'+post.kind}><Icon size={13}/>{meta[lang]}</span>
              {post.pinned&&<span className="board-pin"><Pin size={12}/>{lang==='th'?'ปักหมุด':'Pinned'}</span>}
              {expStr&&<span className="board-expiry">{lang==='th'?'ถึง ':'Until '}{expStr}</span>}
              {dateStr&&<time dateTime={post.updatedAt||post.createdAt}><Calendar size={12}/>{dateStr}</time>}
            </div>
            <h2 className="board-card-title-btn" onClick={()=>setActivePost(post)}>{post.title[lang]}</h2>
            {post.body[lang]&&<p className="board-card-excerpt" onClick={()=>setActivePost(post)}>{post.body[lang]}</p>}
            <div className="board-card-foot">
              <button type="button" className="board-expand-btn" onClick={()=>setActivePost(post)}>
                <Maximize2 size={14}/>
                <span>{lang==='th'?'ขยายดูเต็ม':'View full post'}</span>
              </button>
              {post.linkSku&&<RelatedProduct product={linked(post)} lang={lang} money={money} onClick={()=>openLinked(post)}/>}
            </div>
          </div>
        </article>;
      })}
    </div>}

    {!loading&&filtered.length>visibleCount&&<div className="board-bottom-cta"><button type="button" className="board-big-btn" onClick={()=>setVisibleCount(n=>n+12)}>{lang==='th'?'ดูเพิ่มเติม':'Show more'} ({filtered.length-visibleCount})</button></div>}

    {activePost&&<BoardPostModal post={activePost} lang={lang} onClose={()=>setActivePost(null)} product={linked(activePost)} money={money} onOpenProduct={()=>openLinked(activePost)} fullView={fullView} onFullView={onFullView}/>}

    {(featured.length>0||productsLoading)&&<div className="board-featured">
      <div className="board-featured-head">
        <h2>{lang==='th'?'สินค้าแนะนำล่าสุด':'Latest products'}</h2>
        <button type="button" className="board-cta-link" onClick={onBrowseAll}>
          <span>{lang==='th'?'ดูแคตตาล็อกทั้งหมด':'View full catalogue'}</span>
          <ArrowRight size={16}/>
        </button>
      </div>
      <div className={'grid'+(productsLoading&&!productsSkeletonVisible?' skeleton-quiet':' board-featured-reveal')} aria-busy={productsLoading}>
        {productsLoading?Array.from({length:6},(_,i)=><div className="skeleton-card" key={i} aria-hidden="true"><div/><span/><span/><span/></div>):featured.map((p,i)=><button className="card" key={p.id} onClick={()=>onSelectProduct(p)}>
          <div className="media"><Pic p={p} priority={i===0} lang={lang}/><span className={'status '+p.availability}>{statusLabel(p)}</span><ProductVideoBadge p={p} lang={lang}/></div>
          <div className="card-body">
            <div className="sku">{p.sku}</div>
            <h2 title={p.name[lang]}>{p.name[lang]}</h2>
            <div className="card-bottom"><strong>{money(p)}</strong><span className="details-arrow"><ChevronRight size={18}/></span></div>
          </div>
        </button>)}
      </div>
      <div className="board-bottom-cta">
        <button type="button" className="primary board-big-btn" onClick={onBrowseAll}>
          <span>{lang==='th'?'ดูสินค้าทั้งหมดในร้าน':'Browse all products'}</span>
          <ArrowRight size={18}/>
        </button>
      </div>
    </div>}
  </section>;
}
