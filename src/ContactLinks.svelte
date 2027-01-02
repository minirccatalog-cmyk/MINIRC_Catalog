<script lang="ts">
  import { Phone } from '@lucide/svelte';
  import LineIcon from './LineIcon.svelte';
  import type { Lang, ShopInfo } from './types';

  const SHOP_LINE_URL = 'https://line.me/R/ti/p/@kcv3426r';
  const SHOP_LINE_ID = '@MINIRC1';
  const SHOP_TEL = '085-9001129';
  const SHOP_TEL_ALT = '081-4452649';
  const SHOP_FB_URL = 'https://www.facebook.com/minirc.kai.sonthaya.thongdee/';

  let {
    lang,
    compact = false,
    info,
  }: { lang: Lang; compact?: boolean; info?: ShopInfo['contact'] } = $props();

  const lineId = $derived(info?.lineId || SHOP_LINE_ID);
  const lineUrl = $derived(info?.lineUrl || SHOP_LINE_URL);
  const fbName = $derived(info?.facebookName || 'MINI RC');
  const fbUrl = $derived(info?.facebookUrl || SHOP_FB_URL);
  const tel = $derived(info?.phonePrimary ?? SHOP_TEL);
  const telAlt = $derived(info?.phoneBackup ?? SHOP_TEL_ALT);
  const toTelHref = (n: string) => {
    const d = n.replace(/[^0-9+]/g, '');
    return 'tel:' + (d.startsWith('0') ? '+66' + d.slice(1) : d);
  };
</script>

<div class={'shop-contacts' + (compact ? ' compact' : '')}>
  <a
    class="shop-line"
    href={lineUrl}
    target="_blank"
    rel="noopener noreferrer"
    aria-label={(lang === 'th' ? 'ติดต่อผ่าน LINE ' : 'Contact on LINE ') + lineId}
  >
    <LineIcon size={21} aria-hidden="true" />
    <span><strong>{lang === 'th' ? 'แชท LINE' : 'Chat on LINE'}</strong><small>{lineId}</small></span>
  </a>
  <a
    class="shop-fb"
    href={fbUrl}
    target="_blank"
    rel="noopener noreferrer"
    aria-label={lang === 'th' ? 'ติดตาม Facebook ' + fbName : 'Follow Facebook ' + fbName}
  >
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path
        d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.78-3.91 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.77-1.63 1.56v1.89h2.78l-.44 2.91h-2.34V22c4.78-.76 8.43-4.92 8.43-9.94z"
      />
    </svg>
    <span><strong>Facebook</strong><small>{fbName}</small></span>
  </a>
  {#if tel}
    <a
      class="shop-phone"
      href={toTelHref(tel)}
      aria-label={(lang === 'th' ? 'โทรหาร้าน ' : 'Call shop ') + tel}
    >
      <Phone size={18} aria-hidden="true" />
      <span><strong>{lang === 'th' ? 'โทรหาร้าน' : 'Call shop'}</strong><small>{tel}</small></span>
    </a>
  {/if}
  {#if telAlt}
    <a
      class="shop-phone shop-phone-alt"
      href={toTelHref(telAlt)}
      aria-label={(lang === 'th' ? 'เบอร์สำรอง ' : 'Alternate phone ') + telAlt}
    >
      <Phone size={18} aria-hidden="true" />
      <span><strong>{lang === 'th' ? 'เบอร์สำรอง' : 'Alternate phone'}</strong><small>{telAlt}</small></span>
    </a>
  {/if}
</div>
