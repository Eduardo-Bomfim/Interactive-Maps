import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { MapPin, X } from 'lucide-react';
import type { GameDefinition, IslandId, MarkerDefinition } from '@/core/types/game';
import { gta3MapToWorld } from '@/games/gta3-de/coordinates';
import { TRANSLATIONS } from '@/i18n/translations';
import {
  type CustomPin,
  selectActiveProfile,
  useMapStore,
} from '@/store/useMapStore';
import { CUSTOM_PIN_COLORS, getDistrictLabelHtml, getMarkerPinHtml } from './marker-icons';
import type { OptimizedRoute } from './route-optimizer';

export interface MapCanvasController {
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
  focusIsland: (island: IslandId) => void;
  focusMarker: (markerId: string) => void;
  focusCoords: (lat: number, lng: number, zoom?: number) => void;
}

interface LeafletMapCanvasProps {
  game: GameDefinition;
  filteredMarkers: readonly MarkerDefinition[];
  optimizedRoute: OptimizedRoute | null;
  onCursorMove: (coords: { x: number; y: number } | null) => void;
  onOpenGarage: (garageId: string) => void;
  onOpenLightbox: (marker: MarkerDefinition) => void;
  onNotify: (message: string, tone?: 'amber' | 'emerald' | 'crimson') => void;
  onReady?: (controller: MapCanvasController) => void;
}

interface PendingPinDraft {
  lat: number;
  lng: number;
  worldX: number;
  worldY: number;
  screenX: number;
  screenY: number;
}

