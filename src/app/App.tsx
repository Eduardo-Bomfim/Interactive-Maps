import { useCallback, useEffect, useState } from 'react';
import { AuthModal } from '@/features/auth/AuthModal';
import { GameHubPage } from '@/features/hub/GameHubPage';
import { MapWorkspace } from '@/features/map/MapWorkspace';
import { SecurityCenterModal } from '@/features/security/SecurityCenterModal';
import { gta3DeGame } from '@/games/gta3-de';
import { useAuthStore } from '@/store/useAuthStore';
import { useMapStore } from '@/store/useMapStore';

interface RouteState {
  pathname: string;
  openUpload: boolean;
}

interface AppToast {
  id: number;
  message: string;
  tone: 'amber' | 'emerald' | 'crimson';
}

function readRoute(): RouteState {
  return {
    pathname: window.location.pathname,
    openUpload: false,
  };
}

export function App() {
  const locale = useMapStore((s) => s.locale);
  const isPt = locale === 'pt-BR';
  const [route, setRoute] = useState<RouteState>(() => readRoute());
  const [appToast, setAppToast] = useState<AppToast | null>(null);

  const notify = useCallback(
    (message: string, tone: 'amber' | 'emerald' | 'crimson' = 'amber') => {
      setAppToast({ id: Date.now(), message, tone });
      window.setTimeout(() => {
        setAppToast((prev) => (prev && prev.message === message ? null : prev));
      }, 3600);
    },
    []
  );

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    void useAuthStore.getState().bootstrap();

    const url = new URL(window.location.href);
    const resetToken =
      url.searchParams.get('reset_token') ??
      (url.pathname === '/reset-password' ? url.searchParams.get('token') : null);
    const ssoStatus = url.searchParams.get('sso');
    const ssoReason = url.searchParams.get('reason');

    let mutated = false;
    if (resetToken) {
      useAuthStore.getState().openAuthModal('reset', resetToken);
      url.searchParams.delete('reset_token');
      if (url.pathname === '/reset-password') {
        url.searchParams.delete('token');
        url.pathname = '/';
      }
      mutated = true;
    }

    if (ssoStatus === 'ok' || ssoStatus === 'error') {
      useAuthStore.getState().setSsoBanner({
        status: ssoStatus,
        reason: ssoReason ?? undefined,
      });
      if (ssoStatus === 'ok') {
        void useAuthStore.getState().refreshMe();
        notify(
          useMapStore.getState().locale === 'pt-BR'
            ? 'Login SSO realizado com sucesso!'
            : 'SSO sign-in successful!',
          'emerald'
        );
      } else {
        notify(
          useMapStore.getState().locale === 'pt-BR'
            ? `Falha no login SSO${ssoReason ? ` (${ssoReason})` : ''}.`
            : `SSO sign-in failed${ssoReason ? ` (${ssoReason})` : ''}.`,
          'crimson'
        );
      }
      url.searchParams.delete('sso');
      url.searchParams.delete('reason');
      mutated = true;
    }

    if (mutated) {
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  }, [notify]);

  useEffect(() => {
    const onPopState = () => {
      setRoute({ pathname: window.location.pathname, openUpload: false });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((pathname: string, openUpload = false) => {
    if (window.location.pathname !== pathname) {
      window.history.pushState({}, '', pathname);
    }
    setRoute({ pathname, openUpload });
  }, []);

  const isMapRoute = route.pathname.startsWith('/map/gta3-de');

  return (
    <>
      {isMapRoute ? (
        <MapWorkspace
          game={gta3DeGame}
          openUploadInitially={route.openUpload}
          onNavigateHub={() => navigate('/')}
        />
      ) : (
        <GameHubPage onOpenMap={(openUpload) => navigate('/map/gta3-de', openUpload)} />
      )}

      <AuthModal onNotify={notify} />
      <SecurityCenterModal onNotify={notify} />

      {appToast ? (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-6 left-1/2 z-[60] -translate-x-1/2"
        >
          <div
            className={`atlas-modal-enter glass-panel rounded-full border px-4 py-2 text-xs font-semibold shadow-xl ${
              appToast.tone === 'emerald'
                ? 'border-[#10B981]/50 text-[#6EE7B7]'
                : appToast.tone === 'crimson'
                  ? 'border-[#EF4444]/50 text-[#FCA5A5]'
                  : 'border-[#F5A623]/50 text-[#FDE68A]'
            }`}
          >
            {appToast.message || (isPt ? 'Atualizado.' : 'Updated.')}
          </div>
        </div>
      ) : null}
    </>
  );
}
