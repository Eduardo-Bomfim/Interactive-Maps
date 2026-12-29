// Source: GTA Wiki (https://gta.fandom.com) — CC-BY-SA 3.0 & GTA III car_gen.sc
import type { GarageDefinition } from '@/core/types/game';

export const GTA3_GARAGES: readonly GarageDefinition[] = [
  {
    "id": "garage_1",
    "markerId": "garage_1",
    "island": "portland",
    "label": {
      "ptBR": "Guindaste de Emergência (Portland Docks)",
      "en": "Emergency Vehicle Crane (Portland Docks)"
    },
    "bitmaskWidth": 7,
    "vehicles": [
      {
        "bitIndex": 0,
        "name": "Fire Truck",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/b/bd/Firetruck-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240821174117",
        "wikiUrl": "https://gta.fandom.com/wiki/Fire_Truck",
        "spawnHint": {
          "ptBR": "Fixo nos 3 Corpos de Bombeiros: Harwood (Portland), Belleville Park (Staunton) e Aeroporto (Shoreside).",
          "en": "Parked at all 3 Fire Stations: Harwood (Portland), Belleville Park (Staunton), and Airport (Shoreside)."
        },
        "spawnMarkerId": "vehicle_spawn_fire_truck_1",
        "spawnCount": 3
      },
      {
        "bitIndex": 1,
        "name": "Ambulance",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/e/ee/Ambulance-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824135953",
        "wikiUrl": "https://gta.fandom.com/wiki/Ambulance",
        "spawnHint": {
          "ptBR": "Fixo nos 3 Hospitais: Portland View, Rockford (Staunton) e Pike Creek (Shoreside).",
          "en": "Parked at all 3 Hospitals: Portland View, Rockford (Staunton), and Pike Creek (Shoreside)."
        },
        "spawnMarkerId": "vehicle_spawn_ambulance_1",
        "spawnCount": 3
      },
      {
        "bitIndex": 2,
        "name": "Enforcer",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/b/bd/Enforcer-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824134406",
        "wikiUrl": "https://gta.fandom.com/wiki/Enforcer",
        "spawnHint": {
          "ptBR": "Estacionado no pátio do QG da LCPD em Torrington (Staunton) ou em bloqueios de 4 estrelas.",
          "en": "Parked inside Torrington LCPD HQ yard (Staunton) or at 4-star roadblocks."
        },
        "spawnMarkerId": "vehicle_spawn_enforcer_1",
        "spawnCount": 1
      },
      {
        "bitIndex": 3,
        "name": "FBI Car",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/3/31/FBICar-GTA3-front.jpg/revision/latest/scale-to-width-down/480?cb=20230709085510",
        "wikiUrl": "https://gta.fandom.com/wiki/FBI_Car",
        "spawnHint": {
          "ptBR": "Sem spawn fixo: aparece somente em perseguições de 5 estrelas de procurado (FBI). Use o Pay 'n' Spray ou leve direto ao guindaste.",
          "en": "No fixed spawn: appears only at a 5-star wanted level (FBI). Grab one and drive straight to the docks crane."
        },
        "spawnCount": 0
      },
      {
        "bitIndex": 4,
        "name": "Rhino",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/8/88/Rhino-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824134945",
        "wikiUrl": "https://gta.fandom.com/wiki/Rhino",
        "spawnHint": {
          "ptBR": "Estacionado no Phil's Army Surplus (Rockford) após a missão final \"The Exchange\", ou em 6 estrelas de procurado.",
          "en": "Parked at Phil's Army Surplus (Rockford) after completing \"The Exchange\", or steal at 6-star wanted level."
        },
        "spawnMarkerId": "vehicle_spawn_rhino_1",
        "spawnCount": 1
      },
      {
        "bitIndex": 5,
        "name": "Barracks OL",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/c/c5/BarracksOL-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824134047",
        "wikiUrl": "https://gta.fandom.com/wiki/Barracks_OL",
        "spawnHint": {
          "ptBR": "Estacionado no pátio do Phil's Army Surplus em Rockford (Staunton), desbloqueado após \"Arms Shortage\".",
          "en": "Parked at Phil's Army Surplus in Rockford (Staunton), unlocked after \"Arms Shortage\"."
        },
        "spawnMarkerId": "vehicle_spawn_barracks_ol_1",
        "spawnCount": 1
      },
      {
        "bitIndex": 6,
        "name": "Police",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/a/a4/Police-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824134841",
        "wikiUrl": "https://gta.fandom.com/wiki/Police_Car",
        "spawnHint": {
          "ptBR": "Fixo nas 3 delegacias da LCPD (Portland View, Torrington e Pike Creek) e comum nas ruas.",
          "en": "Parked at all 3 LCPD stations (Portland View, Torrington, Pike Creek) and common in traffic."
        },
        "spawnMarkerId": "vehicle_spawn_police_1",
        "spawnCount": 3
      }
    ]
  },
  {
    "id": "garage_2",
    "markerId": "garage_2",
    "island": "portland",
    "label": {
      "ptBR": "Import/Export (Portland Harbor)",
      "en": "Import/Export (Portland Harbor)"
    },
    "bitmaskWidth": 16,
    "vehicles": [
      {
        "bitIndex": 0,
        "name": "Securicar",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/d/df/Securicar-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824135012",
        "wikiUrl": "https://gta.fandom.com/wiki/Securicar",
        "spawnHint": {
          "ptBR": "Sem spawn fixo: circula no tráfego industrial de Portland e Staunton Island, ou garantido em \"Van Heist\" e \"Escort Service\".",
          "en": "No fixed spawn: drives in Portland/Staunton industrial traffic, or guaranteed during \"Van Heist\" and \"Escort Service\"."
        },
        "spawnCount": 0
      },
      {
        "bitIndex": 1,
        "name": "Moonbeam",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/9/91/Moonbeam-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824134740",
        "wikiUrl": "https://gta.fandom.com/wiki/Moonbeam",
        "spawnHint": {
          "ptBR": "Fixo no estacionamento do Greasy Joe's (Callahan Point), atrás do restaurante da Toni e no hospital de Rockford.",
          "en": "Parked at Greasy Joe's car park (Callahan Point), near Momma's Restaurante, and Rockford Hospital."
        },
        "spawnMarkerId": "vehicle_spawn_moonbeam_1",
        "spawnCount": 2
      },
      {
        "bitIndex": 2,
        "name": "Coach",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/c/ce/Coach-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824134312",
        "wikiUrl": "https://gta.fandom.com/wiki/Coach",
        "spawnHint": {
          "ptBR": "Sempre estacionado no depósito de ônibus em Trenton (Portland), logo a oeste do porto.",
          "en": "Always parked at the Trenton Bus Depot (Portland), just west of Portland Harbor."
        },
        "spawnMarkerId": "vehicle_spawn_coach_1",
        "spawnCount": 1
      },
      {
        "bitIndex": 3,
        "name": "Flatbed",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/1/1e/Flatbed-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824134517",
        "wikiUrl": "https://gta.fandom.com/wiki/Flatbed",
        "spawnHint": {
          "ptBR": "Sem spawn fixo: circula com frequência nas áreas industriais de Portland Harbor, Trenton, Newport e Pike Creek.",
          "en": "No fixed spawn: spawns frequently in traffic around Portland Harbor, Trenton, Newport, and Pike Creek."
        },
        "spawnCount": 0
      },
      {
        "bitIndex": 4,
        "name": "Linerunner",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/b/b7/Linerunner-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240821174258",
        "wikiUrl": "https://gta.fandom.com/wiki/Linerunner",
        "spawnHint": {
          "ptBR": "Fixo nas docas de Portland Harbor (perto da entrada da garagem I/E) e no estacionamento do Greasy Joe's.",
          "en": "Parked at Portland Harbor docks (right near the I/E garage) and Greasy Joe's car park."
        },
        "spawnMarkerId": "vehicle_spawn_linerunner_1",
        "spawnCount": 1
      },
      {
        "bitIndex": 5,
        "name": "Trashmaster",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/e/ed/Trashmaster-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824135149",
        "wikiUrl": "https://gta.fandom.com/wiki/Trashmaster",
        "spawnHint": {
          "ptBR": "Sem spawn fixo: aparece no tráfego de Portland (Trenton/Harbor) e Pike Creek, ou facilmente em \"Blow Fish\" (Toni).",
          "en": "No fixed spawn: spawns in Portland/Pike Creek industrial traffic, or easily obtained during \"Blow Fish\"."
        },
        "spawnCount": 0
      },
      {
        "bitIndex": 6,
        "name": "Patriot",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/1/13/Patriot-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240821174322",
        "wikiUrl": "https://gta.fandom.com/wiki/Patriot",
        "spawnHint": {
          "ptBR": "Fixo no estacionamento do Supa Save! (Portland View — saia da missão Patriot Playground e leve ao porto) e em Cedar Grove.",
          "en": "Parked at Supa Save! car park (Portland View — exit Patriot Playground and drive to harbor) and Cedar Grove."
        },
        "spawnMarkerId": "vehicle_spawn_patriot_1",
        "spawnCount": 2
      },
      {
        "bitIndex": 7,
        "name": "Mr. Whoopee",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/2/20/MrWhoopee-GTA3-front.jpg/revision/latest/scale-to-width-down/480?cb=20230709090108",
        "wikiUrl": "https://gta.fandom.com/wiki/Mr._Whoopee",
        "spawnHint": {
          "ptBR": "Raro (sem spawn fixo): método mais rápido é a missão \"I Scream, You Scream\" (El Burro) ou iniciar missões de Bombeiro até surgir um em chamas.",
          "en": "Rare (no fixed spawn): easiest via \"I Scream, You Scream\" (El Burro) or cycling Firefighter missions until one spawns."
        },
        "spawnCount": 0
      },
      {
        "bitIndex": 8,
        "name": "Blista",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/1/15/Blista-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824134115",
        "wikiUrl": "https://gta.fandom.com/wiki/Blista",
        "spawnHint": {
          "ptBR": "Fixo no condomínio da Asuka (Newport), estacionamento de vários andares, estádio e Aeroporto. Comum em Staunton.",
          "en": "Parked by Asuka's Condo (Newport), Multistory Car Park, Stadium, and Airport. Common in Staunton."
        },
        "spawnMarkerId": "vehicle_spawn_blista_1",
        "spawnCount": 2
      },
      {
        "bitIndex": 9,
        "name": "Mule",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/c/c8/Mule-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824134816",
        "wikiUrl": "https://gta.fandom.com/wiki/Mule",
        "spawnHint": {
          "ptBR": "Fixo no estacionamento de Portland Harbor (a metros da garagem!) e no estacionamento do estádio em Aspatria.",
          "en": "Parked right at Portland Harbor car park (steps from the garage!) and Aspatria Stadium lot."
        },
        "spawnMarkerId": "vehicle_spawn_mule_1",
        "spawnCount": 2
      },
      {
        "bitIndex": 10,
        "name": "Yankee",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/c/c0/Yankee-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824135245",
        "wikiUrl": "https://gta.fandom.com/wiki/Yankee",
        "spawnHint": {
          "ptBR": "Sempre estacionado dentro das docas de Portland Harbor, praticamente na porta da garagem Import/Export.",
          "en": "Always parked inside Portland Harbor docks, right beside the Import/Export garage."
        },
        "spawnMarkerId": "vehicle_spawn_yankee_1",
        "spawnCount": 1
      },
      {
        "bitIndex": 11,
        "name": "Bobcat",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/5/59/Bobcat-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824134135",
        "wikiUrl": "https://gta.fandom.com/wiki/Bobcat",
        "spawnHint": {
          "ptBR": "Fixo no Supa Save! (Portland View), revenda de usados em Harwood, hospital de Rockford e Wichita Gardens.",
          "en": "Parked at Supa Save! (Portland View), Harwood used car lot, Rockford Hospital, and Wichita Gardens."
        },
        "spawnMarkerId": "vehicle_spawn_bobcat_1",
        "spawnCount": 3
      },
      {
        "bitIndex": 12,
        "name": "Dodo",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/f/f5/Dodo-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240904215938",
        "wikiUrl": "https://gta.fandom.com/wiki/Dodo",
        "spawnHint": {
          "ptBR": "Fixo nos hangares do Aeroporto Internacional Francis (Shoreside Vale). Dirija pela estrada/ponte até Portland Harbor!",
          "en": "Parked in the hangars at Francis International Airport (Shoreside Vale). Drive it along the roads to Portland Harbor!"
        },
        "spawnMarkerId": "vehicle_spawn_dodo_1",
        "spawnCount": 1
      },
      {
        "bitIndex": 13,
        "name": "Bus",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/0/08/Bus-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824134216",
        "wikiUrl": "https://gta.fandom.com/wiki/Bus",
        "spawnHint": {
          "ptBR": "Sem spawn fixo: circula no tráfego de Staunton Island (especialmente Newport/Belleville) e Shoreside Vale (Pike Creek).",
          "en": "No fixed spawn: drives in Staunton Island (Newport/Belleville) and Shoreside Vale (Pike Creek) traffic."
        },
        "spawnCount": 0
      },
      {
        "bitIndex": 14,
        "name": "Rumpo",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/6/68/Rumpo-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824134957",
        "wikiUrl": "https://gta.fandom.com/wiki/Rumpo",
        "spawnHint": {
          "ptBR": "Fixo ao lado da oficina 8-Ball (Harwood), perto da serraria em Trenton, estacionamento de Newport e terminal de carga do Aeroporto.",
          "en": "Parked beside 8-Ball's garage (Harwood), near Trenton sawmill, Newport Car Park, and Airport freight terminal."
        },
        "spawnMarkerId": "vehicle_spawn_rumpo_1",
        "spawnCount": 3
      },
      {
        "bitIndex": 15,
        "name": "Pony",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/8/8c/Pony-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824134853",
        "wikiUrl": "https://gta.fandom.com/wiki/Pony",
        "spawnHint": {
          "ptBR": "Fixo no estacionamento ao lado da oficina do Joey (Trenton), atrás do Supa Save! e perto do ferro-velho em Harwood.",
          "en": "Parked beside Joey's garage (Trenton), behind Supa Save!, and near the Harwood Crusher."
        },
        "spawnMarkerId": "vehicle_spawn_pony_1",
        "spawnCount": 1
      }
    ]
  },
  {
    "id": "garage_3",
    "markerId": "garage_3",
    "island": "shoreside",
    "label": {
      "ptBR": "Import/Export (Shoreside Vale)",
      "en": "Import/Export (Shoreside Vale)"
    },
    "bitmaskWidth": 16,
    "vehicles": [
      {
        "bitIndex": 0,
        "name": "Sentinel",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/8/8e/Sentinel-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240821174435",
        "wikiUrl": "https://gta.fandom.com/wiki/Sentinel",
        "spawnHint": {
          "ptBR": "Fixo no estacionamento do Aeroporto (Shoreside — mais próximo!), cassino do Kenji (Torrington) e Marco's Bistro.",
          "en": "Parked at Airport parking lot (closest to Shoreside garage!), Kenji's Casino, and Marco's Bistro."
        },
        "spawnMarkerId": "vehicle_spawn_sentinel_1",
        "spawnCount": 3
      },
      {
        "bitIndex": 1,
        "name": "Cheetah",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/c/cd/Cheetah-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824134259",
        "wikiUrl": "https://gta.fandom.com/wiki/Cheetah",
        "spawnHint": {
          "ptBR": "Fixo em uma das mansões de Cedar Grove (Shoreside Vale) e comum no tráfego de Staunton Island.",
          "en": "Parked at a Cedar Grove mansion driveway (Shoreside Vale) and common in Staunton Island traffic."
        },
        "spawnMarkerId": "vehicle_spawn_cheetah_1",
        "spawnCount": 1
      },
      {
        "bitIndex": 2,
        "name": "Banshee",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/0/00/Banshee-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824134031",
        "wikiUrl": "https://gta.fandom.com/wiki/Banshee",
        "spawnHint": {
          "ptBR": "Fixo em Cedar Grove (Shoreside), condomínio da Asuka (Newport), cassino do Kenji e vitrine da Capital Autos (Portland).",
          "en": "Parked in Cedar Grove (Shoreside), Asuka's Condo (Newport), Kenji's Casino, and Capital Autos showroom (Portland)."
        },
        "spawnMarkerId": "vehicle_spawn_banshee_1",
        "spawnCount": 3
      },
      {
        "bitIndex": 3,
        "name": "Idaho",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/0/00/Idaho-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240821174216",
        "wikiUrl": "https://gta.fandom.com/wiki/Idaho",
        "spawnHint": {
          "ptBR": "Fixo no estacionamento do cassino do Kenji (Torrington), estádio (Aspatria) e Supa Save! (Portland). Comum no tráfego.",
          "en": "Parked at Kenji's Casino car park (Torrington), Stadium lot (Aspatria), and Supa Save! (Portland)."
        },
        "spawnMarkerId": "vehicle_spawn_idaho_1",
        "spawnCount": 2
      },
      {
        "bitIndex": 4,
        "name": "Infernus",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/e/ef/Infernus-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824134610",
        "wikiUrl": "https://gta.fandom.com/wiki/Infernus",
        "spawnHint": {
          "ptBR": "Fixo no estacionamento do Aeroporto Internacional Francis (Shoreside Vale) — pertinho da garagem de Pike Creek!",
          "en": "Parked at Francis International Airport parking lot (Shoreside Vale) — right near the Pike Creek garage!"
        },
        "spawnMarkerId": "vehicle_spawn_infernus_1",
        "spawnCount": 1
      },
      {
        "bitIndex": 5,
        "name": "Taxi",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/9/9e/Taxi-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824135112",
        "wikiUrl": "https://gta.fandom.com/wiki/Taxi",
        "spawnHint": {
          "ptBR": "Fixo em frente ao terminal do Aeroporto (Shoreside), em Saint Mark's e muito comum em todo o tráfego.",
          "en": "Parked outside the Airport terminal (Shoreside), Saint Mark's, and ubiquitous in city traffic."
        },
        "spawnMarkerId": "vehicle_spawn_taxi_1",
        "spawnCount": 2
      },
      {
        "bitIndex": 6,
        "name": "Kuruma",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/9/9b/Kuruma-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824134629",
        "wikiUrl": "https://gta.fandom.com/wiki/Kuruma",
        "spawnHint": {
          "ptBR": "Fixo em Wichita Gardens (Shoreside), estacionamento subterrâneo de Staunton e restaurante da Toni (Portland).",
          "en": "Parked in Wichita Gardens (Shoreside), Staunton underground car park, and Momma's Restaurante (Portland)."
        },
        "spawnMarkerId": "vehicle_spawn_kuruma_1",
        "spawnCount": 3
      },
      {
        "bitIndex": 7,
        "name": "Stretch",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/7/7c/Stretch-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824135055",
        "wikiUrl": "https://gta.fandom.com/wiki/Stretch",
        "spawnHint": {
          "ptBR": "Sem spawn fixo garantido em car_gen: circula no tráfego de Cedar Grove e Staunton (Bedford Point / Newport) ou na missão \"Chaperone\".",
          "en": "No fixed car_gen spawn: drives in upscale traffic around Cedar Grove and Bedford Point, or seen in \"Chaperone\"."
        },
        "spawnCount": 0
      },
      {
        "bitIndex": 8,
        "name": "Perennial",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/c/c9/Perennial-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240821174402",
        "wikiUrl": "https://gta.fandom.com/wiki/Perennial",
        "spawnHint": {
          "ptBR": "Fixo na revenda de usados (Harwood), Portland Harbor e beco em Red Light District. Muito comum no tráfego.",
          "en": "Parked at Harwood used car lot, Portland Harbor, and Red Light District alley. Very common in traffic."
        },
        "spawnMarkerId": "vehicle_spawn_perennial_1",
        "spawnCount": 1
      },
      {
        "bitIndex": 9,
        "name": "Stinger",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/e/ec/Stinger-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240821174458",
        "wikiUrl": "https://gta.fandom.com/wiki/Stinger",
        "spawnHint": {
          "ptBR": "Fixo nas mansões de Cedar Grove (Shoreside — pertinho da garagem!) e em Bedford Point (Staunton).",
          "en": "Parked at Cedar Grove mansions (Shoreside — close to the garage!) and Bedford Point (Staunton)."
        },
        "spawnMarkerId": "vehicle_spawn_stinger_1",
        "spawnCount": 2
      },
      {
        "bitIndex": 10,
        "name": "Manana",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/5/5b/Manana-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824134726",
        "wikiUrl": "https://gta.fandom.com/wiki/Manana",
        "spawnHint": {
          "ptBR": "Fixo no estacionamento do Aeroporto (Shoreside) e no estacionamento subterrâneo de Staunton Island.",
          "en": "Parked at the Airport parking lot (Shoreside) and Staunton Island underground car park."
        },
        "spawnMarkerId": "vehicle_spawn_manana_1",
        "spawnCount": 2
      },
      {
        "bitIndex": 11,
        "name": "Landstalker",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/d/d8/Landstalker-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240821144509",
        "wikiUrl": "https://gta.fandom.com/wiki/Landstalker",
        "spawnHint": {
          "ptBR": "Fixo em Cedar Grove, Wichita Gardens, Aeroporto (Shoreside) e Belleville Park (Staunton).",
          "en": "Parked in Cedar Grove, Wichita Gardens, Airport (Shoreside), and Belleville Park (Staunton)."
        },
        "spawnMarkerId": "vehicle_spawn_landstalker_1",
        "spawnCount": 2
      },
      {
        "bitIndex": 12,
        "name": "Stallion",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/d/da/Stallion-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824135039",
        "wikiUrl": "https://gta.fandom.com/wiki/Stallion",
        "spawnHint": {
          "ptBR": "Fixo no Aeroporto e Wichita Gardens (Shoreside), estacionamento de Newport (Staunton) e Trenton (Portland).",
          "en": "Parked at Airport and Wichita Gardens (Shoreside), Newport Car Park (Staunton), and Trenton (Portland)."
        },
        "spawnMarkerId": "vehicle_spawn_stallion_1",
        "spawnCount": 3
      },
      {
        "bitIndex": 13,
        "name": "BF Injection",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/a/a3/BFInjection-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824134059",
        "wikiUrl": "https://gta.fandom.com/wiki/BF_Injection",
        "spawnHint": {
          "ptBR": "Spawn exclusivo em Hepburn Heights (Portland) somente à noite (19:00–00:00) após concluir \"Sayonara Salvatore\" (perto do orelhão de El Burro).",
          "en": "Exclusive spawn in Hepburn Heights (Portland) at night only (19:00–00:00) after \"Sayonara Salvatore\" (near El Burro's payphone)."
        },
        "spawnMarkerId": "vehicle_spawn_bf_injection_1",
        "spawnCount": 1
      },
      {
        "bitIndex": 14,
        "name": "Cabbie",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/8/83/Cabbie-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824134231",
        "wikiUrl": "https://gta.fandom.com/wiki/Cabbie",
        "spawnHint": {
          "ptBR": "Fixo na garagem Mean Street Taxis em Trenton (Portland) e frequente no tráfego de toda Liberty City.",
          "en": "Parked at Mean Street Taxis depot in Trenton (Portland) and common in city traffic."
        },
        "spawnMarkerId": "vehicle_spawn_cabbie_1",
        "spawnCount": 1
      },
      {
        "bitIndex": 15,
        "name": "Esperanto",
        "imageUrl": "https://static.wikia.nocookie.net/gtawiki/images/4/44/Esperanto-GTAIII-Front.png/revision/latest/scale-to-width-down/480?cb=20240824134437",
        "wikiUrl": "https://gta.fandom.com/wiki/Esperanto",
        "spawnHint": {
          "ptBR": "Fixo no estacionamento do Aeroporto (Shoreside), estacionamento de Newport (Staunton) e posto em Harwood (Portland).",
          "en": "Parked at the Airport parking lot (Shoreside), Newport Car Park (Staunton), and Harwood Petrol Station (Portland)."
        },
        "spawnMarkerId": "vehicle_spawn_esperanto_1",
        "spawnCount": 3
      }
    ]
  }
] as const;

export const GTA3_TOTAL_GARAGE_VEHICLES = GTA3_GARAGES.reduce(
  (sum, garage) => sum + garage.vehicles.length,
  0
);
