import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Clock,
  Cpu,
  Gauge,
  Layers,
  MessageCircle,
  Plane,
  Shuffle,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type { Lang } from './types';
import './scrollytelling.css';

/**
 * Single-line rollback switch:
 * Set to `false` to immediately restore the original hero banner in src/App.tsx.
 */
export const ENABLE_SCROLLYTELLING_HOME = true;

export interface FeaturedAircraft {
  sku: string;
  brand: string;
  name: string;
  tag: { th: string; en: string };
  price: number;
  highlight: { th: string; en: string };
  image: string;
  thumb: string;
}

/**
 * 6 real RC airplane models sampled from public/catalog-snapshot.json (aircraft category).
 * On each visit to Home, one model is randomly featured on the 3D scrollytelling stage.
 */
export const FEATURED_AIRCRAFT: FeaturedAircraft[] = [
  {
    sku: 'PH254',
    brand: 'Phoenix Model',
    name: 'Extra NG 60"',
    tag: { th: 'แอโรแบติก / 3D', en: 'Aerobatic / 3D' },
    price: 11900,
    highlight: {
      th: 'ปีก 60 นิ้ว คล่องตัวเฉียบคม เหมาะทั้งบินผาดโผนและ 3D',
      en: '60-inch agile aerobatic airframe built for crisp 3D maneuvers.',
    },
    image:
      'https://ik.imagekit.io/minirccatalog/tr:w-1000,q-82,f-auto/minirc/products/mrc-168201034db0a385/dd7239d3-f91e-4fcf-8805-9d17f06f2f5a.webp',
    thumb:
      'https://ik.imagekit.io/minirccatalog/tr:w-220,q-72,f-auto/minirc/products/mrc-168201034db0a385/dd7239d3-f91e-4fcf-8805-9d17f06f2f5a.webp',
  },
  {
    sku: 'PH139',
    brand: 'Phoenix Model',
    name: 'P-51 Mustang 62"',
    tag: { th: 'วอร์เบิร์ดคลาสสิก', en: 'Classic Warbird' },
    price: 13200,
    highlight: {
      th: 'สเกลสงครามระดับตำนาน ปีก 62 นิ้ว ทรวดทรงสมจริงโดดเด่นบนท้องฟ้า',
      en: 'Iconic 62-inch scale warbird with unmistakable silhouette.',
    },
    image:
      'https://ik.imagekit.io/minirccatalog/tr:w-1000,q-82,f-auto/minirc/products/mrc-25f762b7e7ae0918/c358a91e-956f-412b-a80a-6b309b94dc00.webp',
    thumb:
      'https://ik.imagekit.io/minirccatalog/tr:w-220,q-72,f-auto/minirc/products/mrc-25f762b7e7ae0918/c358a91e-956f-412b-a80a-6b309b94dc00.webp',
  },
  {
    sku: 'PH134',
    brand: 'Phoenix Model',
    name: 'PC-21 Pilatus 57"',
    tag: { th: 'สเกลเทรนเนอร์', en: 'Scale Trainer' },
    price: 14900,
    highlight: {
      th: 'ดีไซน์เครื่องบินฝึกใบพัดสมรรถนะสูง บินนิ่ง ตอบสนองไว',
      en: 'Sleek 57-inch modern turboprop trainer with smooth handling.',
    },
    image:
      'https://ik.imagekit.io/minirccatalog/tr:w-1000,q-82,f-auto/minirc/products/mrc-06f822a35f5c9969/a80f42a6-3419-4c68-a98a-535cf656f466.webp',
    thumb:
      'https://ik.imagekit.io/minirccatalog/tr:w-220,q-72,f-auto/minirc/products/mrc-06f822a35f5c9969/a80f42a6-3419-4c68-a98a-535cf656f466.webp',
  },
  {
    sku: 'PH152',
    brand: 'Phoenix Model',
    name: 'Waco 63" 20cc ARF V2',
    tag: { th: 'ปีกสองชั้นวินเทจ', en: 'Vintage Biplane' },
    price: 15500,
    highlight: {
      th: 'เครื่องบินปีกสองชั้นสเกลคลาสสิก รองรับเครื่อง 20cc สง่างามทุกมุมมอง',
      en: '63-inch 20cc biplane with timeless vintage scale presence.',
    },
    image:
      'https://ik.imagekit.io/minirccatalog/tr:w-1000,q-82,f-auto/minirc/products/mrc-12061bf8283f3f36/28d0f6e3-8332-4d8d-92b4-b512047a0fe9.webp',
    thumb:
      'https://ik.imagekit.io/minirccatalog/tr:w-220,q-72,f-auto/minirc/products/mrc-12061bf8283f3f36/28d0f6e3-8332-4d8d-92b4-b512047a0fe9.webp',
  },
  {
    sku: 'PH237',
    brand: 'Phoenix Model',
    name: 'Tucano 95"',
    tag: { th: 'สเกลใหญ่ 95"', en: 'Giant Scale 95"' },
    price: 31500,
    highlight: {
      th: 'ลำใหญ่ไซส์ยักษ์กางปีก 95 นิ้ว สำหรับสายสเกลที่ต้องการความอลังการ',
      en: 'Massive 95-inch giant-scale flagship built to command the runway.',
    },
    image:
      'https://ik.imagekit.io/minirccatalog/tr:w-1000,q-82,f-auto/minirc/products/mrc-1a67d8dd09ae2164/596e784f-b4eb-4d6c-8ceb-185e50566c6f.webp',
    thumb:
      'https://ik.imagekit.io/minirccatalog/tr:w-220,q-72,f-auto/minirc/products/mrc-1a67d8dd09ae2164/596e784f-b4eb-4d6c-8ceb-185e50566c6f.webp',
  },
  {
    sku: 'HAN5005',
    brand: 'Seagull Model',
    name: 'Piper Cub',
    tag: { th: 'ปีกบนบินสบาย', en: 'High-Wing Classic' },
    price: 13900,
    highlight: {
      th: 'เครื่องบินปีกบนยอดนิยม บินนุ่ม บังคับง่าย เหมาะกับทั้งมือใหม่และสายชิล',
      en: 'Beloved high-wing flyer known for gentle, forgiving flight.',
    },
    image:
      'https://ik.imagekit.io/minirccatalog/tr:w-1000,q-82,f-auto/minirc/products/mrc-40d38655484e000f/4613e1b6-e161-43d9-a175-c17e6a9e6ff8.webp',
    thumb:
      'https://ik.imagekit.io/minirccatalog/tr:w-220,q-72,f-auto/minirc/products/mrc-40d38655484e000f/4613e1b6-e161-43d9-a175-c17e6a9e6ff8.webp',
  },
];

