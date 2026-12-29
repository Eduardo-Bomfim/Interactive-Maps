import { useEffect, useRef, useState } from 'react';
import { Check, MapPin, Warehouse, X } from 'lucide-react';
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

export function ImportExportModal({
  open,
  initialGarageId,
  onClose,
  onFocusMarker,
}: ImportExportModalProps) {
  const locale = useMapStore((s) => s.locale);
  const profile = useMapStore(selectActiveProfile);
  const toggleGarageVehicle = useMapStore((s) => s.toggleGarageVehicle);
  const setGarageBitmask = useMapStore((s) => s.setGarageBitmask);
  const t = TRANSLATIONS[locale];

  const [activeGarageId, setActiveGarageId] = useState<string>(
    initialGarageId ?? gta3DeGame.garages[0]?.id ?? 'garage_1'
  );
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (open && initialGarageId) {
      setActiveGarageId(initialGarageId);
    }
  }, [open, initialGarageId]);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activeGarage =
    gta3DeGame.garages.find((g) => g.id === activeGarageId) ?? gta3DeGame.garages[0];
  if (!activeGarage) return null;

  const totals = countGarageVehicles(gta3DeGame, profile.garageBitmasks);
  const currentMask = profile.garageBitmasks[activeGarage.id] ?? 0;
  const currentCount = countSetBits(currentMask, activeGarage.bitmaskWidth);
  const fullMask = (1 << activeGarage.bitmaskWidth) - 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0E14]/80 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-export-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="atlas-modal-enter w-full max-w-2xl rounded-[1.75rem] border border-white/10 bg-white/[0.04] p-1.5 shadow-2xl">
        <div className="atlas-scroll flex max-h-[88dvh] flex-col overflow-hidden rounded-[calc(1.75rem-0.375rem)] border border-white/10 bg-[#131823]">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-5">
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
          <div className="flex gap-2 overflow-x-auto border-b border-white/10 px-6 py-3" role="tablist">
            {gta3DeGame.garages.map((garage) => {
              const mask = profile.garageBitmasks[garage.id] ?? 0;
              const done = countSetBits(mask, garage.bitmaskWidth);
              const selected = garage.id === activeGarage.id;
              const shortLabel = TAB_LABELS_SHORT[garage.id];
              const label = shortLabel ? (locale === 'pt-BR' ? shortLabel.ptBR : shortLabel.en) : garage.id;

              return (
                <button
                  key={garage.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveGarageId(garage.id)}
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
          <div className="atlas-scroll flex-1 overflow-y-auto px-6 py-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-semibold text-white">
                  {locale === 'pt-BR' ? activeGarage.label.ptBR : activeGarage.label.en}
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

            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {activeGarage.vehicles.map((vehicle) => {
                const checked = (currentMask & (1 << vehicle.bitIndex)) !== 0;
                return (
                  <button
                    key={vehicle.name}
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => toggleGarageVehicle(activeGarage.id, vehicle.bitIndex)}
                    className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                      checked
                        ? 'border-[#10B981]/40 bg-[#10B981]/12 text-[#D1FAE5]'
                        : 'border-white/10 bg-[#0B0E14]/55 text-[#E2E8F0] hover:border-white/25 hover:bg-[#1B2230]/80'
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        checked
                          ? 'border-[#10B981] bg-[#10B981] text-[#052E16]'
                          : 'border-white/25 bg-transparent'
                      }`}
                    >
                      {checked ? <Check className="h-3.5 w-3.5 stroke-[3]" aria-hidden="true" /> : null}
                    </span>
                    <span className={`flex-1 text-sm font-medium ${checked ? 'line-through opacity-80' : ''}`}>
                      {vehicle.name}
                    </span>
                    <span className="font-mono-num text-[10px] text-[#64748B]">
                      #{vehicle.bitIndex + 1}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
