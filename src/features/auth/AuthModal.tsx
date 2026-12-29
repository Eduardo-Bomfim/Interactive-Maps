import { useEffect, useId, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { evaluatePasswordStrength } from '@/core/security/password-policy';
import { AuthApiError, type SsoProviderId } from '@/services/auth-client';
import { useAuthStore } from '@/store/useAuthStore';
import { useMapStore } from '@/store/useMapStore';
import { useDialogA11y } from './useDialogA11y';

interface AuthModalProps {
  onNotify?: (message: string, tone?: 'amber' | 'emerald' | 'crimson') => void;
}

function SsoIcon({ provider }: { provider: SsoProviderId }) {
  if (provider === 'google') {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
        <path
          fill="#EA4335"
          d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12S6.7 21.6 12 21.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
        />
      </svg>
    );
  }
  if (provider === 'github') {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-current" aria-hidden="true">
        <path d="M12 2C6.5 2 2 6.5 2 12c0 4.4 2.9 8.2 6.8 9.5.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.1-1.1-1.4-1.1-1.4-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-4.9 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.7 1a9.4 9.4 0 0 1 5 0c1.9-1.3 2.7-1 2.7-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.8-2.3 4.7-4.6 4.9.4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5A10 10 0 0 0 22 12c0-5.5-4.5-10-10-10z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-[#818CF8]" aria-hidden="true">
      <path d="M20.3 4.4A19.7 19.7 0 0 0 15.4 3l-.2.5c1.7.4 2.5 1 3.3 1.7a12.8 12.8 0 0 0-13 0c.8-.7 1.7-1.3 3.3-1.7L8.6 3a19.7 19.7 0 0 0-4.9 1.4C.6 9-.2 13.5.2 17.9a19.8 19.8 0 0 0 6 3l.8-1.3c-1.2-.4-2.1-.9-2.8-1.6l.6-.4c3.9 1.8 8.3 1.8 12.2 0l.6.4c-.7.7-1.6 1.2-2.8 1.6l.8 1.3a19.8 19.8 0 0 0 6-3c.5-5.1-.8-9.6-1.3-13.5zM8.5 14.9c-1.1 0-2-1-2-2.2s.9-2.2 2-2.2 2 1 2 2.2-.9 2.2-2 2.2zm7 0c-1.1 0-2-1-2-2.2s.9-2.2 2-2.2 2 1 2 2.2-.9 2.2-2 2.2z" />
    </svg>
  );
}

