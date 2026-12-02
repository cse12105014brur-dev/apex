import { BiomeId } from './levels';

export type GamePhase = 'title' | 'countdown' | 'racing' | 'paused' | 'finished';

export type AtmosphereId = 'biome' | 'sunset' | 'night' | 'daylight';

export type CameraMode = 'chase' | 'hood' | 'far';

export interface CarLivery {
  id: string;
  name: string;
  paintHex: number;
  accentHex: number;
  swatch: string;
  accentSwatch: string;
  rimHex: number;
}

export const CAR_LIVERIES: CarLivery[] = [
  {
    id: 'rosso',
    name: 'Rosso Corsa',
    paintHex: 0xdc2626,
    accentHex: 0xf59e0b,
    swatch: '#dc2626',
    accentSwatch: '#f59e0b',
    rimHex: 0xd4d4d8,
  },
  {
    id: 'cobalt',
    name: 'Cobalt GT',
    paintHex: 0x1d4ed8,
    accentHex: 0x38bdf8,
    swatch: '#1d4ed8',
    accentSwatch: '#38bdf8',
    rimHex: 0xe4e4e7,
  },
  {
    id: 'papaya',
    name: 'Solar Papaya',
    paintHex: 0xea580c,
    accentHex: 0xfef08a,
    swatch: '#ea580c',
    accentSwatch: '#fef08a',
    rimHex: 0x27272a,
  },
  {
    id: 'emerald',
    name: 'British Racing',
    paintHex: 0x047857,
    accentHex: 0x84cc16,
    swatch: '#047857',
    accentSwatch: '#84cc16',
    rimHex: 0xd97706,
  },
  {
    id: 'titanium',
    name: 'Liquid Silver',
    paintHex: 0xcbd5e1,
    accentHex: 0xef4444,
    swatch: '#cbd5e1',
    accentSwatch: '#ef4444',
    rimHex: 0x18181b,
  },
];

export interface AtmospherePreset {
  id: Exclude<AtmosphereId, 'biome'>;
  label: string;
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

export const ATMOSPHERE_PRESETS: Record<Exclude<AtmosphereId, 'biome'>, AtmospherePreset> = {
  sunset: {
    id: 'sunset',
    label: 'Sunset',
    skyTop: 0x1c2b4a,
    skyHorizon: 0xe88b58,
    skyBottom: 0x2a1f24,
    sunColor: 0xffb36b,
    sunIntensity: 3.1,
    sunPosition: [180, 72, -160],
    hemiSky: 0x7c9ad6,
    hemiGround: 0x3b2c26,
    hemiIntensity: 1.05,
    fogColor: 0xc97b58,
    fogDensity: 0.00145,
    exposure: 1.12,
    headlightsOn: true,
    floodlightsOn: false,
  },
  night: {
    id: 'night',
    label: 'Midnight',
    skyTop: 0x060914,
    skyHorizon: 0x16223b,
    skyBottom: 0x05070e,
    sunColor: 0x8fb4ff,
    sunIntensity: 1.45,
    sunPosition: [-120, 140, 100],
    hemiSky: 0x304a7a,
    hemiGround: 0x101420,
    hemiIntensity: 0.85,
    fogColor: 0x0e1729,
    fogDensity: 0.0018,
    exposure: 1.25,
    headlightsOn: true,
    floodlightsOn: true,
  },
  daylight: {
    id: 'daylight',
    label: 'Daylight',
    skyTop: 0x1e64b4,
    skyHorizon: 0x9fd0f2,
    skyBottom: 0x5c758a,
    sunColor: 0xfff3d6,
    sunIntensity: 3.2,
    sunPosition: [140, 175, 110],
    hemiSky: 0x9ed2ff,
    hemiGround: 0x45543e,
    hemiIntensity: 1.15,
    fogColor: 0x99c6e8,
    fogDensity: 0.0011,
    exposure: 1.08,
    headlightsOn: false,
    floodlightsOn: false,
  },
};

export interface LevelProgressRecord {
  bestPosition: number; // 1..6
  bestLap: number | null;
  completed: boolean;
}

export interface MinimapPoint {
  x: number;
  y: number;
}

export interface MinimapRacer {
  id: string;
  x: number;
  y: number;
  isPlayer: boolean;
  color: string;
}

export interface RaceStanding {
  id: string;
  name: string;
  color: string;
  isPlayer: boolean;
  position: number;
  finishTime: number | null;
  progress: number;
  bestLap: number | null;
}

export interface HudSnapshot {
  phase: GamePhase;
  levelId: number;
  levelName: string;
  levelLocation: string;
  biome: BiomeId;
  biomeName: string;
  speedKmh: number;
  rpmRatio: number; // 0..1
  gear: number; // 1..7 or 0 for R
  nitro: number; // 0..100
  isBoosting: boolean;
  isDrifting: boolean;
  driftScore: number;
  position: number;
  totalCars: number;
  lap: number;
  totalLaps: number;
  lapTime: number;
  totalTime: number;
  bestLap: number | null;
  lastLap: number | null;
  countdownValue: number; // 3, 2, 1, 0 (GO)
  wrongWay: boolean;
  bannerText: string | null;
  bannerAccent: 'red' | 'amber' | 'cyan' | 'emerald';
  minimapRacers: MinimapRacer[];
  standings: RaceStanding[];
  cameraMode: CameraMode;
}

export interface InputState {
  throttle: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  drift: boolean;
  nitro: boolean;
}
