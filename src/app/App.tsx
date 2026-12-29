import { useCallback, useEffect, useState } from 'react';
import { GameHubPage } from '@/features/hub/GameHubPage';
import { MapWorkspace } from '@/features/map/MapWorkspace';
import { gta3DeGame } from '@/games/gta3-de';
import { useMapStore } from '@/store/useMapStore';

interface RouteState {
  pathname: string;
  openUpload: boolean;
}

function readRoute(): RouteState {
  return {
    pathname: window.location.pathname,
    openUpload: false,
  };
}

export function App() {
  const locale = useMapStore((s) => s.locale);
  const [route, setRoute] = useState<RouteState>(() => readRoute());

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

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

  if (isMapRoute) {
    return (
      <MapWorkspace
        game={gta3DeGame}
        openUploadInitially={route.openUpload}
        onNavigateHub={() => navigate('/')}
      />
    );
  }

  return <GameHubPage onOpenMap={(openUpload) => navigate('/map/gta3-de', openUpload)} />;
}
