<script lang="ts">
  import {
    Crosshair,
    LocateFixed,
    MapPin,
    Maximize2,
    Minimize2,
    Minus,
    Navigation,
    Plus,
    LoaderCircle,
  } from '@lucide/svelte';
  import type * as MapLibreGL from 'maplibre-gl';
  import 'maplibre-gl/dist/maplibre-gl.css';
  import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
  import type { Lang } from './types';
  import { straightDistanceKm, type ShopPoint } from './shopMapLocation';
  import { requestShopRoute, routeBounds, type ShopRoute } from './shopRoute';
  import './shop-map.css';

  const words = {
    th: {
      loading: 'กำลังโหลดแผนที่',
      unavailable: 'ไม่สามารถโหลดแผนที่ได้',
      fallback: 'ใช้แผนที่ Google Maps',
      zoomIn: 'ซูมเข้า',
      zoomOut: 'ซูมออก',
      shop: 'กลับไปที่ร้าน',
      me: 'ตำแหน่งของฉัน',
      locating: 'กำลังหาตำแหน่ง',
      locationError: 'ไม่สามารถเข้าถึงตำแหน่งของคุณได้',
      full: 'ขยายเต็มหน้าจอ',
      exit: 'ออกจากเต็มหน้าจอ',
      distance: 'ระยะทางเส้นตรง',
      driveDistance: 'ระยะทางขับรถ',
      driveTime: 'เวลาโดยประมาณ',
      routing: 'กำลังคำนวณเส้นทาง',
      routeError: 'ยังไม่สามารถคำนวณเส้นทางถนนได้',
      directions: 'นำทางด้วย Google Maps',
      close: 'ปิดข้อมูลร้าน',
      map: 'แผนที่ร้าน MINI RC',
    },
    en: {
      loading: 'Loading map',
      unavailable: 'Map unavailable',
      fallback: 'Use Google Maps',
      zoomIn: 'Zoom in',
      zoomOut: 'Zoom out',
      shop: 'Center on shop',
      me: 'My location',
      locating: 'Finding your location',
      locationError: 'Unable to get your location',
      full: 'Full screen',
      exit: 'Exit full screen',
      distance: 'Straight-line distance',
      driveDistance: 'Driving distance',
      driveTime: 'Estimated time',
      routing: 'Calculating route',
      routeError: 'Road route unavailable',
      directions: 'Directions in Google Maps',
      close: 'Close shop details',
      map: 'MINI RC shop map',
    },
  };

  let {
    lang,
    point,
    name,
    address,
    directionsUrl,
    theme,
    onFallback,
  }: {
    lang: Lang;
    point: ShopPoint;
    name: string;
    address: string;
    directionsUrl: string;
    theme: 'liquidglass' | 'obsidian' | 'nord' | 'sunset';
    onFallback: () => void;
  } = $props();

  const t = $derived(words[lang]);
  let container: HTMLDivElement | undefined = $state();
  let mapRef: MapLibreGL.Map | null = null;
  let meMarker: MapLibreGL.Marker | null = null;
  let ready = $state(false);
  let failed = $state(false);
  let expanded = $state(false);
  let me = $state<ShopPoint | null>(null);
  let locating = $state(false);
  let problem = $state(false);
  let route = $state<ShopRoute | null>(null);
  let routing = $state(false);
  let routeError = $state(false);
  let routeAbort: AbortController | null = null;
  let alive = true;

  const duration = () => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 400);
  const styleFor = (th: 'liquidglass' | 'obsidian' | 'nord' | 'sunset') =>
    th === 'obsidian' || th === 'sunset'
      ? 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json'
      : 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json';

  $effect(() => {
    alive = true;
    return () => {
      alive = false;
      routeAbort?.abort();
    };
  });

  $effect(() => {
    const el = container;
    if (!el || failed) return;
    let disposed = false;
    let observer: ResizeObserver | undefined;
    (async () => {
      try {
        const ml = await import('maplibre-gl');
        if (disposed || !alive) return;
        const setWorker = (ml as unknown as { setWorkerUrl?: (u: string) => void }).setWorkerUrl;
        if (setWorker) setWorker(workerUrl);
        const map = new ml.Map({
          container: el,
          style: styleFor(theme),
          center: point,
          zoom: 16,
          minZoom: 3,
          maxZoom: 20,
          cooperativeGestures: !expanded,
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
        });
        mapRef = map;

        const pin = document.createElement('button');
        pin.type = 'button';
        pin.className = 'shop-map-pin';
        pin.setAttribute('aria-label', name);
        pin.innerHTML = '<span>MINI <b>RC</b></span>';
        const popupEl = document.createElement('div');
        popupEl.innerHTML = `<strong></strong><p></p><a target="_blank" rel="noopener noreferrer"></a>`;
        popupEl.querySelector('strong')!.textContent = name;
        popupEl.querySelector('p')!.textContent = address;
        const link = popupEl.querySelector('a')!;
        link.href = directionsUrl;
        link.textContent = t.directions;
        const popup = new ml.Popup({ offset: 36, closeButton: true, maxWidth: '245px' }).setDOMContent(popupEl);
        new ml.Marker({ element: pin, anchor: 'bottom' }).setLngLat(point).setPopup(popup).addTo(map);

        map.on('load', () => {
          if (!disposed) ready = true;
        });
        map.on('error', () => {
          if (!disposed && !ready) failed = true;
        });
        observer = new ResizeObserver(() => map.resize());
        observer.observe(el);
      } catch {
        if (!disposed) failed = true;
      }
    })();

    return () => {
      disposed = true;
      observer?.disconnect();
      meMarker?.remove();
      meMarker = null;
      mapRef?.remove();
      mapRef = null;
    };
  });

  $effect(() => {
    if (ready) return;
    const timer = window.setTimeout(() => {
      if (!ready) failed = true;
    }, 18000);
    return () => clearTimeout(timer);
  });

  $effect(() => {
    if (!mapRef) return;
    if (expanded) mapRef.cooperativeGestures.disable();
    else mapRef.cooperativeGestures.enable();
  });

  $effect(() => {
    if (!expanded) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const key = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') expanded = false;
    };
    window.addEventListener('keydown', key);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', key);
    };
  });

  $effect(() => {
    const map = mapRef;
    if (!map || !ready || !route) return;
    const source = 'shop-driving-route';
    const outline = 'shop-route-outline';
    const line = 'shop-route-line';
    map.addSource(source, {
      type: 'geojson',
      data: { type: 'Feature', properties: {}, geometry: route.geometry },
    });
    map.addLayer({
      id: outline,
      type: 'line',
      source,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#fff', 'line-width': 9, 'line-opacity': 0.86 },
    });
    map.addLayer({
      id: line,
      type: 'line',
      source,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#e9651b', 'line-width': 5 },
    });
    return () => {
      try {
        if (map.getLayer(line)) map.removeLayer(line);
        if (map.getLayer(outline)) map.removeLayer(outline);
        if (map.getSource(source)) map.removeSource(source);
      } catch {}
    };
  });

  function locate() {
    const map = mapRef;
    if (!map || !navigator.geolocation) {
      problem = true;
      return;
    }
    routeAbort?.abort();
    route = null;
    routeError = false;
    routing = false;
    locating = true;
    problem = false;
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        if (!alive) return;
        const p: ShopPoint = [position.coords.longitude, position.coords.latitude];
        me = p;
        locating = false;
        const ml = await import('maplibre-gl');
        meMarker?.remove();
        const dot = document.createElement('span');
        dot.className = 'shop-map-me';
        dot.setAttribute('role', 'img');
        dot.setAttribute('aria-label', t.me);
        meMarker = new ml.Marker({ element: dot, anchor: 'center' }).setLngLat(p).addTo(map);
        const west = Math.min(point[0], p[0]);
        const east = Math.max(point[0], p[0]);
        const south = Math.min(point[1], p[1]);
        const north = Math.max(point[1], p[1]);
        map.fitBounds(
          [
            [west, south],
            [east, north],
          ],
          { padding: 48, maxZoom: 16, duration: duration() }
        );
        const controller = new AbortController();
        routeAbort = controller;
        routing = true;
        try {
          const result = await requestShopRoute(p, point, controller.signal);
          if (!alive || controller.signal.aborted) return;
          route = result;
          map.fitBounds(routeBounds(result, p, point), {
            padding: { top: 115, right: 65, bottom: 48, left: 48 },
            maxZoom: 16,
            duration: duration(),
          });
        } catch {
          if (alive && !controller.signal.aborted) routeError = true;
        } finally {
          if (alive && !controller.signal.aborted) routing = false;
        }
      },
      () => {
        if (alive) {
          locating = false;
          problem = true;
        }
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 30000 }
    );
  }
