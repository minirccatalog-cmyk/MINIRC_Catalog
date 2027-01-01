import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  Clock,
  MessageCircle,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { Lang } from './types';
import './viper-jet-hero.css';

/**
 * Single-line rollback switch:
 * Set to `false` to immediately restore the original hero banner in src/App.tsx.
 */
export const ENABLE_3D_HERO = true;

interface ModelViewerElement extends HTMLElement {
  cameraOrbit: string;
  cameraTarget: string;
  resetTurntableRotation?: () => void;
  jumpCameraToGoal?: () => void;
}

interface Props {
  lang: Lang;
  hoursSummary: string;
  shopLineId: string;
  shopLineUrl: string;
  shopFacebookName: string;
  shopFacebookUrl: string;
  facebookIcon: ReactNode;
  onBrowseCatalog: () => void;
  onOpenSku: (sku: string) => void;
}

const DEFAULT_ORBIT = '35deg 72deg 88%';

export function ViperJetHero({
  lang,
  hoursSummary,
  shopLineId,
  shopLineUrl,
  shopFacebookName,
  shopFacebookUrl,
  facebookIcon,
  onBrowseCatalog,
  onOpenSku,
}: Props) {
  const viewerRef = useRef<ModelViewerElement | null>(null);
  const stageRef = useRef<HTMLElement>(null);
  const [viewerReady, setViewerReady] = useState(false);
  const [modelLoaded, setModelLoaded] = useState(false);
  const [modelError, setModelError] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [userInteracted, setUserInteracted] = useState(false);

  // Lazy-load @google/model-viewer only when the Home 3D hero mounts.
  useEffect(() => {
    let active = true;
    import('@google/model-viewer')
      .then(() => {
        if (active) setViewerReady(true);
      })
      .catch(() => {
        if (active) setModelError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Wire model-viewer DOM events (load / error / user pointer interaction).
  useEffect(() => {
    const el = viewerRef.current;
    if (!viewerReady || !el) return;
    const onLoad = () => setModelLoaded(true);
    const onError = () => setModelError(true);
    const onInteract = () => setUserInteracted(true);
    el.addEventListener('load', onLoad);
    el.addEventListener('error', onError);
    el.addEventListener('pointerdown', onInteract, { passive: true });
    el.addEventListener('wheel', onInteract, { passive: true });
    return () => {
      el.removeEventListener('load', onLoad);
      el.removeEventListener('error', onError);
      el.removeEventListener('pointerdown', onInteract);
      el.removeEventListener('wheel', onInteract);
    };
  }, [viewerReady]);

  // Subtle scroll-linked 3D orbit until the visitor grabs and rotates the jet themselves.
  useEffect(() => {
    if (!modelLoaded || userInteracted) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        const el = viewerRef.current;
        const section = stageRef.current;
        if (!el || !section) return;
        const rect = section.getBoundingClientRect();
        const span = Math.max(1, rect.height);
        const progress = Math.max(0, Math.min(1, -rect.top / span));
        const theta = Math.round(35 + progress * 120);
        const phi = Math.round(72 - progress * 16);
        el.cameraOrbit = `${theta}deg ${phi}deg 88%`;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
    };
  }, [modelLoaded, userInteracted]);

  const resetCamera = () => {
    const el = viewerRef.current;
    if (!el) return;
    setUserInteracted(false);
    setAutoRotate(true);
    el.cameraOrbit = DEFAULT_ORBIT;
    el.cameraTarget = 'auto auto auto';
    el.jumpCameraToGoal?.();
  };

  const th = lang === 'th';

  return (
    <section
      ref={stageRef}
      className="vj-hero"
      aria-label={th ? 'โชว์เคส 3D PH218 VIPER JET 83 นิ้ว' : '3D Showcase PH218 VIPER JET 83"'}
    >
      <div className="vj-backdrop" aria-hidden="true">
        <div className="vj-glow" />
        <div className="vj-grid-floor" />
        <div className="vj-watermark">VIPER JET</div>
      </div>

      <div className="vj-inner">
        <div className="vj-copy">
          <div className="vj-badge">
            <Sparkles size={13} aria-hidden="true" />
            <span>{th ? 'โมเดล 3D สินค้าจริง · หมุนดูได้ 360°' : 'Interactive 3D Product View'}</span>
          </div>

          <div className="vj-kicker">Phoenix Model · PH218 · 83&quot; ARF V2</div>
          <h1>VIPER JET 83&quot;</h1>
          <p className="vj-desc">
            {th
              ? 'เครื่องบินเจ็ตสเกลไฟฟ้า/เทอร์ไบน์ 100N–140N มาพร้อมชุดล้อพับไฟฟ้าและเบรก ลายขาว–ส้ม–น้ำเงินคมชัด'
              : '83-inch scale sport jet for 100N–140N turbines with included electric retracts and brakes.'}
          </p>

          <div className="vj-price-row">
            <strong className="vj-price">฿39,000</strong>
            <button
              type="button"
              className="vj-detail-btn"
              onClick={() => onOpenSku('PH218')}
            >
              <span>{th ? 'ดูรายละเอียดรุ่นนี้' : 'View product details'}</span>
              <ArrowRight size={15} />
            </button>
          </div>

          <div className="vj-ctas">
            <button
              type="button"
              className="primary vj-btn-main hero-btn-primary"
              onClick={onBrowseCatalog}
            >
              <span>{th ? 'ดูสินค้าทั้งหมด' : 'Browse catalogue'}</span>
              <ArrowRight size={16} />
            </button>
            <a
              className="vj-btn-line"
              href={shopLineUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle size={16} />
              <span>LINE {shopLineId}</span>
            </a>
            <a
              className="vj-btn-fb"
              href={shopFacebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={'Facebook ' + shopFacebookName}
            >
              {facebookIcon}
              <span>Facebook</span>
            </a>
          </div>

          <p className="vj-hours">
            <Clock size={13} aria-hidden="true" />
            <span>
              {th ? 'เปิดทำการ: ' : 'Hours: '}
              {hoursSummary}
            </span>
          </p>
        </div>

        <div className="vj-stage">
          <div className="vj-viewer-shell">
            {viewerReady && !modelError ? (
              // @ts-expect-error custom element provided by @google/model-viewer
              <model-viewer
                ref={(node: ModelViewerElement | null) => {
                  viewerRef.current = node;
                }}
                src="/models/viper-jet-ref.glb"
                poster="/models/viper-jet-ref.png"
                alt="Phoenix Model PH218 Viper Jet 83 inch 3D Model"
                camera-controls=""
                interaction-prompt="none"
                touch-action="pan-y"
                auto-rotate={autoRotate ? '' : undefined}
                auto-rotate-delay="1200"
                rotation-per-second="18deg"
                camera-orbit={DEFAULT_ORBIT}
                shadow-intensity="0.85"
                shadow-softness="0.9"
                exposure="1.08"
                environment-image="neutral"
                tone-mapping="aces"
                loading="eager"
                className="vj-model-viewer"
              />
            ) : (
              <div className="vj-fallback">
                <img
                  src="/models/viper-jet-ref.png"
                  alt="Phoenix Model PH218 Viper Jet 83 inch"
                />
              </div>
            )}

            {!modelLoaded && !modelError && (
              <div className="vj-loading-pill" role="status">
                {th ? 'กำลังโหลดโมเดล 3D…' : 'Loading 3D model…'}
              </div>
            )}

            {modelLoaded && !modelError && (
              <div className="vj-controls">
                <button
                  type="button"
                  onClick={() => setAutoRotate((v) => !v)}
                  aria-label={autoRotate ? (th ? 'หยุดหมุน' : 'Pause rotation') : (th ? 'หมุนอัตโนมัติ' : 'Auto rotate')}
                  title={autoRotate ? (th ? 'หยุดหมุน' : 'Pause rotation') : (th ? 'หมุนอัตโนมัติ' : 'Auto rotate')}
                >
                  {autoRotate ? <Pause size={14} /> : <Play size={14} />}
                  <span>{autoRotate ? (th ? 'หยุดหมุน' : 'Pause') : (th ? 'หมุน' : 'Rotate')}</span>
                </button>
                <button
                  type="button"
                  onClick={resetCamera}
                  aria-label={th ? 'รีเซ็ตมุมกล้อง' : 'Reset view'}
                  title={th ? 'รีเซ็ตมุมกล้อง' : 'Reset view'}
                >
                  <RotateCcw size={14} />
                  <span>{th ? 'รีเซ็ต' : 'Reset'}</span>
                </button>
              </div>
            )}

            <div className="vj-hint" aria-hidden="true">
              {th ? 'ลากเพื่อหมุน 360° · ซูมได้' : 'Drag to rotate 360° · Pinch to zoom'}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
