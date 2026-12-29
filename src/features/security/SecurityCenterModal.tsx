import { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  CloudDownload,
  CloudUpload,
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  MonitorSmartphone,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ATLASGG_THREAT_MATRIX,
  calculateCvssV31,
  type CvssAttackComplexity,
  type CvssAttackVector,
  type CvssImpact,
  type CvssMetrics,
  type CvssPrivilegesRequired,
  type CvssScope,
  type CvssSeverity,
  type CvssUserInteraction,
} from '@/core/security/cvss';
import { useDialogA11y } from '@/features/auth/useDialogA11y';
import { AuthApiError, type MfaSetupResponse } from '@/services/auth-client';
import { type SecurityModalTab, useAuthStore } from '@/store/useAuthStore';
import { useMapStore } from '@/store/useMapStore';

interface SecurityCenterModalProps {
  onNotify?: (message: string, tone?: 'amber' | 'emerald' | 'crimson') => void;
}

const DEFAULT_METRICS: CvssMetrics = {
  AV: 'N',
  AC: 'L',
  PR: 'N',
  UI: 'N',
  S: 'U',
  C: 'H',
  I: 'H',
  A: 'H',
};

const SEVERITY_BADGE_STYLES: Readonly<Record<CvssSeverity, string>> = {
  None: 'border-white/15 bg-white/5 text-[#94A3B8]',
  Low: 'border-[#38BDF8]/40 bg-[#38BDF8]/12 text-[#7DD3FC]',
  Medium: 'border-[#F5A623]/40 bg-[#F5A623]/12 text-[#FBBF24]',
  High: 'border-[#FB923C]/45 bg-[#FB923C]/12 text-[#FDBA74]',
  Critical: 'border-[#EF4444]/50 bg-[#EF4444]/15 text-[#FCA5A5]',
};

function severityLabel(severity: CvssSeverity, isPt: boolean): string {
  if (!isPt) return severity;
  if (severity === 'None') return 'Nenhum';
  if (severity === 'Low') return 'Baixo';
  if (severity === 'Medium') return 'Médio';
  if (severity === 'High') return 'Alto';
  return 'Crítico';
}

