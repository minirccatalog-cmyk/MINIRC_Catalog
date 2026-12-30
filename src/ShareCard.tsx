import {useEffect,useRef,useState} from 'react';
import {Download,Share2,X,Camera,Check} from 'lucide-react';
import type {Lang,Product} from './types';

type Props={
  product:Product;
  categoryName:string;
  statusText:string;
  priceText:string;
  lang:Lang;
  lineId:string;
  tel:string;
  onClose:()=>void;
};

const SIZE=1080;

function roundRect(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number){
  ctx.beginPath();
  ctx.moveTo(x+r,y);
  ctx.arcTo(x+w,y,x+w,y+h,r);
  ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r);
  ctx.arcTo(x,y,x+w,y,r);
  ctx.closePath();
}

function wrapText(ctx:CanvasRenderingContext2D,text:string,maxWidth:number,maxLines:number){
  const chars=[...text];
  const lines:string[]=[];
  let current='';
  for(const ch of chars){
    const test=current+ch;
    if(ctx.measureText(test).width>maxWidth&&current){
      lines.push(current);
      current=ch;
      if(lines.length===maxLines-1)break;
    }else{
      current=test;
    }
  }
  const used=lines.join('').length;
  const rest=text.slice(used);
  if(lines.length<maxLines&&rest){
    let last=rest;
    while(last.length>1&&ctx.measureText(last).width>maxWidth){
      last=last.slice(0,-1);
    }
    if(last.length<rest.length)last=last.slice(0,-1)+'…';
    lines.push(last);
  }
  return lines;
}

function loadImage(src:string){
  return new Promise<HTMLImageElement>((resolve,reject)=>{
    const img=new Image();
    img.crossOrigin='anonymous';
    img.onload=()=>resolve(img);
    img.onerror=()=>reject(new Error('load failed'));
    img.src=src;
  });
}

function drawBadgeColor(availability:string){
  if(availability==='in_stock')return {bg:'#163f2a',fg:'#7ef0b0',border:'#287c50'};
  if(availability==='out_of_stock')return {bg:'#421f22',fg:'#ff9c9c',border:'#8a393f'};
  if(availability==='preorder')return {bg:'#423415',fg:'#ffd978',border:'#8c6c22'};
  return {bg:'#2c3338',fg:'#d5dce0',border:'#525d64'};
}

