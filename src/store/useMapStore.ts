import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ParsedSaveResult, SaveTelemetry } from '@/core/save-parser/types';
import type { IslandId, Locale } from '@/core/types/game';
import { gta3DeGame } from '@/games/gta3-de';
import { formatGta3MissionName } from '@/games/gta3-de/save-parser/gta3-parser';

export interface CustomPin {
  id: string;
  title: string;
  note: string;
  color: string;
  lat: number;
  lng: number;
  worldX: number;
  worldY: number;
  createdAt: string;
}

export interface ProfileState {
  id: string;
  name: string;
  collectedIds: string[];
  garageBitmasks: Record<string, number>;
  customPins: CustomPin[];
  lastTelemetry: SaveTelemetry | null;
  updatedAt: string;
}

export type IslandFilter = 'all' | IslandId;

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  activeGameId: string;
  activeProfileId: string;
  locale: Locale;
  profiles: ProfileState[];
}

const DEFAULT_VISIBLE_CATEGORIES = gta3DeGame.categories
  .filter((category) => category.defaultVisible)
  .map((category) => category.id);

const SAVE_TRACKED_CATEGORIES = new Set([
  'hidden_packages',
  'rampage',
  'unique_stunt',
  'challenges',
]);

const SAVE_TRACKED_IDS = new Set(
  gta3DeGame.markers
    .filter((marker) => SAVE_TRACKED_CATEGORIES.has(marker.category))
    .map((marker) => marker.id)
);

const RAMPAGE_PAIR_TO_IDS = new Map<string, string[]>();
for (const marker of gta3DeGame.markers) {
  if (marker.category === 'rampage' && marker.pairId) {
    const existing = RAMPAGE_PAIR_TO_IDS.get(marker.pairId);
    if (existing) {
      existing.push(marker.id);
    } else {
      RAMPAGE_PAIR_TO_IDS.set(marker.pairId, [marker.id]);
    }
  }
}

const MARKER_PAIR_LOOKUP = new Map<string, string>();
for (const marker of gta3DeGame.markers) {
  if (marker.pairId) {
    MARKER_PAIR_LOOKUP.set(marker.id, marker.pairId);
  }
}

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function createDefaultProfile(name = 'Liberty City Principal'): ProfileState {
  return {
    id: 'profile_default',
    name,
    collectedIds: [],
    garageBitmasks: { garage_1: 0, garage_2: 0, garage_3: 0 },
    customPins: [],
    lastTelemetry: null,
    updatedAt: new Date().toISOString(),
  };
}

function getTargetIdsForToggle(markerId: string): string[] {
  const pairId = MARKER_PAIR_LOOKUP.get(markerId);
  if (pairId) {
    return RAMPAGE_PAIR_TO_IDS.get(pairId) ?? [markerId];
  }
  return [markerId];
}

function isValidCustomPin(value: unknown): value is CustomPin {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.title === 'string' &&
    typeof candidate.note === 'string' &&
    typeof candidate.color === 'string' &&
    typeof candidate.lat === 'number' &&
    typeof candidate.lng === 'number' &&
    typeof candidate.worldX === 'number' &&
    typeof candidate.worldY === 'number'
  );
}

function isValidProfile(value: unknown): value is ProfileState {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.name === 'string' &&
    Array.isArray(candidate.collectedIds) &&
    candidate.collectedIds.every((id) => typeof id === 'string') &&
    typeof candidate.garageBitmasks === 'object' &&
    candidate.garageBitmasks !== null &&
    Array.isArray(candidate.customPins) &&
    candidate.customPins.every(isValidCustomPin)
  );
}

export interface MapStoreState {
  activeGameId: string;
  locale: Locale;
  activeLayerId: 'game' | 'colorful';
  visibleCategories: string[];
  showCustomPins: boolean;
  selectedIsland: IslandFilter;
  hideCollected: boolean;
  routeEnabled: boolean;
  searchQuery: string;
  sidebarOpen: boolean;
  profiles: ProfileState[];
  activeProfileId: string;

