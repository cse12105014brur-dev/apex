export type BiomeId =
  | 'alpine'
  | 'desert'
  | 'metropolis'
  | 'coastal'
  | 'arctic'
  | 'volcanic'
  | 'sakura'
  | 'rainforest'
  | 'outback'
  | 'saltflats';

export type PropStyle =
  | 'pine'
  | 'mesa_cactus'
  | 'skyscraper'
  | 'palm'
  | 'ice_spire'
  | 'volcanic_spire'
  | 'sakura'
  | 'jungle'
  | 'monolith'
  | 'solar_pylon';

export interface BiomeVisualConfig {
  id: BiomeId;
  name: string;
  accentHex: string;
  propStyle: PropStyle;
  // Terrain RGB colors (0..1)
  terrainLow: [number, number, number];
  terrainMid: [number, number, number];
  terrainHigh: [number, number, number];
  runoffColor: number;
  curbPrimary: string;
  curbSecondary: string;
  barrierAccent: string;
  archGlow: number;
  // Optional special ground/liquid plane (ocean or molten lava)
  liquidPlane?: {
    y: number;
    color: number;
    emissive: number;
    emissiveIntensity: number;
    roughness: number;
    metalness: number;
  };
  // Default lighting / sky parameters (varied slightly per level's timeOfDay)
  skyTop: number;
  skyHorizon: number;
  skyBottom: number;
  sunColor: number;
  sunIntensity: number;
  sunPosition: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  fogColor: number;
  fogDensity: number;
  exposure: number;
  headlightsOn: boolean;
  floodlightsOn: boolean;
}

export type TimeOfDayVariant = 'dawn' | 'day' | 'sunset' | 'twilight' | 'night';

export interface TrackHarmonics {
  baseRadius: number;
  scaleX: number;
  scaleZ: number;
  amp1: number;
  freq1: number;
  phase1: number;
  amp2: number;
  freq2: number;
  phase2: number;
  amp3: number;
  freq3: number;
  phase3: number;
  elevAmp1: number;
  elevFreq1: number;
  elevAmp2: number;
  elevFreq2: number;
  roadWidth: number;
  seed: number;
}

export interface LevelConfig {
  id: number; // 1..50
  name: string;
  location: string;
  biome: BiomeId;
  biomeName: string;
  timeOfDay: TimeOfDayVariant;
  laps: number;
  aiBaseSkill: number; // 0.78..1.05
  boostPadCount: number;
  harmonics: TrackHarmonics;
}

