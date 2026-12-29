import { useMemo } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Compass,
  Github,
  Map as MapIcon,
  ShieldCheck,
  Sparkles,
  Upload,
  User,
} from 'lucide-react';
import { ProgressRing } from '@/components/ProgressRing';
import { gta3DeGame } from '@/games/gta3-de';
import { ROADMAP_GAMES } from '@/games/registry';
import { TRANSLATIONS } from '@/i18n/translations';
import { getUserInitials, useAuthStore } from '@/store/useAuthStore';
import { selectActiveProfile, useMapStore } from '@/store/useMapStore';
import { computeCompletionistSummary, countGarageVehicles } from '../map/marker-icons';

interface GameHubPageProps {
  onOpenMap: (openUpload?: boolean) => void;
}

export function GameHubPage({ onOpenMap }: GameHubPageProps) {
  const locale = useMapStore((s) => s.locale);
  const setLocale = useMapStore((s) => s.setLocale);
  const profile = useMapStore(selectActiveProfile);
  const user = useAuthStore((s) => s.user);
  const openAuthModal = useAuthStore((s) => s.openAuthModal);
  const openSecurityModal = useAuthStore((s) => s.openSecurityModal);
  const t = TRANSLATIONS[locale];
  const isPt = locale === 'pt-BR';
  const userInitials = getUserInitials(user);

  const collectedSet = useMemo(
    () => new Set(profile.collectedIds),
    [profile.collectedIds]
  );

  const completion = useMemo(
    () => computeCompletionistSummary(gta3DeGame, collectedSet),
    [collectedSet]
  );

  const garageCounts = useMemo(
    () => countGarageVehicles(gta3DeGame, profile.garageBitmasks),
    [profile.garageBitmasks]
  );

  return (
    <div className="atlas-grid-bg relative min-h-[100dvh] overflow-x-clip bg-[#0B0E14] text-[#F1F5F9]">
      {/* Ambient Liberty sodium glow */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-[540px]"
        style={{
          background:
            'radial-gradient(ellipse 62% 48% at 50% -6%, rgba(245, 166, 35, 0.16), rgba(16, 185, 129, 0.04) 45%, transparent 78%)',
        }}
        aria-hidden="true"
      />

      {/* Top Floating Navigation Bar */}
      <header className="sticky top-0 z-30 px-4 pt-4">
        <nav
          aria-label="Primary"
          className="glass-panel mx-auto flex max-w-6xl items-center justify-between gap-3 rounded-full px-4 py-2.5 sm:px-5"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5A623]/15 text-[#F5A623]">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-display text-base font-bold tracking-tight text-white">
              Atlas<span className="text-[#F5A623]">GG</span>
            </span>
            <span className="hidden items-center gap-1 rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#34D399] sm:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.brand.privacyBadge}</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => openSecurityModal('posture')}
              aria-label={isPt ? 'Segurança e CVSS' : 'Security & CVSS'}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 py-1.5 text-xs font-semibold text-[#6EE7B7] transition-colors hover:border-[#10B981]/60 hover:bg-[#10B981]/18 sm:px-3"
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">{isPt ? 'Segurança / CVSS' : 'Security / CVSS'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                user ? openSecurityModal('account') : openAuthModal('login')
              }
              aria-label={
                user
                  ? `${isPt ? 'Conta' : 'Account'}: ${user.displayName}`
                  : isPt
                    ? 'Entrar ou criar conta'
                    : 'Sign in or create account'
              }
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-semibold transition-colors sm:px-3 ${
                user
                  ? 'border-[#F5A623]/45 bg-[#F5A623]/15 text-[#FDE68A] hover:bg-[#F5A623]/25'
                  : 'border-white/15 bg-[#1B2230]/90 text-white hover:border-[#F5A623]/50'
              }`}
            >
              {user ? (
                <span className="font-mono-num flex h-4 w-4 items-center justify-center rounded-full bg-[#F5A623] text-[9px] font-bold text-[#0B0E14]">
                  {userInitials}
                </span>
              ) : (
                <User className="h-3.5 w-3.5 shrink-0 text-[#F5A623]" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {user ? (isPt ? 'Conta' : 'Account') : isPt ? 'Entrar' : 'Sign In'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setLocale(locale === 'pt-BR' ? 'en' : 'pt-BR')}
              aria-label={locale === 'pt-BR' ? 'Switch to English' : 'Mudar para Português'}
              className="font-mono-num rounded-full border border-white/12 bg-[#1B2230]/80 px-2.5 py-1.5 text-xs font-semibold text-[#E2E8F0] transition-colors hover:border-[#F5A623]/50 hover:text-[#FBBF24] sm:px-3"
            >
              {locale === 'pt-BR' ? 'PT' : 'EN'}
            </button>
            <a
              href="https://github.com"
              target="_blank"
              rel="noreferrer"
              aria-label={t.brand.githubAria}
              className="hidden h-8 w-8 items-center justify-center rounded-full border border-white/12 bg-[#1B2230]/80 text-[#CBD5E1] transition-colors hover:border-white/30 hover:text-white sm:flex"
            >
              <Github className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </nav>
      </header>

      <main className="relative mx-auto max-w-6xl px-4 pt-16 pb-24 sm:px-6 sm:pt-24">
        {/* Hero */}
        <section className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#F5A623]/30 bg-[#F5A623]/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FBBF24]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.hub.eyebrow}</span>
          </div>

          <h1 className="font-display mt-6 text-4xl font-bold leading-[1.06] tracking-tight text-white sm:text-6xl">
            {t.hub.headlineStart}{' '}
            <span className="bg-gradient-to-r from-[#F5A623] via-[#FBBF24] to-[#FDE68A] bg-clip-text text-transparent">
              {t.hub.headlineAccent}
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-[#94A3B8] sm:text-lg">
            {t.hub.subheadline}
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
            <button
              type="button"
              onClick={() => onOpenMap(false)}
              className="group inline-flex items-center gap-3 rounded-full bg-[#F5A623] py-2 pr-2 pl-6 text-sm font-bold text-[#0B0E14] shadow-[0_12px_36px_-10px_rgba(245,166,35,0.55)] transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:brightness-105 active:scale-[0.98]"
            >
              <span>{t.hub.ctaOpenMap}</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0B0E14]/15 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenMap(true)}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#131823]/90 px-6 py-3 text-sm font-semibold text-white transition-colors hover:border-[#F5A623]/50 hover:bg-[#1B2230]"
            >
              <Upload className="h-4 w-4 text-[#F5A623]" aria-hidden="true" />
              <span>{t.hub.ctaImportSave}</span>
            </button>
          </div>
        </section>

        {/* Featured Active Game Card (Double-Bezel) */}
        <section className="mt-16 sm:mt-20" aria-label={gta3DeGame.name}>
          <div className="rounded-[2rem] border border-white/10 bg-white/[0.03] p-1.5 shadow-2xl">
            <div className="relative overflow-hidden rounded-[calc(2rem-0.375rem)] border border-white/10 bg-[#131823] p-6 sm:p-10">
              <div
                className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full opacity-20 blur-3xl"
                style={{ backgroundColor: '#F5A623' }}
                aria-hidden="true"
              />

              <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
                <div className="max-w-xl">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/35 bg-[#10B981]/12 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#34D399]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" aria-hidden="true" />
                    <span>{t.hub.featuredBadge}</span>
                  </div>

                  <h2 className="font-display mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                    {gta3DeGame.name}
                  </h2>

                  <p className="mt-2 font-mono-num text-xs text-[#FBBF24] sm:text-sm">
                    {t.hub.featuredStats(
                      gta3DeGame.markers.length,
                      100,
                      20,
                      20,
                      garageCounts.total
                    )}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {gta3DeGame.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-white/10 bg-[#1B2230] px-3 py-1 text-xs font-medium text-[#CBD5E1]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  <div className="mt-7 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenMap(false)}
                      className="inline-flex items-center gap-2 rounded-full bg-[#F5A623] px-5 py-2.5 text-sm font-bold text-[#0B0E14] transition-transform hover:brightness-105 active:scale-[0.98]"
                    >
                      <MapIcon className="h-4 w-4" aria-hidden="true" />
                      <span>{t.hub.launchMap}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenMap(true)}
                      className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#1B2230] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:border-[#F5A623]/40"
                    >
                      <Upload className="h-4 w-4 text-[#F5A623]" aria-hidden="true" />
                      <span>{t.hub.importNow}</span>
                    </button>
                  </div>
                </div>

                {/* Live Progress Module */}
                <div className="flex items-center gap-5 rounded-3xl border border-white/10 bg-[#0B0E14]/70 p-6 sm:min-w-[290px]">
                  <ProgressRing
                    value={completion.collected}
                    max={completion.total}
                    size={96}
                    strokeWidth={7}
                    color={completion.percent >= 100 ? '#10B981' : '#F5A623'}
                    ariaLabel={`${t.hub.activeProgressLabel}: ${completion.percent}%`}
                  >
                    <span className="font-mono-num text-xl font-bold text-white">
                      {Math.round(completion.percent)}%
                    </span>
                  </ProgressRing>
                  <div>
                    <div className="text-[11px] font-medium uppercase tracking-wider text-[#94A3B8]">
                      {t.hub.activeProgressLabel}
                    </div>
                    <div className="font-display mt-1 text-base font-bold text-white">
                      {profile.name}
                    </div>
                    <div className="font-mono-num mt-1 text-sm font-semibold text-[#FBBF24]">
                      {completion.collected} / {completion.total}
                    </div>
                    <div className="font-mono-num mt-0.5 text-xs text-[#6EE7B7]">
                      {t.garages.deliveredLabel(garageCounts.delivered, garageCounts.total)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Multi-Game Roadmap */}
        <section className="mt-20" aria-labelledby="roadmap-heading">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <h2
                id="roadmap-heading"
                className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl"
              >
                {t.hub.roadmapTitle}
              </h2>
              <p className="mt-1 text-sm text-[#94A3B8]">{t.hub.roadmapSubtitle}</p>
            </div>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ROADMAP_GAMES.map((entry) => (
              <article
                key={entry.id}
                className="flex flex-col rounded-3xl border border-white/[0.08] bg-[#131823]/70 p-5 transition-colors hover:border-white/20"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{
                      backgroundColor: entry.accentColor,
                      boxShadow: `0 0 12px ${entry.accentColor}70`,
                    }}
                    aria-hidden="true"
                  />
                  <span className="rounded-full border border-white/10 bg-[#1B2230] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                    {t.hub.comingSoon}
                  </span>
                </div>
                <h3 className="font-display mt-4 text-base font-bold text-white">{entry.name}</h3>
                <p className="mt-1 flex-1 text-xs leading-relaxed text-[#94A3B8]">
                  {locale === 'pt-BR' ? entry.subtitle.ptBR : entry.subtitle.en}
                </p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {entry.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-[#0B0E14]/70 px-2.5 py-0.5 text-[10px] font-medium text-[#CBD5E1]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Comparison Table */}
        <section className="mt-20" aria-labelledby="compare-heading">
          <div className="max-w-2xl">
            <h2
              id="compare-heading"
              className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl"
            >
              {t.hub.compareTitle}
            </h2>
            <p className="mt-1 text-sm text-[#94A3B8]">{t.hub.compareSubtitle}</p>
          </div>

          <div className="mt-7 overflow-hidden rounded-3xl border border-white/10 bg-[#131823]/80">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 bg-[#0B0E14]/55 text-xs uppercase tracking-wider text-[#94A3B8]">
                    <th scope="col" className="px-5 py-4 font-semibold">
                      {t.hub.compareFeature}
                    </th>
                    <th scope="col" className="px-5 py-4 font-bold text-[#FBBF24]">
                      AtlasGG
                    </th>
                    <th scope="col" className="px-5 py-4 font-semibold">
                      MapGenie
                    </th>
                    <th scope="col" className="px-5 py-4 font-semibold">
                      GTASnP
                    </th>
                    <th scope="col" className="px-5 py-4 font-semibold">
                      Wand
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {t.hub.compareRows.map((row) => (
                    <tr key={row.feature} className="transition-colors hover:bg-white/[0.02]">
                      <th scope="row" className="px-5 py-3.5 font-medium text-[#E2E8F0]">
                        {row.feature}
                      </th>
                      <td className="px-5 py-3.5">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#34D399]">
                          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>{row.atlas}</span>
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-[#94A3B8]">{row.mapgenie}</td>
                      <td className="px-5 py-3.5 text-[#94A3B8]">{row.gtasnp}</td>
                      <td className="px-5 py-3.5 text-[#94A3B8]">{row.wand}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.08] bg-[#0B0E14]/80 px-4 py-8 text-center text-xs text-[#64748B]">
        <p>{t.hub.footerNote}</p>
        <p className="mt-1">{t.hub.openSourceNote}</p>
      </footer>
    </div>
  );
}