  setLocale: (locale: Locale) => void;
  setActiveLayerId: (layerId: 'game' | 'colorful') => void;
  toggleCategory: (categoryId: string) => void;
  setAllCategoriesVisible: (visible: boolean) => void;
  toggleShowCustomPins: () => void;
  setSelectedIsland: (island: IslandFilter) => void;
  toggleHideCollected: () => void;
  toggleRouteEnabled: () => void;
  setSearchQuery: (query: string) => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;

  toggleMarkerCollected: (markerId: string) => void;
  toggleGarageVehicle: (garageId: string, bitIndex: number) => void;
  setGarageBitmask: (garageId: string, bitmask: number) => void;
  addCustomPin: (pin: Omit<CustomPin, 'id' | 'createdAt'>) => CustomPin;
  deleteCustomPin: (pinId: string) => void;

  createProfile: (name: string) => ProfileState;
  renameProfile: (profileId: string, name: string) => void;
  switchProfile: (profileId: string) => void;
  deleteProfile: (profileId: string) => boolean;
  resetActiveProfile: () => void;

  applySaveResult: (result: ParsedSaveResult) => { addedCount: number; totalCount: number };
  exportBackupJson: () => string;
  importBackupJson: (jsonText: string) => boolean;
}

const initialProfile = createDefaultProfile();

