import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowRight,ChevronRight,Megaphone,Pin,Sparkles,Tag,Calendar,Play,ExternalLink,Maximize2,X,ZoomIn,ZoomOut} from 'lucide-react';
import type {BoardPost,Lang,Product} from './types';
import {Pic} from './Gallery';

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

type EmbedInfo=
  | {type:'youtube';id:string;short:boolean;url:string}
  | {type:'facebook';isVideo:boolean;embedUrl:string;url:string}
  | {type:'tiktok';id:string;url:string}
  | {type:'link';label:string;url:string};

export function parseMediaUrl(raw:string|undefined):EmbedInfo|null{
  if(!raw)return null;
  let u:URL;
  try{u=new URL(raw.trim())}catch{return null}
  if(u.protocol!=='https:'&&u.protocol!=='http:')return null;
  const host=u.hostname.replace(/^www\./i,'').toLowerCase();

  // YouTube (watch, youtu.be, shorts, embed)
  if(host==='youtube.com'||host==='m.youtube.com'||host==='youtu.be'||host==='youtube-nocookie.com'){
    let id='';
    let short=false;
    if(host==='youtu.be'){
      id=u.pathname.split('/').filter(Boolean)[0]||'';
    }else if(u.pathname.startsWith('/shorts/')){
      id=u.pathname.split('/')[2]||'';
      short=true;
    }else if(u.pathname.startsWith('/embed/')){
      id=u.pathname.split('/')[2]||'';
    }else{
      id=u.searchParams.get('v')||'';
    }
    if(/^[A-Za-z0-9_-]{11}$/.test(id)){
      return {type:'youtube',id,short,url:u.href};
    }
  }

  // Facebook (videos, reels, fb.watch, posts)
  if(host==='facebook.com'||host==='m.facebook.com'||host==='web.facebook.com'||host==='fb.watch'){
    const isVideo=host==='fb.watch'||/\/(videos|reel|watch)\b/i.test(u.pathname)||u.searchParams.has('v');
    const encoded=encodeURIComponent(u.href);
    const embedUrl=isVideo
      ?`https://www.facebook.com/plugins/video.php?href=${encoded}&show_text=false`
      :`https://www.facebook.com/plugins/post.php?href=${encoded}&show_text=true&width=500`;
    return {type:'facebook',isVideo,embedUrl,url:u.href};
  }

  // TikTok (@user/video/ID)
  if(host==='tiktok.com'||host==='m.tiktok.com'||host==='vm.tiktok.com'){
    const m=u.pathname.match(/\/video\/(\d+)/);
    if(m)return {type:'tiktok',id:m[1],url:u.href};
    return {type:'link',label:'TikTok',url:u.href};
  }

  // Other platforms (Instagram, Shopee, Drive, etc.)
  return {type:'link',label:host,url:u.href};
}

