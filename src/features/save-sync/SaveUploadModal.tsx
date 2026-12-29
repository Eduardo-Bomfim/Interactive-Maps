import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { type ParsedSaveResult, SaveParserError } from '@/core/save-parser/types';
import { gta3DeGame } from '@/games/gta3-de';
import { generateDemoGsgDeSave } from '@/games/gta3-de/save-parser/demo-save-generator';
import { parseGta3Save } from '@/games/gta3-de/save-parser/gta3-parser';
import { TRANSLATIONS } from '@/i18n/translations';
import { useMapStore } from '@/store/useMapStore';

interface SaveUploadModalProps {
  open: boolean;
  onClose: () => void;
  onOpenTelemetry: () => void;
  onNotify: (message: string, tone?: 'amber' | 'emerald' | 'crimson') => void;
  preloadedFile?: File | null;
  onClearPreloadedFile?: () => void;
}

interface SyncSummary {
  result: ParsedSaveResult;
  addedCount: number;
  totalCount: number;
}

function hasAcceptedExtension(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return lower.endsWith('.sav') || lower.endsWith('.b');
}

export function SaveUploadModal({
  open,
  onClose,
  onOpenTelemetry,
  onNotify,
  preloadedFile,
  onClearPreloadedFile,
}: SaveUploadModalProps) {
  const locale = useMapStore((s) => s.locale);
  const applySaveResult = useMapStore((s) => s.applySaveResult);
  const t = TRANSLATIONS[locale];

  const [dragging, setDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<SyncSummary | null>(null);
  const [copiedPath, setCopiedPath] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  const processBuffer = useCallback(
    (buffer: ArrayBuffer, fileName: string) => {
      setParsing(true);
      setError(null);
      try {
        const result = parseGta3Save(buffer, fileName);
        const diff = applySaveResult(result);
        setSummary({
          result,
          addedCount: diff.addedCount,
          totalCount: diff.totalCount,
        });
        onNotify(t.toasts.saveSynced(result.telemetry.progressPercent), 'emerald');
      } catch (err) {
        if (err instanceof SaveParserError) {
          setError(err.message);
        } else if (err instanceof Error) {
          setError(err.message);
        } else {
          setError(t.saveModal.errorUnknown);
        }
      } finally {
        setParsing(false);
      }
    },
    [applySaveResult, onNotify, t.saveModal.errorUnknown, t.toasts]
  );

  const handleFile = useCallback(
    async (file: File) => {
      if (!hasAcceptedExtension(file.name)) {
        setError(t.saveModal.errorUnsupportedExt);
        setSummary(null);
        return;
      }
      setParsing(true);
      setError(null);
      try {
        const buffer = await file.arrayBuffer();
        processBuffer(buffer, file.name);
      } catch {
        setError(t.saveModal.errorUnknown);
        setParsing(false);
      }
    },
    [processBuffer, t.saveModal.errorUnknown, t.saveModal.errorUnsupportedExt]
  );

  useEffect(() => {
    if (!open) {
      setDragging(false);
      return;
    }
    closeButtonRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (open && preloadedFile) {
      void handleFile(preloadedFile);
      onClearPreloadedFile?.();
    }
  }, [open, preloadedFile, handleFile, onClearPreloadedFile]);

  if (!open) return null;

  const savePath =
    gta3DeGame.saveHints?.windowsPathHint ??
    '%USERPROFILE%\\Documents\\Rockstar Games\\GTA III Definitive Edition\\Profiles\\';
  const classicPath = gta3DeGame.saveHints?.classicPathHint ?? '%USERPROFILE%\\Documents\\GTA3 User Files\\';

  const handleCopyPath = async () => {
    try {
      await navigator.clipboard.writeText(savePath);
      setCopiedPath(true);
      onNotify(t.toasts.pathCopied, 'emerald');
      window.setTimeout(() => setCopiedPath(false), 1800);
    } catch {
      onNotify(savePath, 'amber');
    }
  };

  const handleLoadDemo68 = () => {
    const buffer = generateDemoGsgDeSave('midgame-68');
    processBuffer(buffer, 'GTA3SF1_demo68.sav');
  };

  const handleDownloadDemo = () => {
    const buffer = generateDemoGsgDeSave('midgame-68');
    const blob = new Blob([buffer], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'GTA3SF1_demo68.sav';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onNotify(t.toasts.demoDownloaded, 'amber');
  };

  const handleResetModal = () => {
    setSummary(null);
    setError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0E14]/80 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-upload-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) handleResetModal();
      }}
    >
      {/* Double-bezel outer frame */}
      <div className="atlas-modal-enter w-full max-w-2xl rounded-[1.75rem] border border-white/10 bg-white/[0.04] p-1.5 shadow-2xl">
        <div className="atlas-scroll max-h-[90dvh] overflow-y-auto rounded-[calc(1.75rem-0.375rem)] border border-white/10 bg-[#131823] p-5 sm:p-7">
          {/* Header */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 py-1 text-[11px] font-medium text-[#34D399]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.saveModal.privacyBanner}</span>
              </div>
              <h2
                id="save-upload-modal-title"
                className="font-display mt-3 text-2xl font-bold tracking-tight text-white"
              >
                {t.saveModal.title}
              </h2>
              <p className="mt-1 text-sm text-[#94A3B8]">{t.saveModal.subtitle}</p>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={handleResetModal}
              aria-label={t.garages.close}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-[#1B2230] text-[#94A3B8] transition-colors hover:border-white/20 hover:text-white focus-visible:ring-2 focus-visible:ring-[#F5A623]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Result state */}
          {summary ? (
            <div className="mt-6 space-y-5">
              <div className="rounded-2xl border border-[#10B981]/30 bg-[#10B981]/10 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#10B981]/20 text-[#34D399]">
                      <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="font-display text-lg font-semibold text-white">
                        {t.saveModal.successTitle}
                      </h3>
                      <p className="font-mono-num text-xs text-[#A7F3D0]">
                        {summary.result.telemetry.fileName} ·{' '}
                        {t.saveModal.parseLatency(summary.result.telemetry.parseTimeMs)}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-white/15 bg-[#0B0E14]/60 px-2.5 py-1 font-mono-num text-[11px] font-medium text-[#E2E8F0]">
                      {summary.result.telemetry.format === 'definitive-edition-gsg'
                        ? t.saveModal.formatGsgDe
                        : summary.result.telemetry.format === 'definitive-edition-gvas'
                          ? t.saveModal.formatGvas
                          : t.saveModal.formatClassic}
                    </span>
                    <span className="rounded-full bg-[#F5A623]/20 px-2.5 py-1 font-mono-num text-[11px] font-semibold text-[#FBBF24]">
                      {t.saveModal.diffAdded(summary.addedCount)} ·{' '}
                      {t.saveModal.diffTotal(summary.totalCount)}
                    </span>
                  </div>
                </div>

                {/* Sync stat pills */}
                <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {[
                    {
                      label: t.saveModal.summaryPackages,
                      value: `${summary.result.telemetry.hiddenPackagesFound}/${summary.result.telemetry.totalHiddenPackages}`,
                      color: '#F5A623',
                    },
                    {
                      label: t.saveModal.summaryRampages,
                      value: `${summary.result.telemetry.rampagesPassed}/${summary.result.telemetry.totalRampages}`,
                      color: '#EF4444',
                    },
                    {
                      label: t.saveModal.summaryStunts,
                      value: `${summary.result.telemetry.uniqueJumpsFound}/${summary.result.telemetry.totalUniqueJumps}`,
                      color: '#38BDF8',
                    },
                    {
                      label: t.saveModal.summaryChallenges,
                      value: `${summary.result.telemetry.challengesPassed}/${summary.result.telemetry.totalChallenges}`,
                      color: '#A78BFA',
                    },
                    {
                      label: t.saveModal.summaryGarages,
                      value: `${summary.result.telemetry.garageVehiclesDelivered}/${summary.result.telemetry.totalGarageVehicles}`,
                      color: '#10B981',
                    },
                    {
                      label: t.telemetry.money,
                      value: `$${summary.result.telemetry.money.toLocaleString(locale)}`,
                      color: '#34D399',
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-white/10 bg-[#0B0E14]/65 px-3 py-2.5 text-center"
                    >
                      <div className="text-[11px] text-[#94A3B8]">{item.label}</div>
                      <div
                        className="font-mono-num mt-0.5 text-sm font-bold"
                        style={{ color: item.color }}
                      >
                        {item.value}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#0B0E14]/45 px-3 py-2 text-xs text-[#CBD5E1]">
                  <span>
                    <span className="text-[#94A3B8]">{t.telemetry.currentIsland}: </span>
                    <strong className="text-white">
                      {t.islands[summary.result.telemetry.currentIsland]}
                    </strong>
                  </span>
                  {summary.result.telemetry.lastMissionPassed ? (
                    <span>
                      <span className="text-[#94A3B8]">{t.telemetry.lastMission}: </span>
                      <strong className="text-[#F5A623]">
                        {summary.result.telemetry.lastMissionPassed}
                      </strong>
                    </span>
                  ) : null}
                </div>
              </div>

              {summary.result.warnings.length > 0 ? (
                <div className="rounded-xl border border-[#F5A623]/30 bg-[#F5A623]/10 p-3.5 text-xs text-[#FDE68A]">
                  <div className="flex items-center gap-2 font-semibold">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t.saveModal.warningsTitle}</span>
                  </div>
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-[#FEF3C7]/90">
                    {summary.result.warnings.map((warning) => (
                      <li key={warning}>{warning}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="flex flex-wrap justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    handleResetModal();
                    onOpenTelemetry();
                  }}
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#1B2230] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:border-white/30"
                >
                  <FileCode2 className="h-4 w-4" aria-hidden="true" />
                  <span>{t.saveModal.openTelemetry}</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetModal}
                  className="inline-flex items-center gap-2 rounded-full bg-[#F5A623] px-5 py-2.5 text-sm font-semibold text-[#0B0E14] transition-transform hover:brightness-105 active:scale-[0.98]"
                >
                  <span>{t.saveModal.closeAndExplore}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-6 space-y-5">
              {/* Drop zone */}
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  const file = event.dataTransfer.files[0];
                  if (file) void handleFile(file);
                }}
                className={`relative rounded-2xl border-2 border-dashed p-7 text-center transition-all ${
                  dragging
                    ? 'border-[#F5A623] bg-[#F5A623]/10'
                    : 'border-white/15 bg-[#0B0E14]/55 hover:border-[#F5A623]/60'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".sav,.b"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void handleFile(file);
                    event.target.value = '';
                  }}
                />
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F5A623]/15 text-[#F5A623]">
                  <Upload className="h-6 w-6" aria-hidden="true" />
                </div>
                <p className="font-display mt-3 text-base font-semibold text-white">
                  {parsing ? t.saveModal.syncingTitle : t.saveModal.dropPrompt}
                </p>
                <p className="mt-1 text-xs text-[#94A3B8]">{t.saveModal.dropHint}</p>
                <button
                  type="button"
                  disabled={parsing}
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#F5A623] px-5 py-2.5 text-sm font-semibold text-[#0B0E14] transition-transform hover:brightness-105 active:scale-[0.98] disabled:opacity-60"
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  <span>{t.saveModal.selectFile}</span>
                </button>
              </div>

              {error ? (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3.5 text-sm text-[#FCA5A5]"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div>
                    <div className="font-semibold text-[#FECACA]">{t.saveModal.errorTitle}</div>
                    <p className="mt-0.5 text-xs">{error}</p>
                  </div>
                </div>
              ) : null}

              {/* Demo test bar */}
              <div className="rounded-2xl border border-white/10 bg-[#1B2230]/65 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#E2E8F0]">
                    <Sparkles className="h-4 w-4 text-[#F5A623]" aria-hidden="true" />
                    <span>{t.saveModal.demoTitle}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleLoadDemo68}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#F5A623]/15 px-3.5 py-1.5 text-xs font-semibold text-[#FBBF24] transition-colors hover:bg-[#F5A623]/25"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.saveModal.demoLoad68}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadDemo}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0B0E14]/60 px-3.5 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-white/30 hover:text-white"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.saveModal.demoDownloadSav}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Windows save path guide */}
              <div className="rounded-2xl border border-white/10 bg-[#0B0E14]/60 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                  {t.saveModal.pathsTitle}
                </h3>
                <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-white/10 bg-[#131823] px-3 py-2">
                  <code className="font-mono-num flex-1 overflow-x-auto whitespace-nowrap text-xs text-[#E2E8F0]">
                    {savePath}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopyPath()}
                    aria-label={t.saveModal.copyPath}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-[#1B2230] px-2.5 py-1.5 text-xs font-medium text-[#E2E8F0] transition-colors hover:border-[#F5A623]/50 hover:text-[#FBBF24]"
                  >
                    {copiedPath ? (
                      <Check className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span className="hidden sm:inline">{t.saveModal.copyPath}</span>
                  </button>
                </div>
                <p className="mt-2 text-xs text-[#94A3B8]">
                  <span className="font-medium text-[#CBD5E1]">{t.saveModal.classicPathLabel}</span>{' '}
                  <code className="font-mono-num text-[11px] text-[#94A3B8]">{classicPath}</code>
                </p>
                <p className="mt-1.5 text-[11px] text-[#64748B]">{t.saveModal.platformsNote}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
