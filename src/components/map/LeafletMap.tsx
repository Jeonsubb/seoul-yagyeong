'use client';

// Leaflet + OpenStreetMap 지도. API 키 없이 동작한다.
// 지도는 키보드로 이동(방향키)·확대(+/-)할 수 있고, 마커는 Tab으로 초점을 받아 Enter로 열린다.
// 지도를 쓰기 어려운 사용자를 위해 같은 내용을 항상 목록으로도 제공한다(각 화면의 지도/목록 전환).

import 'leaflet/dist/leaflet.css';
import type * as Leaflet from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import { paminiSvg } from '@/components/pamini/svg';
import { useT } from '@/lib/i18n/LocaleProvider';

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  title: string;
  lines?: string[];
  href?: string;
  linkLabel?: string;
  /** recommend: "오늘 밤 추천" 핀(신난 야치), event: 일반 핀, place: 자리 */
  pin: 'recommend' | 'event' | 'place';
}

export interface MapCircle {
  id: string;
  lat: number;
  lng: number;
  radiusM: number;
  color: string;
  title: string;
  lines?: string[];
  href?: string;
  linkLabel?: string;
}

interface Props {
  ariaLabel: string;
  markers?: MapMarker[];
  circles?: MapCircle[];
  /** 순서대로 잇는 선(밤 도장판의 지나온 길) */
  path?: [number, number][];
  center?: [number, number];
  zoom?: number;
  height?: number;
  /** 표시 대상에 맞춰 화면 범위를 자동으로 잡는다 */
  fit?: boolean;
  /** "내 위치" 버튼 */
  showLocate?: boolean;
  /** 위치 선택 모드: 지도를 누르면 좌표를 알려 준다 */
  picked?: { lat: number; lng: number } | null;
  onPick?: (lat: number, lng: number) => void;
}

const SEOUL_CENTER: [number, number] = [37.5512, 126.9882];
const SEOUL_BOUNDS: [[number, number], [number, number]] = [
  [37.38, 126.7],
  [37.75, 127.25],
];

function popupNode(title: string, lines: string[] | undefined, href?: string, linkLabel?: string): HTMLElement {
  // 사용자 입력(거점 이름 등)이 들어가므로 innerHTML 대신 textContent로만 채운다.
  const root = document.createElement('div');
  const h = document.createElement('strong');
  h.textContent = title;
  h.style.display = 'block';
  h.style.fontSize = '14px';
  root.appendChild(h);
  for (const line of lines ?? []) {
    const p = document.createElement('div');
    p.textContent = line;
    root.appendChild(p);
  }
  if (href) {
    const a = document.createElement('a');
    a.href = href;
    a.textContent = linkLabel ?? '자세히 보기';
    a.style.display = 'inline-block';
    a.style.marginTop = '6px';
    root.appendChild(a);
  }
  return root;
}

const NO_PATH: [number, number][] = [];