export function MediaEmbed({url,title,lang,expanded=false}:{url:string;title:string;lang:Lang;expanded?:boolean}){
  const [playing,setPlaying]=useState(expanded);
  const info=parseMediaUrl(url);
  if(!info)return null;

  if(info.type==='youtube'){
    const src=`https://www.youtube-nocookie.com/embed/${info.id}?autoplay=1&rel=0`;
    const thumb=`https://i.ytimg.com/vi/${info.id}/${expanded?'maxresdefault':'hqdefault'}.jpg`;
    return <div className={'board-media-embed is-youtube'+(info.short?' is-short':'')+(expanded?' is-expanded':'')}>
      {playing
        ?<iframe src={src} title={title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen loading="lazy"/>
        :<button type="button" className="board-yt-facade" onClick={()=>setPlaying(true)} aria-label={(lang==='th'?'เล่นวิดีโอ ':'Play video ')+title}>
          <img src={thumb} alt={title} loading="lazy"/>
          <span className="board-play-btn" aria-hidden="true"><Play size={26} fill="currentColor"/></span>
          <span className="board-media-badge">YouTube</span>
        </button>}
    </div>;
  }

  if(info.type==='facebook'){
    return <div className="board-media-embed-wrap">
      <div className={'board-media-embed '+(info.isVideo?'is-fb-video':'is-fb-post')+(expanded?' is-expanded':'')}>
        <iframe src={info.embedUrl} title={title} scrolling="no" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" allowFullScreen loading="lazy"/>
      </div>
      <a className="board-media-link" href={info.url} target="_blank" rel="noopener noreferrer" onClick={e=>e.stopPropagation()}>
        <span>{lang==='th'?'เปิดโพสต์บน Facebook':'Open on Facebook'}</span>
        <ExternalLink size={13}/>
      </a>
    </div>;
  }

  if(info.type==='tiktok'){
    return <div className="board-media-embed-wrap">
      <div className={'board-media-embed is-tiktok'+(expanded?' is-expanded':'')}>
        <iframe src={`https://www.tiktok.com/embed/v2/${info.id}`} title={title} allow="autoplay; encrypted-media; fullscreen" allowFullScreen loading="lazy"/>
      </div>
      <a className="board-media-link" href={info.url} target="_blank" rel="noopener noreferrer" onClick={e=>e.stopPropagation()}>
        <span>{lang==='th'?'เปิดวิดีโอบน TikTok':'Open on TikTok'}</span>
        <ExternalLink size={13}/>
      </a>
    </div>;
  }

  return <a className="board-external-card" href={info.url} target="_blank" rel="noopener noreferrer" onClick={e=>e.stopPropagation()}>
    <span>{lang==='th'?'เปิดลิงก์':'Open link'} ({info.label})</span>
    <ExternalLink size={15}/>
  </a>;
}

const kindMeta={
  announcement:{th:'ประกาศ',en:'Announcement',Icon:Megaphone},
  new_arrival:{th:'สินค้าเข้าใหม่',en:'New arrival',Icon:Sparkles},
  promo:{th:'โปรโมชั่น',en:'Promotion',Icon:Tag},
};

function formatDate(iso:string|undefined,lang:Lang){
  if(!iso)return '';
  const d=new Date(iso);
  if(Number.isNaN(d.getTime()))return '';
  return new Intl.DateTimeFormat(lang==='th'?'th-TH':'en-GB',{dateStyle:'medium'}).format(d);
}

function BoardPostModal({post,lang,onClose,onOpenSku,fullView,onFullView:setFullView}:{post:BoardPost;lang:Lang;onClose:()=>void;onOpenSku:(sku:string)=>void;fullView:boolean;onFullView:(full:boolean)=>void}){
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
          {post.linkSku&&<button type="button" className="primary board-modal-sku" onClick={()=>onOpenSku(post.linkSku!)}>
            <span>{lang==='th'?'ดูสินค้า':'View product'} ({post.linkSku})</span>
            <ChevronRight size={17}/>
          </button>}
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
  const filtered=useMemo(()=>filter==='all'?posts:posts.filter(p=>p.kind===filter),[posts,filter]);
  const featured=products.slice(0,6);

  return <section className="board-wrap" aria-label={lang==='th'?'กระดานอัปเดต':'Update board'}>
    <div className="board-head">
      <div>
        <h1 className="board-title">{lang==='th'?'กระดานอัปเดต':'Update board'}<i/></h1>
        <p className="board-sub">{lang==='th'?'ข่าวสาร สินค้าเข้าใหม่ คลิปรีวิว และโปรโมชั่นล่าสุดจาก MINI RC':'Latest announcements, new arrivals, video clips and promotions from MINI RC'}</p>
      </div>
      <button type="button" className="board-cta-link" onClick={onBrowseAll}>
        <span>{lang==='th'?'ดูสินค้าทั้งหมด':'Browse all products'}</span>
        <ArrowRight size={17}/>
      </button>
    </div>

    <div className="board-filters" role="tablist" aria-label={lang==='th'?'ประเภทประกาศ':'Post categories'}>
      <button type="button" role="tab" aria-selected={filter==='all'} className={filter==='all'?'is-active':''} onClick={()=>setFilter('all')}>{lang==='th'?'ทั้งหมด':'All'} <span>{posts.length}</span></button>
      {(['announcement','new_arrival','promo'] as BoardPost['kind'][]).map(k=>{
        const m=kindMeta[k];
        const count=posts.filter(p=>p.kind===k).length;
        return <button key={k} type="button" role="tab" aria-selected={filter===k} className={filter===k?'is-active':''} onClick={()=>setFilter(k)}>{m[lang]} <span>{count}</span></button>;
      })}
    </div>

    {loading?<div className={'board-grid'+(!skeletonVisible?' skeleton-quiet':'')} role="status" aria-label={lang==='th'?'กำลังโหลดประกาศ':'Loading updates'}>
      {Array.from({length:3},(_,i)=><div key={i} className="board-skeleton"><span/><span/><span/></div>)}
    </div>:filtered.length===0?<div className="board-empty">
      <Megaphone size={34}/>
      <h2>{lang==='th'?'ยังไม่มีประกาศในหมวดนี้':'No updates in this category yet'}</h2>
      <p>{lang==='th'?'เลือกดูสินค้าทั้งหมดในแคตตาล็อกได้เลยครับ':'Browse our full product catalogue instead.'}</p>
      <button type="button" className="primary" onClick={onBrowseAll}>{lang==='th'?'ไปหน้าแคตตาล็อกสินค้า':'Open catalogue'}</button>
    </div>:<div className="board-grid board-reveal">
      {filtered.map(post=>{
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
              {post.linkSku&&<button type="button" className="board-sku-btn" onClick={e=>{e.stopPropagation();onOpenSku(post.linkSku!)}}>
                <span>{lang==='th'?'ดูสินค้า':'View product'} ({post.linkSku})</span>
                <ChevronRight size={16}/>
              </button>}
            </div>
          </div>
        </article>;
      })}
    </div>}

    {activePost&&<BoardPostModal post={activePost} lang={lang} onClose={()=>setActivePost(null)} onOpenSku={onOpenSku} fullView={fullView} onFullView={onFullView}/>}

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
          <div className="media"><Pic p={p} priority={i===0} lang={lang}/><span className={'status '+p.availability}>{statusLabel(p)}</span></div>
          <div className="card-body">
            <div className="sku">{p.sku}</div>
            <h2>{p.name[lang]}</h2>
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
