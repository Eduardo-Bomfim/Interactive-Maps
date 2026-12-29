import type {
  GameDefinition,
  MapLayerConfig,
  MarkerCategoryDefinition,
  RegionDefinition,
} from '@/core/types/game';
import { gta3MapToWorld, gta3WorldToMap } from '@/games/gta3-de/coordinates';
import { GTA3_COLLECTIBLE_GUIDES } from '@/games/gta3-de/data/collectible-guides';
import { GTA3_GARAGES } from '@/games/gta3-de/data/garages';
import { GTA3_MARKERS } from '@/games/gta3-de/data/generated-markers';
import { GTA3_VEHICLE_SPAWNS } from '@/games/gta3-de/data/vehicle-spawns';
import { GTA3_WORLD_LOCATIONS } from '@/games/gta3-de/data/world-locations';

const BOMB_SHOP_DESCRIPTIONS: Readonly<Record<string, { ptBR: string; en: string }>> = {
  bomb_shop_1: {
    ptBR: 'Oficina 8-Ball (Harwood): instala Bomba de Ignição ($1.000) — detona quando alguém liga o motor do veículo.',
    en: '8-Ball Autos (Harwood): installs Ignition Bomb ($1,000) — detonates when someone starts the engine.',
  },
  bomb_shop_2: {
    ptBR: 'Oficina 8-Ball (Newport): instala Bomba Temporizada ($1.000) — detona 10 segundos após ser armada.',
    en: '8-Ball Autos (Newport): installs Timed Bomb ($1,000) — detonates 10 seconds after arming.',
  },
  bomb_shop_3: {
    ptBR: 'Oficina 8-Ball (Pike Creek): instala Bomba de Controle Remoto ($1.000) — acione à distância com o detonador.',
    en: '8-Ball Autos (Pike Creek): installs Remote Detonation Bomb ($1,000) — trigger manually with the detonator.',
  },
};

const ENRICHED_GTA3_MARKERS = [
  ...GTA3_MARKERS.map((marker) => {
    const guide = GTA3_COLLECTIBLE_GUIDES[marker.id];
    const bombDesc = BOMB_SHOP_DESCRIPTIONS[marker.id];
    if (!guide && !bombDesc) return marker;
    return {
      ...marker,
      ...(bombDesc ? { description: bombDesc } : {}),
      ...(guide
        ? {
            locationHint: guide.hint,
            wikiUrl: guide.wikiUrl,
            ...(guide.imageUrl ? { imageUrl: guide.imageUrl } : {}),
          }
        : {}),
    };
  }),
  ...GTA3_WORLD_LOCATIONS,
  ...GTA3_VEHICLE_SPAWNS,
];

export const GTA3_LAYERS: readonly MapLayerConfig[] = [
  {
    id: 'game',
    label: { ptBR: 'Radar Escuro', en: 'Dark Radar' },
    urlTemplate: '/tiles/gta3/game/{z}/{x}_{y}.jpg',
    minZoom: 3,
    maxZoom: 7,
    maxNativeZoom: 6,
    backgroundColor: '#000000',
  },
  {
    id: 'colorful',
    label: { ptBR: 'Tático Colorido', en: 'Tactical Color' },
    urlTemplate: '/tiles/gta3/colorful/{z}/{x}_{y}.png',
    minZoom: 3,
    maxZoom: 7,
    maxNativeZoom: 6,
    backgroundColor: '#C7DEE1',
  },
] as const;

export const GTA3_REGIONS: readonly RegionDefinition[] = [
  {
    id: 'portland',
    label: { ptBR: 'Portland', en: 'Portland' },
    center: [-26.2, 37.8],
    zoom: 5,
    totalPackages: 33,
  },
  {
    id: 'staunton',
    label: { ptBR: 'Staunton Island', en: 'Staunton Island' },
    center: [-27.0, 25.0],
    zoom: 5,
    totalPackages: 36,
  },
  {
    id: 'shoreside',
    label: { ptBR: 'Shoreside Vale', en: 'Shoreside Vale' },
    center: [-24.5, 13.5],
    zoom: 5,
    totalPackages: 31,
  },
] as const;

