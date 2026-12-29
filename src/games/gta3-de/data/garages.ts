import type { GarageDefinition } from '@/core/types/game';

export const GTA3_GARAGES: readonly GarageDefinition[] = [
  {
    id: 'garage_1',
    markerId: 'garage_1',
    island: 'portland',
    label: {
      ptBR: 'Guindaste de Emergência (Portland Docks)',
      en: 'Emergency Vehicle Crane (Portland Docks)',
    },
    bitmaskWidth: 7,
    vehicles: [
      { bitIndex: 0, name: 'Fire Truck' },
      { bitIndex: 1, name: 'Ambulance' },
      { bitIndex: 2, name: 'Enforcer' },
      { bitIndex: 3, name: 'FBI Car' },
      { bitIndex: 4, name: 'Rhino' },
      { bitIndex: 5, name: 'Barracks OL' },
      { bitIndex: 6, name: 'Police' },
    ],
  },
  {
    id: 'garage_2',
    markerId: 'garage_2',
    island: 'portland',
    label: {
      ptBR: 'Import/Export (Portland Harbor)',
      en: 'Import/Export (Portland Harbor)',
    },
    bitmaskWidth: 16,
    vehicles: [
      { bitIndex: 0, name: 'Securicar' },
      { bitIndex: 1, name: 'Moonbeam' },
      { bitIndex: 2, name: 'Coach' },
      { bitIndex: 3, name: 'Flatbed' },
      { bitIndex: 4, name: 'Linerunner' },
      { bitIndex: 5, name: 'Trashmaster' },
      { bitIndex: 6, name: 'Patriot' },
      { bitIndex: 7, name: 'Mr. Whoopee' },
      { bitIndex: 8, name: 'Blista' },
      { bitIndex: 9, name: 'Mule' },
      { bitIndex: 10, name: 'Yankee' },
      { bitIndex: 11, name: 'Bobcat' },
      { bitIndex: 12, name: 'Dodo' },
      { bitIndex: 13, name: 'Bus' },
      { bitIndex: 14, name: 'Rumpo' },
      { bitIndex: 15, name: 'Pony' },
    ],
  },
  {
    id: 'garage_3',
    markerId: 'garage_3',
    island: 'shoreside',
    label: {
      ptBR: 'Import/Export (Shoreside Vale)',
      en: 'Import/Export (Shoreside Vale)',
    },
    bitmaskWidth: 16,
    vehicles: [
      { bitIndex: 0, name: 'Sentinel' },
      { bitIndex: 1, name: 'Cheetah' },
      { bitIndex: 2, name: 'Banshee' },
      { bitIndex: 3, name: 'Idaho' },
      { bitIndex: 4, name: 'Infernus' },
      { bitIndex: 5, name: 'Taxi' },
      { bitIndex: 6, name: 'Kuruma' },
      { bitIndex: 7, name: 'Stretch' },
      { bitIndex: 8, name: 'Perennial' },
      { bitIndex: 9, name: 'Stinger' },
      { bitIndex: 10, name: 'Manana' },
      { bitIndex: 11, name: 'Landstalker' },
      { bitIndex: 12, name: 'Stallion' },
      { bitIndex: 13, name: 'BF Injection' },
      { bitIndex: 14, name: 'Cabbie' },
      { bitIndex: 15, name: 'Esperanto' },
    ],
  },
] as const;

export const GTA3_TOTAL_GARAGE_VEHICLES = GTA3_GARAGES.reduce(
  (sum, garage) => sum + garage.vehicles.length,
  0
);