function buildMarkerPopupElement(params: {
  marker: MarkerDefinition;
  categoryLabel: string;
  categoryColor: string;
  islandLabel: string;
  isCollected: boolean;
  locale: 'pt-BR' | 'en';
  onToggleCollected: () => void;
  onCopyLink: () => void;
  onOpenGarage?: () => void;
  onOpenLightbox?: () => void;
}): HTMLElement {
  const { marker, categoryLabel, categoryColor, islandLabel, isCollected, locale } = params;
  const t = TRANSLATIONS[locale];

  const root = document.createElement('div');
  root.className = 'p-4 text-[#F1F5F9]';

  // Inline collectible screenshot preview (local or official GTA Wiki CC-BY-SA thumburl)
  if (marker.imageUrl && params.onOpenLightbox) {
    const imgWrap = document.createElement('button');
    imgWrap.type = 'button';
    imgWrap.className =
      'group relative mb-3 block aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-[#0B0E14] text-left transition-all hover:border-[#F5A623]/60';
    imgWrap.setAttribute(
      'aria-label',
      locale === 'pt-BR' ? 'Ampliar print da localização' : 'Expand location screenshot'
    );

    const img = document.createElement('img');
    img.src = marker.imageUrl;
    img.alt = locale === 'pt-BR' ? marker.title.ptBR : marker.title.en;
    img.referrerPolicy = 'no-referrer';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.className = 'h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]';
    let retriedFull = false;
    img.addEventListener('error', () => {
      if (!retriedFull && img.src.includes('/scale-to-width-down/')) {
        retriedFull = true;
        img.src = img.src.replace(/\/scale-to-width-down\/\d+/, '');
        return;
      }
      imgWrap.remove();
    });

    const badge = document.createElement('span');
    badge.className =
      'pointer-events-none absolute right-2 bottom-2 rounded-full border border-white/20 bg-[#0B0E14]/80 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-md';
    badge.textContent = locale === 'pt-BR' ? '⤢ Ampliar' : '⤢ Expand';

    const credit = document.createElement('span');
    credit.className =
      'pointer-events-none absolute bottom-2 left-2 rounded-full bg-[#0B0E14]/75 px-2 py-0.5 text-[9px] font-medium text-[#CBD5E1] opacity-0 transition-opacity group-hover:opacity-100';
    credit.textContent = 'GTA Wiki · CC-BY-SA';

    imgWrap.append(img, credit, badge);
    imgWrap.addEventListener('click', (event) => {
      event.stopPropagation();
      params.onOpenLightbox?.();
    });
    root.appendChild(imgWrap);
  }

  // Badges row
  const badges = document.createElement('div');
  badges.className = 'flex flex-wrap items-center gap-1.5 pr-6';

  const catBadge = document.createElement('span');
  catBadge.className =
    'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide';
  catBadge.style.backgroundColor = `${categoryColor}22`;
  catBadge.style.color = categoryColor;
  catBadge.style.border = `1px solid ${categoryColor}55`;
  catBadge.textContent = categoryLabel;
  badges.appendChild(catBadge);

  const islBadge = document.createElement('span');
  islBadge.className =
    'inline-flex items-center rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-[#CBD5E1]';
  islBadge.textContent = islandLabel;
  badges.appendChild(islBadge);

  if (marker.category === 'rampage') {
    const spawnBadge = document.createElement('span');
    spawnBadge.className = marker.isAltSpawn
      ? 'inline-flex items-center rounded-full border border-dashed border-[#FCA5A5]/60 bg-[#EF4444]/15 px-2 py-0.5 text-[10px] font-medium text-[#FCA5A5]'
      : 'inline-flex items-center rounded-full border border-[#EF4444]/40 bg-[#EF4444]/15 px-2 py-0.5 text-[10px] font-medium text-[#FCA5A5]';
    spawnBadge.textContent = marker.isAltSpawn ? t.map.altSpawnBadge : t.map.primarySpawnBadge;
    badges.appendChild(spawnBadge);
  }
  root.appendChild(badges);

  // Title
  const title = document.createElement('h3');
  title.className = 'font-display mt-2.5 text-[15px] font-bold leading-snug text-white';
  title.textContent = locale === 'pt-BR' ? marker.title.ptBR : marker.title.en;
  root.appendChild(title);

  // Description
  const desc = document.createElement('p');
  desc.className = 'mt-1 text-xs leading-relaxed text-[#94A3B8]';
  desc.textContent = locale === 'pt-BR' ? marker.description.ptBR : marker.description.en;
  root.appendChild(desc);

  // Enriched GTA Wiki landmark/direction hint
  if (marker.locationHint) {
    const hint = document.createElement('div');
    hint.className =
      'mt-2 rounded-lg border border-[#38BDF8]/25 bg-[#38BDF8]/10 px-2.5 py-1.5 text-[11px] leading-snug text-[#BAE6FD]';
    hint.textContent = marker.locationHint;
    root.appendChild(hint);
  }

  // Linked rampage note
  if (marker.category === 'rampage' && marker.pairId) {
    const note = document.createElement('p');
    note.className = 'mt-1.5 text-[11px] text-[#CBD5E1]/80';
    note.textContent = t.map.linkedPairNote;
    root.appendChild(note);
  }

  // Coordinates readout
  const coords = document.createElement('div');
  coords.className =
    'font-mono-num mt-2.5 flex items-center justify-between rounded-lg border border-white/10 bg-[#0B0E14]/70 px-2.5 py-1.5 text-[11px]';
  const coordLabel = document.createElement('span');
  coordLabel.className = 'text-[#64748B]';
  coordLabel.textContent = t.map.coordinatesLabel;
  const coordValue = document.createElement('span');
  coordValue.className = 'text-[#E2E8F0]';
  coordValue.textContent = `${marker.worldX.toFixed(1)}, ${marker.worldY.toFixed(1)}`;
  coords.append(coordLabel, coordValue);
  root.appendChild(coords);

  // Missable / hostile warning
  if (marker.missableWarning) {
    const warn = document.createElement('div');
    warn.className =
      'mt-2.5 rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/12 px-2.5 py-2 text-[11px] leading-snug text-[#FCA5A5]';
    const warnTitle = document.createElement('div');
    warnTitle.className = 'font-semibold text-[#FECACA]';
    warnTitle.textContent = t.map.missableLabel;
    const warnText = document.createElement('div');
    warnText.className = 'mt-0.5';
    warnText.textContent =
      locale === 'pt-BR' ? marker.missableWarning.ptBR : marker.missableWarning.en;
    warn.append(warnTitle, warnText);
    root.appendChild(warn);
  }

  // Actions
  const actions = document.createElement('div');
  actions.className = 'mt-3 flex flex-col gap-1.5';

  if (marker.trackable) {
    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = isCollected
      ? 'w-full rounded-xl border border-white/15 bg-[#1B2230] px-3 py-2 text-xs font-semibold text-[#E2E8F0] transition-colors hover:border-white/30'
      : 'w-full rounded-xl bg-[#10B981] px-3 py-2 text-xs font-semibold text-[#052E16] transition-transform hover:brightness-105 active:scale-[0.98]';
    toggleBtn.textContent = isCollected ? t.map.unmarkCollected : t.map.markCollected;
    toggleBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      params.onToggleCollected();
    });
    actions.appendChild(toggleBtn);
  }

  if (params.onOpenGarage) {
    const garageBtn = document.createElement('button');
    garageBtn.type = 'button';
    garageBtn.className =
      'w-full rounded-xl bg-[#F5A623] px-3 py-2 text-xs font-semibold text-[#0B0E14] transition-transform hover:brightness-105 active:scale-[0.98]';
    garageBtn.textContent = t.map.openGarageChecklist;
    garageBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      params.onOpenGarage?.();
    });
    actions.appendChild(garageBtn);
  }

  if (marker.wikiUrl) {
    const wikiLink = document.createElement('a');
    wikiLink.href = marker.wikiUrl;
    wikiLink.target = '_blank';
    wikiLink.rel = 'noreferrer';
    wikiLink.className =
      'w-full rounded-xl border border-[#F5A623]/40 bg-[#F5A623]/12 px-3 py-1.5 text-center text-[11px] font-semibold text-[#FBBF24] transition-colors hover:bg-[#F5A623]/22';
    wikiLink.textContent =
      locale === 'pt-BR'
        ? 'Ver print de localização (GTA Wiki ↗)'
        : 'View location screenshot (GTA Wiki ↗)';
    wikiLink.addEventListener('click', (event) => {
      event.stopPropagation();
    });
    actions.appendChild(wikiLink);
  }

  const linkBtn = document.createElement('button');
  linkBtn.type = 'button';
  linkBtn.className =
    'w-full rounded-xl border border-white/10 bg-[#0B0E14]/60 px-3 py-1.5 text-[11px] font-medium text-[#CBD5E1] transition-colors hover:border-[#F5A623]/50 hover:text-[#FBBF24]';
  linkBtn.textContent = t.map.copyLink;
  linkBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    params.onCopyLink();
  });
  actions.appendChild(linkBtn);

  root.appendChild(actions);
  return root;
}

