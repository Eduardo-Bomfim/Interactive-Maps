import { useEffect, useRef } from 'react';
import {
  Clock,
  Crosshair,
  DollarSign,
  Flag,
  MapPin,
  Navigation,
  Skull,
  Timer,
  Upload,
  X,
} from 'lucide-react';
import { ProgressRing } from '@/components/ProgressRing';
import type { IslandId } from '@/core/types/game';
import { formatGta3MissionName } from '@/games/gta3-de/save-parser/gta3-parser';
import { TRANSLATIONS } from '@/i18n/translations';
import { selectActiveProfile, useMapStore } from '@/store/useMapStore';

interface SaveTelemetryDrawerProps {
  open: boolean;
  onClose: () => void;
  onOpenUpload: () => void;
  onFocusIsland: (island: IslandId) => void;
}

const ISLAND_ORDER: readonly IslandId[] = ['portland', 'staunton', 'shoreside'] as const;

export function SaveTelemetryDrawer({
  open,
  onClose,
  onOpenUpload,
  onFocusIsland,
}: SaveTelemetryDrawerProps) {
  const locale = useMapStore((s) => s.locale);
  const profile = useMapStore(selectActiveProfile);
  const t = TRANSLATIONS[locale];
  const closeRef = useRef<HTMLButtonElement | null>(null);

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

  const telemetry = profile.lastTelemetry;
  const formattedMoney = telemetry
    ? `$${telemetry.money.toLocaleString(locale === 'pt-BR' ? 'pt-BR' : 'en-US')}`
    : '$0';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0B0E14]/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="telemetry-drawer-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside className="atlas-modal-enter glass-panel flex h-full w-full max-w-md flex-col border-l border-white/10">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2
              id="telemetry-drawer-title"
              className="font-display text-lg font-bold tracking-tight text-white"
            >
              {t.telemetry.title}
            </h2>
            <p className="text-xs text-[#94A3B8]">{profile.name}</p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={t.garages.close}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-[#1B2230] text-[#94A3B8] transition-colors hover:border-white/25 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="atlas-scroll flex-1 overflow-y-auto p-5">
          {!telemetry ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-[#1B2230] text-[#F5A623]">
                <Upload className="h-7 w-7" aria-hidden="true" />
              </div>
              <h3 className="font-display mt-4 text-lg font-semibold text-white">
                {t.telemetry.noSaveTitle}
              </h3>
              <p className="mt-2 max-w-xs text-sm text-[#94A3B8]">{t.telemetry.noSaveDesc}</p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenUpload();
                }}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#F5A623] px-5 py-2.5 text-sm font-semibold text-[#0B0E14] transition-transform hover:brightness-105 active:scale-[0.98]"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>{t.telemetry.importCta}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Hero Ring Card */}
              <div className="flex items-center gap-5 rounded-2xl border border-white/10 bg-[#1B2230]/75 p-4">
                <ProgressRing
                  value={telemetry.progressPercent}
                  max={100}
                  size={88}
                  strokeWidth={7}
                  color="#F5A623"
                  ariaLabel={`${t.telemetry.progressLabel}: ${telemetry.progressPercent}%`}
                >
                  <span className="font-mono-num text-lg font-bold text-white">
                    {telemetry.progressPercent.toFixed(1)}%
                  </span>
                </ProgressRing>
                <div className="min-w-0 flex-1">
                  <div className="inline-flex rounded-full border border-[#F5A623]/30 bg-[#F5A623]/15 px-2.5 py-0.5 font-mono-num text-[10px] font-semibold text-[#FBBF24]">
                    {telemetry.format === 'definitive-edition-gsg'
                      ? t.saveModal.formatGsgDe
                      : telemetry.format === 'definitive-edition-gvas'
                        ? t.saveModal.formatGvas
                        : t.saveModal.formatClassic}
                  </div>
                  <div className="mt-2 truncate text-xs text-[#94A3B8]">
                    {t.telemetry.fileLabel}:{' '}
                    <span className="font-mono-num text-[#E2E8F0]">{telemetry.fileName}</span>
                  </div>
                  <div className="mt-0.5 text-xs text-[#94A3B8]">
                    {t.telemetry.parsedIn}:{' '}
                    <span className="font-mono-num text-[#34D399]">
                      {telemetry.parseTimeMs.toFixed(2)} ms
                    </span>
                  </div>
                </div>
              </div>

              {/* Key Metric Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-white/10 bg-[#0B0E14]/65 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
                    <DollarSign className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                    <span>{t.telemetry.money}</span>
                  </div>
                  <div className="font-mono-num mt-1 text-base font-bold text-[#34D399]">
                    {formattedMoney}
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#0B0E14]/65 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
                    <Flag className="h-3.5 w-3.5 text-[#F5A623]" aria-hidden="true" />
                    <span>{t.telemetry.missionsPassed}</span>
                  </div>
                  <div className="font-mono-num mt-1 text-base font-bold text-white">
                    {telemetry.missionsPassed} / {telemetry.totalMissions}
                  </div>
                </div>

                <div className="col-span-2 rounded-xl border border-white/10 bg-[#0B0E14]/65 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
                    <Crosshair className="h-3.5 w-3.5 text-[#A78BFA]" aria-hidden="true" />
                    <span>{t.telemetry.lastMission}</span>
                  </div>
                  <div className="font-display mt-1 text-sm font-semibold text-white">
                    {formatGta3MissionName(telemetry.lastMissionPassed) || t.telemetry.noneMission}
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#0B0E14]/65 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
                    <MapPin className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                    <span>{t.telemetry.currentIsland}</span>
                  </div>
                  <div className="mt-1 text-sm font-semibold text-white">
                    {t.islands[telemetry.currentIsland]}
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#0B0E14]/65 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
                    <Clock className="h-3.5 w-3.5 text-[#FBBF24]" aria-hidden="true" />
                    <span>{t.telemetry.clock}</span>
                  </div>
                  <div className="font-mono-num mt-1 text-sm font-semibold text-white">
                    {telemetry.gameClock}
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#0B0E14]/65 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
                    <Timer className="h-3.5 w-3.5 text-[#94A3B8]" aria-hidden="true" />
                    <span>{t.telemetry.daysPassed}</span>
                  </div>
                  <div className="font-mono-num mt-1 text-sm font-semibold text-white">
                    {telemetry.daysPassed}
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#0B0E14]/65 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
                    <Skull className="h-3.5 w-3.5 text-[#EF4444]" aria-hidden="true" />
                    <span>{t.telemetry.peopleKilled}</span>
                  </div>
                  <div className="font-mono-num mt-1 text-sm font-semibold text-[#FCA5A5]">
                    {telemetry.peopleKilled.toLocaleString(locale === 'pt-BR' ? 'pt-BR' : 'en-US')}
                  </div>
                </div>
              </div>

              {/* Island Breakdown */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                  {t.telemetry.islandBreakdownTitle}
                </h3>
                <div className="mt-2.5 space-y-2.5">
                  {ISLAND_ORDER.map((islandId) => {
                    const b = telemetry.byIsland[islandId];
                    const pkgPct = b.packagesTotal > 0 ? (b.packagesFound / b.packagesTotal) * 100 : 0;
                    return (
                      <div
                        key={islandId}
                        className="rounded-xl border border-white/10 bg-[#1B2230]/55 p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-semibold text-white">
                            {t.islands[islandId]}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              onFocusIsland(islandId);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1 rounded-full border border-[#F5A623]/30 bg-[#F5A623]/10 px-2.5 py-1 text-[11px] font-medium text-[#FBBF24] transition-colors hover:bg-[#F5A623]/20"
                          >
                            <Navigation className="h-3 w-3" aria-hidden="true" />
                            <span>{t.telemetry.focusOnMap}</span>
                          </button>
                        </div>

                        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-[#F5A623] transition-all duration-500"
                            style={{ width: `${Math.min(100, pkgPct)}%` }}
                          />
                        </div>

                        <div className="mt-2.5 grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <div className="text-[10px] text-[#94A3B8]">
                              {t.telemetry.packagesLabel}
                            </div>
                            <div className="font-mono-num font-semibold text-[#FBBF24]">
                              {b.packagesFound}/{b.packagesTotal}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#94A3B8]">
                              {t.telemetry.rampagesLabel}
                            </div>
                            <div className="font-mono-num font-semibold text-[#FCA5A5]">
                              {b.rampagesFound}/{b.rampagesTotal}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#94A3B8]">
                              {t.telemetry.stuntsLabel}
                            </div>
                            <div className="font-mono-num font-semibold text-[#7DD3FC]">
                              {b.stuntsFound}/{b.stuntsTotal}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