function summarizeUserAgent(ua: string | null, isPt: boolean): string {
  if (!ua) return isPt ? 'Dispositivo desconhecido' : 'Unknown device';
  let browser = 'Browser';
  if (ua.includes('Edg/')) browser = 'Edge';
  else if (ua.includes('Chrome/')) browser = 'Chrome';
  else if (ua.includes('Firefox/')) browser = 'Firefox';
  else if (ua.includes('Safari/')) browser = 'Safari';

  let os = 'Desktop';
  if (ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS';
  else if (ua.includes('Android')) os = 'Android';
  else if (ua.includes('Windows')) os = 'Windows';
  else if (ua.includes('Mac OS')) os = 'macOS';
  else if (ua.includes('Linux')) os = 'Linux';

  return `${browser} · ${os}`;
}

function formatDateTime(iso: string | null, locale: 'pt-BR' | 'en'): string {
  if (!iso) return '—';
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return iso;
  return new Date(parsed).toLocaleString(locale === 'pt-BR' ? 'pt-BR' : 'en-US', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

function SegmentedMetric<T extends string>({
  code,
  label,
  value,
  options,
  onChange,
}: {
  code: string;
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (next: T) => void;
}) {
  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#0B0E14]/65 p-2.5">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[#CBD5E1]">{label}</span>
        <span className="font-mono-num text-[10px] font-bold text-[#64748B]">{code}</span>
      </div>
      <div className="flex flex-wrap gap-1" role="group" aria-label={label}>
        {options.map((opt) => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(opt.value)}
              className={`flex-1 rounded-lg border px-2 py-1 text-[10px] font-semibold whitespace-nowrap transition-colors ${
                active
                  ? 'border-[#F5A623]/60 bg-[#F5A623]/20 text-[#FDE68A]'
                  : 'border-white/[0.06] bg-[#131823] text-[#94A3B8] hover:border-white/20 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function SecurityCenterModal({ onNotify }: SecurityCenterModalProps) {
  const locale = useMapStore((s) => s.locale);
  const isPt = locale === 'pt-BR';

  const open = useAuthStore((s) => s.securityModalOpen);
  const tab = useAuthStore((s) => s.securityModalTab);
  const setTab = useAuthStore((s) => s.setSecurityModalTab);
  const close = useAuthStore((s) => s.closeSecurityModal);
  const openAuthModal = useAuthStore((s) => s.openAuthModal);
  const showRecoveryCodes = useAuthStore((s) => s.showRecoveryCodes);

  const user = useAuthStore((s) => s.user);
  const mfa = useAuthStore((s) => s.mfa);
  const sessions = useAuthStore((s) => s.sessions);
  const auditLogs = useAuthStore((s) => s.auditLogs);
  const posture = useAuthStore((s) => s.posture);
  const ssoProviders = useAuthStore((s) => s.ssoProviders);
  const apiAvailable = useAuthStore((s) => s.apiAvailable);

  const syncStatus = useAuthStore((s) => s.syncStatus);
  const lastSyncAt = useAuthStore((s) => s.lastSyncAt);
  const syncVersion = useAuthStore((s) => s.syncVersion);
  const syncError = useAuthStore((s) => s.syncError);

  const logout = useAuthStore((s) => s.logout);
  const logoutAll = useAuthStore((s) => s.logoutAll);
  const setupMfa = useAuthStore((s) => s.setupMfa);
  const verifyMfa = useAuthStore((s) => s.verifyMfa);
  const disableMfa = useAuthStore((s) => s.disableMfa);
  const pushCloudSync = useAuthStore((s) => s.pushCloudSync);
  const pullCloudSync = useAuthStore((s) => s.pullCloudSync);

  const [metrics, setMetrics] = useState<CvssMetrics>(DEFAULT_METRICS);
  const [selectedThreatId, setSelectedThreatId] = useState<string>('T3');
  const [copiedVector, setCopiedVector] = useState(false);

  const [mfaSetupData, setMfaSetupData] = useState<MfaSetupResponse | null>(null);
  const [mfaCodeInput, setMfaCodeInput] = useState('');
  const [mfaDisablePassword, setMfaDisablePassword] = useState('');
  const [mfaDisableTotp, setMfaDisableTotp] = useState('');
  const [mfaBusy, setMfaBusy] = useState(false);
  const [mfaMessage, setMfaMessage] = useState<string | null>(null);
  const [mfaError, setMfaError] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);

  const [sessionBusy, setSessionBusy] = useState(false);

  const { containerRef, initialFocusRef } = useDialogA11y(open, close, true);

  const cvssResult = useMemo(() => calculateCvssV31(metrics), [metrics]);

  if (!open) return null;

  const tabs: readonly { id: SecurityModalTab; label: string; icon: typeof ShieldCheck }[] = [
    {
      id: 'posture',
      label: isPt ? 'Postura & Controles' : 'Posture & Controls',
      icon: ShieldCheck,
    },
    {
      id: 'cvss',
      label: isPt ? 'Calculadora & Matriz CVSS v3.1' : 'CVSS v3.1 Calculator & Matrix',
      icon: ShieldAlert,
    },
    {
      id: 'account',
      label: isPt ? 'Cloud Sync, MFA & Sessões' : 'Cloud Sync, MFA & Sessions',
      icon: MonitorSmartphone,
    },
  ];

  const handleCopyVector = async () => {
    try {
      await navigator.clipboard.writeText(cvssResult.vector);
      setCopiedVector(true);
      window.setTimeout(() => setCopiedVector(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleCopySecret = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSecret(true);
      window.setTimeout(() => setCopiedSecret(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handlePushSync = async () => {
    try {
      const res = await pushCloudSync();
      onNotify?.(
        isPt
          ? `Progresso enviado para nuvem (v${res.version}).`
          : `Progress pushed to cloud (v${res.version}).`,
        'emerald'
      );
    } catch (err) {
      const msg = err instanceof AuthApiError ? err.message : isPt ? 'Falha ao enviar.' : 'Push failed.';
      onNotify?.(msg, 'crimson');
    }
  };

  const handlePullSync = async () => {
    try {
      const res = await pullCloudSync();
      if (!res.hasData) {
        onNotify?.(isPt ? 'Nenhum backup salvo na nuvem ainda.' : 'No cloud backup saved yet.', 'amber');
      } else if (res.imported) {
        onNotify?.(
          isPt
            ? `Progresso restaurado da nuvem (v${res.version}).`
            : `Progress restored from cloud (v${res.version}).`,
          'emerald'
        );
      } else {
        onNotify?.(isPt ? 'Backup na nuvem inválido.' : 'Invalid cloud backup payload.', 'crimson');
      }
    } catch (err) {
      const msg = err instanceof AuthApiError ? err.message : isPt ? 'Falha ao restaurar.' : 'Pull failed.';
      onNotify?.(msg, 'crimson');
    }
  };

  const handleStartMfaSetup = async () => {
    setMfaBusy(true);
    setMfaError(null);
    setMfaMessage(null);
    try {
      const data = await setupMfa();
      setMfaSetupData(data);
    } catch (err) {
      setMfaError(err instanceof Error ? err.message : isPt ? 'Erro ao iniciar MFA.' : 'Failed to start MFA.');
    } finally {
      setMfaBusy(false);
    }
  };

  const handleVerifyMfa = async (event: React.FormEvent) => {
    event.preventDefault();
    setMfaBusy(true);
    setMfaError(null);
    try {
      const codes = await verifyMfa(mfaCodeInput.trim());
      setMfaSetupData(null);
      setMfaCodeInput('');
      setMfaMessage(isPt ? 'MFA ativado com sucesso!' : 'MFA enabled!');
      onNotify?.(isPt ? 'MFA 2FA ativado com sucesso.' : 'MFA 2FA enabled.', 'emerald');
      if (codes.length > 0) {
        showRecoveryCodes(codes, 'mfa');
      }
    } catch (err) {
      setMfaError(err instanceof Error ? err.message : isPt ? 'Código inválido.' : 'Invalid code.');
    } finally {
      setMfaBusy(false);
    }
  };

  const handleDisableMfa = async (event: React.FormEvent) => {
    event.preventDefault();
    setMfaBusy(true);
    setMfaError(null);
    setMfaMessage(null);
    try {
      await disableMfa({
        password: mfaDisablePassword || undefined,
        totpCode: mfaDisableTotp.trim() || undefined,
      });
      setMfaDisablePassword('');
      setMfaDisableTotp('');
      setMfaMessage(isPt ? 'MFA desativado.' : 'MFA disabled.');
      onNotify?.(isPt ? 'MFA desativado nesta conta.' : 'MFA disabled for this account.', 'amber');
    } catch (err) {
      setMfaError(err instanceof Error ? err.message : isPt ? 'Falha ao desativar MFA.' : 'Failed to disable MFA.');
    } finally {
      setMfaBusy(false);
    }
  };

  const handleLogoutAll = async () => {
    setSessionBusy(true);
    try {
      await logoutAll();
      onNotify?.(
        isPt ? 'Todas as sessões foram encerradas.' : 'All active sessions revoked.',
        'amber'
      );
    } finally {
      setSessionBusy(false);
    }
  };

  const postureCards = [
    {
      label: isPt ? 'Framework de Conformidade' : 'Compliance Framework',
      value: posture?.framework ?? 'OWASP ASVS / NIST SP 800-63B',
      accent: '#F5A623',
    },
    {
      label: isPt ? 'Hash de Senha (KDF)' : 'Password KDF',
      value: posture?.passwordKdf ?? 'PBKDF2-SHA256-100k + HMAC-SHA256 Pepper',
      accent: '#10B981',
    },
    {
      label: isPt ? 'MFA 2FA & Cifragem' : 'MFA 2FA & Encryption',
      value: posture?.mfa ?? 'TOTP RFC 6238 + AES-GCM-256',
      accent: '#38BDF8',
    },
    {
      label: isPt ? 'Recuperação Dual-Path' : 'Dual-Path Recovery',
      value: posture?.recovery ?? 'Email 256-bit token + 10 Offline Codes',
      accent: '#F5A623',
    },
    {
      label: isPt ? 'Proteção CSRF' : 'CSRF Protection',
      value: posture?.csrf ?? 'Double-Submit + Origin',
      accent: '#10B981',
    },
    {
      label: isPt ? 'Rate Limiting' : 'Rate Limiting',
      value: posture?.rateLimit ?? 'Cloudflare D1 Sliding Window',
      accent: '#38BDF8',
    },
  ];

  const activeHeaders = posture?.headers ?? [
    'Content-Security-Policy',
    'Strict-Transport-Security',
    'X-Content-Type-Options',
    'X-Frame-Options',
    'Referrer-Policy',
    'Cross-Origin-Opener-Policy',
    'Permissions-Policy',
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0E14]/84 p-2.5 backdrop-blur-md sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="security-center-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        ref={containerRef}
        className="atlas-modal-enter flex max-h-[92dvh] w-full max-w-5xl flex-col rounded-[1.75rem] border border-white/10 bg-white/[0.04] p-1.5 shadow-[0_32px_90px_-20px_rgba(0,0,0,0.92)]"
      >
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[calc(1.75rem-0.375rem)] border border-white/10 bg-[#131823]">
          {/* Modal Header */}
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-white/[0.08] px-4 py-4 sm:px-6">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/35 bg-[#10B981]/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#34D399]">
                <Shield className="h-3 w-3" aria-hidden="true" />
                <span>{apiAvailable && posture ? 'Live API Posture' : 'AtlasGG Security Architecture'}</span>
              </div>
              <h2
                id="security-center-title"
                className="font-display mt-2 text-lg font-bold tracking-tight text-white sm:text-2xl"
              >
                {isPt ? 'Centro de Segurança & CVSS v3.1' : 'Security Center & CVSS v3.1'}
              </h2>
            </div>
            <button
              ref={initialFocusRef}
              type="button"
              onClick={close}
              aria-label={isPt ? 'Fechar centro de segurança' : 'Close security center'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-[#1B2230] text-[#94A3B8] transition-colors hover:border-white/25 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Navigation Tabs */}
          <div
            role="tablist"
            aria-label={isPt ? 'Seções de segurança' : 'Security sections'}
            className="flex shrink-0 gap-1 overflow-x-auto border-b border-white/[0.08] bg-[#0B0E14]/45 px-3 py-2 sm:px-6"
          >
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                    active
                      ? 'border-[#F5A623]/40 bg-[#1B2230] text-[#FBBF24]'
                      : 'border-transparent text-[#94A3B8] hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Scrollable Body */}
          <div className="atlas-scroll min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
            {/* TAB 1: POSTURE */}
            {tab === 'posture' ? (
              <div role="tabpanel" className="space-y-6">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {postureCards.map((card) => (
                    <div
                      key={card.label}
                      className="rounded-2xl border border-white/[0.08] bg-[#0B0E14]/65 p-4"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{
                            backgroundColor: card.accent,
                            boxShadow: `0 0 10px ${card.accent}80`,
                          }}
                          aria-hidden="true"
                        />
                        <span className="text-[11px] font-medium uppercase tracking-wider text-[#94A3B8]">
                          {card.label}
                        </span>
                      </div>
                      <p className="font-mono-num mt-2 text-xs font-semibold leading-relaxed text-white">
                        {card.value}
                      </p>
                    </div>
                  ))}
                </div>

                {/* SSO Status & Security Headers */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <div className="rounded-2xl border border-white/[0.08] bg-[#0B0E14]/65 p-4">
                    <h3 className="font-display text-sm font-bold text-white">
                      {isPt ? 'Provedores SSO / OAuth 2.0 (PKCE S256)' : 'SSO / OAuth 2.0 Providers (PKCE S256)'}
                    </h3>
                    <div className="mt-3 space-y-2">
                      {ssoProviders.map((provider) => (
                        <div
                          key={provider.id}
                          className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#131823] px-3 py-2 text-xs"
                        >
                          <span className="font-semibold text-[#E2E8F0]">{provider.name}</span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                              provider.configured
                                ? 'border-[#10B981]/40 bg-[#10B981]/12 text-[#6EE7B7]'
                                : 'border-white/10 bg-[#1B2230] text-[#94A3B8]'
                            }`}
                          >
                            {provider.configured
                              ? isPt
                                ? 'Configurado'
                                : 'Configured'
                              : isPt
                                ? 'Aguardando credenciais'
                                : 'Awaiting credentials'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-white/[0.08] bg-[#0B0E14]/65 p-4">
                    <h3 className="font-display text-sm font-bold text-white">
                      {isPt ? 'Cabeçalhos HTTP de Defesa' : 'HTTP Security Headers'}
                    </h3>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {activeHeaders.map((header) => (
                        <span
                          key={header}
                          className="font-mono-num rounded-lg border border-[#38BDF8]/25 bg-[#38BDF8]/10 px-2.5 py-1 text-[11px] font-medium text-[#BAE6FD]"
                        >
                          {header}
                        </span>
                      ))}
                    </div>
                    <p className="mt-3 text-[11px] leading-relaxed text-[#94A3B8]">
                      {isPt
                        ? 'Zero upload de saves: o parser binário (.sav/.b) roda 100% client-side em DataView com bounds checking estrito.'
                        : 'Zero save uploads: the binary save parser (.sav/.b) runs 100% client-side via read-only DataView with strict bounds checking.'}
                    </p>
                  </div>
                </div>

                {/* Disclosure RFC 9116 */}
                <div className="flex flex-col gap-3 rounded-2xl border border-[#F5A623]/25 bg-[#F5A623]/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="font-display text-sm font-bold text-[#FDE68A]">
                      {isPt
                        ? 'Divulgação Responsável (RFC 9116)'
                        : 'Responsible Disclosure (RFC 9116)'}
                    </h3>
                    <p className="mt-1 text-xs text-[#CBD5E1]">
                      {isPt
                        ? 'Encontrou uma vulnerabilidade? Consulte /.well-known/security.txt e o arquivo SECURITY.md antes de publicar detalhes.'
                        : 'Found a vulnerability? Check /.well-known/security.txt and SECURITY.md before disclosing details publicly.'}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <a
                      href="/.well-known/security.txt"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#F5A623]/40 bg-[#0B0E14]/80 px-3.5 py-1.5 text-xs font-semibold text-[#FBBF24] hover:border-[#F5A623]"
                    >
                      <span>security.txt</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </div>
            ) : null}

            {/* TAB 2: CVSS v3.1 CALCULATOR & MATRIX */}
            {tab === 'cvss' ? (
              <div role="tabpanel" className="space-y-6">
                {/* Score Banner */}
                <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#0B0E14]/80 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-4">
                    <div
                      className={`font-mono-num flex h-16 w-20 shrink-0 flex-col items-center justify-center rounded-2xl border ${SEVERITY_BADGE_STYLES[cvssResult.severity]}`}
                    >
                      <span className="text-2xl font-bold leading-none">
                        {cvssResult.score.toFixed(1)}
                      </span>
                      <span className="mt-1 text-[9px] font-bold uppercase tracking-wider">
                        {severityLabel(cvssResult.severity, isPt)}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white">
                        {isPt ? 'Base Score CVSS v3.1 (FIRST.org)' : 'CVSS v3.1 Base Score (FIRST.org)'}
                      </div>
                      <div className="font-mono-num mt-1 flex flex-wrap gap-3 text-[11px] text-[#94A3B8]">
                        <span>
                          {isPt ? 'Impacto' : 'Impact'}:{' '}
                          <strong className="text-[#E2E8F0]">{cvssResult.impact.toFixed(1)}</strong>
                        </span>
                        <span>
                          {isPt ? 'Explorabilidade' : 'Exploitability'}:{' '}
                          <strong className="text-[#E2E8F0]">
                            {cvssResult.exploitability.toFixed(1)}
                          </strong>
                        </span>
                      </div>
                      <code className="font-mono-num mt-1.5 block truncate text-[11px] text-[#FBBF24]">
                        {cvssResult.vector}
                      </code>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyVector()}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-white/15 bg-[#1B2230] px-4 py-2 text-xs font-semibold text-white hover:border-[#F5A623]/50"
                  >
                    {copiedVector ? (
                      <Check className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-[#F5A623]" aria-hidden="true" />
                    )}
                    <span>{copiedVector ? (isPt ? 'Copiado!' : 'Copied!') : isPt ? 'Copiar Vetor' : 'Copy Vector'}</span>
                  </button>
                </div>

                {/* Metric Pill Selectors */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  <SegmentedMetric<CvssAttackVector>
                    code="AV"
                    label={isPt ? 'Vetor de Ataque' : 'Attack Vector'}
                    value={metrics.AV}
                    options={[
                      { value: 'N', label: 'Network' },
                      { value: 'A', label: 'Adjacent' },
                      { value: 'L', label: 'Local' },
                      { value: 'P', label: 'Physical' },
                    ]}
                    onChange={(AV) => setMetrics((m) => ({ ...m, AV }))}
                  />
                  <SegmentedMetric<CvssAttackComplexity>
                    code="AC"
                    label={isPt ? 'Complexidade' : 'Attack Complexity'}
                    value={metrics.AC}
                    options={[
                      { value: 'L', label: isPt ? 'Baixa (L)' : 'Low (L)' },
                      { value: 'H', label: isPt ? 'Alta (H)' : 'High (H)' },
                    ]}
                    onChange={(AC) => setMetrics((m) => ({ ...m, AC }))}
                  />
                  <SegmentedMetric<CvssPrivilegesRequired>
                    code="PR"
                    label={isPt ? 'Privilégios' : 'Privileges Req.'}
                    value={metrics.PR}
                    options={[
                      { value: 'N', label: isPt ? 'Nenhum' : 'None' },
                      { value: 'L', label: isPt ? 'Baixo' : 'Low' },
                      { value: 'H', label: isPt ? 'Alto' : 'High' },
                    ]}
                    onChange={(PR) => setMetrics((m) => ({ ...m, PR }))}
                  />
                  <SegmentedMetric<CvssUserInteraction>
                    code="UI"
                    label={isPt ? 'Interação' : 'User Interaction'}
                    value={metrics.UI}
                    options={[
                      { value: 'N', label: isPt ? 'Nenhuma' : 'None' },
                      { value: 'R', label: isPt ? 'Requerida' : 'Required' },
                    ]}
                    onChange={(UI) => setMetrics((m) => ({ ...m, UI }))}
                  />
                  <SegmentedMetric<CvssScope>
                    code="S"
                    label={isPt ? 'Escopo' : 'Scope'}
                    value={metrics.S}
                    options={[
                      { value: 'U', label: isPt ? 'Inalterado (U)' : 'Unchanged (U)' },
                      { value: 'C', label: isPt ? 'Alterado (C)' : 'Changed (C)' },
                    ]}
                    onChange={(S) => setMetrics((m) => ({ ...m, S }))}
                  />
                  <SegmentedMetric<CvssImpact>
                    code="C"
                    label={isPt ? 'Confidencialidade' : 'Confidentiality'}
                    value={metrics.C}
                    options={[
                      { value: 'N', label: 'N' },
                      { value: 'L', label: 'L' },
                      { value: 'H', label: 'H' },
                    ]}
                    onChange={(C) => setMetrics((m) => ({ ...m, C }))}
                  />
                  <SegmentedMetric<CvssImpact>
                    code="I"
                    label={isPt ? 'Integridade' : 'Integrity'}
                    value={metrics.I}
                    options={[
                      { value: 'N', label: 'N' },
                      { value: 'L', label: 'L' },
                      { value: 'H', label: 'H' },
                    ]}
                    onChange={(I) => setMetrics((m) => ({ ...m, I }))}
                  />
                  <SegmentedMetric<CvssImpact>
                    code="A"
                    label={isPt ? 'Disponibilidade' : 'Availability'}
                    value={metrics.A}
                    options={[
                      { value: 'N', label: 'N' },
                      { value: 'L', label: 'L' },
                      { value: 'H', label: 'H' },
                    ]}
                    onChange={(A) => setMetrics((m) => ({ ...m, A }))}
                  />
                </div>

                {/* 10-Row Verified Threat Matrix */}
                <div>
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-white">
                      {isPt
                        ? 'Matriz de Ameaças AtlasGG (10 Vetores Auditados)'
                        : 'AtlasGG Threat Matrix (10 Audited Vectors)'}
                    </h3>
                    <span className="text-[11px] text-[#94A3B8]">
                      {isPt
                        ? 'Clique em uma ameaça para carregar o vetor na calculadora'
                        : 'Click any row to load its vector into the calculator'}
                    </span>
                  </div>

                  <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0B0E14]/65">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-white/10 bg-[#0B0E14] text-[10px] uppercase tracking-wider text-[#94A3B8]">
                            <th scope="col" className="px-3.5 py-2.5 font-semibold">
                              ID / CWE
                            </th>
                            <th scope="col" className="px-3.5 py-2.5 font-semibold">
                              {isPt ? 'Ameaça & Controles' : 'Threat & Controls'}
                            </th>
                            <th scope="col" className="px-3.5 py-2.5 font-semibold">
                              {isPt ? 'Inerente' : 'Inherent'}
                            </th>
                            <th scope="col" className="px-3.5 py-2.5 font-semibold">
                              {isPt ? 'Residual' : 'Residual'}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.06]">
                          {ATLASGG_THREAT_MATRIX.map((entry) => {
                            const selected = selectedThreatId === entry.id;
                            return (
                              <tr
                                key={entry.id}
                                className={`transition-colors ${
                                  selected ? 'bg-[#F5A623]/[0.08]' : 'hover:bg-white/[0.025]'
                                }`}
                              >
                                <td className="px-3.5 py-3 align-top whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedThreatId(entry.id);
                                      setMetrics(entry.metrics);
                                    }}
                                    className="text-left focus-visible:outline-none"
                                  >
                                    <span className="font-mono-num block font-bold text-[#FBBF24]">
                                      {entry.id}
                                    </span>
                                    <span className="font-mono-num block text-[10px] text-[#94A3B8]">
                                      {entry.cwe}
                                    </span>
                                    <span className="font-mono-num block text-[10px] text-[#64748B]">
                                      {entry.owasp}
                                    </span>
                                  </button>
                                </td>
                                <td className="px-3.5 py-3 align-top">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedThreatId(entry.id);
                                      setMetrics(entry.metrics);
                                    }}
                                    className="text-left"
                                  >
                                    <div className="font-semibold text-white">
                                      {isPt ? entry.title.ptBR : entry.title.en}
                                    </div>
                                    <p className="mt-0.5 text-[11px] leading-relaxed text-[#94A3B8]">
                                      {isPt ? entry.controls.ptBR : entry.controls.en}
                                    </p>
                                  </button>
                                </td>
                                <td className="px-3.5 py-3 align-top whitespace-nowrap">
                                  <span
                                    className={`font-mono-num inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${SEVERITY_BADGE_STYLES[entry.inherentSeverity]}`}
                                  >
                                    {entry.inherentScore.toFixed(1)} ·{' '}
                                    {severityLabel(entry.inherentSeverity, isPt)}
                                  </span>
                                </td>
                                <td className="px-3.5 py-3 align-top whitespace-nowrap">
                                  <span className="inline-flex rounded-full border border-[#10B981]/35 bg-[#10B981]/12 px-2.5 py-0.5 text-[10px] font-semibold text-[#6EE7B7]">
                                    {isPt ? entry.residualRisk.ptBR : entry.residualRisk.en}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {/* TAB 3: CLOUD SYNC, MFA & SESSIONS */}
            {tab === 'account' ? (
              <div role="tabpanel" className="space-y-5">
                {!user ? (
                  <div className="rounded-3xl border border-white/10 bg-[#0B0E14]/70 px-6 py-10 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F5A623]/15 text-[#F5A623]">
                      <Lock className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <h3 className="font-display mt-4 text-lg font-bold text-white">
                      {isPt
                        ? 'Entre para gerenciar Cloud Sync, MFA & Sessões'
                        : 'Sign in to manage Cloud Sync, MFA & Sessions'}
                    </h3>
                    <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#94A3B8]">
                      {isPt
                        ? 'O uso do mapa e o parser de save são 100% livres sem conta. Crie uma conta opcional para sincronizar no Cloudflare D1, ativar TOTP RFC 6238 e auditar sessões ativas.'
                        : 'Using the map and save parser is 100% free without an account. Create an optional account for Cloudflare D1 sync, RFC 6238 TOTP MFA, and session auditing.'}
                    </p>
                    <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => openAuthModal('login')}
                        className="rounded-full bg-[#F5A623] px-6 py-2.5 text-sm font-bold text-[#0B0E14] hover:brightness-105"
                      >
                        {isPt ? 'Entrar' : 'Sign In'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openAuthModal('register')}
                        className="rounded-full border border-white/15 bg-[#1B2230] px-6 py-2.5 text-sm font-semibold text-white hover:border-[#F5A623]/40"
                      >
                        {isPt ? 'Criar Conta' : 'Create Account'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* User Identity Strip */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0B0E14]/70 p-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F5A623]/20 text-sm font-bold text-[#FBBF24]">
                          <UserCheck className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <div>
                          <div className="font-display text-sm font-bold text-white">
                            {user.displayName}
                          </div>
                          <div className="font-mono-num text-[11px] text-[#94A3B8]">
                            {user.email}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void logout()}
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#1B2230] px-4 py-1.5 text-xs font-semibold text-[#E2E8F0] hover:border-[#EF4444]/40 hover:text-[#FCA5A5]"
                      >
                        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isPt ? 'Sair' : 'Sign Out'}</span>
                      </button>
                    </div>

                    {/* Cloud Sync & MFA Grid */}
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                      {/* Cloud Sync Card */}
                      <section className="rounded-2xl border border-white/10 bg-[#0B0E14]/65 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display text-sm font-bold text-white">
                            Cloud Sync (Cloudflare D1)
                          </h3>
                          <span className="font-mono-num rounded-full border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2 py-0.5 text-[10px] font-semibold text-[#7DD3FC]">
                            v{syncVersion}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-[#94A3B8]">
                          {isPt
                            ? 'Escopo estrito ao user_id da sessão server-side (zero IDOR).'
                            : 'Strictly scoped to the server-side session user_id (zero IDOR).'}
                        </p>
                        <p className="font-mono-num mt-2 text-[11px] text-[#64748B]">
                          {isPt ? 'Último sync' : 'Last sync'}:{' '}
                          <span className="text-[#CBD5E1]">
                            {formatDateTime(lastSyncAt, locale)}
                          </span>
                        </p>
                        {syncError ? (
                          <p className="mt-2 text-xs text-[#FCA5A5]" role="alert">
                            {syncError}
                          </p>
                        ) : null}
                        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                          <button
                            type="button"
                            disabled={syncStatus === 'syncing'}
                            onClick={() => void handlePushSync()}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#F5A623] px-3 py-2 text-xs font-bold text-[#0B0E14] hover:brightness-105 disabled:opacity-50"
                          >
                            {syncStatus === 'syncing' ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <CloudUpload className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>
                              {isPt ? 'Enviar Progresso para Nuvem' : 'Push Progress to Cloud'}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={syncStatus === 'syncing'}
                            onClick={() => void handlePullSync()}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#1B2230] px-3 py-2 text-xs font-semibold text-white hover:border-[#38BDF8]/50 disabled:opacity-50"
                          >
                            <CloudDownload className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                            <span>{isPt ? 'Restaurar da Nuvem' : 'Restore from Cloud'}</span>
                          </button>
                        </div>
                      </section>

                      {/* MFA TOTP Card */}
                      <section className="rounded-2xl border border-white/10 bg-[#0B0E14]/65 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-white">
                            <Smartphone className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
                            <span>MFA 2FA (TOTP RFC 6238)</span>
                          </h3>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                              mfa.enabled
                                ? 'border-[#10B981]/40 bg-[#10B981]/15 text-[#6EE7B7]'
                                : 'border-[#F5A623]/35 bg-[#F5A623]/12 text-[#FBBF24]'
                            }`}
                          >
                            {mfa.enabled
                              ? isPt
                                ? 'Ativo'
                                : 'Enabled'
                              : isPt
                                ? 'Inativo'
                                : 'Disabled'}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-[#94A3B8]">
                          {isPt
                            ? `Códigos offline restantes: ${mfa.recoveryCodesRemaining}`
                            : `Offline recovery codes remaining: ${mfa.recoveryCodesRemaining}`}
                        </p>

                        {mfaError ? (
                          <p className="mt-2 text-xs text-[#FCA5A5]" role="alert">
                            {mfaError}
                          </p>
                        ) : null}
                        {mfaMessage ? (
                          <p className="mt-2 text-xs text-[#6EE7B7]" role="status">
                            {mfaMessage}
                          </p>
                        ) : null}

                        {!mfa.enabled ? (
                          mfaSetupData ? (
                            <form
                              onSubmit={(e) => void handleVerifyMfa(e)}
                              className="mt-3 space-y-2.5"
                            >
                              <div className="rounded-xl border border-white/10 bg-[#131823] p-2.5">
                                <div className="flex items-center justify-between gap-2 text-[10px] text-[#94A3B8]">
                                  <span>{isPt ? 'Segredo Base32' : 'Base32 Secret'}</span>
                                  <button
                                    type="button"
                                    onClick={() => void handleCopySecret(mfaSetupData.secret)}
                                    className="inline-flex items-center gap-1 text-[#FBBF24] hover:underline"
                                  >
                                    {copiedSecret ? (
                                      <Check className="h-3 w-3" aria-hidden="true" />
                                    ) : (
                                      <Copy className="h-3 w-3" aria-hidden="true" />
                                    )}
                                    <span>{copiedSecret ? 'OK' : isPt ? 'Copiar' : 'Copy'}</span>
                                  </button>
                                </div>
                                <code className="font-mono-num mt-1 block break-all text-[11px] font-bold text-[#FDE68A]">
                                  {mfaSetupData.secret}
                                </code>
                                <code className="font-mono-num mt-1.5 block break-all text-[10px] text-[#64748B]">
                                  {mfaSetupData.otpAuthUri}
                                </code>
                              </div>
                              <div className="flex gap-2">
                                <input
                                  type="text"
                                  required
                                  inputMode="numeric"
                                  placeholder="123456"
                                  value={mfaCodeInput}
                                  onChange={(e) => setMfaCodeInput(e.target.value)}
                                  aria-label={isPt ? 'Código TOTP de 6 dígitos' : '6-digit TOTP code'}
                                  className="font-mono-num min-w-0 flex-1 rounded-xl border border-white/15 bg-[#131823] px-3 py-2 text-center text-sm tracking-widest text-white focus:border-[#10B981] focus:outline-none"
                                />
                                <button
                                  type="submit"
                                  disabled={mfaBusy || mfaCodeInput.trim().length < 6}
                                  className="rounded-xl bg-[#10B981] px-4 py-2 text-xs font-bold text-[#052E1E] disabled:opacity-50"
                                >
                                  {isPt ? 'Ativar' : 'Verify'}
                                </button>
                              </div>
                            </form>
                          ) : (
                            <button
                              type="button"
                              disabled={mfaBusy}
                              onClick={() => void handleStartMfaSetup()}
                              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#10B981]/40 bg-[#10B981]/15 py-2 text-xs font-semibold text-[#6EE7B7] hover:bg-[#10B981]/25 disabled:opacity-50"
                            >
                              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{isPt ? 'Configurar MFA TOTP' : 'Set up TOTP MFA'}</span>
                            </button>
                          )
                        ) : (
                          <form
                            onSubmit={(e) => void handleDisableMfa(e)}
                            className="mt-3 space-y-2"
                          >
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                              <input
                                type="password"
                                placeholder={isPt ? 'Senha atual' : 'Current password'}
                                value={mfaDisablePassword}
                                onChange={(e) => setMfaDisablePassword(e.target.value)}
                                aria-label={isPt ? 'Senha para desativar MFA' : 'Password to disable MFA'}
                                className="rounded-xl border border-white/12 bg-[#131823] px-3 py-1.5 text-xs text-white focus:border-[#EF4444] focus:outline-none"
                              />
                              <input
                                type="text"
                                inputMode="numeric"
                                placeholder={isPt ? 'ou código 6 dígitos' : 'or 6-digit code'}
                                value={mfaDisableTotp}
                                onChange={(e) => setMfaDisableTotp(e.target.value)}
                                aria-label={isPt ? 'Código TOTP para desativar MFA' : 'TOTP code to disable MFA'}
                                className="font-mono-num rounded-xl border border-white/12 bg-[#131823] px-3 py-1.5 text-xs text-white focus:border-[#EF4444] focus:outline-none"
                              />
                            </div>
                            <button
                              type="submit"
                              disabled={mfaBusy || (!mfaDisablePassword && !mfaDisableTotp.trim())}
                              className="w-full rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 py-1.5 text-xs font-semibold text-[#FCA5A5] hover:bg-[#EF4444]/20 disabled:opacity-50"
                            >
                              {isPt ? 'Desativar MFA' : 'Disable MFA'}
                            </button>
                          </form>
                        )}
                      </section>
                    </div>

                    {/* Active Sessions */}
                    <section className="rounded-2xl border border-white/10 bg-[#0B0E14]/65 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-display text-sm font-bold text-white">
                          {isPt
                            ? `Sessões Ativas (${sessions.length})`
                            : `Active Sessions (${sessions.length})`}
                        </h3>
                        <button
                          type="button"
                          disabled={sessionBusy || sessions.length === 0}
                          onClick={() => void handleLogoutAll()}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-1 text-[11px] font-semibold text-[#FCA5A5] hover:bg-[#EF4444]/20 disabled:opacity-50"
                        >
                          <LogOut className="h-3 w-3" aria-hidden="true" />
                          <span>
                            {isPt ? 'Encerrar Todas as Sessões' : 'Revoke All Sessions'}
                          </span>
                        </button>
                      </div>
                      <ul className="mt-3 divide-y divide-white/[0.06]">
                        {sessions.map((session) => (
                          <li
                            key={session.id}
                            className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <MonitorSmartphone
                                className="h-4 w-4 shrink-0 text-[#94A3B8]"
                                aria-hidden="true"
                              />
                              <span className="font-medium text-[#E2E8F0]">
                                {summarizeUserAgent(session.userAgent, isPt)}
                              </span>
                              {session.current ? (
                                <span className="rounded-full border border-[#10B981]/40 bg-[#10B981]/15 px-2 py-0.5 text-[10px] font-semibold text-[#6EE7B7]">
                                  {isPt ? 'Atual' : 'Current'}
                                </span>
                              ) : null}
                            </div>
                            <span className="font-mono-num text-[11px] text-[#64748B]">
                              {formatDateTime(session.lastSeenAt, locale)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </section>

                    {/* Audit Log Timeline */}
                    <section className="rounded-2xl border border-white/10 bg-[#0B0E14]/65 p-4">
                      <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-white">
                        <Activity className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                        <span>
                          {isPt ? 'Log de Auditoria (audit_logs)' : 'Security Audit Log (audit_logs)'}
                        </span>
                      </h3>
                      {auditLogs.length === 0 ? (
                        <p className="mt-2 text-xs text-[#64748B]">
                          {isPt ? 'Nenhum evento registrado.' : 'No events recorded yet.'}
                        </p>
                      ) : (
                        <ul className="mt-3 max-h-60 space-y-2 overflow-y-auto pr-1 atlas-scroll">
                          {auditLogs.map((log) => (
                            <li
                              key={log.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#131823] px-3 py-2 text-xs"
                            >
                              <div className="flex items-center gap-2">
                                <span
                                  className={`rounded-full border px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase ${
                                    log.severity === 'critical'
                                      ? 'border-[#EF4444]/40 bg-[#EF4444]/15 text-[#FCA5A5]'
                                      : log.severity === 'warn'
                                        ? 'border-[#F5A623]/40 bg-[#F5A623]/12 text-[#FBBF24]'
                                        : 'border-[#38BDF8]/35 bg-[#38BDF8]/10 text-[#7DD3FC]'
                                  }`}
                                >
                                  {log.severity}
                                </span>
                                <code className="font-mono-num text-[11px] font-semibold text-[#E2E8F0]">
                                  {log.event}
                                </code>
                              </div>
                              <span className="font-mono-num text-[10px] text-[#64748B]">
                                {formatDateTime(log.createdAt, locale)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  </>
                )}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
