import { useEffect } from 'react';
import { Check, ExternalLink, MapPin, X } from 'lucide-react';
import type { MarkerDefinition } from '@/core/types/game';
import { useMapStore } from '@/store/useMapStore';

interface ScreenshotLightboxProps {
  marker: MarkerDefinition | null;
  isCollected: boolean;
  onToggleCollected: (marker: MarkerDefinition) => void;
  onClose: () => void;
}

export function ScreenshotLightbox({
  marker,
  isCollected,
  onToggleCollected,
  onClose,
}: ScreenshotLightboxProps) {
  const locale = useMapStore((s) => s.locale);

  useEffect(() => {
    if (!marker) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [marker, onClose]);

  if (!marker || !marker.imageUrl) return null;

  const title = locale === 'pt-BR' ? marker.title.ptBR : marker.title.en;
  const description = locale === 'pt-BR' ? marker.description.ptBR : marker.description.en;
  const islandLabel =
    marker.island === 'portland'
      ? 'Portland'
      : marker.island === 'staunton'
        ? 'Staunton Island'
        : 'Shoreside Vale';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0E14]/90 p-4 backdrop-blur-lg"
      onClick={onClose}
    >
      <div
        className="glass-panel atlas-modal-enter relative w-full max-w-3xl overflow-hidden rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative bg-[#0B0E14]">
          <img
            src={marker.imageUrl}
            alt={title}
            referrerPolicy="no-referrer"
            className="max-h-[62vh] w-full object-contain"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={locale === 'pt-BR' ? 'Fechar visualização' : 'Close preview'}
            className="absolute top-3 right-3 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#0B0E14]/80 text-white backdrop-blur-md transition-colors hover:bg-white/20"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
              <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 font-medium text-[#E2E8F0]">
                <MapPin className="h-3 w-3 text-[#F5A623]" aria-hidden="true" />
                {islandLabel}
              </span>
              <span className="font-mono-num">
                X {marker.worldX.toFixed(1)} · Y {marker.worldY.toFixed(1)}
              </span>
            </div>
            <h3 className="font-display mt-1.5 text-lg font-bold text-white">{title}</h3>
            <p className="mt-0.5 text-xs text-[#CBD5E1]">{description}</p>
            {marker.locationHint ? (
              <p className="mt-1 text-[11px] text-[#94A3B8]">{marker.locationHint}</p>
            ) : null}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {marker.trackable ? (
              <button
                type="button"
                onClick={() => onToggleCollected(marker)}
                className={
                  isCollected
                    ? 'inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#1B2230] px-3.5 py-2 text-xs font-semibold text-[#E2E8F0] hover:border-white/30'
                    : 'inline-flex items-center gap-1.5 rounded-xl bg-[#10B981] px-3.5 py-2 text-xs font-semibold text-[#052E16] hover:brightness-105'
                }
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isCollected
                    ? locale === 'pt-BR'
                      ? 'Desmarcar'
                      : 'Unmark'
                    : locale === 'pt-BR'
                      ? 'Marcar coletado'
                      : 'Mark collected'}
                </span>
              </button>
            ) : null}
            {marker.wikiUrl ? (
              <a
                href={marker.wikiUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5A623]/40 bg-[#F5A623]/15 px-3.5 py-2 text-xs font-semibold text-[#FBBF24] hover:bg-[#F5A623]/25"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>GTA Wiki</span>
              </a>
            ) : null}
          </div>
        </div>
        <div className="border-t border-white/[0.06] px-5 py-2 text-[10px] text-[#64748B]">
          {locale === 'pt-BR'
            ? 'Referência de localização: GTA Wiki (CC-BY-SA 3.0)'
            : 'Location reference: GTA Wiki (CC-BY-SA 3.0)'}
        </div>
      </div>
    </div>
  );
}
