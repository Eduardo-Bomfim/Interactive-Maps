export type Locale = 'pt-BR' | 'en';

export interface LocalizedText {
  readonly ptBR: string;
  readonly en: string;
}

export type IslandId = 'portland' | 'staunton' | 'shoreside';

export type MarkerGroupId =
  | 'collectibles'
  | 'challenges'
  | 'world'
  | 'services'
  | 'pickups'
  | 'custom';

export interface MarkerDefinition {
  readonly id: string;
  readonly category: string;
  readonly subcategory?: string;
  readonly group: MarkerGroupId;
  readonly island: IslandId | string;
  readonly lat: number;
  readonly lng: number;
  readonly worldX: number;
  readonly worldY: number;
  readonly title: LocalizedText;
  readonly description: LocalizedText;
  readonly trackable: boolean;
  readonly pairId?: string;
  readonly isAltSpawn?: boolean;
  readonly garageId?: string;
  readonly missableWarning?: LocalizedText;
  readonly locationHint?: string;
  readonly wikiUrl?: string;
  readonly imageUrl?: string;
}

export interface MarkerCategoryDefinition {
  readonly id: string;
  readonly group: MarkerGroupId;
  readonly color: string;
  readonly icon: string;
  readonly label: LocalizedText;
  readonly defaultVisible: boolean;
  readonly countsTowardCompletion: boolean;
}

export interface RegionDefinition {
  readonly id: string;
  readonly label: LocalizedText;
  readonly center: readonly [number, number];
  readonly zoom: number;
  readonly totalPackages?: number;
}

export interface MapLayerConfig {
  readonly id: string;
  readonly label: LocalizedText;
  readonly urlTemplate: string;
  readonly minZoom: number;
  readonly maxZoom: number;
  readonly maxNativeZoom: number;
  readonly backgroundColor: string;
}

export interface GarageVehicle {
  readonly bitIndex: number;
  readonly name: string;
  readonly imageUrl: string;
  readonly wikiUrl: string;
  readonly spawnHint: LocalizedText;
  readonly spawnMarkerId?: string;
  readonly spawnCount: number;
}

export interface GarageDefinition {
  readonly id: string;
  readonly markerId: string;
  readonly island: string;
  readonly label: LocalizedText;
  readonly vehicles: readonly GarageVehicle[];
  readonly bitmaskWidth: number;
}

export interface SaveFormatHint {
  readonly acceptedExtensions: readonly string[];
  readonly windowsPathHint: string;
  readonly classicPathHint?: string;
  readonly supportedPlatforms: LocalizedText;
}

export interface GameDefinition {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly shortName: string;
  readonly subtitle: LocalizedText;
  readonly status: 'active' | 'coming-soon';
  readonly accentColor: string;
  readonly tags: readonly string[];
  readonly bounds: readonly [readonly [number, number], readonly [number, number]];
  readonly maxBounds: readonly [readonly [number, number], readonly [number, number]];
  readonly initialCenter: readonly [number, number];
  readonly initialZoom: number;
  readonly layers: readonly MapLayerConfig[];
  readonly regions: readonly RegionDefinition[];
  readonly categories: readonly MarkerCategoryDefinition[];
  readonly markers: readonly MarkerDefinition[];
  readonly garages: readonly GarageDefinition[];
  readonly saveHints?: SaveFormatHint;
  readonly worldToMap?: (worldX: number, worldY: number) => { lat: number; lng: number };
  readonly mapToWorld?: (lat: number, lng: number) => { x: number; y: number };
}
