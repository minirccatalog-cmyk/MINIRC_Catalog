import {useState} from 'react';
import {Play,ExternalLink} from 'lucide-react';
import type {Lang} from './types';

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
