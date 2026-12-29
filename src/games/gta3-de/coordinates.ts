/**
 * GTA III world-space <-> Leaflet CRS.Simple coordinate transform.
 * Verified affine transform matching the public-domain jeanropke/GTA3Map tile pyramid.
 *
 * Forward:
 *   lat = 0.0121 * y - 23.95
 *   lng = 0.012  * x + 24
 */
export function gta3WorldToMap(worldX: number, worldY: number): { lat: number; lng: number } {
  return {
    lat: 0.0121 * worldY - 23.95,
    lng: 0.012 * worldX + 24,
  };
}

export function gta3MapToWorld(lat: number, lng: number): { x: number; y: number } {
  return {
    x: (lng - 24) / 0.012,
    y: (lat + 23.95) / 0.0121,
  };
}

export function gta3LevelToIsland(level: number): 'portland' | 'staunton' | 'shoreside' {
  if (level === 2) return 'staunton';
  if (level === 3) return 'shoreside';
  return 'portland';
}
