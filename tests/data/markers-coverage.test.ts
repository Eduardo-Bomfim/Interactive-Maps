import { describe, it, expect } from 'vitest';
import { computeCompletionistSummary } from '@/features/map/marker-icons';
import { gta3DeGame } from '@/games/gta3-de';

const EXPECTED_CATEGORY_COUNTS: Readonly<Record<string, number>> = {
  hidden_packages: 100,
  rampage: 40,
  unique_stunt: 20,
  challenges: 8,
  main_missions: 11,
  phone_missions: 4,
  districts: 24,
  subway: 8,
  police_stations: 3,
  hospitals: 3,
  fire_stations: 3,
  health: 37,
  bodyarmour: 22,
  bribe: 25,
  adrenaline: 14,
  safehouses: 3,
  bomb_shops: 3,
  ammunations: 4,
  paynsprays: 3,
  garages: 3,
  vehicle_spawns: 61,
  weapons: 27,
};

const UNRELATED_GAME_IMAGE_RE =
  /(?:gtasa|gtavc|gtav\b|gtav-|gtav_|gtav\.|gtaiv|gta4|gtalcs|gtacw|gtavcs|gtaa|gta2|gta1)/i;

describe('GTA III marker media & guide coverage', () => {
  const markers = gta3DeGame.markers;

  it('contains exactly 426 markers across all 22 categories', () => {
    expect(markers.length).toBe(426);
    expect(Object.keys(EXPECTED_CATEGORY_COUNTS).length).toBe(22);
  });

  it('keeps the 100% completionist denominator fixed at 148 objectives', () => {
    const summary = computeCompletionistSummary(gta3DeGame, new Set());
    expect(summary.total).toBe(148);
    expect(summary.collected).toBe(0);
  });

  it('provides non-empty imageUrl, wikiUrl, and locationHint for every single marker (426/426)', () => {
    const missingImage: string[] = [];
    const missingWiki: string[] = [];
    const missingHint: string[] = [];

    for (const marker of markers) {
      if (!marker.imageUrl || marker.imageUrl.trim().length === 0) {
        missingImage.push(marker.id);
      }
      if (!marker.wikiUrl || marker.wikiUrl.trim().length === 0) {
        missingWiki.push(marker.id);
      }
      if (!marker.locationHint || marker.locationHint.trim().length === 0) {
        missingHint.push(marker.id);
      }
    }

    expect(missingImage).toEqual([]);
    expect(missingWiki).toEqual([]);
    expect(missingHint).toEqual([]);
  });

  it('never references unrelated GTASA/GTAVC/GTAV/GTAIV images', () => {
    const invalidImages: Array<{ id: string; imageUrl: string }> = [];

    for (const marker of markers) {
      const imageUrl = marker.imageUrl ?? '';
      if (UNRELATED_GAME_IMAGE_RE.test(imageUrl)) {
        invalidImages.push({ id: marker.id, imageUrl });
      }
    }

    expect(invalidImages).toEqual([]);
  });

  it('uses HTTPS GTA Wiki thumbnail URLs or local /screenshots/gta3/ paths', () => {
    const invalidUrls: Array<{ id: string; imageUrl: string; wikiUrl: string }> = [];

    for (const marker of markers) {
      const imageUrl = marker.imageUrl ?? '';
      const wikiUrl = marker.wikiUrl ?? '';
      const validImage =
        imageUrl.startsWith('https://static.wikia.nocookie.net/gtawiki/images/') ||
        imageUrl.startsWith('/screenshots/gta3/');
      const validWiki = wikiUrl.startsWith('https://gta.fandom.com/wiki/');

      if (!validImage || !validWiki) {
        invalidUrls.push({ id: marker.id, imageUrl, wikiUrl });
      }
    }

    expect(invalidUrls).toEqual([]);
  });

  it('achieves 100% image coverage in all 22 categories with expected counts', () => {
    const byCategory = new Map<string, { total: number; withImage: number }>();

    for (const marker of markers) {
      const current = byCategory.get(marker.category) ?? { total: 0, withImage: 0 };
      current.total += 1;
      if (marker.imageUrl && marker.imageUrl.trim().length > 0) {
        current.withImage += 1;
      }
      byCategory.set(marker.category, current);
    }

    expect(byCategory.size).toBe(22);

    for (const [category, expectedTotal] of Object.entries(EXPECTED_CATEGORY_COUNTS)) {
      const stat = byCategory.get(category);
      expect(stat, `missing category ${category}`).toBeDefined();
      expect(stat?.total, `total count for ${category}`).toBe(expectedTotal);
      expect(stat?.withImage, `image coverage for ${category}`).toBe(expectedTotal);
    }
  });

  it('maps rampage primary (*_f) to Location-*a.png and alternate (non-_f) to Location-*b.png', () => {
    const rampages = markers.filter((m) => m.category === 'rampage');
    expect(rampages.length).toBe(40);

    const primary = rampages.filter((m) => !m.isAltSpawn);
    const alternate = rampages.filter((m) => m.isAltSpawn === true);
    expect(primary.length).toBe(20);
    expect(alternate.length).toBe(20);

    for (const marker of primary) {
      expect(marker.id.endsWith('_f'), `primary id ${marker.id}`).toBe(true);
      expect(marker.title.ptBR).not.toMatch(/Alternativo/i);
      expect(marker.title.en).not.toMatch(/Alternate/i);
      expect(marker.wikiUrl).toMatch(/Location-\d+a\.png$/);
    }

    for (const marker of alternate) {
      expect(marker.id.endsWith('_f'), `alternate id ${marker.id}`).toBe(false);
      expect(marker.title.ptBR).toMatch(/Spawn Alternativo/i);
      expect(marker.title.en).toMatch(/Alternate Trigger/i);
      expect(marker.wikiUrl).toMatch(/Location-\d+b\.png$/);
    }
  });

  it('provides verified GTA III photos and wiki links for all 39 Import/Export vehicles', () => {
    const vehicles = gta3DeGame.garages.flatMap((g) => g.vehicles);
    expect(vehicles.length).toBe(39);

    for (const vehicle of vehicles) {
      expect(
        vehicle.imageUrl.startsWith('https://static.wikia.nocookie.net/gtawiki/images/'),
        `invalid imageUrl for ${vehicle.name}`
      ).toBe(true);
      expect(
        vehicle.wikiUrl.startsWith('https://gta.fandom.com/wiki/'),
        `invalid wikiUrl for ${vehicle.name}`
      ).toBe(true);
      expect(
        UNRELATED_GAME_IMAGE_RE.test(vehicle.imageUrl),
        `unrelated game image for ${vehicle.name}`
      ).toBe(false);
      expect(
        vehicle.spawnHint.ptBR.length,
        `ptBR spawnHint for ${vehicle.name}`
      ).toBeGreaterThanOrEqual(25);
      expect(
        vehicle.spawnHint.en.length,
        `en spawnHint for ${vehicle.name}`
      ).toBeGreaterThanOrEqual(25);
    }

    const withSpawn = vehicles.filter((v) => v.spawnMarkerId);
    const trafficOnly = vehicles.filter((v) => v.spawnCount === 0);
    expect(withSpawn.length).toBe(32);
    expect(trafficOnly.length).toBe(7);

    const markerIds = new Set(markers.map((m) => m.id));
    for (const v of withSpawn) {
      expect(markerIds.has(v.spawnMarkerId ?? ''), `missing spawn marker for ${v.name}`).toBe(true);
    }
  });

  it('provides detailed PT-BR and EN objectives for all 20 unique stunt jumps', () => {
    const stunts = markers.filter((m) => m.category === 'unique_stunt');
    expect(stunts.length).toBe(20);

    for (const stunt of stunts) {
      expect(stunt.description.ptBR, `ptBR objective for ${stunt.id}`).toMatch(/^Objetivo:/);
      expect(stunt.description.ptBR.length, `ptBR length for ${stunt.id}`).toBeGreaterThanOrEqual(50);
      expect(stunt.description.en, `en objective for ${stunt.id}`).toMatch(/^Objective:/);
      expect(stunt.description.en.length, `en length for ${stunt.id}`).toBeGreaterThanOrEqual(50);
    }
  });
});