</script>

<section
  class={'shop-map-frame shop-mapcn' + (expanded ? ' is-full' : '')}
  aria-label={t.map}
  data-map-ready={ready}
  data-map-theme={theme}
>
  {#if failed}
    <div class="shop-map-failure" role="status">
      <MapPin size={28} />
      <strong>{t.unavailable}</strong>
      <button
        type="button"
        class="resource-action"
        onclick={() => {
          expanded = false;
          onFallback();
        }}
      >
        {t.fallback}
      </button>
    </div>
  {:else}
    <div bind:this={container} style="width:100%;height:100%"></div>
    {#if !ready}
      <div class="shop-map-loading" role="status">
        <LoaderCircle class="shop-map-spin" size={18} />
        {t.loading}
      </div>
    {/if}
    <div class="shop-map-toolbar" role="group" aria-label={t.map}>
      <div class="shop-map-control-group">
        <button
          type="button"
          aria-label={t.zoomIn}
          title={t.zoomIn}
          disabled={!ready}
          onclick={() => mapRef?.zoomTo((mapRef?.getZoom() || 15) + 1, { duration: duration() })}
        >
          <Plus size={19} />
        </button>
        <button
          type="button"
          aria-label={t.zoomOut}
          title={t.zoomOut}
          disabled={!ready}
          onclick={() => mapRef?.zoomTo((mapRef?.getZoom() || 15) - 1, { duration: duration() })}
        >
          <Minus size={19} />
        </button>
      </div>
      <div class="shop-map-control-group">
        <button
          type="button"
          aria-label={t.shop}
          title={t.shop}
          disabled={!ready}
          onclick={() =>
            mapRef?.easeTo({ center: point, zoom: 16, bearing: 0, pitch: 0, duration: duration() })}
        >
          <Crosshair size={19} />
        </button>
        <button
          type="button"
          aria-label={locating ? t.locating : t.me}
          title={t.me}
          disabled={!ready || locating || routing}
          onclick={locate}
        >
          {#if locating}
            <LoaderCircle size={19} class="shop-map-spin" />
          {:else}
            <LocateFixed size={19} />
          {/if}
        </button>
        <button
          type="button"
          aria-label={expanded ? t.exit : t.full}
          title={expanded ? t.exit : t.full}
          onclick={() => (expanded = !expanded)}
        >
          {#if expanded}<Minimize2 size={19} />{:else}<Maximize2 size={19} />{/if}
        </button>
      </div>
    </div>
    {#if me}
      <div
        class="shop-map-distance"
        data-route={route ? 'ready' : routing ? 'loading' : routeError ? 'failed' : 'idle'}
        role="status"
      >
        <span>{route ? t.driveDistance : t.distance}</span>
        <strong>
          {new Intl.NumberFormat(lang === 'th' ? 'th-TH' : 'en-US', {
            maximumFractionDigits: 1,
          }).format(route ? route.distanceM / 1000 : straightDistanceKm(me, point))} km
        </strong>
        {#if route}
          <span>{t.driveTime}</span>
          <strong class="shop-map-time">
            {Math.max(1, Math.round(route.durationS / 60))} {lang === 'th' ? 'นาที' : 'min'}
          </strong>
          <a class="shop-route-attribution" href="https://www.geoapify.com/" target="_blank" rel="noopener">
            © Geoapify
          </a>
        {/if}
        {#if routing}
          <span>{t.routing}</span>
        {/if}
        {#if routeError}
          <span>{t.routeError}</span>
          <a class="shop-route-attribution" href={directionsUrl} target="_blank" rel="noopener noreferrer">
            {t.directions}
          </a>
        {/if}
      </div>
    {/if}
    {#if problem}
      <div role="alert" class="shop-map-message">{t.locationError}</div>
    {/if}
  {/if}
</section>