export const useMapStore = create<MapStoreState>()(
  persist(
    (set, get) => ({
      activeGameId: 'gta3-de',
      locale: 'pt-BR',
      activeLayerId: 'game',
      visibleCategories: [...DEFAULT_VISIBLE_CATEGORIES],
      showCustomPins: true,
      selectedIsland: 'all',
      hideCollected: false,
      routeEnabled: false,
      searchQuery: '',
      sidebarOpen: typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
      profiles: [initialProfile],
      activeProfileId: initialProfile.id,

      setLocale: (locale) => set({ locale }),
      setActiveLayerId: (activeLayerId) => set({ activeLayerId }),

      toggleCategory: (categoryId) =>
        set((state) => {
          const exists = state.visibleCategories.includes(categoryId);
          return {
            visibleCategories: exists
              ? state.visibleCategories.filter((id) => id !== categoryId)
              : [...state.visibleCategories, categoryId],
          };
        }),

      setAllCategoriesVisible: (visible) =>
        set({
          visibleCategories: visible ? gta3DeGame.categories.map((c) => c.id) : [],
          showCustomPins: visible,
        }),

      toggleShowCustomPins: () =>
        set((state) => ({ showCustomPins: !state.showCustomPins })),

      setSelectedIsland: (selectedIsland) => set({ selectedIsland }),
      toggleHideCollected: () =>
        set((state) => ({ hideCollected: !state.hideCollected })),
      toggleRouteEnabled: () =>
        set((state) => ({ routeEnabled: !state.routeEnabled })),
      setSearchQuery: (searchQuery) => set({ searchQuery }),
      setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),

      toggleMarkerCollected: (markerId) =>
        set((state) => {
          const targetIds = getTargetIdsForToggle(markerId);
          const now = new Date().toISOString();
          return {
            profiles: state.profiles.map((profile) => {
              if (profile.id !== state.activeProfileId) return profile;
              const current = new Set(profile.collectedIds);
              const alreadyCollected = targetIds.every((id) => current.has(id));
              if (alreadyCollected) {
                for (const id of targetIds) current.delete(id);
              } else {
                for (const id of targetIds) current.add(id);
              }
              return {
                ...profile,
                collectedIds: Array.from(current),
                updatedAt: now,
              };
            }),
          };
        }),

      toggleGarageVehicle: (garageId, bitIndex) =>
        set((state) => {
          const now = new Date().toISOString();
          return {
            profiles: state.profiles.map((profile) => {
              if (profile.id !== state.activeProfileId) return profile;
              const prevMask = profile.garageBitmasks[garageId] ?? 0;
              const nextMask = prevMask ^ (1 << bitIndex);
              return {
                ...profile,
                garageBitmasks: {
                  ...profile.garageBitmasks,
                  [garageId]: nextMask,
                },
                updatedAt: now,
              };
            }),
          };
        }),

      setGarageBitmask: (garageId, bitmask) =>
        set((state) => {
          const now = new Date().toISOString();
          return {
            profiles: state.profiles.map((profile) => {
              if (profile.id !== state.activeProfileId) return profile;
              return {
                ...profile,
                garageBitmasks: {
                  ...profile.garageBitmasks,
                  [garageId]: bitmask,
                },
                updatedAt: now,
              };
            }),
          };
        }),

      addCustomPin: (pin) => {
        const created: CustomPin = {
          ...pin,
          id: createId('pin'),
          createdAt: new Date().toISOString(),
        };
        set((state) => ({
          showCustomPins: true,
          profiles: state.profiles.map((profile) =>
            profile.id === state.activeProfileId
              ? {
                  ...profile,
                  customPins: [...profile.customPins, created],
                  updatedAt: created.createdAt,
                }
              : profile
          ),
        }));
        return created;
      },

      deleteCustomPin: (pinId) =>
        set((state) => {
          const now = new Date().toISOString();
          return {
            profiles: state.profiles.map((profile) =>
              profile.id === state.activeProfileId
                ? {
                    ...profile,
                    customPins: profile.customPins.filter((pin) => pin.id !== pinId),
                    updatedAt: now,
                  }
                : profile
            ),
          };
        }),

      createProfile: (name) => {
        const trimmed = name.trim() || 'Liberty City Run';
        const profile: ProfileState = {
          id: createId('profile'),
          name: trimmed,
          collectedIds: [],
          garageBitmasks: { garage_1: 0, garage_2: 0, garage_3: 0 },
          customPins: [],
          lastTelemetry: null,
          updatedAt: new Date().toISOString(),
        };
        set((state) => ({
          profiles: [...state.profiles, profile],
          activeProfileId: profile.id,
        }));
        return profile;
      },

      renameProfile: (profileId, name) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        const now = new Date().toISOString();
        set((state) => ({
          profiles: state.profiles.map((profile) =>
            profile.id === profileId ? { ...profile, name: trimmed, updatedAt: now } : profile
          ),
        }));
      },

      switchProfile: (profileId) =>
        set((state) =>
          state.profiles.some((p) => p.id === profileId) ? { activeProfileId: profileId } : state
        ),

      deleteProfile: (profileId) => {
        const state = get();
        if (state.profiles.length <= 1) return false;
        const remaining = state.profiles.filter((p) => p.id !== profileId);
        const fallback = remaining[0];
        if (!fallback) return false;
        set({
          profiles: remaining,
          activeProfileId:
            state.activeProfileId === profileId ? fallback.id : state.activeProfileId,
        });
        return true;
      },

      resetActiveProfile: () =>
        set((state) => {
          const now = new Date().toISOString();
          return {
            profiles: state.profiles.map((profile) =>
              profile.id === state.activeProfileId
                ? {
                    ...profile,
                    collectedIds: [],
                    garageBitmasks: { garage_1: 0, garage_2: 0, garage_3: 0 },
                    lastTelemetry: null,
                    updatedAt: now,
                  }
                : profile
            ),
          };
        }),

      applySaveResult: (result) => {
        const state = get();
        const active =
          state.profiles.find((p) => p.id === state.activeProfileId) ?? state.profiles[0];
        const previousSet = new Set(active?.collectedIds ?? []);

        // Keep manual marks for non-save-tracked categories while replacing save-tracked ones.
        const mergedSet = new Set<string>();
        for (const id of previousSet) {
          if (!SAVE_TRACKED_IDS.has(id)) {
            mergedSet.add(id);
          }
        }
        let addedCount = 0;
        for (const id of result.collectedMarkerIds) {
          mergedSet.add(id);
          if (!previousSet.has(id)) {
            addedCount += 1;
          }
        }

        const now = new Date().toISOString();
        set((prev) => ({
          profiles: prev.profiles.map((profile) => {
            if (profile.id !== prev.activeProfileId) return profile;
            return {
              ...profile,
              collectedIds: Array.from(mergedSet),
              garageBitmasks: {
                ...profile.garageBitmasks,
                ...result.garageBitmasks,
              },
              lastTelemetry: result.telemetry,
              updatedAt: now,
            };
          }),
        }));

        return { addedCount, totalCount: result.collectedMarkerIds.length };
      },

      exportBackupJson: () => {
        const state = get();
        const payload: BackupPayload = {
          version: 1,
          exportedAt: new Date().toISOString(),
          activeGameId: state.activeGameId,
          activeProfileId: state.activeProfileId,
          locale: state.locale,
          profiles: state.profiles,
        };
        return JSON.stringify(payload, null, 2);
      },

      importBackupJson: (jsonText) => {
        try {
          const parsed: unknown = JSON.parse(jsonText);
          if (typeof parsed !== 'object' || parsed === null) return false;
          const record = parsed as Record<string, unknown>;
          if (!Array.isArray(record.profiles) || record.profiles.length === 0) return false;
          if (!record.profiles.every(isValidProfile)) return false;

          const profiles = record.profiles;
          const firstProfile = profiles[0];
          if (!firstProfile) return false;

          const requestedActiveId =
            typeof record.activeProfileId === 'string' ? record.activeProfileId : firstProfile.id;
          const nextActiveId = profiles.some((p) => p.id === requestedActiveId)
            ? requestedActiveId
            : firstProfile.id;

          const nextLocale: Locale =
            record.locale === 'en' || record.locale === 'pt-BR' ? record.locale : get().locale;

          set({
            profiles,
            activeProfileId: nextActiveId,
            locale: nextLocale,
          });
          return true;
        } catch {
          return false;
        }
      },
    }),
    {
      name: 'atlasgg-v1',
      version: 3,
      migrate: (persistedState: unknown, version: number) => {
        if (typeof persistedState !== 'object' || persistedState === null) {
          return persistedState;
        }
        let state = persistedState as Partial<MapStoreState>;
        if (version < 2) {
          const addedDefaults = [
            'districts',
            'subway',
            'police_stations',
            'fire_stations',
            'hospitals',
            'main_missions',
            'phone_missions',
            'ammunations',
            'bomb_shops',
          ];
          const existing = Array.isArray(state.visibleCategories)
            ? state.visibleCategories
            : DEFAULT_VISIBLE_CATEGORIES;
          state = {
            ...state,
            visibleCategories: Array.from(new Set([...existing, ...addedDefaults])),
          };
        }
        if (version < 3 && Array.isArray(state.profiles)) {
          state = {
            ...state,
            profiles: state.profiles.map((profile) => {
              if (!profile.lastTelemetry?.lastMissionPassed) {
                return profile;
              }
              return {
                ...profile,
                lastTelemetry: {
                  ...profile.lastTelemetry,
                  lastMissionPassed: formatGta3MissionName(
                    profile.lastTelemetry.lastMissionPassed
                  ),
                },
              };
            }),
          };
        }
        return state;
      },
      partialize: (state) => ({
        activeGameId: state.activeGameId,
        locale: state.locale,
        activeLayerId: state.activeLayerId,
        visibleCategories: state.visibleCategories,
        showCustomPins: state.showCustomPins,
        selectedIsland: state.selectedIsland,
        hideCollected: state.hideCollected,
        profiles: state.profiles,
        activeProfileId: state.activeProfileId,
      }),
    }
  )
);

export function selectActiveProfile(state: MapStoreState): ProfileState {
  return state.profiles.find((p) => p.id === state.activeProfileId) ?? state.profiles[0] ?? initialProfile;
}
