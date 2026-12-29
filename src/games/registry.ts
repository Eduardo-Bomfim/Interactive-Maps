import type { GameDefinition } from '@/core/types/game';
import { gta3DeGame } from '@/games/gta3-de';

export interface RoadmapGameEntry {
  readonly id: string;
  readonly name: string;
  readonly subtitle: { readonly ptBR: string; readonly en: string };
  readonly status: 'coming-soon';
  readonly accentColor: string;
  readonly tags: readonly string[];
}

export const ACTIVE_GAMES: readonly GameDefinition[] = [gta3DeGame] as const;

export const ROADMAP_GAMES: readonly RoadmapGameEntry[] = [
  {
    id: 'gtavc-de',
    name: 'GTA Vice City: DE',
    subtitle: {
      ptBR: 'Vice City · Save Sync .sav (GVAS)',
      en: 'Vice City · .sav (GVAS) Save Sync',
    },
    status: 'coming-soon',
    accentColor: '#EC4899',
    tags: ['Trilogy DE', 'Save Sync'],
  },
  {
    id: 'gtasa-de',
    name: 'GTA San Andreas: DE',
    subtitle: {
      ptBR: 'San Andreas · Ostras, Ferraduras, Tags',
      en: 'San Andreas · Oysters, Horseshoes, Tags',
    },
    status: 'coming-soon',
    accentColor: '#10B981',
    tags: ['Trilogy DE', 'Save Sync'],
  },
  {
    id: 'elden-ring',
    name: 'Elden Ring',
    subtitle: {
      ptBR: 'Lands Between · Bosses, Sites of Grace',
      en: 'Lands Between · Bosses, Sites of Grace',
    },
    status: 'coming-soon',
    accentColor: '#D4A574',
    tags: ['RPG', 'Multi-Camada'],
  },
  {
    id: 'rdr2',
    name: 'Red Dead Redemption 2',
    subtitle: {
      ptBR: 'América Selvagem · Colecionáveis & Animais',
      en: 'Frontier · Collectibles & Wildlife',
    },
    status: 'coming-soon',
    accentColor: '#EF4444',
    tags: ['Open World', '100% Tracker'],
  },
] as const;

export function getGameById(id: string): GameDefinition | undefined {
  return ACTIVE_GAMES.find((game) => game.id === id || game.slug === id);
}