function PasswordStrengthMeter({
  password,
  email,
  locale,
}: {
  password: string;
  email: string;
  locale: 'pt-BR' | 'en';
}) {
  const isPt = locale === 'pt-BR';
  const result = useMemo(() => evaluatePasswordStrength(password, email), [password, email]);

  const label = useMemo(() => {
    if (password.length === 0) return isPt ? 'Aguardando senha' : 'Waiting for password';
    if (result.score <= 1) return isPt ? 'Fraca' : 'Weak';
    if (result.score === 2) return isPt ? 'Razoável' : 'Fair';
    if (result.score === 3) return isPt ? 'Forte' : 'Strong';
    return isPt ? 'Muito Forte' : 'Very Strong';
  }, [password.length, result.score, isPt]);

  const barColor = (index: number): string => {
    if (password.length === 0 || index >= result.score) return 'bg-white/10';
    if (result.score <= 1) return 'bg-[#EF4444]';
    if (result.score === 2) return 'bg-[#F5A623]';
    if (result.score === 3) return 'bg-[#38BDF8]';
    return 'bg-[#10B981]';
  };

  const checkLabel = (id: 'length' | 'denylist' | 'noRepeat' | 'noEmail'): string => {
    if (id === 'length') return isPt ? 'Mínimo de 12 caracteres' : 'At least 12 characters';
    if (id === 'denylist') return isPt ? 'Fora de listas vazadas comuns' : 'Not in common breach lists';
    if (id === 'noRepeat') return isPt ? 'Sem caracteres repetidos seguidos' : 'No long repeated characters';
    return isPt ? 'Não contém seu e-mail' : 'Does not contain your email';
  };

  return (
    <div className="mt-2 rounded-xl border border-white/[0.08] bg-[#0B0E14]/70 p-3">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-medium text-[#94A3B8]">
          {isPt ? 'Política NIST SP 800-63B' : 'NIST SP 800-63B Policy'}
        </span>
        <span
          className={`font-mono-num font-semibold ${
            password.length === 0
              ? 'text-[#64748B]'
              : result.score <= 1
                ? 'text-[#FCA5A5]'
                : result.score === 2
                  ? 'text-[#FBBF24]'
                  : result.score === 3
                    ? 'text-[#7DD3FC]'
                    : 'text-[#6EE7B7]'
          }`}
        >
          {label} ({result.score}/4)
        </span>
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className={`h-1.5 rounded-full transition-colors duration-300 ${barColor(idx)}`}
          />
        ))}
      </div>
      <ul className="mt-2.5 grid grid-cols-1 gap-1 sm:grid-cols-2">
        {result.checks.map((check) => (
          <li
            key={check.id}
            className={`flex items-center gap-1.5 text-[11px] ${
              check.passed && password.length > 0 ? 'text-[#6EE7B7]' : 'text-[#64748B]'
            }`}
          >
            <Check
              className={`h-3 w-3 shrink-0 ${
                check.passed && password.length > 0 ? 'text-[#10B981]' : 'text-[#475569]'
              }`}
              aria-hidden="true"
            />
            <span>{checkLabel(check.id)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AuthModal({ onNotify }: AuthModalProps) {
  const locale = useMapStore((s) => s.locale);
  const isPt = locale === 'pt-BR';

  const open = useAuthStore((s) => s.authModalOpen);
  const mode = useAuthStore((s) => s.authModalMode);
  const setMode = useAuthStore((s) => s.setAuthModalMode);
  const close = useAuthStore((s) => s.closeAuthModal);
  const ssoProviders = useAuthStore((s) => s.ssoProviders);
  const apiAvailable = useAuthStore((s) => s.apiAvailable);
  const resetTokenFromUrl = useAuthStore((s) => s.resetTokenFromUrl);
  const pendingRecoveryCodes = useAuthStore((s) => s.pendingRecoveryCodes);
  const recoveryCodesOrigin = useAuthStore((s) => s.recoveryCodesOrigin);
  const clearPendingRecoveryCodes = useAuthStore((s) => s.clearPendingRecoveryCodes);

  const login = useAuthStore((s) => s.login);
  const register = useAuthStore((s) => s.register);
  const forgotPassword = useAuthStore((s) => s.forgotPassword);
  const resetPasswordWithToken = useAuthStore((s) => s.resetPasswordWithToken);
  const resetPasswordWithRecoveryCode = useAuthStore((s) => s.resetPasswordWithRecoveryCode);

  const titleId = useId();
  const errorId = useId();
  const displayNameId = useId();
  const emailId = useId();
  const passwordId = useId();
  const mfaCodeId = useId();
  const recoveryCodeId = useId();
  const newPasswordId = useId();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [mfaUseRecovery, setMfaUseRecovery] = useState(false);
  const [mfaCode, setMfaCode] = useState('');

  const [forgotTab, setForgotTab] = useState<'email' | 'recovery'>('email');
  const [recoveryCodeInput, setRecoveryCodeInput] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [codesConfirmed, setCodesConfirmed] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorReasons, setErrorReasons] = useState<string[]>([]);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const canClose = mode !== 'recovery-codes' || codesConfirmed;
  const { containerRef, initialFocusRef } = useDialogA11y(open, () => {
    if (mode === 'recovery-codes') {
      if (codesConfirmed) clearPendingRecoveryCodes();
    } else {
      close();
    }
  }, canClose);

  useEffect(() => {
    setErrorMsg(null);
    setErrorReasons([]);
    setSuccessMsg(null);
    if (mode === 'recovery-codes') {
      setCodesConfirmed(false);
      setCopiedAll(false);
    }
  }, [mode, open]);

  if (!open) return null;

  const formatError = (err: unknown): { msg: string; reasons: string[] } => {
    if (err instanceof AuthApiError) {
      if (err.code === 'API_UNAVAILABLE') {
        return {
          msg: isPt
            ? 'API de autenticação offline neste ambiente local. Em produção (Cloudflare Pages + D1), login e sync ficam ativos.'
            : 'Authentication API is offline in this local dev environment. Live auth and sync run on Cloudflare Pages + D1.',
          reasons: [],
        };
      }
      return { msg: err.message, reasons: err.reasons ?? [] };
    }
    return {
      msg: isPt ? 'Ocorreu um erro inesperado. Tente novamente.' : 'Unexpected error. Please try again.',
      reasons: [],
    };
  };

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setErrorReasons([]);
    try {
      const result = await login({ email, password });
      if (result.mfaRequired) {
        setMfaUseRecovery(false);
        setMfaCode('');
        setMode('mfa');
      } else {
        onNotify?.(isPt ? 'Sessão iniciada com sucesso.' : 'Signed in successfully.', 'emerald');
      }
    } catch (err) {
      const formatted = formatError(err);
      setErrorMsg(formatted.msg);
      setErrorReasons(formatted.reasons);
    } finally {
      setSubmitting(false);
    }
  };

  const handleMfaSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const result = await login({
        email,
        password,
        totpCode: mfaUseRecovery ? undefined : mfaCode.trim(),
        recoveryCode: mfaUseRecovery ? mfaCode.trim() : undefined,
      });
      if (!result.mfaRequired) {
        onNotify?.(isPt ? 'Verificação MFA aprovada.' : 'MFA verified.', 'emerald');
      }
    } catch (err) {
      const formatted = formatError(err);
      setErrorMsg(formatted.msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    setErrorReasons([]);
    const check = evaluatePasswordStrength(password, email);
    if (!check.valid) {
      setErrorMsg(
        isPt
          ? 'Sua senha ainda não atende aos requisitos NIST SP 800-63B.'
          : 'Your password does not meet NIST SP 800-63B requirements yet.'
      );
      setErrorReasons(check.reasons);
      return;
    }

    setSubmitting(true);
    try {
      await register({ email, password, displayName });
      onNotify?.(
        isPt
          ? 'Conta criada! Salve seus 10 códigos de recuperação.'
          : 'Account created! Save your 10 recovery codes.',
        'emerald'
      );
    } catch (err) {
      const formatted = formatError(err);
      setErrorMsg(formatted.msg);
      setErrorReasons(formatted.reasons);
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotEmail = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await forgotPassword(email);
      setSuccessMsg(
        isPt
          ? 'Se houver uma conta associada a este e-mail, enviaremos um link seguro válido por 30 minutos.'
          : 'If an account matches that email, a secure reset link valid for 30 minutes has been sent.'
      );
    } catch (err) {
      const formatted = formatError(err);
      setErrorMsg(formatted.msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetByRecoveryCode = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    setErrorReasons([]);
    const check = evaluatePasswordStrength(newPassword, email);
    if (!check.valid) {
      setErrorMsg(
        isPt
          ? 'A nova senha não atende à política NIST SP 800-63B.'
          : 'New password does not meet NIST SP 800-63B policy.'
      );
      setErrorReasons(check.reasons);
      return;
    }

    setSubmitting(true);
    try {
      await resetPasswordWithRecoveryCode(email, recoveryCodeInput.trim(), newPassword);
      setSuccessMsg(
        isPt
          ? 'Senha redefinida e todas as sessões anteriores revogadas. Entre com sua nova senha.'
          : 'Password reset and all previous sessions revoked. Please sign in with your new password.'
      );
      setRecoveryCodeInput('');
      setNewPassword('');
    } catch (err) {
      const formatted = formatError(err);
      setErrorMsg(formatted.msg);
      setErrorReasons(formatted.reasons);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetByToken = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!resetTokenFromUrl) return;
    setErrorMsg(null);
    setErrorReasons([]);
    const check = evaluatePasswordStrength(newPassword);
    if (!check.valid) {
      setErrorMsg(
        isPt
          ? 'A nova senha não atende à política NIST SP 800-63B.'
          : 'New password does not meet NIST SP 800-63B policy.'
      );
      setErrorReasons(check.reasons);
      return;
    }

    setSubmitting(true);
    try {
      await resetPasswordWithToken(resetTokenFromUrl, newPassword);
      setSuccessMsg(
        isPt
          ? 'Senha atualizada com sucesso! Todas as sessões antigas foram encerradas.'
          : 'Password updated successfully! All old sessions have been revoked.'
      );
      setNewPassword('');
      onNotify?.(isPt ? 'Senha redefinida com sucesso.' : 'Password reset successful.', 'emerald');
    } catch (err) {
      const formatted = formatError(err);
      setErrorMsg(formatted.msg);
      setErrorReasons(formatted.reasons);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCodes = async () => {
    try {
      await navigator.clipboard.writeText(pendingRecoveryCodes.join('\n'));
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 2200);
    } catch {
      // Clipboard API fallback ignored silently
    }
  };

  const handleDownloadCodes = () => {
    const content = [
      'AtlasGG — Códigos de Recuperação Offline (Uso Único)',
      `Gerado em: ${new Date().toISOString()}`,
      'Guarde em um gerenciador de senhas ou cofre seguro.',
      '',
      ...pendingRecoveryCodes.map((code, i) => `${String(i + 1).padStart(2, '0')}. ${code}`),
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `atlasgg-recovery-codes-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleSsoLaunch = (providerId: SsoProviderId) => {
    const redirectPath = window.location.pathname.startsWith('/map/')
      ? window.location.pathname
      : '/map/gta3-de';
    window.location.href = `/api/auth/sso/${providerId}?redirect=${encodeURIComponent(redirectPath)}`;
  };

  const headingText = (() => {
    if (mode === 'register') return isPt ? 'Criar Conta AtlasGG' : 'Create AtlasGG Account';
    if (mode === 'mfa') return isPt ? 'Verificação em 2 Etapas' : 'Two-Factor Verification';
    if (mode === 'forgot') return isPt ? 'Recuperar Acesso' : 'Recover Access';
    if (mode === 'reset') return isPt ? 'Definir Nova Senha' : 'Set New Password';
    if (mode === 'recovery-codes')
      return isPt ? 'Códigos de Recuperação Offline' : 'Offline Recovery Codes';
    return isPt ? 'Entrar no AtlasGG' : 'Sign in to AtlasGG';
  })();

  const subHeadingText = (() => {
    if (mode === 'register')
      return isPt
        ? 'Sincronize seu progresso com criptografia e proteção NIST SP 800-63B.'
        : 'Sync progress with NIST SP 800-63B protection and encrypted MFA.';
    if (mode === 'mfa')
      return isPt
        ? 'Digite o código de 6 dígitos do seu autenticador ou um código offline.'
        : 'Enter a 6-digit authenticator code or an offline backup code.';
    if (mode === 'forgot')
      return isPt
        ? 'Recupere por link de uso único ou código offline XXXX-XXXX.'
        : 'Recover via single-use email link or offline XXXX-XXXX code.';
    if (mode === 'reset')
      return isPt
        ? 'Token validado. Escolha uma nova senha forte para encerrar sessões antigas.'
        : 'Choose a strong new password. All active sessions will be revoked.';
    if (mode === 'recovery-codes')
      return recoveryCodesOrigin === 'mfa'
        ? isPt
          ? 'MFA ativado! Estes 10 códigos substituem códigos anteriores e são exibidos apenas agora.'
          : 'MFA enabled! These 10 single-use codes are shown only once.'
        : isPt
          ? 'Guarde estes 10 códigos de uso único. Eles permitem recuperar sua conta mesmo offline.'
          : 'Save these 10 single-use codes. They recover your account even without email.';
    return isPt
      ? 'Acesse Cloud Sync, MFA TOTP e histórico de auditoria.'
      : 'Access Cloud Sync, TOTP MFA, and security audit logs.';
  })();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0B0E14]/82 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(event) => {
        if (event.target === event.currentTarget && canClose) {
          close();
        }
      }}
    >
      <div
        ref={containerRef}
        className="atlas-modal-enter my-auto w-full max-w-[460px] rounded-[1.75rem] border border-white/10 bg-white/[0.04] p-1.5 shadow-[0_32px_90px_-20px_rgba(0,0,0,0.9)]"
      >
        <div className="relative overflow-hidden rounded-[calc(1.75rem-0.375rem)] border border-white/10 bg-[#131823] p-5 sm:p-6">
          <div
            className="pointer-events-none absolute -top-20 -right-20 h-48 w-48 rounded-full opacity-15 blur-3xl"
            style={{ backgroundColor: '#F5A623' }}
            aria-hidden="true"
          />

          {/* Header */}
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#F5A623]/30 bg-[#F5A623]/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#FBBF24]">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                <span>Liberty Nocturne Auth</span>
              </div>
              <h2
                id={titleId}
                className="font-display mt-2.5 text-xl font-bold tracking-tight text-white"
              >
                {headingText}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">{subHeadingText}</p>
            </div>
            {canClose ? (
              <button
                ref={initialFocusRef}
                type="button"
                onClick={close}
                aria-label={isPt ? 'Fechar modal' : 'Close dialog'}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-[#1B2230] text-[#94A3B8] transition-colors hover:border-white/25 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          {/* Primary Login / Register Tabs */}
          {mode === 'login' || mode === 'register' ? (
            <div
              role="tablist"
              aria-label={isPt ? 'Modo de autenticação' : 'Authentication mode'}
              className="mt-5 grid grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-[#0B0E14]/70 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => setMode('login')}
                className={`rounded-xl py-2 text-xs font-semibold transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                  mode === 'login'
                    ? 'bg-[#1B2230] text-[#FBBF24] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {isPt ? 'Entrar' : 'Sign In'}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => setMode('register')}
                className={`rounded-xl py-2 text-xs font-semibold transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                  mode === 'register'
                    ? 'bg-[#1B2230] text-[#FBBF24] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {isPt ? 'Criar Conta' : 'Create Account'}
              </button>
            </div>
          ) : null}

          {/* Offline API notice */}
          {!apiAvailable && mode !== 'recovery-codes' ? (
            <div
              role="status"
              className="mt-4 flex items-start gap-2 rounded-xl border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-3 py-2.5 text-[11px] leading-relaxed text-[#BAE6FD]"
            >
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#38BDF8]" aria-hidden="true" />
              <span>
                {isPt
                  ? 'Modo local detectado: a API Cloudflare Pages (/api/*) não está montada neste dev server. O mapa e parser de save funcionam 100% offline.'
                  : 'Local mode detected: Cloudflare Pages API (/api/*) is not mounted here. The map and save parser work 100% offline.'}
              </span>
            </div>
          ) : null}

          {/* Error Banner */}
          {errorMsg ? (
            <div
              id={errorId}
              role="alert"
              aria-live="polite"
              className="mt-4 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-[#FECACA]"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" aria-hidden="true" />
                <div>
                  <p className="font-medium">{errorMsg}</p>
                  {errorReasons.length > 1 ? (
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-[#FCA5A5]">
                      {errorReasons.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

          {/* Success Banner */}
          {successMsg ? (
            <div
              role="status"
              aria-live="polite"
              className="mt-4 flex items-start gap-2 rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 p-3 text-xs text-[#A7F3D0]"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
          ) : null}

          {/* LOGIN FORM */}
          {mode === 'login' ? (
            <div className="mt-5">
              <form onSubmit={(e) => void handleLogin(e)} className="space-y-3.5" noValidate>
                <div>
                  <label htmlFor={emailId} className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                    E-mail
                  </label>
                  <div className="relative">
                    <Mail
                      className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                      aria-hidden="true"
                    />
                    <input
                      id={emailId}
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="player@atlasgg.dev"
                      aria-invalid={Boolean(errorMsg)}
                      aria-describedby={errorMsg ? errorId : undefined}
                      className="w-full rounded-xl border border-white/12 bg-[#0B0E14]/85 py-2.5 pr-3 pl-9 text-sm text-white placeholder:text-[#475569] transition-colors focus:border-[#F5A623] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label htmlFor={passwordId} className="text-xs font-medium text-[#CBD5E1]">
                      {isPt ? 'Senha' : 'Password'}
                    </label>
                    <button
                      type="button"
                      onClick={() => setMode('forgot')}
                      className="text-[11px] font-medium text-[#FBBF24] transition-colors hover:text-[#FDE68A]"
                    >
                      {isPt ? 'Esqueci minha senha' : 'Forgot password?'}
                    </button>
                  </div>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                      aria-hidden="true"
                    />
                    <input
                      id={passwordId}
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full rounded-xl border border-white/12 bg-[#0B0E14]/85 py-2.5 pr-10 pl-9 text-sm text-white placeholder:text-[#475569] transition-colors focus:border-[#F5A623] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword
                          ? isPt
                            ? 'Ocultar senha'
                            : 'Hide password'
                          : isPt
                            ? 'Mostrar senha'
                            : 'Show password'
                      }
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-[#64748B] hover:text-white"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || !email || !password}
                  aria-busy={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#F5A623] py-2.5 text-sm font-bold text-[#0B0E14] shadow-[0_10px_30px_-10px_rgba(245,166,35,0.5)] transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:brightness-105 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                  <span>{isPt ? 'Entrar na Conta' : 'Sign In'}</span>
                </button>
              </form>

              {/* SSO Providers */}
              <div className="mt-5">
                <div className="relative flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">
                  <span className="h-px flex-1 bg-white/10" aria-hidden="true" />
                  <span>{isPt ? 'Ou continue com SSO (PKCE)' : 'Or continue with SSO (PKCE)'}</span>
                  <span className="h-px flex-1 bg-white/10" aria-hidden="true" />
                </div>

                <div className="mt-3 space-y-2">
                  {ssoProviders.map((provider) => (
                    <button
                      key={provider.id}
                      type="button"
                      disabled={!provider.configured}
                      onClick={() => handleSsoLaunch(provider.id)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                        provider.configured
                          ? 'border-white/15 bg-[#1B2230] text-white hover:border-[#F5A623]/50 hover:bg-[#232C3D] active:scale-[0.99]'
                          : 'cursor-not-allowed border-white/[0.07] bg-[#0B0E14]/50 text-[#94A3B8] opacity-80'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <SsoIcon provider={provider.id} />
                        <span>
                          {isPt ? `Continuar com ${provider.name}` : `Continue with ${provider.name}`}
                        </span>
                      </span>
                      {provider.configured ? (
                        <span className="rounded-full border border-[#10B981]/35 bg-[#10B981]/12 px-2 py-0.5 text-[10px] font-semibold text-[#6EE7B7]">
                          PKCE
                        </span>
                      ) : (
                        <span className="rounded-full border border-white/10 bg-[#1B2230] px-2 py-0.5 text-[10px] font-medium text-[#94A3B8]">
                          {isPt ? 'Em breve' : 'Configure OAuth'}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {/* REGISTER FORM */}
          {mode === 'register' ? (
            <form onSubmit={(e) => void handleRegister(e)} className="mt-5 space-y-3.5" noValidate>
              <div>
                <label
                  htmlFor={displayNameId}
                  className="mb-1.5 block text-xs font-medium text-[#CBD5E1]"
                >
                  {isPt ? 'Nome de exibição' : 'Display name'}
                </label>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                    aria-hidden="true"
                  />
                  <input
                    id={displayNameId}
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    autoComplete="name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Claude Speed"
                    className="w-full rounded-xl border border-white/12 bg-[#0B0E14]/85 py-2.5 pr-3 pl-9 text-sm text-white placeholder:text-[#475569] focus:border-[#F5A623] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor={emailId} className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                  E-mail
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                    aria-hidden="true"
                  />
                  <input
                    id={emailId}
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="player@atlasgg.dev"
                    className="w-full rounded-xl border border-white/12 bg-[#0B0E14]/85 py-2.5 pr-3 pl-9 text-sm text-white placeholder:text-[#475569] focus:border-[#F5A623] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor={passwordId} className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                  {isPt ? 'Senha (mín. 12 caracteres)' : 'Password (min. 12 chars)'}
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                    aria-hidden="true"
                  />
                  <input
                    id={passwordId}
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Liberty-Nocturne!2026"
                    className="w-full rounded-xl border border-white/12 bg-[#0B0E14]/85 py-2.5 pr-10 pl-9 text-sm text-white placeholder:text-[#475569] focus:border-[#F5A623] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword
                        ? isPt
                          ? 'Ocultar senha'
                          : 'Hide password'
                        : isPt
                          ? 'Mostrar senha'
                          : 'Show password'
                    }
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-[#64748B] hover:text-white"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                <PasswordStrengthMeter password={password} email={email} locale={locale} />
              </div>

              <button
                type="submit"
                disabled={submitting || !displayName.trim() || !email.trim() || !password}
                aria-busy={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#F5A623] py-2.5 text-sm font-bold text-[#0B0E14] shadow-[0_10px_30px_-10px_rgba(245,166,35,0.5)] transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:brightness-105 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                <span>{isPt ? 'Criar Conta Segura' : 'Create Secure Account'}</span>
              </button>
            </form>
          ) : null}

          {/* MFA CHALLENGE */}
          {mode === 'mfa' ? (
            <form onSubmit={(e) => void handleMfaSubmit(e)} className="mt-5 space-y-4">
              <div>
                <label htmlFor={mfaCodeId} className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                  {mfaUseRecovery
                    ? isPt
                      ? 'Código de Recuperação Offline (XXXX-XXXX)'
                      : 'Offline Recovery Code (XXXX-XXXX)'
                    : isPt
                      ? 'Código TOTP de 6 dígitos'
                      : '6-digit TOTP Code'}
                </label>
                <div className="relative">
                  <KeyRound
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#F5A623]"
                    aria-hidden="true"
                  />
                  <input
                    id={mfaCodeId}
                    type="text"
                    required
                    autoFocus
                    inputMode={mfaUseRecovery ? 'text' : 'numeric'}
                    autoComplete="one-time-code"
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                    placeholder={mfaUseRecovery ? 'ABCD-EFGH' : '123456'}
                    className="font-mono-num w-full rounded-xl border border-white/15 bg-[#0B0E14]/90 py-3 pr-3 pl-9 text-center text-base font-bold tracking-[0.22em] text-white placeholder:tracking-normal placeholder:text-[#475569] focus:border-[#F5A623] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || mfaCode.trim().length < 6}
                aria-busy={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#10B981] py-2.5 text-sm font-bold text-[#052E1E] transition-all hover:brightness-105 active:scale-[0.98] disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                <span>{isPt ? 'Validar & Entrar' : 'Verify & Sign In'}</span>
              </button>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setMfaUseRecovery((prev) => !prev);
                    setMfaCode('');
                  }}
                  className="font-medium text-[#38BDF8] hover:underline"
                >
                  {mfaUseRecovery
                    ? isPt
                      ? 'Usar código de 6 dígitos'
                      : 'Use 6-digit TOTP'
                    : isPt
                      ? 'Usar código de recuperação'
                      : 'Use recovery code'}
                </button>
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="text-[#94A3B8] hover:text-white"
                >
                  {isPt ? 'Voltar' : 'Back'}
                </button>
              </div>
            </form>
          ) : null}

          {/* FORGOT PASSWORD */}
          {mode === 'forgot' ? (
            <div className="mt-5">
              <div
                role="tablist"
                aria-label={isPt ? 'Método de recuperação' : 'Recovery method'}
                className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-[#0B0E14]/70 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={forgotTab === 'email'}
                  onClick={() => {
                    setForgotTab('email');
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className={`rounded-lg py-1.5 text-[11px] font-semibold transition-colors ${
                    forgotTab === 'email'
                      ? 'bg-[#1B2230] text-[#FBBF24]'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {isPt ? 'Link por E-mail' : 'Email Link'}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={forgotTab === 'recovery'}
                  onClick={() => {
                    setForgotTab('recovery');
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className={`rounded-lg py-1.5 text-[11px] font-semibold transition-colors ${
                    forgotTab === 'recovery'
                      ? 'bg-[#1B2230] text-[#FBBF24]'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {isPt ? 'Código Offline' : 'Offline Code'}
                </button>
              </div>

              {forgotTab === 'email' ? (
                <form onSubmit={(e) => void handleForgotEmail(e)} className="mt-4 space-y-3.5">
                  <div>
                    <label
                      htmlFor={emailId}
                      className="mb-1.5 block text-xs font-medium text-[#CBD5E1]"
                    >
                      E-mail
                    </label>
                    <input
                      id={emailId}
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="player@atlasgg.dev"
                      className="w-full rounded-xl border border-white/12 bg-[#0B0E14]/85 px-3 py-2.5 text-sm text-white placeholder:text-[#475569] focus:border-[#F5A623] focus:outline-none"
                    />
                    <p className="mt-1.5 text-[11px] text-[#64748B]">
                      {isPt
                        ? 'Resposta constante anti-enumeração: nunca revelamos se um e-mail existe.'
                        : 'Constant anti-enumeration response: we never disclose if an email exists.'}
                    </p>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting || !email}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#F5A623] py-2.5 text-sm font-bold text-[#0B0E14] hover:brightness-105 disabled:opacity-50"
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                    <span>{isPt ? 'Enviar Link de Redefinição' : 'Send Reset Link'}</span>
                  </button>
                </form>
              ) : (
                <form
                  onSubmit={(e) => void handleResetByRecoveryCode(e)}
                  className="mt-4 space-y-3"
                >
                  <div>
                    <label
                      htmlFor={emailId}
                      className="mb-1 block text-xs font-medium text-[#CBD5E1]"
                    >
                      E-mail
                    </label>
                    <input
                      id={emailId}
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="player@atlasgg.dev"
                      className="w-full rounded-xl border border-white/12 bg-[#0B0E14]/85 px-3 py-2 text-sm text-white placeholder:text-[#475569] focus:border-[#F5A623] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={recoveryCodeId}
                      className="mb-1 block text-xs font-medium text-[#CBD5E1]"
                    >
                      {isPt ? 'Código Offline (XXXX-XXXX)' : 'Offline Code (XXXX-XXXX)'}
                    </label>
                    <input
                      id={recoveryCodeId}
                      type="text"
                      required
                      value={recoveryCodeInput}
                      onChange={(e) => setRecoveryCodeInput(e.target.value)}
                      placeholder="ABCD-EFGH"
                      className="font-mono-num w-full rounded-xl border border-white/12 bg-[#0B0E14]/85 px-3 py-2 text-sm tracking-widest text-white placeholder:tracking-normal placeholder:text-[#475569] focus:border-[#F5A623] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={newPasswordId}
                      className="mb-1 block text-xs font-medium text-[#CBD5E1]"
                    >
                      {isPt ? 'Nova Senha' : 'New Password'}
                    </label>
                    <input
                      id={newPasswordId}
                      type="password"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full rounded-xl border border-white/12 bg-[#0B0E14]/85 px-3 py-2 text-sm text-white placeholder:text-[#475569] focus:border-[#F5A623] focus:outline-none"
                    />
                    <PasswordStrengthMeter password={newPassword} email={email} locale={locale} />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting || !email || !recoveryCodeInput || !newPassword}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#F5A623] py-2.5 text-sm font-bold text-[#0B0E14] hover:brightness-105 disabled:opacity-50"
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                    <span>{isPt ? 'Redefinir com Código Offline' : 'Reset with Offline Code'}</span>
                  </button>
                </form>
              )}

              <button
                type="button"
                onClick={() => setMode('login')}
                className="mt-4 w-full text-center text-xs font-medium text-[#94A3B8] hover:text-white"
              >
                {isPt ? '← Voltar para Entrar' : '← Back to Sign In'}
              </button>
            </div>
          ) : null}

          {/* RESET PASSWORD VIA URL TOKEN */}
          {mode === 'reset' ? (
            <form onSubmit={(e) => void handleResetByToken(e)} className="mt-5 space-y-3.5">
              <div>
                <label
                  htmlFor={newPasswordId}
                  className="mb-1.5 block text-xs font-medium text-[#CBD5E1]"
                >
                  {isPt ? 'Nova Senha Forte' : 'New Strong Password'}
                </label>
                <input
                  id={newPasswordId}
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-xl border border-white/12 bg-[#0B0E14]/85 px-3 py-2.5 text-sm text-white placeholder:text-[#475569] focus:border-[#F5A623] focus:outline-none"
                />
                <PasswordStrengthMeter password={newPassword} email="" locale={locale} />
              </div>

              <button
                type="submit"
                disabled={submitting || !newPassword || !resetTokenFromUrl}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#10B981] py-2.5 text-sm font-bold text-[#052E1E] hover:brightness-105 disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                <span>{isPt ? 'Atualizar Senha' : 'Update Password'}</span>
              </button>

              <button
                type="button"
                onClick={() => setMode('login')}
                className="w-full text-center text-xs text-[#94A3B8] hover:text-white"
              >
                {isPt ? 'Ir para Entrar' : 'Go to Sign In'}
              </button>
            </form>
          ) : null}

          {/* RECOVERY CODES SCREEN */}
          {mode === 'recovery-codes' ? (
            <div className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[#F5A623]/30 bg-[#0B0E14]/90 p-3.5">
                {pendingRecoveryCodes.map((code) => (
                  <div
                    key={code}
                    className="font-mono-num rounded-lg border border-white/10 bg-[#131823] px-2.5 py-2 text-center text-xs font-bold tracking-wider text-[#FDE68A]"
                  >
                    {code}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyCodes()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#1B2230] py-2 text-xs font-semibold text-white transition-colors hover:border-[#F5A623]/50"
                >
                  {copiedAll ? (
                    <Check className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[#F5A623]" aria-hidden="true" />
                  )}
                  <span>{copiedAll ? (isPt ? 'Copiado!' : 'Copied!') : isPt ? 'Copiar Todos' : 'Copy All'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCodes}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#1B2230] py-2 text-xs font-semibold text-white transition-colors hover:border-[#38BDF8]/50"
                >
                  <Download className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                  <span>{isPt ? 'Baixar .txt' : 'Download .txt'}</span>
                </button>
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-white/10 bg-[#0B0E14]/60 p-3 text-xs text-[#CBD5E1]">
                <input
                  type="checkbox"
                  checked={codesConfirmed}
                  onChange={(e) => setCodesConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-white/20 accent-[#10B981]"
                />
                <span>
                  {isPt
                    ? 'Salvei meus códigos de recuperação em local seguro (ex.: cofre ou gerenciador de senhas).'
                    : 'I have saved my recovery codes in a safe place.'}
                </span>
              </label>

              <button
                type="button"
                disabled={!codesConfirmed}
                onClick={clearPendingRecoveryCodes}
                className="w-full rounded-full bg-[#10B981] py-2.5 text-sm font-bold text-[#052E1E] transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isPt ? 'Concluir & Continuar' : 'Done & Continue'}
              </button>
            </div>
          ) : null}

          {/* Optional Account Manifesto */}
          {mode !== 'recovery-codes' ? (
            <p className="mt-5 border-t border-white/[0.08] pt-3.5 text-center text-[11px] leading-relaxed text-[#64748B]">
              {isPt
                ? 'Conta 100% opcional — você pode usar o mapa e importar saves sem login.'
                : 'Account is 100% optional — use the map and import saves locally without logging in.'}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
