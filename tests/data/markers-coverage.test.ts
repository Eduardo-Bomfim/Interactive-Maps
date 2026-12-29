import { describe, it, expect } from 'vitest';
import { gta3DeGame } from '@/games/gta3-de';

const EXPECTED_CATEGORY_COUNTS: Readonly<Record<string, number>> = {
  hidden_packages: 100,
  rampage: 40,
  unique_stunt: 20,
  challenges: 8,
  health: 37,
  bodyarmour: 22,
  bribe: 25,
  adrenaline: 14,
  safehouses: 3,
  bomb_shops: 3,
  ammunations: 3,
  paynsprays: 3,
  garages: 3,
  weapons: 27,
};

const UNRELATED_GAME_IMAGE_RE =
  /(?:gtasa|gtavc|gtav\b|gtav-|gtav_|gtav\.|gtaiv|gta4|gtalcs|gtacw|gtavcs|gtaa|gta2|gta1)/i;

describe('GTA III marker media & guide coverage', () => {
  const markers = gta3DeGame.markers;

  it('contains exactly 308 markers across all 14 categories', () => {
    expect(markers.length).toBe(308);
    expect(Object.keys(EXPECTED_CATEGORY_COUNTS).length).toBe(14);
  });

  it('provides non-empty imageUrl, wikiUrl, and locationHint for every single marker (308/308)', () => {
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

  it('achieves 100% image coverage in all 14 categories with expected counts', () => {
    const byCategory = new Map<string, { total: number; withImage: number }>();

    for (const marker of markers) {
      const current = byCategory.get(marker.category) ?? { total: 0, withImage: 0 };
      current.total += 1;
      if (marker.imageUrl && marker.imageUrl.trim().length > 0) {
        current.withImage += 1;
      }
      byCategory.set(marker.category, current);
    }

    expect(byCategory.size).toBe(14);

    for (const [category, expectedTotal] of Object.entries(EXPECTED_CATEGORY_COUNTS)) {
      const stat = byCategory.get(category);
      expect(stat, `missing category ${category}`).toBeDefined();
      expect(stat?.total, `total count for ${category}`).toBe(expectedTotal);
      expect(stat?.withImage, `image coverage for ${category}`).toBe(expectedTotal);
    }
  });
});