interface Props {
  lang: Lang;
  hoursSummary: string;
  shopLineId: string;
  shopLineUrl: string;
  shopFacebookName: string;
  shopFacebookUrl: string;
  facebookIcon: React.ReactNode;
  onBrowseCatalog: () => void;
  onChooseCategory: (categoryId: string) => void;
  onOpenSku: (sku: string) => void;
}

function formatPrice(price: number) {
  return '฿' + new Intl.NumberFormat('th-TH', { maximumFractionDigits: 0 }).format(price);
}

export function HomeScrollytelling({
  lang,
  hoursSummary,
  shopLineId,
  shopLineUrl,
  shopFacebookName,
  shopFacebookUrl,
  facebookIcon,
  onBrowseCatalog,
  onChooseCategory,
  onOpenSku,
}: Props) {
  const sectionRef = useRef<HTMLElement>(null);
  const [selectedIndex, setSelectedIndex] = useState(() =>
    Math.floor(Math.random() * FEATURED_AIRCRAFT.length)
  );
  const [progress, setProgress] = useState(0);
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const [reducedMotion, setReducedMotion] = useState(false);

  const active = FEATURED_AIRCRAFT[selectedIndex] || FEATURED_AIRCRAFT[0];

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      setProgress(0);
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const raw = -rect.top / scrollable;
      const clamped = Math.max(0, Math.min(1, raw));
      setProgress(clamped);
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [reducedMotion]);

  const shufflePlane = () => {
    if (FEATURED_AIRCRAFT.length <= 1) return;
    setSelectedIndex((prev) => {
      let next = prev;
      while (next === prev) {
        next = Math.floor(Math.random() * FEATURED_AIRCRAFT.length);
      }
      return next;
    });
  };

  const parts = useMemo(
    () => [
      {
        id: 'aircraft',
        icon: Plane,
        label: lang === 'th' ? 'เครื่องบิน RC' : 'RC Aircraft',
        detail: lang === 'th' ? 'กว่า 220 รุ่น · Phoenix / Seagull / VQ' : '220+ models in catalog',
        pos: 'tl',
      },
      {
        id: 'motor',
        icon: Gauge,
        label: lang === 'th' ? 'มอเตอร์ & ESC' : 'Motors & ESC',
        detail: lang === 'th' ? 'จับคู่กำลังไฟเหมาะกับขนาดลำ' : 'Matched power systems',
        pos: 'tr',
      },
      {
        id: 'servo',
        icon: Cpu,
        label: lang === 'th' ? 'เซอร์โว' : 'Servos',
        detail: lang === 'th' ? 'เฟืองเหล็ก · ดิจิทัล · แรงบิดสูง' : 'Metal-gear & digital torque',
        pos: 'bl',
      },
      {
        id: 'accessories',
        icon: Wrench,
        label: lang === 'th' ? 'อะไหล่ & คาร์บอน' : 'Parts & Carbon',
        detail: lang === 'th' ? 'คาร์บอนไฟเบอร์ · ล้อ · สายไฟครบชุด' : 'Rods, wheels, plugs & tools',
        pos: 'br',
      },
    ],
    [lang]
  );

  // Smooth phase curves across scroll 0 -> 1
  const p = reducedMotion ? 0 : progress;
  const anatomyOpacity = reducedMotion ? 1 : Math.max(0, Math.min(1, (p - 0.16) / 0.24));
  const chapter = p < 0.34 ? 0 : p < 0.72 ? 1 : 2;
  const rotateY = reducedMotion ? 0 : (p - 0.5) * 18 + pointer.x * 10;
  const rotateX = reducedMotion ? 0 : (0.5 - p) * 10 - pointer.y * 8;
  const scale = reducedMotion ? 1 : 1 - Math.abs(p - 0.42) * 0.1 + 0.04;
  const liftY = reducedMotion ? 0 : (p - 0.2) * -28;

  const stageStyle = {
    '--sc-progress': p.toFixed(3),
    '--sc-rot-x': `${rotateX.toFixed(2)}deg`,
    '--sc-rot-y': `${rotateY.toFixed(2)}deg`,
    '--sc-scale': scale.toFixed(3),
    '--sc-lift': `${liftY.toFixed(1)}px`,
    '--sc-anatomy': anatomyOpacity.toFixed(3),
  } as CSSProperties;

  return (
    <section
      ref={sectionRef}
      className={'scrolly-home' + (reducedMotion ? ' is-reduced' : '')}
      style={stageStyle}
      aria-label={lang === 'th' ? 'แนะนำรุ่นเด่น MINI RC' : 'MINI RC Featured Showcase'}
    >
      <div
        className="scrolly-sticky"
        onPointerMove={(e) => {
          if (reducedMotion || e.pointerType !== 'mouse') return;
          const rect = e.currentTarget.getBoundingClientRect();
          const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
          const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
          setPointer({ x, y });
        }}
        onPointerLeave={() => setPointer({ x: 0, y: 0 })}
      >
        <div className="scrolly-backdrop" aria-hidden="true">
          <div className="scrolly-glow" />
          <div className="scrolly-grid-floor" />
          <div className="scrolly-watermark">MINI RC</div>
        </div>

        <div className="scrolly-inner">
          <div className="scrolly-header">
            <div className="scrolly-badge">
              <Sparkles size={13} aria-hidden="true" />
              <span>
                {chapter === 0
                  ? lang === 'th'
                    ? 'รุ่นเด่นประจำหน้าแรก (สุ่มจากสินค้าจริง)'
                    : 'Random Real Catalog Showcase'
                  : chapter === 1
                    ? lang === 'th'
                      ? 'ครบทุกชิ้นส่วนในร้านเดียว'
                      : 'Complete Airframe Ecosystem'
                    : lang === 'th'
                      ? 'พร้อมบิน • เลือกชมรุ่นอื่นได้ทันที'
                      : 'Ready to Fly • Explore 6 Featured Models'}
              </span>
            </div>
            <div className="scrolly-progress-track" aria-hidden="true">
              <span style={{ transform: `scaleX(${Math.max(0.08, p)})` }} />
            </div>
          </div>

          <div className="scrolly-stage">
            <div className="scrolly-copy">
              <div className="scrolly-kicker">
                {active.brand} · {active.sku} · <span>{active.tag[lang]}</span>
              </div>
              <h1>{active.name}</h1>
              <p className="scrolly-desc">{active.highlight[lang]}</p>
              <div className="scrolly-price-row">
                <strong className="scrolly-price">{formatPrice(active.price)}</strong>
                <button
                  type="button"
                  className="scrolly-detail-btn"
                  onClick={() => onOpenSku(active.sku)}
                >
                  <span>{lang === 'th' ? 'ดูรายละเอียดรุ่นนี้' : 'Inspect model'}</span>
                  <ArrowRight size={15} />
                </button>
              </div>
              <div className="scrolly-ctas">
                <button type="button" className="primary scrolly-btn-main hero-btn-primary" onClick={onBrowseCatalog}>
                  <span>{lang === 'th' ? 'ดูสินค้าทั้งหมด' : 'Browse catalogue'}</span>
                  <ArrowRight size={16} />
                </button>
                <a
                  className="scrolly-btn-line"
                  href={shopLineUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle size={16} />
                  <span>LINE {shopLineId}</span>
                </a>
                <a
                  className="scrolly-btn-fb"
                  href={shopFacebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={'Facebook ' + shopFacebookName}
                >
                  {facebookIcon}
                  <span>Facebook</span>
                </a>
              </div>
            </div>

            <div className="scrolly-visual">
              <div className="scrolly-plane-frame">
                <button
                  type="button"
                  className="scrolly-plane-card"
                  onClick={() => onOpenSku(active.sku)}
                  aria-label={
                    lang === 'th'
                      ? `เปิดรายละเอียด ${active.brand} ${active.name}`
                      : `Open ${active.brand} ${active.name}`
                  }
                >
                  <img
                    key={active.sku}
                    src={active.image}
                    alt={`${active.brand} ${active.name}`}
                    decoding="async"
                    fetchPriority="high"
                  />
                  <div className="scrolly-plane-sheen" aria-hidden="true" />
                  <span className="scrolly-plane-tag">
                    <Layers size={13} aria-hidden="true" />
                    <span>{active.sku}</span>
                  </span>
                </button>

                <div className="scrolly-callouts" aria-label={lang === 'th' ? 'หมวดหมู่ที่เกี่ยวข้อง' : 'Related categories'}>
                  {parts.map((part) => {
                    const Icon = part.icon;
                    return (
                      <button
                        key={part.id}
                        type="button"
                        className={`scrolly-callout pos-${part.pos}`}
                        onClick={() => onChooseCategory(part.id)}
                      >
                        <Icon size={16} aria-hidden="true" />
                        <span>
                          <strong>{part.label}</strong>
                          <small>{part.detail}</small>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="scrolly-bottom">
            <div className="scrolly-switcher" role="group" aria-label={lang === 'th' ? 'สลับรุ่นเครื่องบินเด่น' : 'Switch featured aircraft'}>
              <button
                type="button"
                className="scrolly-shuffle"
                onClick={shufflePlane}
                title={lang === 'th' ? 'สุ่มรุ่นใหม่' : 'Shuffle model'}
                aria-label={lang === 'th' ? 'สุ่มรุ่นใหม่' : 'Shuffle model'}
              >
                <Shuffle size={15} />
                <span>{lang === 'th' ? 'สุ่มใหม่' : 'Shuffle'}</span>
              </button>
              <div className="scrolly-thumbs">
                {FEATURED_AIRCRAFT.map((item, idx) => (
                  <button
                    key={item.sku}
                    type="button"
                    className={'scrolly-thumb' + (idx === selectedIndex ? ' is-active' : '')}
                    onClick={() => setSelectedIndex(idx)}
                    aria-pressed={idx === selectedIndex}
                    title={`${item.brand} ${item.name} (${formatPrice(item.price)})`}
                  >
                    <img src={item.thumb} alt={item.name} loading="lazy" decoding="async" />
                    <span>{item.sku}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="scrolly-meta">
              <span className="scrolly-hours">
                <Clock size={13} aria-hidden="true" />
                <span>{hoursSummary}</span>
              </span>
              {!reducedMotion && (
                <span className="scrolly-scroll-hint" aria-hidden="true">
                  <span>{lang === 'th' ? 'เลื่อนลงเพื่อดูมุมมองและประกาศร้าน' : 'Scroll to explore'}</span>
                  <ChevronDown size={14} />
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