export default function ShareCard({product,categoryName,statusText,priceText,lang,lineId,tel,onClose}:Props){
  const dialogRef=useRef<HTMLDialogElement>(null);
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const [ready,setReady]=useState(false);
  const [rendering,setRendering]=useState(true);
  const [note,setNote]=useState('');
  const [blob,setBlob]=useState<Blob|null>(null);

  useEffect(()=>{
    const dlg=dialogRef.current;
    if(dlg&&!dlg.open)dlg.showModal();
  },[]);

  useEffect(()=>{
    let cancelled=false;
    (async()=>{
      setRendering(true);
      setReady(false);
      setNote('');
      try{if(document.fonts?.ready)await document.fonts.ready}catch{}
      const canvas=canvasRef.current;
      if(!canvas||cancelled)return;
      const ctx=canvas.getContext('2d');
      if(!ctx)return;
      const font='"Mali","Noto Sans Thai","Segoe UI",sans-serif';

      // Background
      const bg=ctx.createLinearGradient(0,0,0,SIZE);
      bg.addColorStop(0,'#1b2024');
      bg.addColorStop(1,'#111518');
      ctx.fillStyle=bg;
      ctx.fillRect(0,0,SIZE,SIZE);

      // Top orange accent bar
      ctx.fillStyle='#e65b10';
      ctx.fillRect(0,0,SIZE,14);

      // Header row
      ctx.fillStyle='#ffffff';
      ctx.font=`italic 900 44px ${font}`;
      ctx.textBaseline='middle';
      ctx.fillText('MINI ',56,74);
      const miniW=ctx.measureText('MINI ').width;
      ctx.fillStyle='#e65b10';
      ctx.fillText('RC',56+miniW,74);

      // Status badge on right
      const bc=drawBadgeColor(product.availability);
      ctx.font=`700 24px ${font}`;
      const statusW=ctx.measureText(statusText).width+44;
      const bx=SIZE-56-statusW,by=48,bh=50;
      roundRect(ctx,bx,by,statusW,bh,25);
      ctx.fillStyle=bc.bg;
      ctx.fill();
      ctx.strokeStyle=bc.border;
      ctx.lineWidth=2;
      ctx.stroke();
      ctx.fillStyle=bc.fg;
      ctx.textAlign='center';
      ctx.fillText(statusText,bx+statusW/2,by+bh/2+1);
      ctx.textAlign='left';

      // Product image card
      const imgX=56,imgY=126,imgW=SIZE-112,imgH=486;
      roundRect(ctx,imgX,imgY,imgW,imgH,24);
      ctx.fillStyle='#f4f5f6';
      ctx.fill();
      ctx.strokeStyle='#343c41';
      ctx.lineWidth=2;
      ctx.stroke();

      let drawn=false;
      const imgUrl=product.images[0]?.url;
      if(imgUrl){
        try{
          const img=await loadImage(imgUrl);
          if(cancelled)return;
          const pad=28;
          const aw=imgW-pad*2,ah=imgH-pad*2;
          const scale=Math.min(aw/img.naturalWidth,ah/img.naturalHeight);
          const dw=img.naturalWidth*scale,dh=img.naturalHeight*scale;
          ctx.save();
          roundRect(ctx,imgX,imgY,imgW,imgH,24);
          ctx.clip();
          ctx.drawImage(img,imgX+(imgW-dw)/2,imgY+(imgH-dh)/2,dw,dh);
          ctx.restore();
          drawn=true;
        }catch{}
      }else if(product.demoTile!==undefined){
        try{
          const sprite=await loadImage('/demo/rc-packshots.webp');
          if(cancelled)return;
          const tw=sprite.naturalWidth/3,th=sprite.naturalHeight/3;
          const sx=(product.demoTile%3)*tw,sy=Math.floor(product.demoTile/3)*th;
          const side=Math.min(imgW,imgH)-40;
          ctx.drawImage(sprite,sx,sy,tw,th,imgX+(imgW-side)/2,imgY+(imgH-side)/2,side,side);
          drawn=true;
        }catch{}
      }

      if(!drawn){
        ctx.fillStyle='#737f86';
        ctx.font=`700 32px ${font}`;
        ctx.textAlign='center';
        ctx.fillText(product.sku,imgX+imgW/2,imgY+imgH/2-12);
        ctx.font=`500 22px ${font}`;
        ctx.fillText('MINI RC',imgX+imgW/2,imgY+imgH/2+28);
        ctx.textAlign='left';
      }

      // SKU + category + brand line
      ctx.fillStyle='#a6b1b7';
      ctx.font=`600 24px ${font}`;
      const metaParts=[product.sku,categoryName,product.brand].filter(Boolean).join(' · ');
      ctx.fillText(wrapText(ctx,metaParts,SIZE-112,1)[0]||'',56,658);

      // Product name (up to 2 lines)
      ctx.fillStyle='#ffffff';
      ctx.font=`700 40px ${font}`;
      const titleLines=wrapText(ctx,product.name[lang],SIZE-112,2);
      titleLines.forEach((line,i)=>{
        ctx.fillText(line,56,712+i*52);
      });

      // Price
      const priceY=titleLines.length>1?834:790;
      ctx.fillStyle='#ff7a30';
      ctx.font=`700 54px ${font}`;
      ctx.fillText(priceText,56,priceY);

      // Top specs chips (max 4, 2x2)
      const specs=product.specs.slice(0,4);
      const specY=priceY+48;
      if(specs.length){
        const chipW=(SIZE-112-18)/2,chipH=50;
        specs.forEach((s,i)=>{
          const col=i%2,row=Math.floor(i/2);
          const cx=56+col*(chipW+18),cy=specY+row*(chipH+12);
          if(cy+chipH>970)return;
          roundRect(ctx,cx,cy,chipW,chipH,12);
          ctx.fillStyle='#242a2e';
          ctx.fill();
          ctx.strokeStyle='#384147';
          ctx.lineWidth=1.5;
          ctx.stroke();
          ctx.font=`600 20px ${font}`;
          ctx.fillStyle='#98a4ab';
          const lbl=s.label[lang]+': ';
          ctx.fillText(lbl,cx+16,cy+chipH/2+1);
          const lw=ctx.measureText(lbl).width;
          ctx.fillStyle='#f1f4f5';
          ctx.font=`700 20px ${font}`;
          const val=wrapText(ctx,s.value[lang],Math.max(40,chipW-32-lw),1)[0]||'';
          ctx.fillText(val,cx+16+lw,cy+chipH/2+1);
        });
      }

      // Footer contact bar
      ctx.fillStyle='#0e1113';
      ctx.fillRect(0,986,SIZE,94);
      ctx.fillStyle='#e65b10';
      ctx.fillRect(0,986,SIZE,3);

      ctx.fillStyle='#7ef0b0';
      ctx.font=`700 28px ${font}`;
      ctx.fillText(`LINE: ${lineId}`,56,1034);

      ctx.fillStyle='#e4e9ec';
      ctx.font=`700 28px ${font}`;
      ctx.textAlign='right';
      ctx.fillText(`${lang==='th'?'โทร: ':'Tel: '}${tel}`,SIZE-56,1034);
      ctx.textAlign='left';

      canvas.toBlob(b=>{
        if(cancelled)return;
        setBlob(b);
        setReady(!!b);
        setRendering(false);
      },'image/png');
    })();
    return()=>{cancelled=true};
  },[product,categoryName,statusText,priceText,lang,lineId,tel]);

  const fileName=`MINIRC-${product.sku.replace(/[^A-Za-z0-9_-]/g,'_')}.png`;

  function downloadPng(){
    if(!blob)return;
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;
    a.download=fileName;
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
    setNote(lang==='th'?'บันทึกรูปแล้ว ส่งต่อในแชท LINE ได้เลย':'Saved PNG — ready to send in LINE');
  }

  async function sharePng(){
    if(!blob)return;
    const file=new File([blob],fileName,{type:'image/png'});
    if(navigator.canShare&&navigator.canShare({files:[file]})&&navigator.share){
      try{
        await navigator.share({files:[file],title:product.name[lang],text:`${product.name[lang]} (${product.sku}) — ${priceText}`});
        setNote(lang==='th'?'แชร์รูปแล้ว':'Shared');
        return;
      }catch(e){
        if((e as Error).name==='AbortError')return;
      }
    }
    downloadPng();
  }

  return <dialog ref={dialogRef} className="share-card-dialog" onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===dialogRef.current)onClose()}}>
    <div className="share-card-shell">
      <div className="share-card-head">
        <div>
          <strong><Camera size={18}/>{lang==='th'?'แคปภาพสินค้า + รายละเอียด':'Product Summary Card'}</strong>
          <small>{lang==='th'?'ขนาด 1080×1080 PNG พร้อมส่งในแชท LINE':'1080×1080 PNG ready to share on LINE'}</small>
        </div>
        <button type="button" className="icon-button" onClick={onClose} aria-label={lang==='th'?'ปิด':'Close'}><X size={21}/></button>
      </div>
      <div className="share-card-preview">
        <canvas ref={canvasRef} width={SIZE} height={SIZE} aria-label={product.name[lang]}/>
        {rendering&&<div className="share-card-loading">{lang==='th'?'กำลังสร้างภาพ…':'Generating card…'}</div>}
      </div>
      <div className="share-card-actions">
        <button type="button" className="primary share-card-btn-line" disabled={!ready} onClick={sharePng}><Share2 size={18}/>{lang==='th'?'แชร์รูปส่ง LINE':'Share image'}</button>
        <button type="button" className="share-card-btn-save" disabled={!ready} onClick={downloadPng}><Download size={18}/>{lang==='th'?'บันทึก PNG':'Download PNG'}</button>
      </div>
      {note&&<p className="share-card-note" role="status"><Check size={15}/>{note}</p>}
    </div>
  </dialog>;
}