function buildCustomPinPopupElement(params: {
  pin: CustomPin;
  locale: 'pt-BR' | 'en';
  onDelete: () => void;
}): HTMLElement {
  const { pin, locale } = params;
  const t = TRANSLATIONS[locale];

  const root = document.createElement('div');
  root.className = 'p-4 text-[#F1F5F9]';

  const badge = document.createElement('span');
  badge.className =
    'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide';
  badge.style.backgroundColor = `${pin.color}22`;
  badge.style.color = pin.color;
  badge.style.border = `1px solid ${pin.color}55`;
  badge.textContent = t.map.customPinsTitle;
  root.appendChild(badge);

  const title = document.createElement('h3');
  title.className = 'font-display mt-2 text-[15px] font-bold text-white pr-5';
  title.textContent = pin.title;
  root.appendChild(title);

  if (pin.note) {
    const note = document.createElement('p');
    note.className = 'mt-1 whitespace-pre-wrap text-xs text-[#94A3B8]';
    note.textContent = pin.note;
    root.appendChild(note);
  }

  const coords = document.createElement('div');
  coords.className =
    'font-mono-num mt-2.5 flex items-center justify-between rounded-lg border border-white/10 bg-[#0B0E14]/70 px-2.5 py-1.5 text-[11px]';
  const label = document.createElement('span');
  label.className = 'text-[#64748B]';
  label.textContent = t.map.coordinatesLabel;
  const value = document.createElement('span');
  value.className = 'text-[#E2E8F0]';
  value.textContent = `${pin.worldX.toFixed(1)}, ${pin.worldY.toFixed(1)}`;
  coords.append(label, value);
  root.appendChild(coords);

  const delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.className =
    'mt-3 w-full rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/15 px-3 py-2 text-xs font-semibold text-[#FCA5A5] transition-colors hover:bg-[#EF4444]/25';
  delBtn.textContent = t.map.deletePin;
  delBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    params.onDelete();
  });
  root.appendChild(delBtn);

  return root;
}

