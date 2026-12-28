import {useMemo,useState} from 'react';
import {ArrowRight,ChevronRight,Megaphone,Pin,Sparkles,Tag,Calendar} from 'lucide-react';
import type {BoardPost,Lang,Product} from './types';
import {Pic} from './Gallery';

type Props={
  posts:BoardPost[];
  products:Product[];
  lang:Lang;
  loading:boolean;
  onBrowseAll:()=>void;
  onSelectProduct:(product:Product)=>void;
  onOpenSku:(sku:string)=>void;
  money:(p:Product)=>string;
  statusLabel:(p:Product)=>string;
};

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

export default function Board({posts,products,lang,loading,onBrowseAll,onSelectProduct,onOpenSku,money,statusLabel}:Props){
  const [filter,setFilter]=useState<'all'|BoardPost['kind']>('all');
  const filtered=useMemo(()=>filter==='all'?posts:posts.filter(p=>p.kind===filter),[posts,filter]);
  const featured=products.slice(0,6);

  return <section className="board-wrap" aria-label={lang==='th'?'กระดานอัปเดต':'Update board'}>
    <div className="board-head">
      <div>
        <h1 className="board-title">{lang==='th'?'กระดานอัปเดต':'Update board'}<i/></h1>
        <p className="board-sub">{lang==='th'?'ข่าวสาร สินค้าเข้าใหม่ และโปรโมชั่นล่าสุดจาก MINI RC':'Latest announcements, new arrivals and promotions from MINI RC'}</p>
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

    {loading?<div className="board-grid" role="status" aria-label={lang==='th'?'กำลังโหลดประกาศ':'Loading updates'}>
      {Array.from({length:3},(_,i)=><div key={i} className="board-skeleton"><span/><span/><span/></div>)}
    </div>:filtered.length===0?<div className="board-empty">
      <Megaphone size={34}/>
      <h2>{lang==='th'?'ยังไม่มีประกาศในหมวดนี้':'No updates in this category yet'}</h2>
      <p>{lang==='th'?'เลือกดูสินค้าทั้งหมดในแคตตาล็อกได้เลยครับ':'Browse our full product catalogue instead.'}</p>
      <button type="button" className="primary" onClick={onBrowseAll}>{lang==='th'?'ไปหน้าแคตตาล็อกสินค้า':'Open catalogue'}</button>
    </div>:<div className="board-grid">
      {filtered.map(post=>{
        const meta=kindMeta[post.kind]||kindMeta.announcement;
        const Icon=meta.Icon;
        const dateStr=formatDate(post.updatedAt||post.createdAt,lang);
        return <article key={post.id} className={'board-card kind-'+post.kind+(post.pinned?' is-pinned':'')}>
          {(post.imageThumb||post.imageUrl)&&<div className="board-card-media"><img src={post.imageThumb||post.imageUrl} alt={post.title[lang]} loading="lazy"/></div>}
          <div className="board-card-body">
            <div className="board-card-meta">
              <span className={'board-kind kind-'+post.kind}><Icon size={13}/>{meta[lang]}</span>
              {post.pinned&&<span className="board-pin"><Pin size={12}/>{lang==='th'?'ปักหมุด':'Pinned'}</span>}
              {dateStr&&<time dateTime={post.updatedAt||post.createdAt}><Calendar size={12}/>{dateStr}</time>}
            </div>
            <h2>{post.title[lang]}</h2>
            {post.body[lang]&&<p>{post.body[lang]}</p>}
            {post.linkSku&&<div className="board-card-foot">
              <button type="button" className="board-sku-btn" onClick={()=>onOpenSku(post.linkSku!)}>
                <span>{lang==='th'?'ดูสินค้า':'View product'} ({post.linkSku})</span>
                <ChevronRight size={16}/>
              </button>
            </div>}
          </div>
        </article>;
      })}
    </div>}

    {featured.length>0&&<div className="board-featured">
      <div className="board-featured-head">
        <h2>{lang==='th'?'สินค้าแนะนำล่าสุด':'Latest products'}</h2>
        <button type="button" className="board-cta-link" onClick={onBrowseAll}>
          <span>{lang==='th'?'ดูแคตตาล็อกทั้งหมด':'View full catalogue'}</span>
          <ArrowRight size={16}/>
        </button>
      </div>
      <div className="grid">
        {featured.map((p,i)=><button className="card" key={p.id} onClick={()=>onSelectProduct(p)}>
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
