import {
  Activity,
  ChevronLeft,
  Crosshair,
  HelpCircle,
  Layers,
  Minus,
  PanelLeft,
  Plus,
  ShieldCheck,
  Upload,
  User,
  Warehouse,
} from 'lucide-react';
import type { GameDefinition } from '@/core/types/game';
import { TRANSLATIONS } from '@/i18n/translations';
import { getUserInitials, useAuthStore } from '@/store/useAuthStore';
import { selectActiveProfile, useMapStore } from '@/store/useMapStore';
import { countGarageVehicles } from './marker-icons';

interface MapHudBarProps {
  game: GameDefinition;
  cursorCoords: { x: number; y: number } | null;
  onNavigateHub: () => void;
  onOpenUpload: () => void;
  onOpenTelemetry: () => void;
  onOpenGarages: () => void;
  onOpenShortcuts: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetView: () => void;
}

export function MapHudBar({
  game,
  cursorCoords,
  onNavigateHub,
  onOpenUpload,
  onOpenTelemetry,
  onOpenGarages,
  onOpenShortcuts,
  onZoomIn,
  onZoomOut,
  onResetView,
}: MapHudBarProps) {
  const locale = useMapStore((s) => s.locale);
  const setLocale = useMapStore((s) => s.setLocale);
  const activeLayerId = useMapStore((s) => s.activeLayerId);
  const setActiveLayerId = useMapStore((s) => s.setActiveLayerId);
  const sidebarOpen = useMapStore((s) => s.sidebarOpen);
  const toggleSidebar = useMapStore((s) => s.toggleSidebar);
  const profile = useMapStore(selectActiveProfile);
  const user = useAuthStore((s) => s.user);
  const openAuthModal = useAuthStore((s) => s.openAuthModal);
  const openSecurityModal = useAuthStore((s) => s.openSecurityModal);

  const t = TRANSLATIONS[locale];
  const isPt = locale === 'pt-BR';
  const userInitials = getUserInitials(user);
  const garageCounts = countGarageVehicles(game, profile.garageBitmasks);
  const telemetryPct = profile.lastTelemetry?.progressPercent;

  return (
    <>
      {/* Top Floating Cockpit Bar */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-1.5 p-2 sm:gap-2 sm:p-3.5">
        {/* Left group */}
        <div className="glass-panel pointer-events-auto flex shrink-0 items-center gap-1 rounded-2xl p-1 sm:gap-1.5 sm:p-1.5">
          <button
            type="button"
            onClick={onNavigateHub}
            aria-label={t.brand.backToHub}
            className="inline-flex items-center gap-1 rounded-xl px-1.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/10 sm:gap-1.5 sm:px-2.5"
          >
            <ChevronLeft className="h-4 w-4 shrink-0 text-[#F5A623]" aria-hidden="true" />
            <span className="font-display hidden tracking-tight min-[420px]:inline">
              Atlas<span className="text-[#F5A623]">GG</span>
            </span>
          </button>

          <span className="hidden h-5 w-px bg-white/10 sm:inline-block" aria-hidden="true" />

          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={t.map.toggleSidebar}
            aria-expanded={sidebarOpen}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-xl transition-colors ${
              sidebarOpen
                ? 'bg-[#F5A623]/15 text-[#FBBF24]'
                : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
            }`}
          >
            <PanelLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <span className="hidden px-1.5 text-xs font-medium text-[#94A3B8] sm:inline">
            {game.shortName}
          </span>
        </div>

        {/* Center/Right tactical actions */}
        <div className="glass-panel pointer-events-auto flex min-w-0 items-center gap-1 rounded-2xl p-1 sm:gap-1.5 sm:p-1.5">
          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#F5A623] px-2.5 py-1.5 text-xs font-bold text-[#0B0E14] shadow-sm transition-transform hover:brightness-105 active:scale-[0.98] sm:gap-1.5 sm:px-3"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">{t.map.importSave}</span>
            <span className="md:hidden">Save</span>
          </button>

          <button
            type="button"
            onClick={onOpenTelemetry}
            aria-label={t.map.telemetry}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-white/10 bg-[#1B2230]/80 px-2 py-1.5 text-xs font-medium text-[#E2E8F0] transition-colors hover:border-white/25 hover:text-white sm:gap-1.5 sm:px-2.5"
          >
            <Activity className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
            <span className="hidden lg:inline">{t.map.telemetry}</span>
            {telemetryPct !== undefined ? (
              <span className="font-mono-num rounded-full bg-[#F5A623]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#FBBF24]">
                {Math.round(telemetryPct)}%
              </span>
            ) : null}
          </button>

          <button
            type="button"
            onClick={onOpenGarages}
            aria-label={`${t.map.garages} (${garageCounts.delivered}/${garageCounts.total})`}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-white/10 bg-[#1B2230]/80 px-2 py-1.5 text-xs font-medium text-[#E2E8F0] transition-colors hover:border-[#10B981]/40 hover:text-[#6EE7B7] sm:gap-1.5 sm:px-2.5"
          >
            <Warehouse className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
            <span className="hidden xl:inline">{t.map.garages}</span>
            <span className="font-mono-num text-[11px] font-semibold text-[#6EE7B7]">
              {garageCounts.delivered}/{garageCounts.total}
            </span>
          </button>

          {/* Layer Segmented Toggle */}
          <div
            className="hidden items-center rounded-xl border border-white/10 bg-[#0B0E14]/70 p-0.5 sm:flex"
            role="group"
            aria-label={t.map.layerLabel}
          >
            <button
              type="button"
              onClick={() => setActiveLayerId('game')}
              aria-pressed={activeLayerId === 'game'}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                activeLayerId === 'game'
                  ? 'bg-[#1B2230] text-[#FBBF24]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Layers className="h-3 w-3" aria-hidden="true" />
              <span>{t.map.layerRadar}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveLayerId('colorful')}
              aria-pressed={activeLayerId === 'colorful'}
              className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                activeLayerId === 'colorful'
                  ? 'bg-[#1B2230] text-[#38BDF8]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              {t.map.layerColor}
            </button>
          </div>

          {/* Locale toggle */}
          <button
            type="button"
            onClick={() => setLocale(locale === 'pt-BR' ? 'en' : 'pt-BR')}
            aria-label={locale === 'pt-BR' ? 'Switch to English' : 'Mudar para Português'}
            className="font-mono-num hidden rounded-xl border border-white/10 bg-[#1B2230]/80 px-2.5 py-1.5 text-[11px] font-semibold text-[#CBD5E1] transition-colors hover:border-white/25 hover:text-white sm:inline-flex"
          >
            {locale === 'pt-BR' ? 'PT' : 'EN'}
          </button>

          {/* Security Center (sm+ keeps mobile top HUD <= 390px) */}
          <button
            type="button"
            onClick={() => openSecurityModal('posture')}
            aria-label={isPt ? 'Segurança e CVSS' : 'Security & CVSS'}
            title={isPt ? 'Centro de Segurança & CVSS v3.1' : 'Security Center & CVSS v3.1'}
            className="hidden h-8 w-8 items-center justify-center rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 text-[#34D399] transition-colors hover:border-[#10B981]/60 hover:bg-[#10B981]/20 sm:inline-flex"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </button>

          {/* Account (sm+ keeps mobile top HUD <= 390px) */}
          <button
            type="button"
            onClick={() => (user ? openSecurityModal('account') : openAuthModal('login'))}
            aria-label={
              user
                ? `${isPt ? 'Conta' : 'Account'}: ${user.displayName}`
                : isPt
                  ? 'Entrar ou criar conta'
                  : 'Sign in or create account'
            }
            title={
              user
                ? `${user.displayName} (${isPt ? 'Conta & Cloud Sync' : 'Account & Cloud Sync'})`
                : isPt
                  ? 'Entrar / Criar Conta'
                  : 'Sign In / Create Account'
            }
            className={`hidden h-8 w-8 items-center justify-center rounded-xl border transition-colors sm:inline-flex ${
              user
                ? 'border-[#F5A623]/50 bg-[#F5A623]/20 text-[#FDE68A]'
                : 'border-white/10 bg-[#1B2230]/80 text-[#CBD5E1] hover:border-[#F5A623]/50 hover:text-white'
            }`}
          >
            {user ? (
              <span className="font-mono-num text-[10px] font-bold">{userInitials}</span>
            ) : (
              <User className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          {/* Shortcuts */}
          <button
            type="button"
            onClick={onOpenShortcuts}
            aria-label={t.map.shortcuts}
            title={t.map.shortcuts}
            className="hidden h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[#1B2230]/80 text-[#94A3B8] transition-colors hover:border-white/25 hover:text-white sm:inline-flex"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Bottom-Right Coordinate Readout + Zoom Controls */}
      <div className="pointer-events-none fixed right-3 bottom-7 z-30 flex flex-col items-end gap-2 sm:right-4 sm:bottom-8">
        <div className="glass-panel pointer-events-auto flex flex-col overflow-hidden rounded-2xl">
          <button
            type="button"
            onClick={onZoomIn}
            aria-label={t.map.zoomIn}
            className="flex h-9 w-9 items-center justify-center text-[#CBD5E1] transition-colors hover:bg-white/10 hover:text-white"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="h-px w-full bg-white/10" aria-hidden="true" />
          <button
            type="button"
            onClick={onZoomOut}
            aria-label={t.map.zoomOut}
            className="flex h-9 w-9 items-center justify-center text-[#CBD5E1] transition-colors hover:bg-white/10 hover:text-white"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="h-px w-full bg-white/10" aria-hidden="true" />
          <button
            type="button"
            onClick={onResetView}
            aria-label={t.map.resetView}
            title={t.map.resetView}
            className="flex h-9 w-9 items-center justify-center text-[#F5A623] transition-colors hover:bg-white/10"
          >
            <Crosshair className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="glass-panel pointer-events-auto flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px]">
          <span className="text-[#64748B]">{t.map.coordsLabel}</span>
          <span className="font-mono-num min-w-[116px] text-right font-medium text-[#E2E8F0]">
            {cursorCoords
              ? `${cursorCoords.x.toFixed(0)}, ${cursorCoords.y.toFixed(0)}`
              : '— , —'}
          </span>
        </div>
      </div>
    </>
  );
}
