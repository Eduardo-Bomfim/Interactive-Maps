import { useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Eye,
  EyeOff,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Route,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import { ProgressRing } from '@/components/ProgressRing';
import type {
  GameDefinition,
  IslandId,
  MarkerCategoryDefinition,
  MarkerGroupId,
} from '@/core/types/game';
import { TRANSLATIONS } from '@/i18n/translations';
import { getUserInitials, useAuthStore } from '@/store/useAuthStore';
import {
  type IslandFilter,
  selectActiveProfile,
  useMapStore,
} from '@/store/useMapStore';
import {
  computeCategoryStats,
  computeCompletionistSummary,
} from './marker-icons';
import type { OptimizedRoute } from './route-optimizer';

interface MapSidebarProps {
  game: GameDefinition;
  open: boolean;
  onCloseMobile: () => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  optimizedRoute: OptimizedRoute | null;
  onSelectIslandFocus: (island: IslandFilter) => void;
  onFocusCoords: (lat: number, lng: number) => void;
  onNotify: (message: string, tone?: 'amber' | 'emerald' | 'crimson') => void;
}

const GROUP_ORDER: readonly MarkerGroupId[] = [
  'collectibles',
  'challenges',
  'world',
  'services',
  'pickups',
] as const;

export function MapSidebar({
  game,
  open,
  onCloseMobile,
  searchInputRef,
  optimizedRoute,
  onSelectIslandFocus,
  onFocusCoords,
  onNotify,
}: MapSidebarProps) {
  const locale = useMapStore((s) => s.locale);
  const profiles = useMapStore((s) => s.profiles);
  const activeProfile = useMapStore(selectActiveProfile);
  const visibleCategories = useMapStore((s) => s.visibleCategories);
  const showCustomPins = useMapStore((s) => s.showCustomPins);
  const selectedIsland = useMapStore((s) => s.selectedIsland);
  const hideCollected = useMapStore((s) => s.hideCollected);
  const routeEnabled = useMapStore((s) => s.routeEnabled);
  const searchQuery = useMapStore((s) => s.searchQuery);

  const toggleCategory = useMapStore((s) => s.toggleCategory);
  const setAllCategoriesVisible = useMapStore((s) => s.setAllCategoriesVisible);
  const toggleShowCustomPins = useMapStore((s) => s.toggleShowCustomPins);
  const setSelectedIsland = useMapStore((s) => s.setSelectedIsland);
  const toggleHideCollected = useMapStore((s) => s.toggleHideCollected);
  const toggleRouteEnabled = useMapStore((s) => s.toggleRouteEnabled);
  const setSearchQuery = useMapStore((s) => s.setSearchQuery);
  const switchProfile = useMapStore((s) => s.switchProfile);
  const createProfile = useMapStore((s) => s.createProfile);
  const renameProfile = useMapStore((s) => s.renameProfile);
  const deleteProfile = useMapStore((s) => s.deleteProfile);
  const resetActiveProfile = useMapStore((s) => s.resetActiveProfile);
  const deleteCustomPin = useMapStore((s) => s.deleteCustomPin);
  const exportBackupJson = useMapStore((s) => s.exportBackupJson);
  const importBackupJson = useMapStore((s) => s.importBackupJson);

  const t = TRANSLATIONS[locale];
  const isPt = locale === 'pt-BR';
  const authUser = useAuthStore((s) => s.user);
  const openAuthModal = useAuthStore((s) => s.openAuthModal);
  const openSecurityModal = useAuthStore((s) => s.openSecurityModal);
  const authInitials = getUserInitials(authUser);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const [profileMode, setProfileMode] = useState<'none' | 'create' | 'rename'>('none');
  const [profileDraftName, setProfileDraftName] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const collectedSet = useMemo(
    () => new Set(activeProfile.collectedIds),
    [activeProfile.collectedIds]
  );

  const categoryStats = useMemo(
    () => computeCategoryStats(game.markers, collectedSet),
    [game.markers, collectedSet]
  );

  const completion = useMemo(
    () => computeCompletionistSummary(game, collectedSet),
    [game, collectedSet]
  );

  const groupedCategories = useMemo(() => {
    const map = new Map<MarkerGroupId, MarkerCategoryDefinition[]>();
    for (const group of GROUP_ORDER) {
      map.set(group, []);
    }
    for (const cat of game.categories) {
      const list = map.get(cat.group);
      if (list) list.push(cat);
    }
    return map;
  }, [game.categories]);

  const handleProfileSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = profileDraftName.trim();
    if (!trimmed) return;
    if (profileMode === 'create') {
      createProfile(trimmed);
      onNotify(t.toasts.profileCreated, 'emerald');
    } else if (profileMode === 'rename') {
      renameProfile(activeProfile.id, trimmed);
    }
    setProfileDraftName('');
    setProfileMode('none');
  };

  const handleExportJson = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `atlasgg-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onNotify(t.toasts.backupExported, 'emerald');
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const ok = importBackupJson(text);
      onNotify(ok ? t.toasts.backupImported : t.toasts.backupInvalid, ok ? 'emerald' : 'crimson');
    } catch {
      onNotify(t.toasts.backupInvalid, 'crimson');
    }
  };

  const islandOptions: readonly { id: IslandFilter; label: string }[] = [
    { id: 'all', label: t.map.allIslands },
    { id: 'portland', label: 'Portland' },
    { id: 'staunton', label: 'Staunton' },
    { id: 'shoreside', label: 'Shoreside' },
  ];

  const handleIslandClick = (id: IslandFilter) => {
    setSelectedIsland(id);
    onSelectIslandFocus(id);
  };

  return (
    <>
      {/* Mobile backdrop */}
      {open ? (
        <div
          className="fixed inset-0 z-30 bg-[#0B0E14]/65 backdrop-blur-[2px] lg:hidden lg:pointer-events-none"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      ) : null}

      <aside
        aria-label={t.map.completionTitle}
        className={`glass-panel fixed inset-y-0 left-0 z-40 flex w-[328px] max-w-[90vw] flex-col border-r border-white/10 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] lg:top-16 lg:bottom-4 lg:left-4 lg:h-[calc(100dvh-5rem)] lg:w-[316px] lg:rounded-3xl lg:border ${
          open ? 'translate-x-0' : '-translate-x-full lg:-translate-x-[calc(100%+2rem)]'
        }`}
      >
        {/* Top Profile Header */}
        <div className="border-b border-white/[0.08] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#94A3B8]">
              <User className="h-3.5 w-3.5 text-[#F5A623]" aria-hidden="true" />
              <span>{t.profiles.label}</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setProfileDraftName('');
                  setProfileMode(profileMode === 'create' ? 'none' : 'create');
                }}
                aria-label={t.profiles.newProfile}
                title={t.profiles.newProfile}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-[#1B2230]/80 text-[#CBD5E1] transition-colors hover:border-[#F5A623]/50 hover:text-[#FBBF24]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileDraftName(activeProfile.name);
                  setProfileMode(profileMode === 'rename' ? 'none' : 'rename');
                }}
                aria-label={t.profiles.renameProfile}
                title={t.profiles.renameProfile}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-[#1B2230]/80 text-[#CBD5E1] transition-colors hover:border-white/25 hover:text-white"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const deleted = deleteProfile(activeProfile.id);
                  if (!deleted) onNotify(t.profiles.cannotDeleteLast, 'amber');
                }}
                disabled={profiles.length <= 1}
                aria-label={t.profiles.deleteProfile}
                title={profiles.length <= 1 ? t.profiles.cannotDeleteLast : t.profiles.deleteProfile}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-[#1B2230]/80 text-[#94A3B8] transition-colors hover:border-[#EF4444]/40 hover:text-[#FCA5A5] disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label={t.map.toggleSidebar}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-[#1B2230]/80 text-[#94A3B8] hover:text-white lg:hidden"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <label className="sr-only" htmlFor="atlas-profile-select">
            {t.profiles.label}
          </label>
          <select
            id="atlas-profile-select"
            value={activeProfile.id}
            onChange={(event) => switchProfile(event.target.value)}
            className="mt-2 w-full rounded-xl border border-white/10 bg-[#0B0E14]/80 px-3 py-2 text-xs font-medium text-white focus:border-[#F5A623] focus:outline-none"
          >
            {profiles.map((profile) => (
              <option key={profile.id} value={profile.id} className="bg-[#131823]">
                {profile.name}
              </option>
            ))}
          </select>

          {profileMode !== 'none' ? (
            <form onSubmit={handleProfileSubmit} className="mt-2 flex gap-1.5">
              <input
                type="text"
                autoFocus
                value={profileDraftName}
                onChange={(event) => setProfileDraftName(event.target.value)}
                placeholder={t.profiles.namePlaceholder}
                className="min-w-0 flex-1 rounded-lg border border-[#F5A623]/50 bg-[#0B0E14] px-2.5 py-1.5 text-xs text-white placeholder:text-[#64748B] focus:outline-none"
              />
              <button
                type="submit"
                aria-label={profileMode === 'create' ? t.profiles.create : t.profiles.save}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F5A623] text-[#0B0E14] hover:brightness-105"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          ) : null}

          {/* Completionist Ring Card */}
          <div className="mt-3.5 flex items-center gap-3.5 rounded-2xl border border-white/[0.08] bg-[#1B2230]/60 p-3">
            <ProgressRing
              value={completion.collected}
              max={completion.total}
              size={60}
              strokeWidth={5}
              color={completion.percent >= 100 ? '#10B981' : '#F5A623'}
              ariaLabel={`${t.map.completionTitle}: ${completion.percent}%`}
            >
              <span className="font-mono-num text-xs font-bold text-white">
                {Math.round(completion.percent)}%
              </span>
            </ProgressRing>
            <div className="min-w-0 flex-1">
              <div className="font-display text-sm font-bold text-white">
                {t.map.completionTitle}
              </div>
              <div className="font-mono-num text-xs font-semibold text-[#FBBF24]">
                {completion.collected} / {completion.total}
              </div>
              <p className="mt-0.5 text-[10px] leading-tight text-[#94A3B8]">
                {t.map.completionSubtitle}
              </p>
            </div>
          </div>
        </div>

        {/* Scrollable Filter Body */}
        <div className="atlas-scroll flex-1 space-y-4 overflow-y-auto p-4">
          {/* Search */}
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={t.map.searchPlaceholder}
              aria-label={t.map.searchPlaceholder}
              className="w-full rounded-xl border border-white/10 bg-[#0B0E14]/75 py-2 pr-8 pl-9 text-xs text-white placeholder:text-[#64748B] focus:border-[#F5A623]/70 focus:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={t.map.clearSearch}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-[#94A3B8] hover:text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          {/* Island Filter Pills */}
          <div className="grid grid-cols-4 gap-1 rounded-xl border border-white/10 bg-[#0B0E14]/60 p-1">
            {islandOptions.map((item) => {
              const active = selectedIsland === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleIslandClick(item.id)}
                  className={`rounded-lg px-1 py-1.5 text-[10px] font-semibold transition-colors ${
                    active
                      ? 'bg-[#F5A623] text-[#0B0E14]'
                      : 'text-[#94A3B8] hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Quick Action Controls */}
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={toggleHideCollected}
                aria-pressed={hideCollected}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-semibold transition-colors ${
                  hideCollected
                    ? 'border-[#10B981]/50 bg-[#10B981]/15 text-[#6EE7B7]'
                    : 'border-white/10 bg-[#1B2230]/70 text-[#CBD5E1] hover:border-white/20'
                }`}
              >
                {hideCollected ? (
                  <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">{t.map.hideCollected}</span>
              </button>

              <button
                type="button"
                onClick={toggleRouteEnabled}
                aria-pressed={routeEnabled}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-semibold transition-colors ${
                  routeEnabled
                    ? 'border-[#F5A623]/60 bg-[#F5A623]/15 text-[#FBBF24]'
                    : 'border-white/10 bg-[#1B2230]/70 text-[#CBD5E1] hover:border-white/20'
                }`}
              >
                <Route className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{t.map.routeOptimizer}</span>
              </button>
            </div>

            {routeEnabled && optimizedRoute ? (
              <div className="font-mono-num flex items-center justify-between rounded-xl border border-[#F5A623]/30 bg-[#F5A623]/10 px-3 py-1.5 text-[11px] text-[#FDE68A]">
                <span>
                  {optimizedRoute.waypoints.length > 0
                    ? t.map.routeActiveSummary(
                        optimizedRoute.waypoints.length,
                        optimizedRoute.totalDistanceWorld.toLocaleString(
                          locale === 'pt-BR' ? 'pt-BR' : 'en-US'
                        )
                      )
                    : t.map.routeEmpty}
                </span>
              </div>
            ) : null}

            <div className="flex items-center justify-end gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => setAllCategoriesVisible(true)}
                className="text-[#94A3B8] transition-colors hover:text-[#FBBF24]"
              >
                {t.map.selectAll}
              </button>
              <span className="text-white/20">·</span>
              <button
                type="button"
                onClick={() => setAllCategoriesVisible(false)}
                className="text-[#94A3B8] transition-colors hover:text-[#FBBF24]"
              >
                {t.map.selectNone}
              </button>
            </div>
          </div>

          {/* Grouped Categories */}
          <div className="space-y-4">
            {GROUP_ORDER.map((groupId) => {
              const items = groupedCategories.get(groupId) ?? [];
              if (items.length === 0) return null;
              return (
                <section key={groupId} aria-label={t.map.groupLabels[groupId]}>
                  <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">
                    {t.map.groupLabels[groupId]}
                  </h3>
                  <div className="space-y-1.5">
                    {items.map((cat) => {
                      const visible = visibleCategories.includes(cat.id);
                      const stats = categoryStats.get(cat.id) ?? { collected: 0, total: 0 };
                      const pct = stats.total > 0 ? (stats.collected / stats.total) * 100 : 0;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => toggleCategory(cat.id)}
                          aria-pressed={visible}
                          className={`group w-full rounded-xl border px-3 py-2 text-left transition-all ${
                            visible
                              ? 'border-white/12 bg-[#1B2230]/80 text-white'
                              : 'border-white/[0.05] bg-[#0B0E14]/35 text-[#64748B] hover:border-white/10 hover:text-[#CBD5E1]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full transition-opacity"
                                style={{
                                  backgroundColor: cat.color,
                                  opacity: visible ? 1 : 0.35,
                                  boxShadow: visible ? `0 0 8px ${cat.color}80` : 'none',
                                }}
                              />
                              <span className="truncate text-xs font-medium">
                                {locale === 'pt-BR' ? cat.label.ptBR : cat.label.en}
                              </span>
                            </div>
                            <span className="font-mono-num shrink-0 text-[11px] font-semibold text-[#94A3B8]">
                              {cat.countsTowardCompletion
                                ? `${stats.collected}/${stats.total}`
                                : stats.total}
                            </span>
                          </div>
                          {cat.countsTowardCompletion ? (
                            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/[0.07]">
                              <div
                                className="h-full rounded-full transition-all duration-500"
                                style={{
                                  width: `${Math.min(100, pct)}%`,
                                  backgroundColor: cat.color,
                                  opacity: visible ? 1 : 0.4,
                                }}
                              />
                            </div>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}

            {/* Custom Pins section */}
            <section aria-label={t.map.groupLabels.custom}>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">
                  {t.map.groupLabels.custom}
                </h3>
                <button
                  type="button"
                  onClick={toggleShowCustomPins}
                  className="text-[10px] font-medium text-[#94A3B8] hover:text-[#FBBF24]"
                >
                  {showCustomPins ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                </button>
              </div>
              {activeProfile.customPins.length === 0 ? (
                <p className="rounded-xl border border-dashed border-white/10 bg-[#0B0E14]/40 p-3 text-[11px] text-[#64748B]">
                  {t.map.emptyCustomPins}
                </p>
              ) : (
                <div className="space-y-1.5">
                  {activeProfile.customPins.map((pin) => (
                    <div
                      key={pin.id}
                      className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#1B2230]/60 px-2.5 py-2"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onFocusCoords(pin.lat, pin.lng);
                          onCloseMobile();
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        <MapPin
                          className="h-3.5 w-3.5 shrink-0"
                          style={{ color: pin.color }}
                          aria-hidden="true"
                        />
                        <span className="truncate text-xs text-[#E2E8F0]">{pin.title}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCustomPin(pin.id)}
                        aria-label={t.map.deletePin}
                        className="rounded-md p-1 text-[#64748B] hover:bg-[#EF4444]/15 hover:text-[#FCA5A5]"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="border-t border-white/[0.08] p-3">
          {/* Mobile-only Account & Security shortcuts (keeps top HUD <= 390px) */}
          <div className="mb-2.5 grid grid-cols-2 gap-1.5 sm:hidden">
            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                openSecurityModal('posture');
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 px-2 py-2 text-[11px] font-semibold text-[#6EE7B7]"
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{isPt ? 'Segurança' : 'Security'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                if (authUser) openSecurityModal('account');
                else openAuthModal('login');
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[11px] font-semibold ${
                authUser
                  ? 'border-[#F5A623]/40 bg-[#F5A623]/15 text-[#FDE68A]'
                  : 'border-white/12 bg-[#1B2230]/80 text-[#E2E8F0]'
              }`}
            >
              {authUser ? (
                <span className="font-mono-num flex h-4 w-4 items-center justify-center rounded-full bg-[#F5A623] text-[9px] font-bold text-[#0B0E14]">
                  {authInitials}
                </span>
              ) : (
                <User className="h-3.5 w-3.5 shrink-0 text-[#F5A623]" aria-hidden="true" />
              )}
              <span className="truncate">
                {authUser ? (isPt ? 'Conta' : 'Account') : isPt ? 'Entrar' : 'Sign In'}
              </span>
            </button>
          </div>

          {confirmReset ? (
            <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3">
              <p className="text-xs font-semibold text-[#FECACA]">{t.map.resetConfirmTitle}</p>
              <p className="mt-1 text-[11px] text-[#FCA5A5]">{t.map.resetConfirmDesc}</p>
              <div className="mt-2.5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-lg border border-white/15 px-2.5 py-1 text-[11px] text-[#E2E8F0]"
                >
                  {t.map.cancel}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetActiveProfile();
                    setConfirmReset(false);
                    onNotify(t.toasts.profileReset, 'amber');
                  }}
                  className="rounded-lg bg-[#EF4444] px-2.5 py-1 text-[11px] font-semibold text-white"
                >
                  {t.map.confirm}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-white/10 bg-[#1B2230]/70 px-2 py-2 text-[10px] font-medium text-[#CBD5E1] transition-colors hover:border-white/25 hover:text-white"
              >
                <Download className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="truncate">{t.map.exportJson}</span>
              </button>
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-white/10 bg-[#1B2230]/70 px-2 py-2 text-[10px] font-medium text-[#CBD5E1] transition-colors hover:border-white/25 hover:text-white"
              >
                <Upload className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="truncate">{t.map.importJson}</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-white/10 bg-[#1B2230]/70 px-2 py-2 text-[10px] font-medium text-[#94A3B8] transition-colors hover:border-[#EF4444]/40 hover:text-[#FCA5A5]"
              >
                <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="truncate">{t.map.resetProfile}</span>
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void handleImportJson(file);
                  event.target.value = '';
                }}
              />
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

// Re-export helper type so MapWorkspace imports remain crisp
export type { IslandId };
