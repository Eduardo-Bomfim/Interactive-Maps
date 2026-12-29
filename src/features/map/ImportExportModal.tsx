import { useEffect, useRef, useState } from 'react';
import { Check, ExternalLink, MapPin, Warehouse, X, ZoomIn } from 'lucide-react';
import type { GarageVehicle } from '@/core/types/game';
import { gta3DeGame } from '@/games/gta3-de';
import { TRANSLATIONS } from '@/i18n/translations';
import { selectActiveProfile, useMapStore } from '@/store/useMapStore';
import { countGarageVehicles, countSetBits } from './marker-icons';

interface ImportExportModalProps {
  open: boolean;
  initialGarageId?: string | null;
  onClose: () => void;
  onFocusMarker: (markerId: string) => void;
}

const TAB_LABELS_SHORT: Readonly<Record<string, { ptBR: string; en: string }>> = {
  garage_1: { ptBR: 'Portland Crane', en: 'Portland Crane' },
  garage_2: { ptBR: 'Portland Harbor', en: 'Portland Harbor' },
  garage_3: { ptBR: 'Shoreside Vale', en: 'Shoreside Vale' },
};

function stripWikiThumbSize(url: string): string {
  return url.replace(/\/scale-to-width-down\/\d+/, '');
}

function handleVehicleImgError(event: React.SyntheticEvent<HTMLImageElement>) {
  const img = event.currentTarget;
  if (img.dataset.fallbackApplied === '1') return;
  const fallback = stripWikiThumbSize(img.currentSrc || img.src);
  if (fallback && fallback !== img.src) {
    img.dataset.fallbackApplied = '1';
    img.src = fallback;
  }
}