export function LeafletMapCanvas({
  game,
  filteredMarkers,
  optimizedRoute,
  onCursorMove,
  onOpenGarage,
  onOpenLightbox,
  onNotify,
  onReady,
}: LeafletMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const customPinLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const markerHandlesRef = useRef<Map<string, L.Marker>>(new Map());
  const deepLinkHandledRef = useRef(false);

  const locale = useMapStore((s) => s.locale);
  const activeLayerId = useMapStore((s) => s.activeLayerId);
  const showCustomPins = useMapStore((s) => s.showCustomPins);
  const profile = useMapStore(selectActiveProfile);
  const toggleMarkerCollected = useMapStore((s) => s.toggleMarkerCollected);
  const addCustomPin = useMapStore((s) => s.addCustomPin);
  const deleteCustomPin = useMapStore((s) => s.deleteCustomPin);
  const t = TRANSLATIONS[locale];

  const [pinDraft, setPinDraft] = useState<PendingPinDraft | null>(null);
  const [pinTitle, setPinTitle] = useState('');
  const [pinNote, setPinNote] = useState('');
  const [pinColor, setPinColor] = useState<string>(CUSTOM_PIN_COLORS[0] ?? '#F5A623');

  const collectedIds = profile.collectedIds;
  const customPins = profile.customPins;

  // Keep latest callbacks in refs so Leaflet event listeners never go stale.
  const onCursorMoveRef = useRef(onCursorMove);
  onCursorMoveRef.current = onCursorMove;
  const onOpenLightboxRef = useRef(onOpenLightbox);
  onOpenLightboxRef.current = onOpenLightbox;

  // Initialize Leaflet map once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const bounds = L.latLngBounds(
      [game.bounds[0][0], game.bounds[0][1]],
      [game.bounds[1][0], game.bounds[1][1]]
    );
    const maxBounds = L.latLngBounds(
      [game.maxBounds[0][0], game.maxBounds[0][1]],
      [game.maxBounds[1][0], game.maxBounds[1][1]]
    );

    const map = L.map(container, {
      crs: L.CRS.Simple,
      preferCanvas: true,
      zoomControl: false,
      attributionControl: true,
      minZoom: 3,
      maxZoom: 7,
      maxBounds,
      maxBoundsViscosity: 0.75,
      center: [game.initialCenter[0], game.initialCenter[1]],
      zoom: game.initialZoom,
      zoomSnap: 1,
      wheelPxPerZoomLevel: 90,
    });

    map.attributionControl.setPrefix(false);
    map.attributionControl.addAttribution(
      'Tiles © <a href="https://github.com/jeanropke/GTA3Map" target="_blank" rel="noreferrer">jeanropke/GTA3Map</a>'
    );

    const markerLayer = L.layerGroup().addTo(map);
    const customPinLayer = L.layerGroup().addTo(map);
    const routeLayer = L.layerGroup().addTo(map);

    mapRef.current = map;
    markerLayerRef.current = markerLayer;
    customPinLayerRef.current = customPinLayer;
    routeLayerRef.current = routeLayer;

    map.on('mousemove', (event: L.LeafletMouseEvent) => {
      const world = gta3MapToWorld(event.latlng.lat, event.latlng.lng);
      onCursorMoveRef.current(world);
    });
    map.on('mouseout', () => onCursorMoveRef.current(null));

    map.on('contextmenu', (event: L.LeafletMouseEvent) => {
      const world = gta3MapToWorld(event.latlng.lat, event.latlng.lng);
      const rect = container.getBoundingClientRect();
      const clampedX = Math.min(Math.max(16, event.containerPoint.x), Math.max(16, rect.width - 290));
      const clampedY = Math.min(Math.max(76, event.containerPoint.y), Math.max(76, rect.height - 290));
      setPinTitle('');
      setPinNote('');
      setPinColor(CUSTOM_PIN_COLORS[0] ?? '#F5A623');
      setPinDraft({
        lat: event.latlng.lat,
        lng: event.latlng.lng,
        worldX: world.x,
        worldY: world.y,
        screenX: clampedX,
        screenY: clampedY,
      });
    });

    map.on('click', () => {
      setPinDraft(null);
    });

    const controller: MapCanvasController = {
      zoomIn: () => map.zoomIn(),
      zoomOut: () => map.zoomOut(),
      resetView: () => {
        map.fitBounds(bounds, { padding: [36, 36], animate: true });
      },
      focusIsland: (island) => {
        const region = game.regions.find((r) => r.id === island);
        if (region) {
          map.flyTo([region.center[0], region.center[1]], region.zoom, { duration: 0.7 });
        }
      },
      focusMarker: (markerId) => {
        const target = game.markers.find((m) => m.id === markerId);
        if (!target) return;
        map.flyTo([target.lat, target.lng], 6, { duration: 0.65 });
        window.setTimeout(() => {
          const handle = markerHandlesRef.current.get(markerId);
          handle?.openPopup();
        }, 720);
      },
      focusCoords: (lat, lng, zoom = 6) => {
        map.flyTo([lat, lng], zoom, { duration: 0.65 });
      },
    };
    onReady?.(controller);

    const handleResize = () => map.invalidateSize();
    window.addEventListener('resize', handleResize);

    const markerHandles = markerHandlesRef.current;

    return () => {
      window.removeEventListener('resize', handleResize);
      markerHandles.clear();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markerLayerRef.current = null;
      customPinLayerRef.current = null;
      routeLayerRef.current = null;
    };
    // Intentionally initialize map once per active game instance.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.id]);

  // Update tile layer whenever activeLayerId changes
  useEffect(() => {
    const map = mapRef.current;
    const container = containerRef.current;
    if (!map || !container) return;

    const layerConfig = game.layers.find((l) => l.id === activeLayerId) ?? game.layers[0];
    if (!layerConfig) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    container.style.backgroundColor = layerConfig.backgroundColor;
    const mapEl = map.getContainer();
    mapEl.style.backgroundColor = layerConfig.backgroundColor;

    const tileLayer = L.tileLayer(layerConfig.urlTemplate, {
      minZoom: layerConfig.minZoom,
      maxZoom: layerConfig.maxZoom,
      minNativeZoom: layerConfig.minZoom,
      maxNativeZoom: layerConfig.maxNativeZoom,
      keepBuffer: 4,
      noWrap: true,
      bounds: [
        [game.bounds[0][0], game.bounds[0][1]],
        [game.bounds[1][0], game.bounds[1][1]],
      ],
      errorTileUrl:
        'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
    }).addTo(map);
    tileLayer.bringToBack();
    tileLayerRef.current = tileLayer;
  }, [activeLayerId, game]);

  // Render filtered markers
  useEffect(() => {
    const layer = markerLayerRef.current;
    if (!layer) return;

    layer.clearLayers();
    markerHandlesRef.current.clear();

    const collectedSet = new Set(collectedIds);
    const categoryMap = new Map(game.categories.map((c) => [c.id, c]));

    for (const marker of filteredMarkers) {
      const cat = categoryMap.get(marker.category);
      const color = cat?.color ?? '#F5A623';
      const iconName = cat?.icon ?? 'pin';
      const isCollected = collectedSet.has(marker.id);

      const isDistrict = marker.category === 'districts';
      const icon = isDistrict
        ? L.divIcon({
            className: 'atlas-district-icon',
            html: getDistrictLabelHtml(locale === 'pt-BR' ? marker.title.ptBR : marker.title.en),
            iconSize: [0, 0],
            iconAnchor: [0, 0],
            popupAnchor: [0, -10],
          })
        : L.divIcon({
            className: 'atlas-marker-icon',
            html: getMarkerPinHtml({
              iconName,
              color,
              collected: isCollected,
              isAltSpawn: marker.isAltSpawn,
              hasWarning: Boolean(marker.missableWarning),
            }),
            iconSize: marker.isAltSpawn ? [26, 26] : [30, 30],
            iconAnchor: marker.isAltSpawn ? [13, 13] : [15, 15],
            popupAnchor: [0, -14],
          });

      const leafletMarker = L.marker([marker.lat, marker.lng], {
        icon,
        keyboard: true,
        title: locale === 'pt-BR' ? marker.title.ptBR : marker.title.en,
        zIndexOffset: isDistrict
          ? -200
          : isCollected
            ? -100
            : marker.category === 'garages'
              ? 200
              : 50,
      });

      const islandLabel =
        marker.island === 'staunton'
          ? t.islands.staunton
          : marker.island === 'shoreside'
            ? t.islands.shoreside
            : t.islands.portland;

      leafletMarker.bindPopup(
        () =>
          buildMarkerPopupElement({
            marker,
            categoryLabel: cat
              ? locale === 'pt-BR'
                ? cat.label.ptBR
                : cat.label.en
              : marker.category,
            categoryColor: color,
            islandLabel,
            isCollected: collectedSet.has(marker.id),
            locale,
            onToggleCollected: () => {
              toggleMarkerCollected(marker.id);
              leafletMarker.closePopup();
            },
            onCopyLink: () => {
              const url = new URL(window.location.href);
              url.pathname = '/map/gta3-de';
              url.searchParams.set('marker', marker.id);
              void navigator.clipboard?.writeText(url.toString());
              onNotify(t.toasts.linkCopied, 'emerald');
            },
            onOpenGarage: marker.garageId
              ? () => {
                  leafletMarker.closePopup();
                  onOpenGarage(marker.garageId as string);
                }
              : undefined,
            onOpenLightbox: marker.imageUrl
              ? () => {
                  leafletMarker.closePopup();
                  onOpenLightboxRef.current(marker);
                }
              : undefined,
          }),
        {
          closeButton: true,
          autoPanPaddingTopLeft: [window.innerWidth >= 1024 ? 344 : 20, 112],
          autoPanPaddingBottomRight: [48, 56],
        }
      );

      leafletMarker.addTo(layer);
      markerHandlesRef.current.set(marker.id, leafletMarker);
    }

    // Deep-link support (?marker=<id>) on first render
    if (!deepLinkHandledRef.current && mapRef.current) {
      const params = new URLSearchParams(window.location.search);
      const markerId = params.get('marker');
      if (markerId) {
        const handle = markerHandlesRef.current.get(markerId);
        const def = game.markers.find((m) => m.id === markerId);
        if (def) {
          deepLinkHandledRef.current = true;
          mapRef.current.flyTo([def.lat, def.lng], 6, { duration: 0.65 });
          if (handle) {
            window.setTimeout(() => handle.openPopup(), 720);
          }
        }
      } else {
        deepLinkHandledRef.current = true;
      }
    }
  }, [
    filteredMarkers,
    collectedIds,
    game.categories,
    game.markers,
    locale,
    onNotify,
    onOpenGarage,
    t.islands.portland,
    t.islands.shoreside,
    t.islands.staunton,
    t.toasts.linkCopied,
    toggleMarkerCollected,
  ]);

  // Render custom pins
  useEffect(() => {
    const layer = customPinLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!showCustomPins) return;

    for (const pin of customPins) {
      const icon = L.divIcon({
        className: 'atlas-marker-icon',
        html: getMarkerPinHtml({
          iconName: 'pin',
          color: pin.color,
        }),
        iconSize: [30, 30],
        iconAnchor: [15, 15],
        popupAnchor: [0, -14],
      });

      const leafletMarker = L.marker([pin.lat, pin.lng], {
        icon,
        title: pin.title,
        zIndexOffset: 250,
      });

      leafletMarker.bindPopup(() =>
        buildCustomPinPopupElement({
          pin,
          locale,
          onDelete: () => {
            deleteCustomPin(pin.id);
            leafletMarker.closePopup();
            onNotify(t.toasts.customPinDeleted, 'amber');
          },
        })
      );
      leafletMarker.addTo(layer);
    }
  }, [customPins, showCustomPins, locale, deleteCustomPin, onNotify, t.toasts.customPinDeleted]);

  // Render TSP route polyline + waypoint numbers
  useEffect(() => {
    const layer = routeLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    if (!optimizedRoute || optimizedRoute.waypoints.length < 2) return;

    const latLngs: L.LatLngExpression[] = optimizedRoute.waypoints.map((wp) => [
      wp.marker.lat,
      wp.marker.lng,
    ]);

    // Soft outer glow
    L.polyline(latLngs, {
      color: '#F5A623',
      weight: 6,
      opacity: 0.2,
      lineCap: 'round',
      lineJoin: 'round',
      interactive: false,
    }).addTo(layer);

    // Animated dashed sodium line
    L.polyline(latLngs, {
      color: '#F5A623',
      weight: 2.5,
      opacity: 0.92,
      dashArray: '8 6',
      className: 'atlas-route-line',
      interactive: false,
    }).addTo(layer);

    // Numbered waypoint badges
    for (const wp of optimizedRoute.waypoints) {
      const icon = L.divIcon({
        className: 'atlas-waypoint-icon',
        html: `<div class="atlas-waypoint-badge">${wp.order}</div>`,
        iconSize: [18, 18],
        iconAnchor: [-6, 18],
      });
      L.marker([wp.marker.lat, wp.marker.lng], {
        icon,
        interactive: false,
        zIndexOffset: 400,
      }).addTo(layer);
    }
  }, [optimizedRoute]);

  const handleSavePin = (event: React.FormEvent) => {
    event.preventDefault();
    if (!pinDraft) return;
    addCustomPin({
      title: pinTitle.trim() || t.map.customPinDefaultTitle,
      note: pinNote.trim(),
      color: pinColor,
      lat: pinDraft.lat,
      lng: pinDraft.lng,
      worldX: pinDraft.worldX,
      worldY: pinDraft.worldY,
    });
    setPinDraft(null);
    onNotify(t.toasts.customPinAdded, 'emerald');
  };

  return (
    <div className="relative z-0 isolate h-full w-full overflow-hidden">
      <div
        ref={containerRef}
        className="relative z-0 h-full w-full"
        role="application"
        aria-label={`${game.name} interactive map`}
      />

      {/* Right-click Custom Pin Popover */}
      {pinDraft ? (
        <form
          onSubmit={handleSavePin}
          style={{ left: `${pinDraft.screenX}px`, top: `${pinDraft.screenY}px` }}
          className="glass-panel atlas-modal-enter absolute z-40 w-[272px] rounded-2xl p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F5A623]">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.map.addCustomPinTitle}</span>
            </div>
            <button
              type="button"
              onClick={() => setPinDraft(null)}
              aria-label={t.map.cancel}
              className="rounded-full p-1 text-[#94A3B8] hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="font-mono-num mt-1 text-[10px] text-[#64748B]">
            X {pinDraft.worldX.toFixed(1)} · Y {pinDraft.worldY.toFixed(1)}
          </div>

          <label className="mt-3 block text-[11px] font-medium text-[#CBD5E1]">
            {t.map.pinTitleLabel}
            <input
              type="text"
              autoFocus
              value={pinTitle}
              onChange={(event) => setPinTitle(event.target.value)}
              placeholder={t.map.customPinDefaultTitle}
              className="mt-1 w-full rounded-xl border border-white/15 bg-[#0B0E14]/80 px-3 py-1.5 text-xs text-white placeholder:text-[#64748B] focus:border-[#F5A623] focus:outline-none"
            />
          </label>

          <label className="mt-2.5 block text-[11px] font-medium text-[#CBD5E1]">
            {t.map.pinNoteLabel}
            <textarea
              rows={2}
              value={pinNote}
              onChange={(event) => setPinNote(event.target.value)}
              className="mt-1 w-full resize-none rounded-xl border border-white/15 bg-[#0B0E14]/80 px-3 py-1.5 text-xs text-white placeholder:text-[#64748B] focus:border-[#F5A623] focus:outline-none"
            />
          </label>

          <div className="mt-2.5">
            <div className="text-[11px] font-medium text-[#CBD5E1]">{t.map.pinColorLabel}</div>
            <div className="mt-1.5 flex gap-2">
              {CUSTOM_PIN_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setPinColor(color)}
                  aria-label={`Color ${color}`}
                  aria-pressed={pinColor === color}
                  style={{ backgroundColor: color }}
                  className={`h-6 w-6 rounded-full transition-transform ${
                    pinColor === color
                      ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#131823]'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="mt-3.5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPinDraft(null)}
              className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-[#CBD5E1] hover:bg-white/5"
            >
              {t.map.cancel}
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#F5A623] px-3.5 py-1.5 text-xs font-semibold text-[#0B0E14] hover:brightness-105"
            >
              {t.map.savePin}
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
