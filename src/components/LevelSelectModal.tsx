import React, { useMemo, useState } from 'react';
import { Check, Trophy, X } from 'lucide-react';
import { BIOME_CONFIGS, BiomeId, getBiomeOrder, LevelConfig, LEVELS } from '../game/levels';
import { LevelProgressRecord } from '../game/types';
import { formatRaceTime } from './TitleOverlay';

interface LevelSelectModalProps {
  currentLevelId: number;
  records: Record<number, LevelProgressRecord>;
  onSelectLevel: (level: LevelConfig) => void;
  onClose: () => void;
}

const TOD_LABELS: Record<LevelConfig['timeOfDay'], string> = {
  dawn: 'Dawn',
  day: 'Day',
  sunset: 'Sunset',
  twilight: 'Twilight',
  night: 'Night',
};

export const LevelSelectModal: React.FC<LevelSelectModalProps> = ({
  currentLevelId,
  records,
  onSelectLevel,
  onClose,
}) => {
  const [filterBiome, setFilterBiome] = useState<'all' | BiomeId>('all');

  const completedCount = useMemo(
    () => Object.values(records).filter((r) => r.completed).length,
    [records],
  );

  const filteredLevels = useMemo(
    () => (filterBiome === 'all' ? LEVELS : LEVELS.filter((lvl) => lvl.biome === filterBiome)),
    [filterBiome],
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 md:p-6"
      style={{ backgroundColor: 'rgba(7, 9, 14, 0.86)' }}
    >
      <div
        className="w-full max-w-5xl max-h-[88vh] rounded-xl border border-white/15 flex flex-col overflow-hidden"
        style={{ backgroundColor: '#0c1018' }}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 md:px-6 border-b border-white/10">
          <div>
            <h2 className="font-display font-bold text-xl md:text-2xl tracking-wider text-white">
              WORLD TOUR — 50 CIRCUITS
            </h2>
            <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-2">
              <span>10 Distinct Environments</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-400 font-mono-num">{completedCount} / 50 Completed</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close level selector"
            className="p-2 rounded-md border border-white/15 text-slate-300 hover:text-white hover:border-white/35 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Biome Filter Bar */}
        <div className="px-5 py-3 md:px-6 border-b border-white/10 overflow-x-auto">
          <div className="flex items-center gap-1.5 min-w-max">
            <button
              type="button"
              onClick={() => setFilterBiome('all')}
              className={`px-3 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                filterBiome === 'all'
                  ? 'bg-slate-100 text-slate-950'
                  : 'bg-white/6 text-slate-300 hover:text-white hover:bg-white/12'
              }`}
            >
              All 50 Levels
            </button>
            {getBiomeOrder().map((biomeId) => {
              const b = BIOME_CONFIGS[biomeId];
              const active = filterBiome === biomeId;
              return (
                <button
                  key={biomeId}
                  type="button"
                  onClick={() => setFilterBiome(biomeId)}
                  className={`px-3 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 ${
                    active
                      ? 'bg-slate-100 text-slate-950'
                      : 'bg-white/6 text-slate-300 hover:text-white hover:bg-white/12'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{ backgroundColor: b.accentHex }}
                  />
                  <span>{b.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 50-Level Grid */}
        <div className="flex-1 overflow-y-auto p-5 md:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredLevels.map((lvl) => {
              const biome = BIOME_CONFIGS[lvl.biome];
              const rec = records[lvl.id];
              const selected = lvl.id === currentLevelId;

              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => onSelectLevel(lvl)}
                  className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer flex flex-col justify-between gap-2.5 ${
                    selected
                      ? 'border-red-500 bg-red-500/12'
                      : 'border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[11px] text-slate-400">
                        <span className="font-mono-num font-bold text-slate-200">
                          LVL {String(lvl.id).padStart(2, '0')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="flex items-center gap-1.5 truncate">
                          <span
                            className="w-2 h-2 rounded-xs shrink-0"
                            style={{ backgroundColor: biome.accentHex }}
                          />
                          <span className="truncate">{lvl.biomeName}</span>
                        </span>
                      </div>
                      <div className="font-display font-bold text-base text-white truncate mt-0.5">
                        {lvl.name}
                      </div>
                      <div className="text-xs text-slate-400 truncate">
                        {lvl.location} · {TOD_LABELS[lvl.timeOfDay]} · {lvl.laps} Laps
                      </div>
                    </div>

                    {rec?.completed ? (
                      <div className="shrink-0 flex flex-col items-end">
                        {rec.bestPosition <= 3 ? (
                          <Trophy
                            className={`w-4 h-4 ${
                              rec.bestPosition === 1
                                ? 'text-amber-400'
                                : rec.bestPosition === 2
                                  ? 'text-slate-300'
                                  : 'text-orange-400'
                            }`}
                          />
                        ) : (
                          <Check className="w-4 h-4 text-emerald-400" />
                        )}
                        <span className="text-[11px] font-mono-num text-slate-300 mt-0.5">
                          P{rec.bestPosition}
                        </span>
                      </div>
                    ) : selected ? (
                      <span className="text-[11px] font-semibold text-red-400 shrink-0">Active</span>
                    ) : null}
                  </div>

                  {rec?.bestLap && (
                    <div className="text-[11px] font-mono-num text-amber-400 pt-1.5 border-t border-white/8">
                      Best Lap {formatRaceTime(rec.bestLap)}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