export const GTA3_CATEGORIES: readonly MarkerCategoryDefinition[] = [
  {
    id: 'hidden_packages',
    group: 'collectibles',
    color: '#F5A623',
    icon: 'package',
    label: { ptBR: 'Pacotes Ocultos', en: 'Hidden Packages' },
    defaultVisible: true,
    countsTowardCompletion: true,
  },
  {
    id: 'rampage',
    group: 'collectibles',
    color: '#EF4444',
    icon: 'skull',
    label: { ptBR: 'Rampages', en: 'Rampages' },
    defaultVisible: true,
    countsTowardCompletion: true,
  },
  {
    id: 'unique_stunt',
    group: 'collectibles',
    color: '#38BDF8',
    icon: 'zap',
    label: { ptBR: 'Saltos Únicos', en: 'Unique Stunt Jumps' },
    defaultVisible: true,
    countsTowardCompletion: true,
  },
  {
    id: 'challenges',
    group: 'challenges',
    color: '#A78BFA',
    icon: 'trophy',
    label: { ptBR: 'Off-Road & RC Toyz', en: 'Off-Road & RC Toyz' },
    defaultVisible: true,
    countsTowardCompletion: true,
  },
  {
    id: 'main_missions',
    group: 'challenges',
    color: '#FACC15',
    icon: 'flag',
    label: { ptBR: 'Missões Principais', en: 'Main Missions' },
    defaultVisible: true,
    countsTowardCompletion: false,
  },
  {
    id: 'phone_missions',
    group: 'challenges',
    color: '#22D3EE',
    icon: 'phone',
    label: { ptBR: 'Missões de Telefone', en: 'Phone Missions' },
    defaultVisible: true,
    countsTowardCompletion: false,
  },
  {
    id: 'districts',
    group: 'world',
    color: '#CBD5E1',
    icon: 'map',
    label: { ptBR: 'Distritos', en: 'Districts' },
    defaultVisible: true,
    countsTowardCompletion: false,
  },
  {
    id: 'subway',
    group: 'world',
    color: '#38BDF8',
    icon: 'train',
    label: { ptBR: 'Entradas do Metrô & Trem', en: 'Subway & El Entrances' },
    defaultVisible: true,
    countsTowardCompletion: false,
  },
  {
    id: 'police_stations',
    group: 'world',
    color: '#3B82F6',
    icon: 'shield-alert',
    label: { ptBR: 'Delegacias (LCPD)', en: 'Police Stations (LCPD)' },
    defaultVisible: true,
    countsTowardCompletion: false,
  },
  {
    id: 'hospitals',
    group: 'world',
    color: '#F43F5E',
    icon: 'cross',
    label: { ptBR: 'Hospitais', en: 'Hospitals' },
    defaultVisible: true,
    countsTowardCompletion: false,
  },
  {
    id: 'fire_stations',
    group: 'world',
    color: '#F97316',
    icon: 'flame',
    label: { ptBR: 'Corpo de Bombeiros', en: 'Fire Stations' },
    defaultVisible: true,
    countsTowardCompletion: false,
  },
  {
    id: 'garages',
    group: 'services',
    color: '#10B981',
    icon: 'warehouse',
    label: { ptBR: 'Garagens Import/Export', en: 'Import/Export Garages' },
    defaultVisible: true,
    countsTowardCompletion: false,
  },
  {
    id: 'vehicle_spawns',
    group: 'services',
    color: '#2DD4BF',
    icon: 'car',
    label: { ptBR: 'Spawns de Veículos (I/E)', en: 'Import/Export Vehicle Spawns' },
    defaultVisible: false,
    countsTowardCompletion: false,
  },
  {
    id: 'health',
    group: 'pickups',
    color: '#F43F5E',
    icon: 'heart',
    label: { ptBR: 'Vida', en: 'Health' },
    defaultVisible: false,
    countsTowardCompletion: false,
  },
  {
    id: 'bodyarmour',
    group: 'pickups',
    color: '#60A5FA',
    icon: 'shield',
    label: { ptBR: 'Colete Balístico', en: 'Body Armor' },
    defaultVisible: false,
    countsTowardCompletion: false,
  },
  {
    id: 'bribe',
    group: 'pickups',
    color: '#FBBF24',
    icon: 'star',
    label: { ptBR: 'Subornos Policiais', en: 'Police Bribes' },
    defaultVisible: false,
    countsTowardCompletion: false,
  },
  {
    id: 'adrenaline',
    group: 'pickups',
    color: '#FB923C',
    icon: 'pill',
    label: { ptBR: 'Adrenalina', en: 'Adrenaline' },
    defaultVisible: false,
    countsTowardCompletion: false,
  },
  {
    id: 'safehouses',
    group: 'services',
    color: '#EC4899',
    icon: 'home',
    label: { ptBR: 'Esconderijos', en: 'Safehouses' },
    defaultVisible: true,
    countsTowardCompletion: false,
  },
  {
    id: 'paynsprays',
    group: 'services',
    color: '#14B8A6',
    icon: 'spray-can',
    label: { ptBR: "Pay 'n' Spray", en: "Pay 'n' Spray" },
    defaultVisible: false,
    countsTowardCompletion: false,
  },
  {
    id: 'ammunations',
    group: 'services',
    color: '#F97316',
    icon: 'crosshair',
    label: { ptBR: 'Ammu-Nation & Armas', en: 'Ammu-Nation & Surplus' },
    defaultVisible: true,
    countsTowardCompletion: false,
  },
  {
    id: 'bomb_shops',
    group: 'services',
    color: '#94A3B8',
    icon: 'bomb',
    label: { ptBR: 'Oficinas de Bombas', en: 'Bomb Shops' },
    defaultVisible: true,
    countsTowardCompletion: false,
  },
  {
    id: 'weapons',
    group: 'services',
    color: '#E2E8F0',
    icon: 'swords',
    label: { ptBR: 'Spawns de Armas', en: 'Weapon Spawns' },
    defaultVisible: false,
    countsTowardCompletion: false,
  },
] as const;