export const BIOME_CONFIGS: Record<BiomeId, BiomeVisualConfig> = {
  alpine: {
    id: 'alpine',
    name: 'Alpine Peaks',
    accentHex: '#22c55e',
    propStyle: 'pine',
    terrainLow: [0.22, 0.39, 0.20],
    terrainMid: [0.36, 0.38, 0.40],
    terrainHigh: [0.88, 0.91, 0.96],
    runoffColor: 0x354a2e,
    curbPrimary: '#dc2626',
    curbSecondary: '#f8fafc',
    barrierAccent: '#dc2626',
    archGlow: 0x38bdf8,
    skyTop: 0x1a335c,
    skyHorizon: 0xe8905c,
    skyBottom: 0x2a2228,
    sunColor: 0xffba78,
    sunIntensity: 3.1,
    sunPosition: [180, 78, -160],
    hemiSky: 0x86a8e0,
    hemiGround: 0x363029,
    hemiIntensity: 1.05,
    fogColor: 0xc9825c,
    fogDensity: 0.0013,
    exposure: 1.12,
    headlightsOn: true,
    floodlightsOn: false,
  },
  desert: {
    id: 'desert',
    name: 'Sahara Canyon',
    accentHex: '#f59e0b',
    propStyle: 'mesa_cactus',
    terrainLow: [0.74, 0.52, 0.30],
    terrainMid: [0.68, 0.38, 0.20],
    terrainHigh: [0.56, 0.27, 0.16],
    runoffColor: 0x9c6e42,
    curbPrimary: '#ea580c',
    curbSecondary: '#fef3c7',
    barrierAccent: '#f59e0b',
    archGlow: 0xfbbf24,
    skyTop: 0x1f4e8c,
    skyHorizon: 0xf4b672,
    skyBottom: 0x8c5630,
    sunColor: 0xffd796,
    sunIntensity: 3.4,
    sunPosition: [160, 145, -120],
    hemiSky: 0xffe2b3,
    hemiGround: 0x804b28,
    hemiIntensity: 1.1,
    fogColor: 0xde9e62,
    fogDensity: 0.00135,
    exposure: 1.08,
    headlightsOn: false,
    floodlightsOn: false,
  },
  metropolis: {
    id: 'metropolis',
    name: 'Neon Metropolis',
    accentHex: '#06b6d4',
    propStyle: 'skyscraper',
    terrainLow: [0.09, 0.11, 0.15],
    terrainMid: [0.12, 0.14, 0.20],
    terrainHigh: [0.16, 0.19, 0.27],
    runoffColor: 0x1e2433,
    curbPrimary: '#06b6d4',
    curbSecondary: '#f8fafc',
    barrierAccent: '#06b6d4',
    archGlow: 0x22d3ee,
    skyTop: 0x050814,
    skyHorizon: 0x172544,
    skyBottom: 0x05070e,
    sunColor: 0x8cb4ff,
    sunIntensity: 1.55,
    sunPosition: [-120, 145, 110],
    hemiSky: 0x3b5998,
    hemiGround: 0x121826,
    hemiIntensity: 0.95,
    fogColor: 0x101c33,
    fogDensity: 0.00165,
    exposure: 1.28,
    headlightsOn: true,
    floodlightsOn: true,
  },
  coastal: {
    id: 'coastal',
    name: 'Coastal Riviera',
    accentHex: '#0ea5e9',
    propStyle: 'palm',
    terrainLow: [0.76, 0.69, 0.52],
    terrainMid: [0.32, 0.52, 0.29],
    terrainHigh: [0.58, 0.56, 0.50],
    runoffColor: 0x5c6f42,
    curbPrimary: '#0284c7',
    curbSecondary: '#f8fafc',
    barrierAccent: '#0ea5e9',
    archGlow: 0x38bdf8,
    liquidPlane: {
      y: -3.2,
      color: 0x0284c7,
      emissive: 0x0369a1,
      emissiveIntensity: 0.22,
      roughness: 0.16,
      metalness: 0.45,
    },
    skyTop: 0x1258a8,
    skyHorizon: 0x9ad4f5,
    skyBottom: 0x2d7ab8,
    sunColor: 0xfff5db,
    sunIntensity: 3.3,
    sunPosition: [145, 175, 115],
    hemiSky: 0xa6dbff,
    hemiGround: 0x3f5e4d,
    hemiIntensity: 1.2,
    fogColor: 0x93c8eb,
    fogDensity: 0.00105,
    exposure: 1.06,
    headlightsOn: false,
    floodlightsOn: false,
  },
  arctic: {
    id: 'arctic',
    name: 'Arctic Glacier',
    accentHex: '#67e8f9',
    propStyle: 'ice_spire',
    terrainLow: [0.74, 0.84, 0.93],
    terrainMid: [0.85, 0.91, 0.97],
    terrainHigh: [0.95, 0.98, 1.0],
    runoffColor: 0x94b8d4,
    curbPrimary: '#0284c7',
    curbSecondary: '#e0f2fe',
    barrierAccent: '#38bdf8',
    archGlow: 0x67e8f9,
    skyTop: 0x0d213d,
    skyHorizon: 0x6bb8d9,
    skyBottom: 0x1d3554,
    sunColor: 0xdbeeff,
    sunIntensity: 2.75,
    sunPosition: [-150, 95, -140],
    hemiSky: 0x99d9f2,
    hemiGround: 0x607e99,
    hemiIntensity: 1.25,
    fogColor: 0x7cb6d4,
    fogDensity: 0.00145,
    exposure: 1.06,
    headlightsOn: true,
    floodlightsOn: false,
  },
  volcanic: {
    id: 'volcanic',
    name: 'Volcanic Caldera',
    accentHex: '#ef4444',
    propStyle: 'volcanic_spire',
    terrainLow: [0.16, 0.12, 0.12],
    terrainMid: [0.22, 0.18, 0.18],
    terrainHigh: [0.30, 0.24, 0.22],
    runoffColor: 0x2c2222,
    curbPrimary: '#f97316',
    curbSecondary: '#18181b',
    barrierAccent: '#f97316',
    archGlow: 0xf97316,
    liquidPlane: {
      y: -2.9,
      color: 0xea580c,
      emissive: 0xff4500,
      emissiveIntensity: 1.5,
      roughness: 0.35,
      metalness: 0.1,
    },
    skyTop: 0x1b0b0c,
    skyHorizon: 0x9c3219,
    skyBottom: 0x2b0d08,
    sunColor: 0xff7b42,
    sunIntensity: 2.7,
    sunPosition: [160, 65, 140],
    hemiSky: 0xc25438,
    hemiGround: 0x451a12,
    hemiIntensity: 1.0,
    fogColor: 0x7a2b1a,
    fogDensity: 0.0016,
    exposure: 1.18,
    headlightsOn: true,
    floodlightsOn: true,
  },
  sakura: {
    id: 'sakura',
    name: 'Sakura Highlands',
    accentHex: '#f472b6',
    propStyle: 'sakura',
    terrainLow: [0.26, 0.45, 0.25],
    terrainMid: [0.34, 0.50, 0.30],
    terrainHigh: [0.68, 0.66, 0.72],
    runoffColor: 0x3f5e36,
    curbPrimary: '#e11d48',
    curbSecondary: '#fdf2f8',
    barrierAccent: '#ec4899',
    archGlow: 0xf472b6,
    skyTop: 0x2e4578,
    skyHorizon: 0xf2b5c4,
    skyBottom: 0x523f54,
    sunColor: 0xffdfd6,
    sunIntensity: 2.95,
    sunPosition: [130, 110, -150],
    hemiSky: 0xffd1dc,
    hemiGround: 0x3b4d38,
    hemiIntensity: 1.15,
    fogColor: 0xdba5b5,
    fogDensity: 0.00125,
    exposure: 1.1,
    headlightsOn: false,
    floodlightsOn: false,
  },
  rainforest: {
    id: 'rainforest',
    name: 'Emerald Rainforest',
    accentHex: '#10b981',
    propStyle: 'jungle',
    terrainLow: [0.13, 0.30, 0.16],
    terrainMid: [0.18, 0.38, 0.20],
    terrainHigh: [0.28, 0.42, 0.26],
    runoffColor: 0x213d24,
    curbPrimary: '#eab308',
    curbSecondary: '#065f46',
    barrierAccent: '#10b981',
    archGlow: 0x34d399,
    skyTop: 0x16424a,
    skyHorizon: 0x7cb8a6,
    skyBottom: 0x1c3b2e,
    sunColor: 0xe6ffd9,
    sunIntensity: 2.7,
    sunPosition: [-120, 150, 130],
    hemiSky: 0x8cd9c4,
    hemiGround: 0x1f3622,
    hemiIntensity: 1.15,
    fogColor: 0x6ba695,
    fogDensity: 0.0015,
    exposure: 1.1,
    headlightsOn: true,
    floodlightsOn: false,
  },
  outback: {
    id: 'outback',
    name: 'Red Rock Outback',
    accentHex: '#d97706',
    propStyle: 'monolith',
    terrainLow: [0.64, 0.28, 0.15],
    terrainMid: [0.54, 0.22, 0.13],
    terrainHigh: [0.42, 0.17, 0.12],
    runoffColor: 0x7d3a20,
    curbPrimary: '#f59e0b',
    curbSecondary: '#fefce8',
    barrierAccent: '#d97706',
    archGlow: 0xf59e0b,
    skyTop: 0x232d5e,
    skyHorizon: 0xe87b43,
    skyBottom: 0x5c2614,
    sunColor: 0xffa652,
    sunIntensity: 3.25,
    sunPosition: [-175, 68, -145],
    hemiSky: 0xf2a772,
    hemiGround: 0x5c2917,
    hemiIntensity: 1.05,
    fogColor: 0xc9693a,
    fogDensity: 0.00135,
    exposure: 1.1,
    headlightsOn: true,
    floodlightsOn: false,
  },
  saltflats: {
    id: 'saltflats',
    name: 'Twilight Salt Flats',
    accentHex: '#a78bfa',
    propStyle: 'solar_pylon',
    terrainLow: [0.78, 0.80, 0.86],
    terrainMid: [0.64, 0.66, 0.75],
    terrainHigh: [0.42, 0.44, 0.56],
    runoffColor: 0x9aa3b5,
    curbPrimary: '#7c3aed',
    curbSecondary: '#f8fafc',
    barrierAccent: '#8b5cf6',
    archGlow: 0xa78bfa,
    skyTop: 0x16123b,
    skyHorizon: 0xd9809c,
    skyBottom: 0x2a2447,
    sunColor: 0xffc4b8,
    sunIntensity: 2.55,
    sunPosition: [185, 58, 125],
    hemiSky: 0xa39ce8,
    hemiGround: 0x5d5f78,
    hemiIntensity: 1.1,
    fogColor: 0x9c7291,
    fogDensity: 0.00125,
    exposure: 1.15,
    headlightsOn: true,
    floodlightsOn: true,
  },
};

