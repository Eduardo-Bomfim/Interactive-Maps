import type { MarkerDefinition } from '@/core/types/game';

export interface RouteWaypoint {
  readonly order: number;
  readonly marker: MarkerDefinition;
  readonly legDistanceWorld: number;
}

export interface OptimizedRoute {
  readonly waypoints: readonly RouteWaypoint[];
  readonly totalDistanceWorld: number;
  readonly cappedFromTotal: number;
}

export const MAX_ROUTE_STOPS = 60;

function worldDistance(a: MarkerDefinition, b: MarkerDefinition): number {
  const dx = a.worldX - b.worldX;
  const dy = a.worldY - b.worldY;
  return Math.hypot(dx, dy);
}

/**
 * Nearest-Neighbor TSP heuristic over visible uncollected markers.
 * Deduplicates alternate rampage triggers so a single stop represents each pair.
 */
export function computeOptimizedRoute(
  markers: readonly MarkerDefinition[],
  collectedIds: ReadonlySet<string>,
  startPoint?: { readonly worldX: number; readonly worldY: number },
  maxStops = MAX_ROUTE_STOPS
): OptimizedRoute {
  const seenPairs = new Set<string>();
  const pending: MarkerDefinition[] = [];

  for (const marker of markers) {
    if (collectedIds.has(marker.id)) continue;
    if (marker.category === 'rampage' && marker.isAltSpawn) continue;
    if (marker.pairId) {
      if (seenPairs.has(marker.pairId)) continue;
      seenPairs.add(marker.pairId);
    }
    pending.push(marker);
  }

  if (pending.length === 0) {
    return { waypoints: [], totalDistanceWorld: 0, cappedFromTotal: 0 };
  }

  const remaining = [...pending];
  let currentIndex = 0;

  if (startPoint) {
    let bestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < remaining.length; i++) {
      const candidate = remaining[i];
      if (!candidate) continue;
      const dist = Math.hypot(candidate.worldX - startPoint.worldX, candidate.worldY - startPoint.worldY);
      if (dist < bestDist) {
        bestDist = dist;
        currentIndex = i;
      }
    }
  } else {
    // Pick the western-most / southern-most anchor deterministically for stable routes.
    let bestScore = Number.POSITIVE_INFINITY;
    for (let i = 0; i < remaining.length; i++) {
      const candidate = remaining[i];
      if (!candidate) continue;
      const score = candidate.worldX + candidate.worldY;
      if (score < bestScore) {
        bestScore = score;
        currentIndex = i;
      }
    }
  }

  const limit = Math.min(remaining.length, maxStops);
  const waypoints: RouteWaypoint[] = [];
  let totalDistanceWorld = 0;

  const first = remaining.splice(currentIndex, 1)[0];
  if (!first) {
    return { waypoints: [], totalDistanceWorld: 0, cappedFromTotal: 0 };
  }

  waypoints.push({ order: 1, marker: first, legDistanceWorld: 0 });
  let current = first;

  while (waypoints.length < limit && remaining.length > 0) {
    let nearestIdx = 0;
    let nearestDist = Number.POSITIVE_INFINITY;

    for (let i = 0; i < remaining.length; i++) {
      const candidate = remaining[i];
      if (!candidate) continue;
      const dist = worldDistance(current, candidate);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestIdx = i;
      }
    }

    const next = remaining.splice(nearestIdx, 1)[0];
    if (!next) break;
    totalDistanceWorld += nearestDist;
    waypoints.push({
      order: waypoints.length + 1,
      marker: next,
      legDistanceWorld: Math.round(nearestDist),
    });
    current = next;
  }

  return {
    waypoints,
    totalDistanceWorld: Math.round(totalDistanceWorld),
    cappedFromTotal: pending.length > maxStops ? pending.length : 0,
  };
}