export function LeafletMap({ ariaLabel, markers = [], circles = [], path = NO_PATH, center, zoom = 12, height = 360, fit = true, showLocate = false, picked, onPick }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const L = useRef<typeof Leaflet | null>(null);
  const layers = useRef<{ markers?: Leaflet.LayerGroup; circles?: Leaflet.LayerGroup; path?: Leaflet.Polyline; pick?: Leaflet.Marker; me?: Leaflet.Marker }>({});
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;
  const [ready, setReady] = useState(false);
  const [locMsg, setLocMsg] = useState('');
  const t = useT();
  // 지도는 한 번만 만들고 마커는 값이 바뀔 때만 다시 그린다. 그 안에서 쓰는 문구는 최신 번역 함수를 참조로 읽는다.
  const tRef = useRef(t);
  tRef.current = t;

  // 지도 생성 (한 번)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const leaflet = (await import('leaflet')).default;
      if (cancelled || !el.current || mapRef.current) return;
      L.current = leaflet;
      const map = leaflet.map(el.current, {
        center: center ?? SEOUL_CENTER,
        zoom,
        minZoom: 10,
        maxZoom: 18,
        maxBounds: SEOUL_BOUNDS,
        maxBoundsViscosity: 0.8,
        preferCanvas: true,
        zoomControl: true,
        attributionControl: true,
      });
      leaflet
        .tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> ' + tRef.current('map.contributors'),
          maxZoom: 19,
        })
        .addTo(map);
      map.attributionControl.setPrefix(false);
      layers.current.circles = leaflet.layerGroup().addTo(map);
      layers.current.markers = leaflet.layerGroup().addTo(map);
      map.on('click', (e: Leaflet.LeafletMouseEvent) => onPickRef.current?.(e.latlng.lat, e.latlng.lng));
      mapRef.current = map;
      setReady(true);
    })();
    return () => {
      cancelled = true;
      // 이동 애니메이션 도중에 화면을 떠나도 오류가 나지 않게 먼저 멈춘다
      mapRef.current?.stop();
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 원(상권 점수) 갱신
  useEffect(() => {
    const leaflet = L.current;
    const group = layers.current.circles;
    if (!ready || !leaflet || !group) return;
    group.clearLayers();
    for (const c of circles) {
      leaflet
        .circle([c.lat, c.lng], { radius: c.radiusM, color: c.color, weight: 1, opacity: 0.9, fillColor: c.color, fillOpacity: 0.5 })
        .bindPopup(() => popupNode(c.title, c.lines, c.href, c.linkLabel))
        .addTo(group);
    }
  }, [ready, circles]);

  // 지나온 길 갱신
  useEffect(() => {
    const leaflet = L.current;
    const map = mapRef.current;
    if (!ready || !leaflet || !map) return;
    layers.current.path?.remove();
    layers.current.path = undefined;
    if (path.length >= 2) {
      layers.current.path = leaflet.polyline(path, { color: '#1e2157', weight: 3, opacity: 0.75, dashArray: '2 8', lineCap: 'round', interactive: false }).addTo(map);
    }
  }, [ready, path]);

  // 마커 갱신
  useEffect(() => {
    const leaflet = L.current;
    const group = layers.current.markers;
    if (!ready || !leaflet || !group) return;
    group.clearLayers();
    for (const m of markers) {
      const size = m.pin === 'recommend' ? 52 : 38;
      const icon = leaflet.divIcon({
        className: 'pamini-pin',
        html: paminiSvg({ expression: m.pin === 'recommend' ? 'excited' : m.pin === 'place' ? 'guide' : 'default', glow: m.pin === 'recommend' ? 3 : 1 }),
        iconSize: [size, size],
        iconAnchor: [size / 2, size - 4],
        popupAnchor: [0, -size + 8],
      });
      leaflet
        .marker([m.lat, m.lng], { icon, title: m.title, alt: m.pin === 'recommend' ? tRef.current('map.recommendAlt', { title: m.title }) : m.title, keyboard: true, zIndexOffset: m.pin === 'recommend' ? 500 : 0 })
        .bindPopup(() => popupNode(m.pin === 'recommend' ? `⭐ ${m.title}` : m.title, m.lines, m.href, m.linkLabel))
        .addTo(group);
    }
  }, [ready, markers]);

  // 화면 범위 맞추기
  useEffect(() => {
    const leaflet = L.current;
    const map = mapRef.current;
    if (!ready || !leaflet || !map || !fit) return;
    const pts: [number, number][] = [...markers.map((m) => [m.lat, m.lng] as [number, number]), ...circles.map((c) => [c.lat, c.lng] as [number, number])];
    if (pts.length === 0) return;
    if (pts.length === 1) map.setView(pts[0], 15, { animate: false });
    else map.fitBounds(leaflet.latLngBounds(pts), { padding: [36, 36], maxZoom: 15, animate: false });
  }, [ready, fit, markers, circles]);

  // 위치 선택 핀
  useEffect(() => {
    const leaflet = L.current;
    const map = mapRef.current;
    if (!ready || !leaflet || !map) return;
    layers.current.pick?.remove();
    layers.current.pick = undefined;
    if (picked) {
      const icon = leaflet.divIcon({ className: 'pamini-pin', html: paminiSvg({ expression: 'guide' }), iconSize: [46, 46], iconAnchor: [23, 42] });
      layers.current.pick = leaflet.marker([picked.lat, picked.lng], { icon, alt: tRef.current('map.pick'), keyboard: false }).addTo(map);
    }
  }, [ready, picked]);

  const locate = () => {
    const leaflet = L.current;
    const map = mapRef.current;
    if (!leaflet || !map) return;
    if (!('geolocation' in navigator)) {
      setLocMsg(t('map.unsupported'));
      return;
    }
    setLocMsg(t('map.locating'));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        layers.current.me?.remove();
        const icon = leaflet.divIcon({ className: 'pamini-pin pamini-pin--me', html: paminiSvg({ expression: 'guide', glow: 2 }), iconSize: [40, 40], iconAnchor: [20, 36] });
        layers.current.me = leaflet.marker([latitude, longitude], { icon, alt: t('map.me'), title: t('map.me'), zIndexOffset: 1000 }).addTo(map);
        layers.current.me.bindPopup(() => popupNode(t('map.meHere'), [t('map.mePrivacy')]));
        map.setView([latitude, longitude], 15);
        setLocMsg(t('map.located'));
      },
      () => setLocMsg(t('map.denied')),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  };

  return (
    <div className="map-frame">
      <div ref={el} style={{ height }} role="application" aria-label={ariaLabel} />
      {!ready ? <div className="absolute inset-0 grid place-items-center text-sm text-ink-600">{t('map.loading')}</div> : null}
      {showLocate ? (
        <div className="pointer-events-none absolute bottom-3 left-3 z-[500] flex max-w-[80%] flex-col items-start gap-1.5">
          <button type="button" onClick={locate} className="btn btn-sm glass-chrome pointer-events-auto text-ink-900 shadow-card">
            {t('map.me')}
          </button>
          <span role="status" aria-live="polite" className={locMsg ? 'glass-chrome rounded-md px-2.5 py-1 text-xs text-ink-800' : 'sr-only'}>
            {locMsg}
          </span>
        </div>
      ) : null}
    </div>
  );
}