const BIOME_ORDER: BiomeId[] = [
  'alpine',
  'desert',
  'metropolis',
  'coastal',
  'arctic',
  'volcanic',
  'sakura',
  'rainforest',
  'outback',
  'saltflats',
];

const TIME_VARIANTS: TimeOfDayVariant[] = ['sunset', 'day', 'night', 'dawn', 'twilight'];

// 50 curated circuit names & global locations (5 per biome, interleaved across 50 levels!)
const LEVEL_CATALOG: { name: string; location: string; biome: BiomeId }[] = [
  // Tier 1: Levels 1–10 (Rookie World Tour — 10 distinct environments right away!)
  { name: 'Stelvio Summit GP', location: 'Italian Alps', biome: 'alpine' },
  { name: 'Dune Crest Circuit', location: 'Atlas Desert', biome: 'desert' },
  { name: 'Shibuya Express Loop', location: 'Tokyo Bay', biome: 'metropolis' },
  { name: 'Azure Corniche', location: 'French Riviera', biome: 'coastal' },
  { name: 'Tromso Ice Ring', location: 'Arctic Circle', biome: 'arctic' },
  { name: 'Etna Caldera Sprint', location: 'Sicily Ridge', biome: 'volcanic' },
  { name: 'Hakone Blossom Pass', location: 'Mount Fuji', biome: 'sakura' },
  { name: 'Amazon Canopy Run', location: 'Manaus Valley', biome: 'rainforest' },
  { name: 'Uluru Red Speedway', location: 'Northern Outback', biome: 'outback' },
  { name: 'Bonneville Horizon', location: 'Utah Salt Flats', biome: 'saltflats' },

  // Tier 2: Levels 11–20 (Pro GT Series)
  { name: 'Matterhorn Ridge', location: 'Swiss Alps', biome: 'alpine' },
  { name: 'Sirocco Canyon', location: 'Wadi Rum', biome: 'desert' },
  { name: 'Marina Bay Midnight', location: 'Singapore Harbor', biome: 'metropolis' },
  { name: 'Amalfi Cliffside', location: 'Tyrrhenian Coast', biome: 'coastal' },
  { name: 'Reykjavik Frostway', location: 'Iceland Highlands', biome: 'arctic' },
  { name: 'Kilauea Basalt Loop', location: 'Big Island', biome: 'volcanic' },
  { name: 'Kyoto Vermilion Touge', location: 'Kansai Hills', biome: 'sakura' },
  { name: 'Costa Verde Circuit', location: 'Rio Rainforest', biome: 'rainforest' },
  { name: 'Kimberley Gorge', location: 'Western Outback', biome: 'outback' },
  { name: 'Uyuni Mirror Basin', location: 'Andean Flats', biome: 'saltflats' },

  // Tier 3: Levels 21–30 (Continental Masters)
  { name: 'Grossglockner Switchback', location: 'Austrian Tyrol', biome: 'alpine' },
  { name: 'Mirage Oasis Grand Prix', location: 'Mojave Basin', biome: 'desert' },
  { name: 'Victoria Peak Street', location: 'Hong Kong', biome: 'metropolis' },
  { name: 'Santorini Sun Circuit', location: 'Aegean Sea', biome: 'coastal' },
  { name: 'Svalbard Aurora Track', location: 'Norwegian Sea', biome: 'arctic' },
  { name: 'Obsidian Rift GP', location: 'Ring of Fire', biome: 'volcanic' },
  { name: 'Yoshino Petal Circuit', location: 'Nara Valley', biome: 'sakura' },
  { name: 'Borneo Emerald Pass', location: 'Sabah Jungle', biome: 'rainforest' },
  { name: 'Flinders Range Run', location: 'South Outback', biome: 'outback' },
  { name: 'Atacama Solar Loop', location: 'Chilean Plateau', biome: 'saltflats' },

  // Tier 4: Levels 31–40 (Apex Hypercar Championship)
  { name: 'Dolomites Apex Ring', location: 'Cortina Pass', biome: 'alpine' },
  { name: 'Rub Al Khali Driftway', location: 'Arabian Sands', biome: 'desert' },
  { name: 'Seoul Skyline Circuit', location: 'Han River', biome: 'metropolis' },
  { name: 'Big Sur Pacific GP', location: 'California Coast', biome: 'coastal' },
  { name: 'Glacier Fjord Sprint', location: 'Greenland Ice', biome: 'arctic' },
  { name: 'Magma Core Speedway', location: 'Aeolian Crater', biome: 'volcanic' },
  { name: 'Nikko Cedar & Sakura', location: 'Tochigi Pass', biome: 'sakura' },
  { name: 'Daintree Mist Circuit', location: 'Queensland', biome: 'rainforest' },
  { name: 'Kata Tjuta Canyon', location: 'Red Centre', biome: 'outback' },
  { name: 'Makgadikgadi Flats', location: 'Kalahari Basin', biome: 'saltflats' },

  // Tier 5: Levels 41–50 (Legend World Finals)
  { name: 'Mont Blanc Crown GP', location: 'Chamonix Alps', biome: 'alpine' },
  { name: 'Red Mesa Finale', location: 'Sonoran Canyon', biome: 'desert' },
  { name: 'Neo-Monaco Grand Night', location: 'Harbor Skyline', biome: 'metropolis' },
  { name: 'Capri Sapphire Circuit', location: 'Mediterranean', biome: 'coastal' },
  { name: 'Polar Zenith Circuit', location: 'North Glacier', biome: 'arctic' },
  { name: 'Inferno Summit GP', location: 'Caldera Rim', biome: 'volcanic' },
  { name: 'Imperial Sakura Finals', location: 'Fuji Foothills', biome: 'sakura' },
  { name: 'Tikal Emerald Endurance', location: 'Mayan Canopy', biome: 'rainforest' },
  { name: 'Southern Cross Dustway', location: 'Great Outback', biome: 'outback' },
  { name: 'Apex Velocity World Final', location: 'Solar Zenith Flats', biome: 'saltflats' },
];

function deterministicRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export const LEVELS: LevelConfig[] = LEVEL_CATALOG.map((entry, idx) => {
  const id = idx + 1;
  const tier = Math.floor(idx / 10); // 0..4
  const rand = deterministicRand(104729 + id * 7919);

  // Choose varied harmonic shape frequencies so every one of the 50 circuits has a distinct silhouette
  const freq1Options = [2, 3, 2, 4, 3, 2, 5, 3, 4, 2];
  const freq2Options = [3, 5, 4, 3, 5, 6, 3, 4, 5, 6];
  const freq3Options = [5, 7, 6, 5, 4, 5, 7, 6, 7, 4];

  const f1 = freq1Options[(idx + tier) % freq1Options.length];
  const f2 = freq2Options[(idx * 3 + tier) % freq2Options.length];
  const f3 = freq3Options[(idx * 7 + tier) % freq3Options.length];

  // Larger, more technical circuits as levels progress; strictly bounded amplitudes guarantee non-self-intersection
  const baseRadius = 215 + (tier * 16) + Math.round(rand() * 35);
  const scaleX = 0.88 + rand() * 0.34;
  const scaleZ = 0.88 + rand() * 0.34;
  const amp1 = baseRadius * (0.14 + rand() * 0.14);
  const amp2 = baseRadius * (0.07 + rand() * 0.09);
  const amp3 = baseRadius * (0.03 + rand() * 0.05);

  const isFlatBiome = entry.biome === 'saltflats' || entry.biome === 'metropolis';
  const elevAmp1 = isFlatBiome ? 0.8 + rand() * 1.4 : 4.0 + rand() * 5.5;
  const elevAmp2 = isFlatBiome ? 0.4 + rand() * 0.8 : 1.8 + rand() * 3.2;

  // Time of day variation per tier (metropolis always stays dramatic night/twilight; volcanic stays fiery)
  let timeOfDay: TimeOfDayVariant = TIME_VARIANTS[(tier + (idx % 3)) % TIME_VARIANTS.length];
  if (entry.biome === 'metropolis') {
    timeOfDay = tier % 2 === 0 ? 'night' : 'twilight';
  } else if (entry.biome === 'volcanic') {
    timeOfDay = tier % 2 === 0 ? 'sunset' : 'night';
  } else if (entry.biome === 'coastal' && tier === 0) {
    timeOfDay = 'day';
  } else if (entry.biome === 'alpine' && tier === 0) {
    timeOfDay = 'sunset';
  }

  // Smooth progression: Laps 2 (Levels 1-10) -> 3 (Levels 11-40) -> 4 (Levels 41-50)
  const laps = id <= 10 ? 2 : id <= 40 ? 3 : 4;
  // Smooth AI skill ramp from approachable 0.78 on Level 1 to thrilling 1.04 on Level 50
  const aiBaseSkill = Number((0.78 + (idx / 49) * 0.26).toFixed(3));

  return {
    id,
    name: entry.name,
    location: entry.location,
    biome: entry.biome,
    biomeName: BIOME_CONFIGS[entry.biome].name,
    timeOfDay,
    laps,
    aiBaseSkill,
    boostPadCount: 5 + (idx % 4),
    harmonics: {
      baseRadius,
      scaleX,
      scaleZ,
      amp1,
      freq1: f1,
      phase1: rand() * Math.PI * 2,
      amp2,
      freq2: f2,
      phase2: rand() * Math.PI * 2,
      amp3,
      freq3: f3,
      phase3: rand() * Math.PI * 2,
      elevAmp1,
      elevFreq1: 2 + (idx % 3),
      elevAmp2,
      elevFreq2: 4 + (idx % 3),
      roadWidth: id >= 35 ? 16.4 : 17.6,
      seed: 1000 + id * 977,
    },
  };
});

export function getLevelById(id: number): LevelConfig {
  const clamped = Math.max(1, Math.min(LEVELS.length, Math.round(id)));
  return LEVELS[clamped - 1];
}

export function getBiomeOrder(): BiomeId[] {
  return BIOME_ORDER;
}
