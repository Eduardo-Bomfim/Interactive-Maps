/**
 * Generates `src/games/gta3-de/data/world-locations.ts` with exact GTA III
 * SCM/IPL/gta3.zon coordinates and verified GTA Wiki (CC-BY-SA 3.0) thumbnails
 * for Transit (Subway/Portland El), Police, Fire, Hospitals, Main Missions,
 * Phone Missions, Phil's Army Surplus, and all 24 Liberty City Districts.
 *
 * Usage: node scripts/fetch-gta3-world-locations.mjs
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_PATH = path.join(ROOT, 'src', 'games', 'gta3-de', 'data', 'world-locations.ts');

const WIKI_API = 'https://gta.fandom.com/api.php';
const HEADERS = { 'User-Agent': 'AtlasGG-Guide-Fetcher/0.1 (CC-BY-SA 3.0 attribution)' };
const UNRELATED_GAME_IMAGE_RE =
  /(?:gtasa|gtavc|gtav\b|gtav-|gtav_|gtav\.|gtaiv|gta4|gtalcs|gtacw|gtavcs|gtaa|gta2|gta1)/i;

function worldToMap(x, y) {
  return {
    lat: Number((0.0121 * y - 23.95).toFixed(4)),
    lng: Number((0.012 * x + 24).toFixed(4)),
  };
}

const SPECS = [
  // A. Subway & Portland El (8)
  {
    id: 'subway_portland', category: 'subway', group: 'world', island: 'portland', worldX: 988.94, worldY: -471.75, trackable: false,
    title: { ptBR: 'Metrô — Estação Portland (Chinatown / Red Light)', en: 'Subway — Portland Station (Chinatown / Red Light)' },
    description: { ptBR: 'Entrada subterrânea da linha Liberty City Subway ligando Portland, Staunton Island e Shoreside Vale (Aeroporto).', en: 'Underground Liberty City Subway entrance linking Portland, Staunton Island, and Shoreside Vale (Airport).' },
    locationHint: 'Portland · Chinatown / Red Light District · Underground Subway',
    wikiPage: 'Portland LCS',
  },
  {
    id: 'subway_campus_s', category: 'subway', group: 'world', island: 'staunton', worldX: 237.97, worldY: -103.10, trackable: false,
    title: { ptBR: 'Metrô — Liberty Campus (Entrada Sul)', en: 'Subway — Liberty Campus (South Entrance)' },
    description: { ptBR: 'Acesso sul à estação subterrânea Rockford/Liberty Campus na linha inter-ilhas de Liberty City.', en: 'South street entrance to the Rockford/Liberty Campus underground subway station.' },
    locationHint: 'Staunton Island · Liberty Campus · South stairs',
    wikiPage: 'Rockford LCS',
  },
  {
    id: 'subway_campus_n', category: 'subway', group: 'world', island: 'staunton', worldX: 231.66, worldY: -50.83, trackable: false,
    title: { ptBR: 'Metrô — Liberty Campus (Entrada Norte / Hospital)', en: 'Subway — Liberty Campus (North / Hospital)' },
    description: { ptBR: 'Acesso norte à estação Rockford/Liberty Campus, logo ao lado do Carson General Hospital.', en: 'North street entrance to Rockford/Liberty Campus station, right next to Carson General Hospital.' },
    locationHint: 'Staunton Island · Rockford / Liberty Campus · Near Carson General',
    wikiPage: 'Rockford LCS',
  },
  {
    id: 'subway_bedford', category: 'subway', group: 'world', island: 'staunton', worldX: 191.82, worldY: -1587.34, trackable: false,
    title: { ptBR: 'Metrô — Estação Staunton South (Bedford Point)', en: 'Subway — Staunton South Station (Bedford Point)' },
    description: { ptBR: "Estação subterrânea no sul de Bedford Point, próxima ao Love Media Building e ao cassino do Kenji.", en: "Underground station in southern Bedford Point near the Love Media Building and Kenji's Casino." },
    locationHint: 'Staunton Island · Bedford Point · Southern plaza',
    wikiPage: 'Staunton South LCS',
  },
  {
    id: 'subway_airport', category: 'subway', group: 'world', island: 'shoreside', worldX: -667.12, worldY: -773.73, trackable: false,
    title: { ptBR: 'Metrô — Estação Shoreside Terminal (Aeroporto)', en: 'Subway — Shoreside Terminal (Airport)' },
    description: { ptBR: 'Estação subterrânea em frente ao terminal principal do Francis International Airport em Shoreside Vale.', en: 'Underground station outside the main terminal of Francis International Airport.' },
    locationHint: "Shoreside Vale · Francis Int'l Airport · Terminal entrance",
    wikiPage: 'Shoreside Terminal LCS',
  },
  {
    id: 'subway_el_chinatown', category: 'subway', group: 'world', island: 'portland', worldX: 772.0, worldY: -588.38, trackable: false,
    title: { ptBR: 'Portland El — Estação Chinatown (Kurowski)', en: 'Portland El — Chinatown Station (Kurowski)' },
    description: { ptBR: 'Estação do trem elevado (Portland El) na borda oeste de Chinatown, próxima ao rio.', en: 'Elevated Portland El rail station on the western edge of Chinatown beside the river.' },
    locationHint: 'Portland · Chinatown · Elevated train platform',
    wikiPage: 'Kurowski Station',
  },
  {
    id: 'subway_el_hepburn', category: 'subway', group: 'world', island: 'portland', worldX: 1039.0, worldY: -149.75, trackable: false,
    title: { ptBR: 'Portland El — Estação Hepburn Heights (Rothwell)', en: 'Portland El — Hepburn Heights Station (Rothwell)' },
    description: { ptBR: 'Estação do trem elevado em Hepburn Heights, atendendo o território dos Diablos.', en: 'Elevated Portland El rail station serving Hepburn Heights.' },
    locationHint: 'Portland · Hepburn Heights · Elevated train platform',
    wikiPage: 'Rothwell Station',
  },
  {
    id: 'subway_el_stmarks', category: 'subway', group: 'world', island: 'portland', worldX: 1318.69, worldY: -524.88, trackable: false,
    title: { ptBR: "Portland El — Estação Saint Mark's (Baillie)", en: "Portland El — Saint Mark's Station (Baillie)" },
    description: { ptBR: "Estação elevada no topo de Saint Mark's, próxima à área controlada pela Máfia Leone.", en: "Elevated Portland El station in Saint Mark's overlooking Portland View." },
    locationHint: "Portland · Saint Mark's · Elevated train platform",
    wikiPage: 'Baillie Station',
  },

  // B. Police Stations (3)
  {
    id: 'police_station_1', category: 'police_stations', group: 'world', island: 'portland', worldX: 1143.88, worldY: -675.19, trackable: false,
    title: { ptBR: 'Delegacia LCPD — Portland View', en: 'LCPD Station — Portland View' },
    description: { ptBR: 'Ponto de respawn ao ser preso (Busted) em Portland. Possui viaturas Police estacionadas no pátio.', en: 'Respawn point when busted in Portland. Parked Police cruisers available in the lot.' },
    locationHint: 'Portland · Portland View · South of Sweeney General Hospital',
    wikiPage: 'Portland Police Station',
  },
  {
    id: 'police_station_2', category: 'police_stations', group: 'world', island: 'staunton', worldX: 340.25, worldY: -1123.38, trackable: false,
    title: { ptBR: 'Quartel-General LCPD — Torrington', en: 'LCPD Headquarters — Torrington' },
    description: { ptBR: 'Sede central da polícia de Liberty City e ponto de respawn em Staunton. Spawn de Police e Enforcer.', en: 'Main LCPD headquarters and respawn point in Staunton Island. Spawns Police cars and an Enforcer.' },
    locationHint: 'Staunton Island · Torrington · Electric gate compound',
    wikiPage: 'Staunton Island Police Headquarters',
  },
  {
    id: 'police_station_3', category: 'police_stations', group: 'world', island: 'shoreside', worldX: -1259.5, worldY: -44.5, trackable: false,
    title: { ptBR: 'Delegacia LCPD — Pike Creek', en: 'LCPD Compound — Pike Creek' },
    description: { ptBR: 'Delegacia e ponto de respawn em Shoreside Vale. Viatura Police estacionada na entrada.', en: 'Respawn point when busted in Shoreside Vale. Features a parked Police car.' },
    locationHint: 'Shoreside Vale · Pike Creek · North of Hope Medical College',
    wikiPage: 'Pike Creek LCPD Compound',
  },

  // C. Fire Stations (3)
  {
    id: 'fire_station_1', category: 'fire_stations', group: 'world', island: 'portland', worldX: 1107.5, worldY: -58.0, trackable: false,
    title: { ptBR: 'Corpo de Bombeiros — Harwood', en: 'Fire Station — Harwood' },
    description: { ptBR: 'Quartel dos bombeiros de Portland com Fire Truck estacionado para a missão paralela Firefighter.', en: 'Portland fire station with a parked Fire Truck for Firefighter side-missions.' },
    locationHint: 'Portland · Harwood · North road near Head Radio',
    wikiPage: 'Portland Fire Station',
  },
  {
    id: 'fire_station_2', category: 'fire_stations', group: 'world', island: 'staunton', worldX: -83.88, worldY: -443.56, trackable: false,
    title: { ptBR: 'Corpo de Bombeiros — Belleville Park', en: 'Fire Station — Belleville Park' },
    description: { ptBR: 'Quartel dos bombeiros de Staunton Island com Fire Truck estacionado para a missão Firefighter.', en: 'Staunton Island fire station with a parked Fire Truck for Firefighter side-missions.' },
    locationHint: 'Staunton Island · Belleville Park · West side near Aspatria',
    wikiPage: 'Staunton Island Fire Station',
  },
  {
    id: 'fire_station_3', category: 'fire_stations', group: 'world', island: 'shoreside', worldX: -839.38, worldY: -463.75, trackable: false,
    title: { ptBR: 'Corpo de Bombeiros — Aeroporto (FIA)', en: "Fire Station — Francis Int'l Airport" },
    description: { ptBR: 'Corpo de bombeiros do aeroporto em Shoreside Vale com Fire Truck sempre estacionado.', en: 'Airport fire station in Shoreside Vale with a parked Fire Truck.' },
    locationHint: "Shoreside Vale · Francis Int'l Airport · North perimeter",
    explicitFile: 'FIAfirestation-GTA3-exterior.jpg',
    wikiUrl: 'https://gta.fandom.com/wiki/Francis_International_Airport_Fire_Station',
  },

  // D. Hospitals (3)
  {
    id: 'hospital_1', category: 'hospitals', group: 'world', island: 'portland', worldX: 1144.25, worldY: -596.88, trackable: false,
    title: { ptBR: 'Sweeney General Hospital (Portland View)', en: 'Sweeney General Hospital (Portland View)' },
    description: { ptBR: 'Hospital e ponto de respawn (Wasted) em Portland. Ambulância estacionada para a missão Paramedic.', en: 'Hospital and wasted respawn point in Portland. Spawns an Ambulance for Paramedic missions.' },
    locationHint: 'Portland · Portland View · North of LCPD station',
    wikiPage: 'Sweeney General Hospital',
  },
  {
    id: 'hospital_2', category: 'hospitals', group: 'world', island: 'staunton', worldX: 183.5, worldY: -17.75, trackable: false,
    title: { ptBR: 'Carson General Hospital (Rockford)', en: 'Carson General Hospital (Rockford)' },
    description: { ptBR: 'Hospital e ponto de respawn (Wasted) em Staunton Island. Duas ambulâncias estacionadas.', en: 'Hospital and wasted respawn point in Staunton Island. Spawns two Ambulances.' },
    locationHint: 'Staunton Island · Rockford · North of Liberty Campus',
    wikiPage: 'Carson General Hospital',
  },
  {
    id: 'hospital_3', category: 'hospitals', group: 'world', island: 'shoreside', worldX: -1253.0, worldY: -138.19, trackable: false,
    title: { ptBR: 'Hope Medical College (Pike Creek)', en: 'Hope Medical College (Pike Creek)' },
    description: { ptBR: 'Hospital e ponto de respawn (Wasted) em Shoreside Vale. Ambulância disponível no estacionamento.', en: 'Hospital and wasted respawn point in Shoreside Vale. Spawns an Ambulance.' },
    locationHint: 'Shoreside Vale · Pike Creek · South of LCPD compound',
    wikiPage: 'Hope Medical College',
  },

  // E. Main Missions (11)
  {
    id: 'mission_luigi', category: 'main_missions', group: 'challenges', island: 'portland', worldX: 892.75, worldY: -425.75, trackable: true,
    title: { ptBR: 'Luigi Goterelli (L) — Red Light District', en: 'Luigi Goterelli (L) — Red Light District' },
    description: { ptBR: "5 missões principais: Luigi's Girls, Don't Spank Ma Bitch Up, Drive Misty for Me, Pump-Action Pimp e The Fuzz Ball.", en: "5 story missions: Luigi's Girls, Don't Spank Ma Bitch Up, Drive Misty for Me, Pump-Action Pimp, and The Fuzz Ball." },
    locationHint: "Portland · Red Light District · Luigi's Sex Club 7",
    wikiPage: "Luigi's Sex Club 7",
  },
  {
    id: 'mission_joey', category: 'main_missions', group: 'challenges', island: 'portland', worldX: 1191.69, worldY: -870.0, trackable: true,
    title: { ptBR: 'Joey Leone (J) — Trenton', en: 'Joey Leone (J) — Trenton' },
    description: { ptBR: "6 missões principais: Mike Lips' Last Lunch, Farewell \"Chunky\" Lee Chong, Van Heist, Cipriani's Chauffeur, Dead Skunk in the Trunk e The Getaway.", en: "6 story missions: Mike Lips' Last Lunch, Farewell \"Chunky\" Lee Chong, Van Heist, Cipriani's Chauffeur, Dead Skunk in the Trunk, and The Getaway." },
    locationHint: "Portland · Trenton · Joey's Auto Painting",
    wikiPage: "Joey's Auto Painting",
    missableWarning: {
      ptBR: 'Perdível: complete todas as missões do Joey antes de concluir "Last Requests" (Salvatore)!',
      en: 'Missable: complete all Joey missions before finishing "Last Requests" (Salvatore)!',
    },
  },
  {
    id: 'mission_toni', category: 'main_missions', group: 'challenges', island: 'portland', worldX: 1219.56, worldY: -321.0, trackable: true,
    title: { ptBR: "Toni Cipriani (T) — Saint Mark's", en: "Toni Cipriani (T) — Saint Mark's" },
    description: { ptBR: "5 missões principais: Taking Out the Laundry, The Pick-Up, Salvatore's Called a Meeting, Triads and Tribulations e Blow Fish.", en: "5 story missions: Taking Out the Laundry, The Pick-Up, Salvatore's Called a Meeting, Triads and Tribulations, and Blow Fish." },
    locationHint: "Portland · Saint Mark's · Momma's Restaurante",
    wikiPage: "Momma's Restaurante",
    missableWarning: {
      ptBR: 'Perdível: complete todas as missões do Toni antes de "Last Requests" (Salvatore)!',
      en: 'Missable: complete all Toni missions before "Last Requests" (Salvatore)!',
    },
  },
  {
    id: 'mission_salvatore', category: 'main_missions', group: 'challenges', island: 'portland', worldX: 1455.69, worldY: -187.25, trackable: true,
    title: { ptBR: "Salvatore Leone (S) — Saint Mark's", en: "Salvatore Leone (S) — Saint Mark's" },
    description: { ptBR: '4 missões principais: Chaperone, Cutting the Grass, Bomb Da Base: Act I e Last Requests.', en: '4 story missions: Chaperone, Cutting the Grass, Bomb Da Base: Act I, and Last Requests.' },
    locationHint: "Portland · Saint Mark's · Salvatore's Mansion",
    wikiPage: "Salvatore's Gentlemen's Club",
  },
  {
    id: 'mission_8ball', category: 'main_missions', group: 'challenges', island: 'portland', worldX: 1272.19, worldY: -92.88, trackable: true,
    title: { ptBR: '8-Ball (8) — Harwood', en: '8-Ball (8) — Harwood' },
    description: { ptBR: 'Missão principal: Bomb Da Base: Act II (destrua o navio cargueiro do Cartel em Portland Harbor com o rifle sniper).', en: 'Story mission: Bomb Da Base: Act II (assault the Cartel freighter at Portland Harbor with the sniper rifle).' },
    locationHint: "Portland · Harwood · 8-Ball's Autoyard",
    wikiPage: 'Eightballs Autoyard',
  },
  {
    id: 'mission_asuka_condo', category: 'main_missions', group: 'challenges', island: 'staunton', worldX: 523.56, worldY: -639.38, trackable: true,
    title: { ptBR: 'Asuka Kasen (A) — Newport Condo', en: 'Asuka Kasen (A) — Newport Condo' },
    description: { ptBR: '5 missões principais: Sayonara Salvatore, Under Surveillance, Paparazzi Purge, Payday for Ray e Two-Faced Tanner.', en: '5 story missions: Sayonara Salvatore, Under Surveillance, Paparazzi Purge, Payday for Ray, and Two-Faced Tanner.' },
    locationHint: "Staunton Island · Newport · Asuka's Condo",
    wikiPage: "Asuka's Condo",
    missableWarning: {
      ptBR: 'Perdível: conclua "Two-Faced Tanner" ANTES de aceitar "Grand Theft Aero" (Donald Love)!',
      en: 'Missable: complete "Two-Faced Tanner" BEFORE starting "Grand Theft Aero" (Donald Love)!',
    },
  },
  {
    id: 'mission_kenji', category: 'main_missions', group: 'challenges', island: 'staunton', worldX: 459.06, worldY: -1413.0, trackable: true,
    title: { ptBR: 'Kenji Kasen (K) — Torrington Casino', en: 'Kenji Kasen (K) — Torrington Casino' },
    description: { ptBR: '5 missões principais: Kanbu Bust-out, Grand Theft Auto, Deal Steal, Shima e Smack Down.', en: '5 story missions: Kanbu Bust-out, Grand Theft Auto, Deal Steal, Shima, and Smack Down.' },
    locationHint: "Staunton Island · Torrington · Kenji's Casino rooftop",
    wikiPage: "Kenji's Casino",
    missableWarning: {
      ptBR: 'Perdível crítico: faça TODAS as 5 missões do Kenji ANTES de "Waka-Gashira Wipeout!" (Donald Love)!',
      en: 'Critical missable: finish ALL 5 Kenji missions BEFORE "Waka-Gashira Wipeout!" (Donald Love)!',
    },
  },
  {
    id: 'mission_ray', category: 'main_missions', group: 'challenges', island: 'staunton', worldX: 38.75, worldY: -725.38, trackable: true,
    title: { ptBR: 'Ray Machowski (R) — Belleville Park', en: 'Ray Machowski (R) — Belleville Park' },
    description: { ptBR: '6 missões principais: Silence the Sneak, Arms Shortage, Evidence Dash, Gone Fishing, Plaster Blaster e Marked Man.', en: '6 story missions: Silence the Sneak, Arms Shortage, Evidence Dash, Gone Fishing, Plaster Blaster, and Marked Man.' },
    locationHint: 'Staunton Island · Belleville Park · Public restrooms',
    wikiPage: 'Ray Machowski',
  },
  {
    id: 'mission_donald', category: 'main_missions', group: 'challenges', island: 'staunton', worldX: 86.06, worldY: -1548.69, trackable: true,
    title: { ptBR: 'Donald Love (D) — Bedford Point', en: 'Donald Love (D) — Bedford Point' },
    description: { ptBR: "7 missões principais: Liberator, Waka-Gashira Wipeout!, A Drop in the Ocean, Grand Theft Aero, Escort Service, Decoy e Love's Disappearance.", en: "7 story missions: Liberator, Waka-Gashira Wipeout!, A Drop in the Ocean, Grand Theft Aero, Escort Service, Decoy, and Love's Disappearance." },
    locationHint: 'Staunton Island · Bedford Point · Love Media Building',
    wikiPage: 'Love Media Building',
  },
  {
    id: 'mission_asuka_site', category: 'main_missions', group: 'challenges', island: 'staunton', worldX: 367.25, worldY: -328.06, trackable: true,
    title: { ptBR: 'Asuka Kasen (A) — Fort Staunton', en: 'Asuka Kasen (A) — Fort Staunton' },
    description: { ptBR: '3 missões principais: Bait, Espresso-2-Go! e S.A.M. (desbloqueadas após Grand Theft Aero).', en: '3 story missions: Bait, Espresso-2-Go!, and S.A.M. (unlocked after Grand Theft Aero).' },
    locationHint: 'Staunton Island · Fort Staunton · Panlantic Construction Site',
    wikiPage: 'Panlantic Construction Site',
  },
  {
    id: 'mission_catalina', category: 'main_missions', group: 'challenges', island: 'shoreside', worldX: -363.69, worldY: 246.06, trackable: true,
    title: { ptBR: 'Catalina (C) — Cedar Grove', en: 'Catalina (C) — Cedar Grove' },
    description: { ptBR: 'Missão final: The Exchange (requer $500.000 em dinheiro para iniciar o confronto na Represa Cochrane).', en: 'Final story mission: The Exchange (requires $500,000 cash to trigger the Cochrane Dam finale).' },
    locationHint: 'Shoreside Vale · Cedar Grove · Cartel Mansion gate',
    wikiPage: 'Cartel Mansion',
  },

  // F. Phone Missions (4)
  {
    id: 'phone_marty', category: 'phone_missions', group: 'challenges', island: 'portland', worldX: 1224.44, worldY: -839.75, trackable: true,
    title: { ptBR: "Marty Chonks — Bitch'n' Dog Food (Trenton)", en: "Marty Chonks — Bitch'n' Dog Food (Trenton)" },
    description: { ptBR: '4 missões por orelhão (sem ícone no radar!): The Crook, The Thieves, The Wife e Her Lover (09:00–19:00).', en: '4 payphone missions (no radar blip!): The Crook, The Thieves, The Wife, and Her Lover (09:00–19:00).' },
    locationHint: "Portland · Trenton · Outside Bitch'n' Dog Food Factory",
    wikiPage: "Bitch'n' Dog Food Factory",
  },
  {
    id: 'phone_elburro', category: 'phone_missions', group: 'challenges', island: 'portland', worldX: 937.88, worldY: -230.06, trackable: true,
    title: { ptBR: 'El Burro — Diablos (Hepburn Heights)', en: 'El Burro — Diablos (Hepburn Heights)' },
    description: { ptBR: "4 missões por orelhão: Turismo, I Scream, You Scream, Trial by Fire e Big'n'Veiny.", en: "4 payphone missions: Turismo, I Scream, You Scream, Trial by Fire, and Big'n'Veiny." },
    locationHint: 'Portland · Hepburn Heights · Diablo payphone',
    wikiPage: 'Turismo (mission)',
  },
  {
    id: 'phone_courtney', category: 'phone_missions', group: 'challenges', island: 'staunton', worldX: 120.0, worldY: -272.0, trackable: true,
    title: { ptBR: 'King Courtney — Yardies (Liberty Campus)', en: 'King Courtney — Yardies (Liberty Campus)' },
    description: { ptBR: '4 missões por orelhão: Bling-Bling Scramble, Uzi Rider, Gangcar Round-Up e Kingdom Come.', en: '4 payphone missions: Bling-Bling Scramble, Uzi Rider, Gangcar Round-Up, and Kingdom Come.' },
    locationHint: 'Staunton Island · Liberty Campus · Yardie payphone',
    explicitFile: 'BlingBlingScramble-GTAIII-SS1.jpg',
    wikiUrl: 'https://gta.fandom.com/wiki/King_Courtney',
  },
  {
    id: 'phone_dice', category: 'phone_missions', group: 'challenges', island: 'shoreside', worldX: -443.5, worldY: -6.56, trackable: true,
    title: { ptBR: 'D-Ice — Southside Hoods (Wichita Gardens)', en: 'D-Ice — Southside Hoods (Wichita Gardens)' },
    description: { ptBR: '5 missões por orelhão: Uzi Money, Toyminator, Rigged to Blow, Bullion Run e Rumble.', en: '5 payphone missions: Uzi Money, Toyminator, Rigged to Blow, Bullion Run, and Rumble.' },
    locationHint: 'Shoreside Vale · Wichita Gardens · Red Jacks payphone',
    wikiPage: 'Uzi Money',
  },

  // G. Phil's Army Surplus added to ammunations (1)
  {
    id: 'ammunation_4', category: 'ammunations', group: 'services', island: 'staunton', worldX: 143.5, worldY: 170.0, trackable: false,
    title: { ptBR: "Phil's Army Surplus — Rockford", en: "Phil's Army Surplus — Rockford" },
    description: { ptBR: 'Loja de armas pesadas do Phil Cassidy: Escopeta ($1.500), M16 ($5.000) e Lança-Foguetes ($25.000). Desbloqueia após "Arms Shortage".', en: "Phil Cassidy's heavy weapon shop: Shotgun ($1,500), M16 ($5,000), and Rocket Launcher ($25,000). Unlocks after \"Arms Shortage\"." },
    locationHint: 'Staunton Island · Rockford · Also spawns Barracks OL & Rhino',
    wikiPage: "Phil's Army Surplus",
  },

  // H. All 24 Districts from gta3.zon
  { id: 'district_harwood', category: 'districts', group: 'world', island: 'portland', worldX: 1067.5, worldY: 122.2, trackable: false, title: { ptBR: 'Harwood', en: 'Harwood' }, description: { ptBR: 'Distrito norte de Portland: abriga o ferro-velho, Head Radio, Corpo de Bombeiros e oficina 8-Ball.', en: 'Northern Portland district housing the Car Crusher, Head Radio, Fire Station, and 8-Ball Autos.' }, locationHint: 'Portland · District', wikiPage: 'Harwood' },
  { id: 'district_hepburn_heights', category: 'districts', group: 'world', island: 'portland', worldX: 905.4, worldY: -180.6, trackable: false, title: { ptBR: 'Hepburn Heights', en: 'Hepburn Heights' }, description: { ptBR: "Conjunto habitacional controlado pelos Diablos. Abriga o orelhão de El Burro e a estação elevada Rothwell.", en: "Residential projects controlled by the Diablos. Home to El Burro's payphone and Rothwell Station." }, locationHint: 'Portland · District · Diablos turf', wikiPage: 'Hepburn Heights' },
  { id: 'district_red_light', category: 'districts', group: 'world', island: 'portland', worldX: 905.4, worldY: -373.1, trackable: false, title: { ptBR: 'Red Light District', en: 'Red Light District' }, description: { ptBR: "Bairro boêmio de Portland: esconderijo inicial, Luigi's Sex Club 7, Ammu-Nation e Pay 'n' Spray.", en: "Entertainment district with the first safehouse, Luigi's Club, Ammu-Nation, and Pay 'n' Spray." }, locationHint: 'Portland · District', wikiPage: 'Red Light District' },
  { id: 'district_st_marks', category: 'districts', group: 'world', island: 'portland', worldX: 1227.4, worldY: -295.3, trackable: false, title: { ptBR: "Saint Mark's", en: "Saint Mark's" }, description: { ptBR: "Território da Máfia Leone: Momma's Restaurante, mansão de Salvatore e estação Baillie.", en: "Leone Mafia turf featuring Momma's Restaurante, Salvatore's Mansion, and Baillie Station." }, locationHint: 'Portland · District · Leone Mafia turf', wikiPage: "Saint Mark's" },
  { id: 'district_portland_beach', category: 'districts', group: 'world', island: 'portland', worldX: 1520.0, worldY: -250.0, trackable: false, title: { ptBR: 'Portland Beach', en: 'Portland Beach' }, description: { ptBR: "Faixa litorânea leste de Portland, abaixo da encosta da mansão de Salvatore. Início do desafio Patriot Playground.", en: "Eastern coastal beach below Salvatore's Mansion. Starting zone for Patriot Playground." }, locationHint: 'Portland · District', wikiPage: 'Portland Beach' },
  { id: 'district_chinatown', category: 'districts', group: 'world', island: 'portland', worldX: 905.4, worldY: -686.0, trackable: false, title: { ptBR: 'Chinatown', en: 'Chinatown' }, description: { ptBR: 'Centro comercial controlado pelas Tríades. Abriga o mercado, estação de metrô e Portland El Kurowski.', en: 'Bustling Triad-controlled commercial hub with the subway entrance and Kurowski El Station.' }, locationHint: 'Portland · District · Triads turf', wikiPage: 'Chinatown (GTA III)' },
  { id: 'district_portland_view', category: 'districts', group: 'world', island: 'portland', worldX: 1214.9, worldY: -627.3, trackable: false, title: { ptBR: 'Portland View', en: 'Portland View' }, description: { ptBR: 'Área cívica de Portland reunindo o Sweeney General Hospital e a delegacia LCPD local.', en: 'Civic Portland district housing Sweeney General Hospital and the LCPD station.' }, locationHint: 'Portland · District', wikiPage: 'Portland View' },
  { id: 'district_trenton', category: 'districts', group: 'world', island: 'portland', worldX: 1214.6, worldY: -906.0, trackable: false, title: { ptBR: 'Trenton', en: 'Trenton' }, description: { ptBR: "Zona industrial de Portland: oficina do Joey Leone, Bitch'n' Dog Food (Marty Chonks) e garagem Mean Street.", en: "Industrial zone with Joey's Auto Painting and Bitch'n' Dog Food Factory." }, locationHint: 'Portland · District', wikiPage: 'Trenton' },
  { id: 'district_portland_harbor', category: 'districts', group: 'world', island: 'portland', worldX: 1525.0, worldY: -841.6, trackable: false, title: { ptBR: 'Portland Harbor', en: 'Portland Harbor' }, description: { ptBR: 'Área portuária: garagem Import/Export, Guindaste de Emergência e o navio cargueiro.', en: 'Dockyard housing the Import/Export Garage, Emergency Vehicle Crane, and freighter.' }, locationHint: 'Portland · District', wikiPage: 'Portland Harbor' },
  { id: 'district_atlantic_quays', category: 'districts', group: 'world', island: 'portland', worldX: 1283.9, worldY: -1160.7, trackable: false, title: { ptBR: 'Atlantic Quays', en: 'Atlantic Quays' }, description: { ptBR: 'Cais sul de Portland com galpões abandonados e dois Saltos Únicos sobre o porto.', en: 'Southern waterfront docks with warehouses and two Unique Stunt Jumps.' }, locationHint: 'Portland · District', wikiPage: 'Atlantic Quays' },
  { id: 'district_callahan_point', category: 'districts', group: 'world', island: 'portland', worldX: 908.7, worldY: -1068.5, trackable: false, title: { ptBR: 'Callahan Point', en: 'Callahan Point' }, description: { ptBR: 'Ponta sudoeste de Portland onde chega a Callahan Bridge. Abriga o depósito da fábrica de peixes.', en: 'Southwestern tip connected to Callahan Bridge and home to the Turtle Head Fish Factory.' }, locationHint: 'Portland · District', wikiPage: 'Callahan Point' },

  { id: 'district_rockford', category: 'districts', group: 'world', island: 'staunton', worldX: 320.0, worldY: 103.9, trackable: false, title: { ptBR: 'Rockford', en: 'Rockford' }, description: { ptBR: "Norte de Staunton Island: Carson General Hospital e a loja de armas pesadas Phil's Army Surplus.", en: "Northern Staunton Island home to Carson General Hospital and Phil's Army Surplus." }, locationHint: 'Staunton Island · District', wikiPage: 'Rockford' },
  { id: 'district_aspatria', category: 'districts', group: 'world', island: 'staunton', worldX: -54.8, worldY: -126.1, trackable: false, title: { ptBR: 'Aspatria', en: 'Aspatria' }, description: { ptBR: 'Abriga o estádio Liberty City Memorial e o acesso à costa oeste de Staunton Island.', en: 'Western Staunton district containing Liberty City Memorial Stadium.' }, locationHint: 'Staunton Island · District', wikiPage: 'Aspatria' },
  { id: 'district_liberty_campus', category: 'districts', group: 'world', island: 'staunton', worldX: 178.3, worldY: -236.6, trackable: false, title: { ptBR: 'Liberty Campus', en: 'Liberty Campus' }, description: { ptBR: 'Campus universitário de Staunton Island com duas entradas de metrô e o orelhão dos Yardies.', en: 'University district with two subway entrances and the Yardies payphone.' }, locationHint: 'Staunton Island · District', wikiPage: 'Liberty Campus' },
  { id: 'district_fort_staunton', category: 'districts', group: 'world', island: 'staunton', worldX: 427.1, worldY: -236.6, trackable: false, title: { ptBR: 'Fort Staunton', en: 'Fort Staunton' }, description: { ptBR: "Local do canteiro de obras da Panlantic controlado pelo Cartel Colombiano e das missões finais da Asuka.", en: "Panlantic Construction Site held by the Colombian Cartel and Asuka's late-game missions." }, locationHint: 'Staunton Island · District · Colombian Cartel', wikiPage: 'Fort Staunton' },
  { id: 'district_belleville_park', category: 'districts', group: 'world', island: 'staunton', worldX: 38.9, worldY: -708.1, trackable: false, title: { ptBR: 'Belleville Park', en: 'Belleville Park' }, description: { ptBR: 'Parque central inspirado no Central Park. Abriga esconderijo, Ray Machowski, Corpo de Bombeiros e desafio Off-Road.', en: 'Central park district with the safehouse, Ray Machowski, Fire Station, and Off-Road challenge.' }, locationHint: 'Staunton Island · District', wikiPage: 'Belleville Park' },
  { id: 'district_newport', category: 'districts', group: 'world', island: 'staunton', worldX: 407.6, worldY: -735.7, trackable: false, title: { ptBR: 'Newport', en: 'Newport' }, description: { ptBR: "Bairro comercial leste: condomínio da Asuka, Ammu-Nation, Pay 'n' Spray, 8-Ball e estacionamento de vários andares.", en: "Eastern commercial district: Asuka's Condo, Ammu-Nation, Pay 'n' Spray, 8-Ball, and multistory car park." }, locationHint: 'Staunton Island · District', wikiPage: 'Newport' },
  { id: 'district_bedford_point', category: 'districts', group: 'world', island: 'staunton', worldX: -12.4, worldY: -1338.3, trackable: false, title: { ptBR: 'Bedford Point', en: 'Bedford Point' }, description: { ptBR: 'Centro financeiro de Staunton com a torre Love Media Building (Donald Love) e estação Staunton South.', en: 'Downtown financial core featuring the Love Media Building and Staunton South subway station.' }, locationHint: 'Staunton Island · District', wikiPage: 'Bedford Point' },
  { id: 'district_torrington', category: 'districts', group: 'world', island: 'staunton', worldX: 388.8, worldY: -1366.2, trackable: false, title: { ptBR: 'Torrington', en: 'Torrington' }, description: { ptBR: "Território da Yakuza: cassino do Kenji, Quartel-General da LCPD e desafio Casino Calamity.", en: "Yakuza turf featuring Kenji's Casino, LCPD Headquarters, and Casino Calamity." }, locationHint: 'Staunton Island · District · Yakuza turf', wikiPage: 'Torrington' },

  { id: 'district_cochrane_dam', category: 'districts', group: 'world', island: 'shoreside', worldX: -1086.1, worldY: 371.0, trackable: false, title: { ptBR: 'Cochrane Dam', en: 'Cochrane Dam' }, description: { ptBR: 'Represa monumental no norte de Shoreside Vale e palco do confronto final em "The Exchange".', en: 'Massive hydroelectric dam in northern Shoreside Vale, site of "The Exchange".' }, locationHint: 'Shoreside Vale · District', wikiPage: 'Cochrane Dam' },
  { id: 'district_cedar_grove', category: 'districts', group: 'world', island: 'shoreside', worldX: -567.1, worldY: 276.5, trackable: false, title: { ptBR: 'Cedar Grove', en: 'Cedar Grove' }, description: { ptBR: 'Bairro residencial nobre dominado pelo Cartel Colombiano (mansão da Catalina).', en: 'Upscale hillside district heavily guarded by the Colombian Cartel.' }, locationHint: 'Shoreside Vale · District · Colombian Cartel turf', wikiPage: 'Cedar Grove' },
  { id: 'district_wichita_gardens', category: 'districts', group: 'world', island: 'shoreside', worldX: -591.4, worldY: -87.7, trackable: false, title: { ptBR: 'Wichita Gardens', en: 'Wichita Gardens' }, description: { ptBR: 'Território dos Southside Hoods: terceiro esconderijo, orelhão de D-Ice e desafio Rumpo Rampage.', en: 'Southside Hoods turf with the final safehouse, D-Ice payphone, and Rumpo Rampage.' }, locationHint: 'Shoreside Vale · District · Hoods turf', wikiPage: 'Wichita Gardens' },
  { id: 'district_pike_creek', category: 'districts', group: 'world', island: 'shoreside', worldX: -1109.9, worldY: -87.6, trackable: false, title: { ptBR: 'Pike Creek', en: 'Pike Creek' }, description: { ptBR: "Polo industrial de Shoreside: Import/Export, Pay 'n' Spray, 8-Ball, loja de armas, LCPD e hospital.", en: "Industrial hub with Import/Export Garage, Pay 'n' Spray, 8-Ball, weapon shop, LCPD, and hospital." }, locationHint: 'Shoreside Vale · District', wikiPage: 'Pike Creek' },
  { id: 'district_airport', category: 'districts', group: 'world', island: 'shoreside', worldX: -1050.8, worldY: -806.6, trackable: false, title: { ptBR: "Francis Int'l Airport", en: "Francis Int'l Airport" }, description: { ptBR: 'Aeroporto internacional de Liberty City: hangares, Dodo, 4 Saltos Únicos e estação de metrô.', en: 'Liberty City international airport with hangars, Dodo spawns, 4 Unique Stunt Jumps, and subway station.' }, locationHint: 'Shoreside Vale · District', explicitFile: 'FrancisInternationalAirport-GTA3-mainterminal.jpg', wikiUrl: 'https://gta.fandom.com/wiki/Francis_International_Airport_(3D_Universe)' },
];

async function fetchJson(url) {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function resolvePageImages(pageTitles) {
  const unique = [...new Set(pageTitles.filter(Boolean))];
  const map = new Map();
  for (let i = 0; i < unique.length; i += 30) {
    const batch = unique.slice(i, i + 30);
    const url = `${WIKI_API}?action=query&titles=${encodeURIComponent(batch.join('|'))}&prop=pageimages|info&pithumbsize=640&inprop=url&redirects=1&format=json`;
    const data = await fetchJson(url);
    const redir = new Map();
    for (const r of (data.query?.redirects || [])) redir.set(r.from, r.to);
    const norm = new Map();
    for (const n of (data.query?.normalized || [])) norm.set(n.to, n.from);
    const byTitle = new Map();
    for (const p of Object.values(data.query?.pages || {})) {
      if (p.missing || !p.thumbnail?.source) continue;
      byTitle.set(p.title, {
        imageUrl: p.thumbnail.source,
        wikiUrl: p.fullurl || `https://gta.fandom.com/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`,
      });
    }
    for (const q of batch) {
      let cur = norm.get(q) || q;
      const seen = new Set();
      while (redir.has(cur) && !seen.has(cur)) {
        seen.add(cur);
        cur = redir.get(cur);
      }
      const hit = byTitle.get(cur) || byTitle.get(redir.get(q) || '') || byTitle.get(q);
      if (hit) map.set(q, hit);
    }
  }
  return map;
}

async function resolveFileImages(fileNames) {
  const unique = [...new Set(fileNames.filter(Boolean))];
  const map = new Map();
  if (unique.length === 0) return map;
  const titles = unique.map((f) => `File:${f}`).join('|');
  const url = `${WIKI_API}?action=query&titles=${encodeURIComponent(titles)}&prop=imageinfo&iiprop=url&iiurlwidth=640&format=json`;
  const data = await fetchJson(url);
  for (const p of Object.values(data.query?.pages || {})) {
    const info = p.imageinfo?.[0];
    if (!info) continue;
    const thumb = info.thumburl || info.url;
    if (!thumb) continue;
    const clean = p.title.replace(/^File:/i, '');
    map.set(clean.toLowerCase(), thumb);
    map.set(clean.replace(/ /g, '_').toLowerCase(), thumb);
  }
  return map;
}

async function main() {
  const pageMap = await resolvePageImages(SPECS.map((s) => s.wikiPage));
  const fileMap = await resolveFileImages(SPECS.map((s) => s.explicitFile));

  const out = [];
  for (const s of SPECS) {
    let imageUrl;
    let wikiUrl = s.wikiUrl;
    if (s.explicitFile) {
      imageUrl = fileMap.get(s.explicitFile.toLowerCase()) || fileMap.get(s.explicitFile.replace(/ /g, '_').toLowerCase());
    } else if (s.wikiPage) {
      const hit = pageMap.get(s.wikiPage);
      imageUrl = hit?.imageUrl;
      wikiUrl = hit?.wikiUrl;
    }
    if (!imageUrl || !wikiUrl) {
      throw new Error(`Missing media for ${s.id} (page=${s.wikiPage}, file=${s.explicitFile})`);
    }
    if (UNRELATED_GAME_IMAGE_RE.test(imageUrl)) {
      throw new Error(`Unrelated game image for ${s.id}: ${imageUrl}`);
    }
    const coords = worldToMap(s.worldX, s.worldY);
    out.push({
      id: s.id,
      category: s.category,
      group: s.group,
      island: s.island,
      lat: coords.lat,
      lng: coords.lng,
      worldX: s.worldX,
      worldY: s.worldY,
      title: s.title,
      description: s.description,
      trackable: s.trackable,
      locationHint: s.locationHint,
      wikiUrl,
      imageUrl,
      ...(s.missableWarning ? { missableWarning: s.missableWarning } : {}),
    });
  }

  const tsContent = `// AUTO-GENERATED by scripts/fetch-gta3-world-locations.mjs
// Source: GTA III SCM/IPL/gta3.zon coordinates & GTA Wiki (CC-BY-SA 3.0)
import type { MarkerDefinition } from '@/core/types/game';

export const GTA3_WORLD_LOCATIONS: readonly MarkerDefinition[] = ${JSON.stringify(out, null, 2)} as const;
`;
  await fs.writeFile(OUT_PATH, tsContent, 'utf-8');

  const counts = {};
  for (const m of out) counts[m.category] = (counts[m.category] || 0) + 1;
  console.log(`Generated ${out.length} verified world locations -> ${path.relative(ROOT, OUT_PATH)}`);
  console.log('By category:', counts);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