export const gta3DeGame: GameDefinition = {
  id: 'gta3-de',
  slug: 'gta3-de',
  name: 'GTA III: The Definitive Edition',
  shortName: 'GTA III DE',
  subtitle: {
    ptBR: 'Liberty City · Save Sync .sav (GVAS) & .b',
    en: 'Liberty City · .sav (GVAS) & .b Save Sync',
  },
  status: 'active',
  accentColor: '#F5A623',
  tags: ['Save Sync', '100% Tracker', 'Rota TSP', 'Zero Ads'],
  bounds: [
    [-48, 0],
    [0, 48],
  ],
  maxBounds: [
    [-58, -14],
    [10, 62],
  ],
  initialCenter: [-25.5, 25.5],
  initialZoom: 4,
  layers: GTA3_LAYERS,
  regions: GTA3_REGIONS,
  categories: GTA3_CATEGORIES,
  markers: ENRICHED_GTA3_MARKERS,
  garages: GTA3_GARAGES,
  saveHints: {
    acceptedExtensions: ['.sav', '.b'],
    windowsPathHint:
      '%USERPROFILE%\\Documents\\Rockstar Games\\GTA III Definitive Edition\\Profiles\\',
    classicPathHint: '%USERPROFILE%\\Documents\\GTA3 User Files\\',
    supportedPlatforms: {
      ptBR: 'PC (Steam, Rockstar Launcher, Epic Games) e versão Clássica (.b). Saves de console são encriptados.',
      en: 'PC (Steam, Rockstar Launcher, Epic Games) and Classic (.b). Console saves are platform-encrypted.',
    },
  },
  worldToMap: gta3WorldToMap,
  mapToWorld: gta3MapToWorld,
};
