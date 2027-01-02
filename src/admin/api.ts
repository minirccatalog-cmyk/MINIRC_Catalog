export const IMAGEKIT_ENDPOINT = 'https://ik.imagekit.io/minirccatalog';

export function adminImageSrc(value: unknown, width = 200): string {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (/^data:/i.test(raw)) return raw;
  if (/^https:\/\//i.test(raw)) {
    try {
      const u = new URL(raw);
      if (raw.startsWith(IMAGEKIT_ENDPOINT + '/') && !raw.slice(IMAGEKIT_ENDPOINT.length + 1).startsWith('tr:')) {
        return `${IMAGEKIT_ENDPOINT}/tr:w-${width},q-75,f-auto/${raw.slice(IMAGEKIT_ENDPOINT.length + 1)}`;
      }
      return u.href;
    } catch {
      return '';
    }
  }
  const path = raw.split('/').filter(Boolean);
  if (!path.length || path.some((s) => s === '.' || s === '..')) return '';
  const encoded = path
    .map((segment) => {
      try {
        return encodeURIComponent(decodeURIComponent(segment));
      } catch {
        return encodeURIComponent(segment);
      }
    })
    .join('/');
  return `${IMAGEKIT_ENDPOINT}/tr:w-${width},q-75,f-auto/${encoded}`;
}

export async function rpc<T = any>(name: string, ...args: any[]): Promise<T> {
  const r = await fetch('/api/admin?action=rpc', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ method: name, args }),
  });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401) {
    location.reload();
    throw new Error('กรุณาเข้าสู่ระบบอีกครั้ง');
  }
  if (!r.ok) throw new Error(d.error || `API error (${r.status})`);
  return d.result as T;
}

export function uploadProductImage(
  productId: string,
  base64Webp: string,
  onProgress?: (ratio: number) => void
): Promise<any> {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', '/api/admin?action=rpc');
    x.setRequestHeader('Content-Type', 'application/json');
    x.timeout = 120000;
    x.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total);
    };
    x.upload.onload = () => onProgress?.(1);
    x.onload = () => {
      if (x.status === 401) {
        location.reload();
        reject(new Error('กรุณาเข้าสู่ระบบอีกครั้ง'));
        return;
      }
      try {
        const d = JSON.parse(x.responseText);
        if (x.status < 200 || x.status >= 300) throw new Error(d.error || 'API error');
        resolve(d.result);
      } catch (err) {
        reject(err);
      }
    };
    x.onerror = () => reject(new Error('เครือข่ายขัดข้อง'));
    x.ontimeout = () => reject(new Error('หมดเวลารอการตอบกลับ'));
    x.send(JSON.stringify({ method: 'adminUploadImage', args: [productId, base64Webp] }));
  });
}

export async function compressImageToWebP(
  file: Blob,
  maxDim = 1400,
  quality = 0.82
): Promise<{ base64: string; bytes: number; previewUrl: string }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob: Blob = await new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('WebP encode failed'))),
      'image/webp',
      quality
    )
  );
  const dataUrl: string = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('FileReader failed'));
    reader.readAsDataURL(blob);
  });
  const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
  return { base64, bytes: blob.size, previewUrl: dataUrl };
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function loadGoogleScript(): Promise<void> {
  if ((window as any).google?.accounts?.id) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Google Sign-In failed to load'));
    document.head.appendChild(s);
  });
}

export type AdminView =
  | 'products'
  | 'categories'
  | 'brands'
  | 'board'
  | 'shopInfo'
  | 'sync'
  | 'admins';
