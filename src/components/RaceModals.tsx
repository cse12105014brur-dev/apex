import React from 'react';
import { ArrowRight, Home, Map, Play, RotateCcw, Trophy } from 'lucide-react';
import { ATMOSPHERE_PRESETS, AtmosphereId, HudSnapshot } from '../game/types';
import { getLevelById, LEVELS } from '../game/levels';
import { formatRaceTime } from './TitleOverlay';

interface PauseModalProps {
  levelId: number;
  levelName: string;
  atmosphere: AtmosphereId;
  onSelectAtmosphere: (id: AtmosphereId) => void;
  onResume: () => void;
  onRestart: () => void;
  onOpenLevelSelect: () => void;
  onMainMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  levelId,
  levelName,
  atmosphere,
  onSelectAtmosphere,
  onResume,
  onRestart,
  onOpenLevelSelect,
  onMainMenu,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(7, 9, 14, 0.78)' }}
    >
      <div
        className="w-full max-w-md rounded-xl border border-white/14 p-6 md:p-7"
        style={{ backgroundColor: '#0d111a' }}
      >
        <div className="text-xs font-mono-num text-amber-400 mb-1">
          LEVEL {levelId} / 50 · {levelName}
        </div>
        <h2 className="font-display font-bold text-2xl tracking-wider text-white mb-1">
          RACE PAUSED
        </h2>
        <p className="text-xs text-slate-400 mb-6">
          Press Esc to return directly to the circuit.
        </p>

        {/* Lighting Quick Selector */}
        <div className="mb-6">
          <div className="text-xs font-medium text-slate-400 mb-2">Circuit Lighting</div>
          <div className="grid grid-cols-4 gap-1 p-1 rounded-md bg-white/5">
            <button
              type="button"
              onClick={() => onSelectAtmosphere('biome')}
              className={`py-2 px-1.5 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                atmosphere === 'biome' ? 'bg-slate-100 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Native
            </button>
            {(Object.keys(ATMOSPHERE_PRESETS) as Exclude<AtmosphereId, 'biome'>[]).map((id) => {
              const preset = ATMOSPHERE_PRESETS[id];
              const active = atmosphere === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectAtmosphere(id)}
                  className={`py-2 px-1.5 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active ? 'bg-slate-100 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 px-4 rounded-md bg-red-600 hover:bg-red-500 text-white font-display font-bold text-sm tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>RESUME RACE</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 px-4 rounded-md bg-white/8 hover:bg-white/14 text-slate-100 font-medium text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restart Level {levelId}</span>
          </button>

          <button
            type="button"
            onClick={onOpenLevelSelect}
            className="w-full py-2.5 px-4 rounded-md bg-white/8 hover:bg-white/14 text-slate-100 font-medium text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Map className="w-4 h-4 text-amber-400" />
            <span>Switch Level (1–50)</span>
          </button>

          <button
            type="button"
            onClick={onMainMenu}
            className="w-full py-2.5 px-4 rounded-md border border-white/12 hover:border-white/25 text-slate-300 hover:text-white font-medium text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>Back to Garage</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface FinishModalProps {
  hud: HudSnapshot;
  isNewRecord: boolean;
  onNextLevel: () => void;
  onRaceAgain: () => void;
  onMainMenu: () => void;
}

export const FinishModal: React.FC<FinishModalProps> = ({
  hud,
  isNewRecord,
  onNextLevel,
  onRaceAgain,
  onMainMenu,
}) => {
  const playerPos = hud.position;
  const hasNextLevel = hud.levelId < LEVELS.length;
  const nextLevel = hasNextLevel ? getLevelById(hud.levelId + 1) : null;

  const podiumTitle =
    playerPos === 1
      ? 'VICTORY — 1ST PLACE'
      : playerPos === 2
        ? 'PODIUM — 2ND PLACE'
        : playerPos === 3
          ? 'PODIUM — 3RD PLACE'
          : `FINISHED — ${playerPos}TH PLACE`;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(7, 9, 14, 0.80)' }}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-white/15 p-6 md:p-7"
        style={{ backgroundColor: '#0d111a' }}
      >
        <div className="flex items-center justify-between gap-4 mb-5">
          <div>
            <div className="text-xs font-medium text-amber-400 tracking-wider mb-1">
              Level {hud.levelId} · {hud.levelName} · {hud.biomeName}
            </div>
            <h2 className="font-display font-bold text-2xl md:text-3xl tracking-wide text-white">
              {podiumTitle}
            </h2>
          </div>
          {playerPos <= 3 && <Trophy className="w-9 h-9 text-amber-400 shrink-0" />}
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-3 gap-3 py-3.5 px-4 rounded-lg bg-white/5 mb-5">
          <div>
            <div className="text-[11px] text-slate-400">Total Time</div>
            <div className="font-mono-num text-sm font-bold text-white">
              {formatRaceTime(hud.totalTime)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Best Lap</div>
            <div className="font-mono-num text-sm font-bold text-amber-400">
              {hud.bestLap !== null ? formatRaceTime(hud.bestLap) : '--:--.--'}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Drift Score</div>
            <div className="font-mono-num text-sm font-bold text-sky-400">
              {hud.driftScore.toLocaleString()}
            </div>
          </div>
        </div>

        {isNewRecord && (
          <div className="text-xs font-medium text-emerald-400 mb-4">
            New personal best lap saved for Level {hud.levelId}!
          </div>
        )}

        {/* Race Standings Table */}
        <div className="border-t border-white/10 pt-3 mb-6">
          <div className="grid grid-cols-12 text-[11px] text-slate-400 pb-2 px-2">
            <span className="col-span-2">Pos</span>
            <span className="col-span-6">Driver</span>
            <span className="col-span-4 text-right">Time / Status</span>
          </div>
          <div className="divide-y divide-white/6">
            {hud.standings.map((row) => (
              <div
                key={row.id}
                className={`grid grid-cols-12 items-center py-2 px-2 text-xs rounded ${
                  row.isPlayer ? 'bg-red-500/15 text-white font-semibold' : 'text-slate-300'
                }`}
              >
                <span className="col-span-2 font-display font-bold tabular-nums">P{row.position}</span>
                <span className="col-span-6 flex items-center gap-2 truncate">
                  <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: row.color }} />
                  <span className="truncate">{row.name}</span>
                </span>
                <span className="col-span-4 text-right font-mono-num text-slate-300">
                  {row.finishTime !== null ? formatRaceTime(row.finishTime) : 'On Track'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Next Level Primary Action + Retry / Garage */}
        <div className="flex flex-col gap-2.5">
          {nextLevel && (
            <button
              type="button"
              onClick={onNextLevel}
              className="w-full py-3.5 px-5 rounded-md bg-red-600 hover:bg-red-500 text-white font-display font-bold text-sm tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <span>
                NEXT: LEVEL {nextLevel.id} — {nextLevel.name} ({nextLevel.biomeName})
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={onRaceAgain}
              className={`flex-1 py-2.5 px-5 rounded-md font-display font-bold text-sm tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                nextLevel
                  ? 'bg-white/8 hover:bg-white/14 text-slate-100'
                  : 'bg-red-600 hover:bg-red-500 text-white'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
              <span>RACE AGAIN</span>
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="flex-1 py-2.5 px-5 rounded-md border border-white/15 hover:border-white/30 text-slate-200 hover:text-white font-medium text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Home className="w-4 h-4" />
              <span>Garage</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
