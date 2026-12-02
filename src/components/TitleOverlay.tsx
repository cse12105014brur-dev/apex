import React from 'react';
import { ChevronLeft, ChevronRight, Map, Play, Volume2, VolumeX } from 'lucide-react';
import { BIOME_CONFIGS, LevelConfig } from '../game/levels';
import { ATMOSPHERE_PRESETS, AtmosphereId, CAR_LIVERIES, CarLivery, LevelProgressRecord } from '../game/types';

interface TitleOverlayProps {
  currentLevel: LevelConfig;
  levelRecord?: LevelProgressRecord;
  completedCount: number;
  selectedLivery: CarLivery;
  selectedAtmosphere: AtmosphereId;
  muted: boolean;
  onSelectLivery: (livery: CarLivery) => void;
  onSelectAtmosphere: (id: AtmosphereId) => void;
  onStepLevel: (delta: number) => void;
  onOpenLevelSelect: () => void;
  onToggleMute: () => void;
  onStartRace: () => void;
}

export function formatRaceTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const hundredths = Math.floor((seconds - Math.floor(seconds)) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  currentLevel,
  levelRecord,
  completedCount,
  selectedLivery,
  selectedAtmosphere,
  muted,
  onSelectLivery,
  onSelectAtmosphere,
  onStepLevel,
  onOpenLevelSelect,
  onToggleMute,
  onStartRace,
}) => {
  const biome = BIOME_CONFIGS[currentLevel.biome];

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between">
      {/* Subtle left-side protective scrim so typography is crisp over any of the 10 biome skies */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(100deg, rgba(9,11,16,0.90) 0%, rgba(9,11,16,0.54) 39%, rgba(9,11,16,0.08) 72%, rgba(9,11,16,0.24) 100%)',
        }}
      />

      {/* Top Row: World Tour Progress Metadata + Sound Toggle */}
      <div className="relative z-10 flex items-center justify-between px-6 pt-5 md:px-10 md:pt-7">
        <div className="text-xs font-medium tracking-wider text-slate-300 flex flex-wrap items-center gap-2.5">
          <span>World Tour</span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span className="font-mono-num text-white">Level {currentLevel.id} / 50</span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-xs" style={{ backgroundColor: biome.accentHex }} />
            <span>{currentLevel.biomeName}</span>
          </span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span className="font-mono-num text-amber-400">{completedCount}/50 Cleared</span>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="pointer-events-auto flex items-center gap-2 px-3 py-2 rounded-md text-xs font-medium text-slate-200 border border-white/15 hover:border-white/35 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          style={{ backgroundColor: 'rgba(11, 14, 20, 0.82)' }}
        >
          {muted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-amber-400" />}
          <span>{muted ? 'Muted' : 'Sound On'}</span>
        </button>
      </div>

      {/* Left-side Hero Lockup + Active Circuit Briefing + Primary CTA */}
      <div className="relative z-10 px-6 md:px-10 max-w-xl my-auto">
        <svg
          viewBox="0 0 460 122"
          className="w-full max-w-[400px] h-auto mb-4"
          role="img"
          aria-label="Apex Velocity 3D"
        >
          <defs>
            <linearGradient id="apexSlashGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ef4444" />
              <stop offset="65%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#fbbf24" />
            </linearGradient>
            <linearGradient id="apexChromeGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="62%" stopColor="#e2e8f0" />
              <stop offset="100%" stopColor="#94a3b8" />
            </linearGradient>
          </defs>
          <polygon points="6,16 32,16 18,58 0,58" fill="url(#apexSlashGrad)" />
          <polygon points="38,16 50,16 36,58 24,58" fill="#f8fafc" opacity="0.9" />
          <text
            x="64"
            y="56"
            fill="url(#apexChromeGrad)"
            fontFamily="Chakra Petch, sans-serif"
            fontWeight="700"
            fontStyle="italic"
            fontSize="54"
            letterSpacing="2"
          >
            APEX
          </text>
          <text
            x="8"
            y="108"
            fill="#f8fafc"
            fontFamily="Chakra Petch, sans-serif"
            fontWeight="700"
            fontStyle="italic"
            fontSize="50"
            letterSpacing="5"
          >
            VELOCITY
          </text>
          <rect x="8" y="116" width="215" height="4" fill="url(#apexSlashGrad)" />
        </svg>

        {/* Active Level Quick Switcher */}
        <div className="mb-6">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-400 mb-1">
            <span className="font-mono-num text-amber-400 font-bold">
              LEVEL {String(currentLevel.id).padStart(2, '0')}
            </span>
            <span aria-hidden="true">·</span>
            <span>{currentLevel.location}</span>
            <span aria-hidden="true">·</span>
            <span>{currentLevel.laps} Laps</span>
            {levelRecord?.bestLap && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num text-emerald-400">
                  Best {formatRaceTime(levelRecord.bestLap)}
                </span>
              </>
            )}
          </div>
          <div className="font-display font-bold text-2xl md:text-3xl text-white tracking-wide">
            {currentLevel.name}
          </div>
        </div>

        {/* Primary & Level Browser CTAs */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onStartRace}
            className="pointer-events-auto inline-flex items-center gap-3 px-7 py-3.5 rounded-md font-display font-bold text-base tracking-wider text-white bg-red-600 hover:bg-red-500 active:scale-[0.98] transition-all cursor-pointer shadow-lg shadow-red-950/50 whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>RACE LEVEL {currentLevel.id}</span>
          </button>

          <button
            type="button"
            onClick={onOpenLevelSelect}
            className="pointer-events-auto inline-flex items-center gap-2 px-4 py-3.5 rounded-md border border-white/20 hover:border-white/40 text-sm font-medium text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'rgba(11, 14, 20, 0.85)' }}
          >
            <Map className="w-4 h-4 text-amber-400" />
            <span>All 50 Levels</span>
          </button>

          <div className="pointer-events-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => onStepLevel(-1)}
              aria-label="Previous level"
              title="Previous Level"
              className="p-3 rounded-md border border-white/15 hover:border-white/35 text-slate-200 hover:text-white cursor-pointer"
              style={{ backgroundColor: 'rgba(11, 14, 20, 0.85)' }}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onStepLevel(1)}
              aria-label="Next level"
              title="Next Level"
              className="p-3 rounded-md border border-white/15 hover:border-white/35 text-slate-200 hover:text-white cursor-pointer"
              style={{ backgroundColor: 'rgba(11, 14, 20, 0.85)' }}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Unified Compact Bottom Dock: Paint + Lighting Override + Control Hint */}
      <div className="relative z-10 px-6 pb-5 md:px-10 md:pb-7 flex flex-col gap-3">
        <div
          className="pointer-events-auto flex flex-wrap items-center justify-between gap-4 px-4 py-3 rounded-lg border border-white/12 max-w-[920px]"
          style={{ backgroundColor: 'rgba(11, 14, 20, 0.88)' }}
        >
          {/* Supercar Paint Selector */}
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-slate-400 whitespace-nowrap">Paint</span>
            <div className="flex items-center gap-2">
              {CAR_LIVERIES.map((livery) => {
                const active = livery.id === selectedLivery.id;
                return (
                  <button
                    key={livery.id}
                    type="button"
                    onClick={() => onSelectLivery(livery)}
                    title={livery.name}
                    aria-label={`Select ${livery.name} paint`}
                    className={`w-7 h-7 rounded-md transition-transform cursor-pointer flex items-center justify-center ${
                      active ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0b0e14] scale-105' : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: livery.swatch }}
                  >
                    <span className="w-2.5 h-1 rounded-sm" style={{ backgroundColor: livery.accentSwatch }} />
                  </button>
                );
              })}
            </div>
            <span className="text-xs font-medium text-slate-200 hidden sm:inline whitespace-nowrap">
              {selectedLivery.name}
            </span>
          </div>

          <div className="h-5 w-px bg-white/10 hidden md:block" />

          {/* Lighting Selector */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-400 whitespace-nowrap">Sky</span>
            <div className="flex items-center gap-1 p-1 rounded-md bg-white/5">
              <button
                type="button"
                onClick={() => onSelectAtmosphere('biome')}
                className={`px-2.5 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedAtmosphere === 'biome' ? 'bg-slate-100 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                Native
              </button>
              {(Object.keys(ATMOSPHERE_PRESETS) as Exclude<AtmosphereId, 'biome'>[]).map((id) => {
                const preset = ATMOSPHERE_PRESETS[id];
                const active = selectedAtmosphere === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectAtmosphere(id)}
                    className={`px-2.5 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active ? 'bg-slate-100 text-slate-950' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Single flat control-hint line */}
        <div className="text-xs text-slate-400 tracking-wide">
          WASD / Arrows Drive · Shift Nitro · Space Drift · C Camera · R Reset · Esc Pause
        </div>
      </div>
    </div>
  );
};
