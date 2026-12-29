import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import type { GameDefinition, IslandId, MarkerDefinition } from '@/core/types/game';
import { TRANSLATIONS } from '@/i18n/translations';
import {
  type IslandFilter,
  selectActiveProfile,
  useMapStore,
} from '@/store/useMapStore';
import { useAuthStore } from '@/store/useAuthStore';
import { SaveTelemetryDrawer } from '../save-sync/SaveTelemetryDrawer';
import { SaveUploadModal } from '../save-sync/SaveUploadModal';
import { ImportExportModal } from './ImportExportModal';
import {
  LeafletMapCanvas,
  type MapCanvasController,
} from './LeafletMapCanvas';
import { MapHudBar } from './MapHudBar';
import { MapSidebar } from './MapSidebar';
import { computeOptimizedRoute } from './route-optimizer';
import { ScreenshotLightbox } from './ScreenshotLightbox';
import { ShortcutsModal } from './ShortcutsModal';

interface MapWorkspaceProps {
  game: GameDefinition;
  openUploadInitially?: boolean;
  onNavigateHub: () => void;
}

interface ToastState {
  id: number;
  message: string;
  tone: 'amber' | 'emerald' | 'crimson';
}

export function MapWorkspace({
  game,
  openUploadInitially = false,
  onNavigateHub,
}: MapWorkspaceProps) {
  const authModalOpen = useAuthStore((s) => s.authModalOpen);
  const securityModalOpen = useAuthStore((s) => s.securityModalOpen);
  const locale = useMapStore((s) => s.locale);
  const visibleCategories = useMapStore((s) => s.visibleCategories);
  const selectedIsland = useMapStore((s) => s.selectedIsland);
  const hideCollected = useMapStore((s) => s.hideCollected);
  const routeEnabled = useMapStore((s) => s.routeEnabled);
  const searchQuery = useMapStore((s) => s.searchQuery);
  const sidebarOpen = useMapStore((s) => s.sidebarOpen);
  const setSidebarOpen = useMapStore((s) => s.setSidebarOpen);
  const toggleSidebar = useMapStore((s) => s.toggleSidebar);
  const toggleHideCollected = useMapStore((s) => s.toggleHideCollected);
  const toggleRouteEnabled = useMapStore((s) => s.toggleRouteEnabled);
  const toggleMarkerCollected = useMapStore((s) => s.toggleMarkerCollected);
  const profile = useMapStore(selectActiveProfile);

  const t = TRANSLATIONS[locale];

  const [cursorCoords, setCursorCoords] = useState<{ x: number; y: number } | null>(null);
  const [uploadOpen, setUploadOpen] = useState(openUploadInitially);
  const [telemetryOpen, setTelemetryOpen] = useState(false);
  const [garagesOpen, setGaragesOpen] = useState(false);
  const [selectedGarageId, setSelectedGarageId] = useState<string | null>(null);
  const [lightboxMarker, setLightboxMarker] = useState<MarkerDefinition | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [windowDragActive, setWindowDragActive] = useState(false);
  const [droppedFile, setDroppedFile] = useState<File | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Start with the sidebar collapsed on compact mobile viewports so the map shines
  useEffect(() => {
    if (window.innerWidth < 1024 && sidebarOpen) {
      setSidebarOpen(false);
    }
    // Only run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const mapControllerRef = useRef<MapCanvasController | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const dragDepthRef = useRef(0);

  const notify = useCallback(
    (message: string, tone: 'amber' | 'emerald' | 'crimson' = 'amber') => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), message, tone });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3200);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const collectedSet = useMemo(
    () => new Set(profile.collectedIds),
    [profile.collectedIds]
  );

  const filteredMarkers = useMemo(() => {
    const visibleSet = new Set(visibleCategories);
    const query = searchQuery.trim().toLowerCase();

    return game.markers.filter((marker) => {
      if (!visibleSet.has(marker.category)) return false;
      if (selectedIsland !== 'all' && marker.island !== selectedIsland) return false;
      if (hideCollected && collectedSet.has(marker.id)) return false;
      if (query) {
        const title = (locale === 'pt-BR' ? marker.title.ptBR : marker.title.en).toLowerCase();
        const desc = (
          locale === 'pt-BR' ? marker.description.ptBR : marker.description.en
        ).toLowerCase();
        const matches =
          title.includes(query) ||
          desc.includes(query) ||
          marker.category.toLowerCase().includes(query) ||
          marker.id.toLowerCase().includes(query);
        if (!matches) return false;
      }
      return true;
    });
  }, [game.markers, visibleCategories, selectedIsland, hideCollected, collectedSet, searchQuery, locale]);

  const optimizedRoute = useMemo(() => {
    if (!routeEnabled) return null;
    return computeOptimizedRoute(filteredMarkers, collectedSet);
  }, [routeEnabled, filteredMarkers, collectedSet]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping =
        target !== null &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (event.key === 'Escape') {
        if (authModalOpen || securityModalOpen) return;
        if (uploadOpen) setUploadOpen(false);
        else if (telemetryOpen) setTelemetryOpen(false);
        else if (garagesOpen) setGaragesOpen(false);
        else if (shortcutsOpen) setShortcutsOpen(false);
        return;
      }

      if (authModalOpen || securityModalOpen || isTyping || event.ctrlKey || event.metaKey || event.altKey) return;

      if (event.key === '/') {
        event.preventDefault();
        if (!sidebarOpen) setSidebarOpen(true);
        window.setTimeout(() => searchInputRef.current?.focus(), 60);
      } else if (event.key === 'h' || event.key === 'H') {
        toggleHideCollected();
      } else if (event.key === 'r' || event.key === 'R') {
        toggleRouteEnabled();
      } else if (event.key === 'u' || event.key === 'U') {
        setUploadOpen(true);
      } else if (event.key === 'b' || event.key === 'B') {
        toggleSidebar();
      } else if (event.key === '?') {
        setShortcutsOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    authModalOpen,
    securityModalOpen,
    uploadOpen,
    telemetryOpen,
    garagesOpen,
    shortcutsOpen,
    sidebarOpen,
    setSidebarOpen,
    toggleHideCollected,
    toggleRouteEnabled,
    toggleSidebar,
  ]);

  // Global drag-and-drop overlay for instant .sav / .b loading
  useEffect(() => {
    const onDragEnter = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
      dragDepthRef.current += 1;
      setWindowDragActive(true);
    };
    const onDragOver = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
    };
    const onDragLeave = (event: DragEvent) => {
      event.preventDefault();
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) {
        setWindowDragActive(false);
      }
    };
    const onDrop = (event: DragEvent) => {
      if (!event.dataTransfer?.files.length) return;
      event.preventDefault();
      dragDepthRef.current = 0;
      setWindowDragActive(false);
      if (uploadOpen) return;
      const file = event.dataTransfer.files[0];
      if (file) {
        setDroppedFile(file);
        setUploadOpen(true);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [uploadOpen]);

  const handleSelectIslandFocus = useCallback((island: IslandFilter) => {
    if (island === 'all') {
      mapControllerRef.current?.resetView();
    } else {
      mapControllerRef.current?.focusIsland(island);
    }
  }, []);

  const handleFocusIsland = useCallback((island: IslandId) => {
    mapControllerRef.current?.focusIsland(island);
  }, []);

  const handleOpenGarage = useCallback((garageId: string) => {
    setSelectedGarageId(garageId);
    setGaragesOpen(true);
  }, []);

  const handleFocusMarker = useCallback(
    (markerId: string) => {
      const target = game.markers.find((m) => m.id === markerId);
      let delayed = false;
      if (target) {
        const state = useMapStore.getState();
        if (!state.visibleCategories.includes(target.category)) {
          state.toggleCategory(target.category);
          delayed = true;
        }
        if (state.selectedIsland !== 'all' && state.selectedIsland !== target.island) {
          state.setSelectedIsland('all');
          delayed = true;
        }
        if (state.searchQuery.trim().length > 0) {
          state.setSearchQuery('');
          delayed = true;
        }
      }
      if (delayed) {
        window.setTimeout(() => {
          mapControllerRef.current?.focusMarker(markerId);
        }, 80);
      } else {
        mapControllerRef.current?.focusMarker(markerId);
      }
    },
    [game.markers]
  );

  const handleFocusCoords = useCallback((lat: number, lng: number) => {
    mapControllerRef.current?.focusCoords(lat, lng, 6);
  }, []);

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-[#0B0E14]">
      {/* Interactive Leaflet Map */}
      <LeafletMapCanvas
        game={game}
        filteredMarkers={filteredMarkers}
        optimizedRoute={optimizedRoute}
        onCursorMove={setCursorCoords}
        onOpenGarage={handleOpenGarage}
        onOpenLightbox={setLightboxMarker}
        onNotify={notify}
        onReady={(controller) => {
          mapControllerRef.current = controller;
        }}
      />

      {/* Top HUD & Bottom-Right Zoom / Coords */}
      <MapHudBar
        game={game}
        cursorCoords={cursorCoords}
        onNavigateHub={onNavigateHub}
        onOpenUpload={() => setUploadOpen(true)}
        onOpenTelemetry={() => setTelemetryOpen(true)}
        onOpenGarages={() => {
          setSelectedGarageId(null);
          setGaragesOpen(true);
        }}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onZoomIn={() => mapControllerRef.current?.zoomIn()}
        onZoomOut={() => mapControllerRef.current?.zoomOut()}
        onResetView={() => mapControllerRef.current?.resetView()}
      />

      {/* Collapsible Sidebar */}
      <MapSidebar
        game={game}
        open={sidebarOpen}
        onCloseMobile={() => setSidebarOpen(false)}
        searchInputRef={searchInputRef}
        optimizedRoute={optimizedRoute}
        onSelectIslandFocus={handleSelectIslandFocus}
        onFocusCoords={handleFocusCoords}
        onNotify={notify}
      />

      {/* Global Window Drag-and-Drop Overlay */}
      {windowDragActive && !uploadOpen ? (
        <div
          className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[#0B0E14]/80 p-6 backdrop-blur-md"
          aria-live="polite"
        >
          <div className="flex max-w-md flex-col items-center rounded-[2rem] border-2 border-dashed border-[#F5A623] bg-[#131823]/95 px-10 py-12 text-center shadow-2xl">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F5A623]/15 text-[#F5A623]">
              <Upload className="h-8 w-8" aria-hidden="true" />
            </div>
            <p className="font-display mt-5 text-xl font-bold text-white">
              {t.map.dropOverlayTitle}
            </p>
            <p className="mt-2 text-xs text-[#94A3B8]">{t.map.dropOverlaySubtitle}</p>
          </div>
        </div>
      ) : null}

      {/* Modals & Drawers */}
      <SaveUploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onOpenTelemetry={() => setTelemetryOpen(true)}
        onNotify={notify}
        preloadedFile={droppedFile}
        onClearPreloadedFile={() => setDroppedFile(null)}
      />

      <SaveTelemetryDrawer
        open={telemetryOpen}
        onClose={() => setTelemetryOpen(false)}
        onOpenUpload={() => setUploadOpen(true)}
        onFocusIsland={handleFocusIsland}
      />

      <ImportExportModal
        open={garagesOpen}
        initialGarageId={selectedGarageId}
        onClose={() => setGaragesOpen(false)}
        onFocusMarker={handleFocusMarker}
      />

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <ScreenshotLightbox
        marker={lightboxMarker}
        isCollected={lightboxMarker ? collectedSet.has(lightboxMarker.id) : false}
        onToggleCollected={(marker) => toggleMarkerCollected(marker.id)}
        onClose={() => setLightboxMarker(null)}
      />

      {/* Toast Notification */}
      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2"
        >
          <div
            className={`atlas-modal-enter glass-panel rounded-full border px-4 py-2 text-xs font-semibold shadow-xl ${
              toast.tone === 'emerald'
                ? 'border-[#10B981]/50 text-[#6EE7B7]'
                : toast.tone === 'crimson'
                  ? 'border-[#EF4444]/50 text-[#FCA5A5]'
                  : 'border-[#F5A623]/50 text-[#FDE68A]'
            }`}
          >
            {toast.message}
          </div>
        </div>
      ) : null}
    </main>
  );
}
