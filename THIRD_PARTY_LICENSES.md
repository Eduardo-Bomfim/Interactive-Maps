# Third-Party Licenses & Data Attribution

AtlasGG is built on top of open-source software and public-domain community data. We do not hotlink third-party CDNs or GitHub raw tile servers.

## Map Tiles & GTA III Coordinate Data

- **Source:** [jeanropke/GTA3Map](https://github.com/jeanropke/GTA3Map)
- **License:** The Unlicense (Public Domain)
- **Usage:** Self-hosted raster map tiles (`game` radar and `colorful` tactical layers, zooms 3–6) in `public/tiles/gta3/`, plus base coordinate datasets (`collectables.json`, `locations.json`, `en.json`) normalized and enriched into `src/games/gta3-de/data/`.

## Collectible Location Guides (GTA III)

- **Source:** [GTA Wiki (Fandom)](https://gta.fandom.com/wiki/Hidden_Packages_in_GTA_III/locations)
- **License:** Creative Commons Attribution-ShareAlike 3.0 (CC-BY-SA 3.0)
- **Usage:** Public MediaWiki API metadata (`locationHint` landmarks, targets, directions, direct links, and official 640px `thumburl` references loaded lazily with `referrerPolicy="no-referrer"` and attribution) for all 160 collectibles (100 Hidden Packages, 40 Rampage triggers, 20 Unique Stunt Jumps). Local self-hosted overrides under `public/screenshots/gta3/` are automatically preferred when present.

## GTA III Save File Structure Reference

- **Source:** [whampson/gta-save-data](https://github.com/whampson/gta-save-data)
- **Usage:** Technical reference for RenderWare GTA III save block layouts (`SimpleVariables`, `Garages`, `Cranes`, `Pickups`, `PlayerInfo`, `Stats`). AtlasGG implements its own clean-room, read-only TypeScript `DataView` parser in `src/games/gta3-de/save-parser/` with UE4 GVAS unwrapping support for Definitive Edition `.sav` files.

## Open-Source Libraries

- **React 19** — MIT License
- **Vite** — MIT License
- **TypeScript** — Apache-2.0 License
- **Tailwind CSS v4** — MIT License
- **Zustand** — MIT License
- **Leaflet 1.9.4** — BSD-2-Clause License
- **Lucide React** — ISC License
- **Vitest** — MIT License
