<script lang="ts">
  import { Download, Share2, X, Camera, Check } from '@lucide/svelte';
  import type { Lang, Product } from './types';

  let {
    product,
    categoryName,
    statusText,
    priceText,
    lang,
    lineId,
    tel,
    onClose,
  }: {
    product: Product;
    categoryName: string;
    statusText: string;
    priceText: string;
    lang: Lang;
    lineId: string;
    tel: string;
    onClose: () => void;
  } = $props();

  const SIZE = 1080;
  let dialogRef: HTMLDialogElement | undefined = $state();
  let canvasRef: HTMLCanvasElement | undefined = $state();
  let ready = $state(false);
  let rendering = $state(true);
  let note = $state('');
  let blob = $state<Blob | null>(null);

  function roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapText(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number,
    maxLines: number
  ) {
    const chars = [...text];
    const lines: string[] = [];
    let current = '';
    for (const ch of chars) {
      const test = current + ch;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = ch;
        if (lines.length === maxLines - 1) break;
      } else {
        current = test;
      }
    }
    const used = lines.join('').length;
    const rest = text.slice(used);
    if (lines.length < maxLines && rest) {
      let last = rest;
      while (last.length > 1 && ctx.measureText(last).width > maxWidth) {
        last = last.slice(0, -1);
      }
      if (last.length < rest.length) last = last.slice(0, -1) + '…';
      lines.push(last);
    }
    return lines;
  }

  function loadImage(src: string) {
    return new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('load failed'));
      img.src = src;
    });
  }

  function drawBadgeColor(availability: string) {
    if (availability === 'in_stock')
      return { bg: '#163f2a', fg: '#7ef0b0', border: '#287c50' };
    if (availability === 'out_of_stock')
      return { bg: '#421f22', fg: '#ff9c9c', border: '#8a393f' };
    if (availability === 'preorder')
      return { bg: '#423415', fg: '#ffd978', border: '#8c6c22' };
    return { bg: '#2c3338', fg: '#d5dce0', border: '#525d64' };
  }

  $effect(() => {
    const dlg = dialogRef;
    if (dlg && !dlg.open) dlg.showModal();
  });

  $effect(() => {
    let cancelled = false;
    const p = product;
    const cat = categoryName;
    const st = statusText;
    const pt = priceText;
    const l = lang;
    const lid = lineId;
    const t = tel;
    const canvas = canvasRef;
    (async () => {
      rendering = true;
      ready = false;
      note = '';
      try {
        if (document.fonts?.ready) await document.fonts.ready;
      } catch {}
      if (!canvas || cancelled) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const font = '"Mali","Noto Sans Thai","Segoe UI",sans-serif';

      const bg = ctx.createLinearGradient(0, 0, 0, SIZE);
      bg.addColorStop(0, '#1b2024');
      bg.addColorStop(1, '#111518');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, SIZE, SIZE);
      ctx.fillStyle = '#e65b10';
      ctx.fillRect(0, 0, SIZE, 14);
      ctx.fillStyle = '#ffffff';
      ctx.font = `italic 900 44px ${font}`;
      ctx.textBaseline = 'middle';
      ctx.fillText('MINI ', 56, 74);
      const miniW = ctx.measureText('MINI ').width;
      ctx.fillStyle = '#e65b10';
      ctx.fillText('RC', 56 + miniW, 74);

      const bc = drawBadgeColor(p.availability);
      ctx.font = `700 24px ${font}`;
      const statusW = ctx.measureText(st).width + 44;
      const bx = SIZE - 56 - statusW;
      const by = 48;
      const bh = 50;
      roundRect(ctx, bx, by, statusW, bh, 25);
      ctx.fillStyle = bc.bg;
      ctx.fill();
      ctx.strokeStyle = bc.border;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = bc.fg;
      ctx.textAlign = 'center';
      ctx.fillText(st, bx + statusW / 2, by + bh / 2 + 1);
      ctx.textAlign = 'left';

      const imgX = 56;
      const imgY = 126;
      const imgW = SIZE - 112;
      const imgH = 486;
      roundRect(ctx, imgX, imgY, imgW, imgH, 24);
      ctx.fillStyle = '#f4f5f6';
      ctx.fill();
      ctx.strokeStyle = '#343c41';
      ctx.lineWidth = 2;
      ctx.stroke();

      let drawn = false;
      const imgUrl = p.images[0]?.url;
      if (imgUrl) {
        try {
          const img = await loadImage(imgUrl);
          if (cancelled) return;
          const pad = 28;
          const aw = imgW - pad * 2;
          const ah = imgH - pad * 2;
          const scale = Math.min(aw / img.naturalWidth, ah / img.naturalHeight);
          const dw = img.naturalWidth * scale;
          const dh = img.naturalHeight * scale;
          ctx.save();
          roundRect(ctx, imgX, imgY, imgW, imgH, 24);
          ctx.clip();
          ctx.drawImage(img, imgX + (imgW - dw) / 2, imgY + (imgH - dh) / 2, dw, dh);
          ctx.restore();
          drawn = true;
        } catch {}
      } else if (p.demoTile !== undefined) {
        try {
          const sprite = await loadImage('/demo/rc-packshots.webp');
          if (cancelled) return;
          const tw = sprite.naturalWidth / 3;
          const th = sprite.naturalHeight / 3;
          const sx = (p.demoTile % 3) * tw;
          const sy = Math.floor(p.demoTile / 3) * th;
          const side = Math.min(imgW, imgH) - 40;
          ctx.drawImage(
            sprite,
            sx,
            sy,
            tw,
            th,
            imgX + (imgW - side) / 2,
            imgY + (imgH - side) / 2,
            side,
            side
          );
          drawn = true;
        } catch {}
      }

      if (!drawn) {
        ctx.fillStyle = '#737f86';
        ctx.font = `700 32px ${font}`;
        ctx.textAlign = 'center';
        ctx.fillText(p.sku, imgX + imgW / 2, imgY + imgH / 2 - 12);
        ctx.font = `500 22px ${font}`;
        ctx.fillText('MINI RC', imgX + imgW / 2, imgY + imgH / 2 + 28);
        ctx.textAlign = 'left';
      }

      ctx.fillStyle = '#a6b1b7';
      ctx.font = `600 24px ${font}`;
      const metaParts = [p.sku, cat, p.brand].filter(Boolean).join(' · ');
      ctx.fillText(wrapText(ctx, metaParts, SIZE - 112, 1)[0] || '', 56, 658);

      ctx.fillStyle = '#ffffff';
      ctx.font = `700 40px ${font}`;
      const titleLines = wrapText(ctx, p.name[l], SIZE - 112, 2);
      titleLines.forEach((line, i) => ctx.fillText(line, 56, 712 + i * 52));

      const priceY = titleLines.length > 1 ? 834 : 790;
      ctx.fillStyle = '#ff7a30';
      ctx.font = `700 54px ${font}`;
      ctx.fillText(pt, 56, priceY);

      const specs = p.specs.slice(0, 4);
      const specY = priceY + 48;
      if (specs.length) {
        const chipW = (SIZE - 112 - 18) / 2;
        const chipH = 50;
        specs.forEach((s, i) => {
          const col = i % 2;
          const row = Math.floor(i / 2);
          const cx = 56 + col * (chipW + 18);
          const cy = specY + row * (chipH + 12);
          if (cy + chipH > 970) return;
          roundRect(ctx, cx, cy, chipW, chipH, 12);
          ctx.fillStyle = '#242a2e';
          ctx.fill();
          ctx.strokeStyle = '#384147';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.font = `600 20px ${font}`;
          ctx.fillStyle = '#98a4ab';
          const lbl = s.label[l] + ': ';
          ctx.fillText(lbl, cx + 16, cy + chipH / 2 + 1);
          const lw = ctx.measureText(lbl).width;
          ctx.fillStyle = '#f1f4f5';
          ctx.font = `700 20px ${font}`;
          const val = wrapText(ctx, s.value[l], Math.max(40, chipW - 32 - lw), 1)[0] || '';
          ctx.fillText(val, cx + 16 + lw, cy + chipH / 2 + 1);
        });
      }

      ctx.fillStyle = '#0e1113';
      ctx.fillRect(0, 986, SIZE, 94);
      ctx.fillStyle = '#e65b10';
      ctx.fillRect(0, 986, SIZE, 3);
      ctx.fillStyle = '#7ef0b0';
      ctx.font = `700 28px ${font}`;
      ctx.fillText(`LINE: ${lid}`, 56, 1034);
      ctx.fillStyle = '#e4e9ec';
      ctx.font = `700 28px ${font}`;
      ctx.textAlign = 'right';
      ctx.fillText(`${l === 'th' ? 'โทร: ' : 'Tel: '}${t}`, SIZE - 56, 1034);
      ctx.textAlign = 'left';

      canvas.toBlob((b) => {
        if (cancelled) return;
        blob = b;
        ready = !!b;
        rendering = false;
      }, 'image/png');
    })();
    return () => {
      cancelled = true;
    };
  });

  const fileName = $derived(`MINIRC-${product.sku.replace(/[^A-Za-z0-9_-]/g, '_')}.png`);

  function downloadPng() {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    note =
      lang === 'th'
        ? 'บันทึกรูปแล้ว ส่งต่อในแชท LINE ได้เลย'
        : 'Saved PNG — ready to send in LINE';
  }

  async function sharePng() {
    if (!blob) return;
    const file = new File([blob], fileName, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
      try {
        await navigator.share({
          files: [file],
          title: product.name[lang],
          text: `${product.name[lang]} (${product.sku}) — ${priceText}`,
        });
        note = lang === 'th' ? 'แชร์รูปแล้ว' : 'Shared';
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    downloadPng();
  }
</script>

<dialog
  bind:this={dialogRef}
  class="share-card-dialog"
  oncancel={(e) => {
    e.preventDefault();
    onClose();
  }}
  onclick={(e) => {
    if (e.target === dialogRef) onClose();
  }}
>
  <div class="share-card-shell">
    <div class="share-card-head">
      <div>
        <strong>
          <Camera size={18} />
          {lang === 'th' ? 'แคปภาพสินค้า + รายละเอียด' : 'Product Summary Card'}
        </strong>
        <small>
          {lang === 'th'
            ? 'ขนาด 1080×1080 PNG พร้อมส่งในแชท LINE'
            : '1080×1080 PNG ready to share on LINE'}
        </small>
      </div>
      <button
        type="button"
        class="icon-button"
        onclick={onClose}
        aria-label={lang === 'th' ? 'ปิด' : 'Close'}
      >
        <X size={21} />
      </button>
    </div>
    <div class="share-card-preview">
      <canvas bind:this={canvasRef} width={SIZE} height={SIZE} aria-label={product.name[lang]}></canvas>
      {#if rendering}
        <div class="share-card-loading">
          {lang === 'th' ? 'กำลังสร้างภาพ…' : 'Generating card…'}
        </div>
      {/if}
    </div>
    <div class="share-card-actions">
      <button
        type="button"
        class="primary share-card-btn-line"
        disabled={!ready}
        onclick={sharePng}
      >
        <Share2 size={18} />
        {lang === 'th' ? 'แชร์รูปส่ง LINE' : 'Share image'}
      </button>
      <button
        type="button"
        class="share-card-btn-save"
        disabled={!ready}
        onclick={downloadPng}
      >
        <Download size={18} />
        {lang === 'th' ? 'บันทึก PNG' : 'Download PNG'}
      </button>
    </div>
    {#if note}
      <p class="share-card-note" role="status"><Check size={15} />{note}</p>
    {/if}
  </div>
</dialog>