export function ImportExportModal({
  open,
  initialGarageId,
  onClose,
  onFocusMarker,
}: ImportExportModalProps) {
  const locale = useMapStore((s) => s.locale);
  const isPt = locale === 'pt-BR';
  const profile = useMapStore(selectActiveProfile);
  const toggleGarageVehicle = useMapStore((s) => s.toggleGarageVehicle);
  const setGarageBitmask = useMapStore((s) => s.setGarageBitmask);
  const t = TRANSLATIONS[locale];

  const [activeGarageId, setActiveGarageId] = useState<string>(
    initialGarageId ?? gta3DeGame.garages[0]?.id ?? 'garage_1'
  );
  const [previewVehicle, setPreviewVehicle] = useState<GarageVehicle | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  const previewVehicleRef = useRef<GarageVehicle | null>(previewVehicle);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    previewVehicleRef.current = previewVehicle;
  }, [previewVehicle]);

  useEffect(() => {
    if (open && initialGarageId) {
      setActiveGarageId(initialGarageId);
    }
    if (!open) {
      setPreviewVehicle(null);
    }
  }, [open, initialGarageId]);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        if (previewVehicleRef.current) {
          setPreviewVehicle(null);
        } else {
          onCloseRef.current();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open]);

  if (!open) return null;

  const activeGarage =
    gta3DeGame.garages.find((g) => g.id === activeGarageId) ?? gta3DeGame.garages[0];
  if (!activeGarage) return null;

  const totals = countGarageVehicles(gta3DeGame, profile.garageBitmasks);
  const currentMask = profile.garageBitmasks[activeGarage.id] ?? 0;
  const currentCount = countSetBits(currentMask, activeGarage.bitmaskWidth);
  const fullMask = (1 << activeGarage.bitmaskWidth) - 1;
  const activeGarageLabel = isPt ? activeGarage.label.ptBR : activeGarage.label.en;
  const previewChecked = previewVehicle
    ? (currentMask & (1 << previewVehicle.bitIndex)) !== 0
    : false;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0E14]/80 p-3 backdrop-blur-md sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-export-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !previewVehicle) onClose();
      }}
    >
      <div className="atlas-modal-enter w-full max-w-4xl rounded-[1.75rem] border border-white/10 bg-white/[0.04] p-1.5 shadow-2xl">
        <div className="atlas-scroll flex max-h-[90dvh] flex-col overflow-hidden rounded-[calc(1.75rem-0.375rem)] border border-white/10 bg-[#131823]">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4 sm:px-6 sm:py-5">
            <div>
              <div className="flex items-center gap-2 text-[#10B981]">
                <Warehouse className="h-4 w-4" aria-hidden="true" />
                <span className="font-mono-num text-xs font-semibold">
                  {t.garages.deliveredLabel(totals.delivered, totals.total)}
                </span>
              </div>
              <h2
                id="import-export-title"
                className="font-display mt-1 text-xl font-bold text-white"
              >
                {t.garages.title}
              </h2>
              <p className="text-xs text-[#94A3B8]">{t.garages.subtitle}</p>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label={t.garages.close}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-[#1B2230] text-[#94A3B8] transition-colors hover:border-white/25 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Tabs */}
          <div
            className="flex gap-2 overflow-x-auto border-b border-white/10 px-5 py-3 sm:px-6"
            role="tablist"
          >
            {gta3DeGame.garages.map((garage) => {
              const mask = profile.garageBitmasks[garage.id] ?? 0;
              const done = countSetBits(mask, garage.bitmaskWidth);
              const selected = garage.id === activeGarage.id;
              const shortLabel = TAB_LABELS_SHORT[garage.id];
              const label = shortLabel ? (isPt ? shortLabel.ptBR : shortLabel.en) : garage.id;

              return (
                <button
                  key={garage.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    setActiveGarageId(garage.id);
                    setPreviewVehicle(null);
                  }}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    selected
                      ? 'border-[#10B981]/60 bg-[#10B981]/15 text-[#6EE7B7]'
                      : 'border-white/10 bg-[#1B2230]/70 text-[#94A3B8] hover:border-white/20 hover:text-white'
                  }`}
                >
                  <span>{label}</span>
                  <span className="font-mono-num rounded-full bg-[#0B0E14]/60 px-1.5 py-0.5 text-[10px]">
                    {done}/{garage.vehicles.length}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Content */}
          <div className="atlas-scroll flex-1 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-semibold text-white">
                  {activeGarageLabel}
                </h3>
                <div className="mt-1.5 h-1.5 w-48 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-[#10B981] transition-all duration-300"
                    style={{
                      width: `${(currentCount / activeGarage.vehicles.length) * 100}%`,
                    }}
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setGarageBitmask(activeGarage.id, fullMask)}
                  className="rounded-full border border-white/10 bg-[#1B2230] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#10B981]/40 hover:text-[#6EE7B7]"
                >
                  {t.garages.markAll}
                </button>
                <button
                  type="button"
                  onClick={() => setGarageBitmask(activeGarage.id, 0)}
                  className="rounded-full border border-white/10 bg-[#1B2230] px-3 py-1.5 text-xs font-medium text-[#94A3B8] transition-colors hover:border-white/25 hover:text-white"
                >
                  {t.garages.clearAll}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onFocusMarker(activeGarage.markerId);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F5A623] px-3.5 py-1.5 text-xs font-semibold text-[#0B0E14] transition-transform hover:brightness-105 active:scale-[0.98]"
                >
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.garages.viewOnMap}</span>
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {activeGarage.vehicles.map((vehicle) => {
                const checked = (currentMask & (1 << vehicle.bitIndex)) !== 0;
                const spawnHintText = isPt ? vehicle.spawnHint.ptBR : vehicle.spawnHint.en;
                return (
                  <div
                    key={vehicle.name}
                    className={`flex flex-col gap-2 rounded-xl border p-2.5 transition-all ${
                      checked
                        ? 'border-[#10B981]/40 bg-[#10B981]/12 text-[#D1FAE5]'
                        : 'border-white/10 bg-[#0B0E14]/55 text-[#E2E8F0] hover:border-white/25 hover:bg-[#1B2230]/80'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setPreviewVehicle(vehicle)}
                        aria-label={
                          isPt ? `Ampliar foto de ${vehicle.name}` : `Zoom ${vehicle.name} photo`
                        }
                        className="group/img relative h-16 w-24 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-[#0B0E14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5A623]"
                      >
                        <img
                          src={vehicle.imageUrl}
                          alt={vehicle.name}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          onError={handleVehicleImgError}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover/img:scale-105"
                        />
                        <span
                          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0B0E14]/0 text-white opacity-0 transition-all duration-200 group-hover/img:bg-[#0B0E14]/45 group-hover/img:opacity-100"
                          aria-hidden="true"
                        >
                          <ZoomIn className="h-4 w-4 drop-shadow" />
                        </span>
                      </button>

                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        onClick={() => toggleGarageVehicle(activeGarage.id, vehicle.bitIndex)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg py-1.5 pr-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981]"
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                            checked
                              ? 'border-[#10B981] bg-[#10B981] text-[#052E16]'
                              : 'border-white/25 bg-transparent'
                          }`}
                        >
                          {checked ? (
                            <Check className="h-3.5 w-3.5 stroke-[3]" aria-hidden="true" />
                          ) : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span
                            className={`block truncate text-sm font-medium ${checked ? 'line-through opacity-80' : ''}`}
                          >
                            {vehicle.name}
                          </span>
                          <span className="font-mono-num text-[10px] text-[#64748B]">
                            #{vehicle.bitIndex + 1} ·{' '}
                            {checked
                              ? isPt
                                ? 'Entregue'
                                : 'Delivered'
                              : isPt
                                ? 'Pendente'
                                : 'Pending'}
                          </span>
                        </span>
                      </button>
                    </div>

                    <div className="flex items-end justify-between gap-2 border-t border-white/[0.06] pt-2">
                      <p className="line-clamp-2 flex-1 text-[11px] leading-snug text-[#94A3B8]">
                        {spawnHintText}
                      </p>
                      {vehicle.spawnMarkerId ? (
                        <button
                          type="button"
                          onClick={() => {
                            const targetId = vehicle.spawnMarkerId;
                            if (!targetId) return;
                            onFocusMarker(targetId);
                            onClose();
                          }}
                          title={
                            isPt
                              ? `Ver spawn fixo no mapa (${vehicle.spawnCount})`
                              : `Show fixed spawn on map (${vehicle.spawnCount})`
                          }
                          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#2DD4BF]/40 bg-[#2DD4BF]/12 px-2.5 py-1 text-[10px] font-semibold text-[#5EEAD4] transition-colors hover:border-[#2DD4BF]/70 hover:bg-[#2DD4BF]/20"
                        >
                          <MapPin className="h-3 w-3" aria-hidden="true" />
                          <span>{isPt ? 'Spawn' : 'Spawn'}</span>
                        </button>
                      ) : (
                        <span className="inline-flex shrink-0 items-center rounded-full border border-white/10 bg-[#1B2230]/80 px-2 py-0.5 text-[10px] font-medium text-[#94A3B8]">
                          {isPt ? 'Tráfego / Missão' : 'Traffic / Mission'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Attribution Footer */}
          <div className="border-t border-white/[0.06] bg-[#0B0E14]/45 px-5 py-2.5 text-[10px] text-[#64748B] sm:px-6">
            {isPt
              ? 'Imagens dos veículos: GTA Wiki (CC-BY-SA 3.0) — clique na foto para ampliar.'
              : 'Vehicle images: GTA Wiki (CC-BY-SA 3.0) — click any thumbnail to enlarge.'}
          </div>
        </div>
      </div>

      {/* Vehicle Photo Preview Lightbox */}
      {previewVehicle ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewVehicle.name}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0B0E14]/90 p-4 backdrop-blur-lg"
          onClick={() => setPreviewVehicle(null)}
        >
          <div
            className="glass-panel atlas-modal-enter relative w-full max-w-2xl overflow-hidden rounded-3xl border border-white/15 bg-[#131823]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="relative bg-[#0B0E14]">
              <img
                src={stripWikiThumbSize(previewVehicle.imageUrl)}
                alt={previewVehicle.name}
                referrerPolicy="no-referrer"
                onError={(event) => {
                  const img = event.currentTarget;
                  if (img.dataset.fallbackApplied === '1') return;
                  img.dataset.fallbackApplied = '1';
                  img.src = previewVehicle.imageUrl;
                }}
                className="max-h-[60vh] w-full object-contain"
              />
              <button
                type="button"
                onClick={() => setPreviewVehicle(null)}
                aria-label={isPt ? 'Fechar foto' : 'Close photo'}
                className="absolute top-3 right-3 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#0B0E14]/80 text-white backdrop-blur-md transition-colors hover:bg-white/20"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-3 p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="font-mono-num text-[11px] font-semibold text-[#6EE7B7]">
                    {activeGarageLabel} · #{previewVehicle.bitIndex + 1}
                  </div>
                  <h3 className="font-display mt-0.5 text-lg font-bold text-white">
                    {previewVehicle.name}
                  </h3>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {previewVehicle.spawnMarkerId ? (
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = previewVehicle.spawnMarkerId;
                        if (!targetId) return;
                        setPreviewVehicle(null);
                        onFocusMarker(targetId);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#2DD4BF]/45 bg-[#2DD4BF]/15 px-3.5 py-2 text-xs font-semibold text-[#5EEAD4] hover:bg-[#2DD4BF]/25"
                    >
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isPt ? 'Ver spawn no mapa' : 'Show spawn on map'}</span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => toggleGarageVehicle(activeGarage.id, previewVehicle.bitIndex)}
                    className={
                      previewChecked
                        ? 'inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#1B2230] px-3.5 py-2 text-xs font-semibold text-[#E2E8F0] hover:border-white/30'
                        : 'inline-flex items-center gap-1.5 rounded-xl bg-[#10B981] px-3.5 py-2 text-xs font-semibold text-[#052E16] hover:brightness-105'
                    }
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {previewChecked
                        ? isPt
                          ? 'Entregue (Desmarcar)'
                          : 'Delivered (Unmark)'
                        : isPt
                          ? 'Marcar como Entregue'
                          : 'Mark Delivered'}
                    </span>
                  </button>
                  <a
                    href={previewVehicle.wikiUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5A623]/40 bg-[#F5A623]/15 px-3.5 py-2 text-xs font-semibold text-[#FBBF24] hover:bg-[#F5A623]/25"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>GTA Wiki</span>
                  </a>
                </div>
              </div>

              <div className="rounded-xl border border-[#38BDF8]/25 bg-[#38BDF8]/10 px-3.5 py-2.5 text-xs leading-relaxed text-[#BAE6FD]">
                {isPt ? previewVehicle.spawnHint.ptBR : previewVehicle.spawnHint.en}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
