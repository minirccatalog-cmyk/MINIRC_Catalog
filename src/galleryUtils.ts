export const IMAGEKIT = 'https://ik.imagekit.io/minirccatalog/';

export function variant(url: string, w: number) {
  return url.startsWith(IMAGEKIT) && !url.slice(IMAGEKIT.length).startsWith('tr:')
    ? `${IMAGEKIT}tr:w-${w},q-78,f-auto/${url.slice(IMAGEKIT.length)}`
    : url;
}

export function responsive(url: string, widths: number[]) {
  return url.startsWith(IMAGEKIT)
    ? widths.map((w) => `${variant(url, w)} ${w}w`).join(', ')
    : undefined;
}
