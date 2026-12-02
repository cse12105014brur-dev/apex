import React from 'react';
import { Camera, Flame, Pause, RotateCcw, Sun, Volume2, VolumeX } from 'lucide-react';
import { AtmosphereId, HudSnapshot, InputState, MinimapPoint } from '../game/types';
import { BIOME_CONFIGS } from '../game/levels';
import { formatRaceTime } from './TitleOverlay';

interface RaceHudProps {
  hud: HudSnapshot;
  minimapTrack: MinimapPoint[];
  atmosphere: AtmosphereId;
  muted: boolean;
  onCycleCamera: () => void;
  onCycleAtmosphere: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onResetTrack: () => void;
  onTouchInput: (patch: Partial<InputState>) => void;
}

function getOrdinalSuffix(pos: number): string {
  if (pos === 1) return 'ST';
  if (pos === 2) return 'ND';
  if (pos === 3) return 'RD';
  return 'TH';
}

const CAMERA_LABELS: Record<HudSnapshot['cameraMode'], string> = {
  chase: 'Chase',
  hood: 'Hood',
  far: 'Wide',
};

export const RaceHud: React.FC<RaceHudProps> = ({
  hud,
  minimapTrack,
  muted,
  onCycleCamera,
  onCycleAtmosphere,
  onToggleMute,
  onPause,
  onResetTrack,
  onTouchInput,
}) => {
  const trackPath = minimapTrack.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const rpmSegments = 18;
  const activeSegments = Math.round(hud.rpmRatio * rpmSegments);
  const biome = BIOME_CONFIGS[hud.biome];

  const bannerColorClass =
    hud.bannerAccent === 'red'
      ? 'text-red-400 border-red-500/40'
      : hud.bannerAccent === 'cyan'
        ? 'text-sky-300 border-sky-400/40'
        : hud.bannerAccent === 'emerald'
          ? 'text-emerald-300 border-emerald-400/40'
          : 'text-amber-300 border-amber-400/40';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none flex flex-col justify-between p-4 md:p-6">
      {/* Top Perimeter Row */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left Race Status Cluster + Level Tag */}
        <div className="flex flex-col gap-1.5">
          <div
            className="px-4 py-3 rounded-lg border border-white/12 flex items-center gap-5"
            style={{ backgroundColor: 'rgba(10, 13, 20, 0.84)' }}
          >
            {/* Position */}
            <div className="flex items-baseline gap-1">
              <span className="font-display font-bold text-3xl md:text-4xl leading-none text-white tabular-nums">
                {hud.position}
              </span>
              <span className="font-display font-semibold text-xs text-red-400">
                {getOrdinalSuffix(hud.position)}
              </span>
              <span className="text-xs text-slate-400 ml-0.5 tabular-nums">/{hud.totalCars}</span>
            </div>

            <div className="h-8 w-px bg-white/12" />

            {/* Lap */}
            <div>
              <div className="text-[11px] font-medium text-slate-400">Lap</div>
              <div className="font-display font-bold text-lg leading-tight text-white tabular-nums">
                {hud.lap} <span className="text-slate-400 font-medium text-sm">/ {hud.totalLaps}</span>
              </div>
            </div>

            <div className="h-8 w-px bg-white/12 hidden sm:block" />

            {/* Lap Time & Best */}
            <div className="hidden sm:block min-w-[102px]">
              <div className="text-[11px] font-medium text-slate-400">Current Lap</div>
              <div className="font-mono-num text-sm font-bold text-slate-100">
                {formatRaceTime(hud.lapTime)}
              </div>
              {hud.bestLap !== null && (
                <div className="font-mono-num text-[11px] text-amber-400">
                  Best {formatRaceTime(hud.bestLap)}
                </div>
              )}
            </div>
          </div>

          {/* Quiet Unboxed Level / Environment Identifier */}
          <div className="px-1 text-xs text-slate-200/90 flex items-center gap-2 drop-shadow">
            <span className="w-2 h-2 rounded-xs shrink-0" style={{ backgroundColor: biome.accentHex }} />
            <span className="font-mono-num font-bold">LVL {hud.levelId}</span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="font-medium">{hud.levelName}</span>
            <span aria-hidden="true" className="text-slate-400 hidden sm:inline">·</span>
            <span className="text-slate-300 hidden sm:inline">{hud.biomeName}</span>
          </div>
        </div>

        {/* Top-Right Compact Minimap + Action Buttons */}
        <div className="flex flex-col items-end gap-2.5">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={onCycleCamera}
              title="Switch Camera (C)"
              className="px-2.5 py-2 rounded-md border border-white/12 text-xs font-medium text-slate-200 hover:border-white/30 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              style={{ backgroundColor: 'rgba(10, 13, 20, 0.84)' }}
            >
              <Camera className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden sm:inline">{CAMERA_LABELS[hud.cameraMode]}</span>
            </button>

            <button
              type="button"
              onClick={onCycleAtmosphere}
              title="Switch Lighting"
              className="p-2 rounded-md border border-white/12 text-slate-200 hover:border-white/30 cursor-pointer"
              style={{ backgroundColor: 'rgba(10, 13, 20, 0.84)' }}
            >
              <Sun className="w-4 h-4 text-amber-400" />
            </button>

            <button
              type="button"
              onClick={onResetTrack}
              title="Reset to Track (R)"
              className="p-2 rounded-md border border-white/12 text-slate-200 hover:border-white/30 cursor-pointer"
              style={{ backgroundColor: 'rgba(10, 13, 20, 0.84)' }}
            >
              <RotateCcw className="w-4 h-4 text-slate-300" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              title="Toggle Audio (M)"
              className="p-2 rounded-md border border-white/12 text-slate-200 hover:border-white/30 cursor-pointer"
              style={{ backgroundColor: 'rgba(10, 13, 20, 0.84)' }}
            >
              {muted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-slate-200" />}
            </button>

            <button
              type="button"
              onClick={onPause}
              title="Pause (Esc)"
              className="p-2 rounded-md border border-white/12 text-slate-200 hover:border-white/30 cursor-pointer"
              style={{ backgroundColor: 'rgba(10, 13, 20, 0.84)' }}
            >
              <Pause className="w-4 h-4 text-slate-200" />
            </button>
          </div>

          {/* Live SVG Circuit Minimap */}
          <div
            className="hidden sm:block w-[124px] h-[124px] p-2 rounded-lg border border-white/12"
            style={{ backgroundColor: 'rgba(10, 13, 20, 0.78)' }}
          >
            <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
              <polygon
                points={trackPath}
                fill="none"
                stroke="rgba(148, 163, 184, 0.35)"
                strokeWidth="5.5"
                strokeLinejoin="round"
              />
              <polygon
                points={trackPath}
                fill="none"
                stroke="rgba(226, 232, 240, 0.78)"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              {hud.minimapRacers.map((r) =>
                r.isPlayer ? null : (
                  <circle
                    key={r.id}
                    cx={r.x}
                    cy={r.y}
                    r="2.7"
                    fill={r.color}
                    stroke="#090b10"
                    strokeWidth="0.9"
                  />
                ),
              )}
              {hud.minimapRacers
                .filter((r) => r.isPlayer)
                .map((p) => (
                  <circle
                    key={p.id}
                    cx={p.x}
                    cy={p.y}
                    r="4.2"
                    fill="#ef4444"
                    stroke="#ffffff"
                    strokeWidth="1.4"
                  />
                ))}
            </svg>
          </div>
        </div>
      </div>

      {/* Center Transient Alerts */}
      <div className="flex flex-col items-center justify-center gap-3 my-auto">
        {hud.phase === 'countdown' && (
          <div
            className="px-8 py-5 rounded-xl border border-white/15 flex flex-col items-center gap-3"
            style={{ backgroundColor: 'rgba(10, 13, 20, 0.88)' }}
          >
            <div className="text-xs font-medium text-slate-300">
              Level {hud.levelId} · {hud.levelName}
            </div>
            <div className="flex items-center gap-3">
              {[3, 2, 1].map((n) => {
                const lit = hud.countdownValue <= n && hud.countdownValue > 0;
                return (
                  <div
                    key={n}
                    className={`w-6 h-6 rounded-full border ${
                      lit ? 'bg-red-500 border-red-300' : 'bg-slate-800 border-slate-700'
                    }`}
                  />
                );
              })}
            </div>
            <div className="font-display font-bold text-5xl tracking-wider text-white tabular-nums">
              {hud.countdownValue > 0 ? hud.countdownValue : 'GO!'}
            </div>
            <div className="text-xs text-slate-400">Hold W / Up to rev on the grid</div>
          </div>
        )}

        {hud.wrongWay && (
          <div
            className="px-6 py-2.5 rounded-lg border border-red-500/60 font-display font-bold text-xl tracking-widest text-red-400"
            style={{ backgroundColor: 'rgba(15, 10, 14, 0.9)' }}
          >
            WRONG WAY — TURN AROUND
          </div>
        )}

        {hud.bannerText && !hud.wrongWay && hud.phase === 'racing' && (
          <div
            className={`px-5 py-2 rounded-md border font-display font-bold text-lg tracking-wider ${bannerColorClass}`}
            style={{ backgroundColor: 'rgba(10, 13, 20, 0.86)' }}
          >
            {hud.bannerText}
          </div>
        )}
      </div>

      {/* Bottom Perimeter Row */}
      <div className="flex items-end justify-between gap-4">
        {/* Touch Steering Controls */}
        <div className="pointer-events-auto flex md:hidden items-center gap-2">
          <button
            type="button"
            onPointerDown={() => onTouchInput({ left: true })}
            onPointerUp={() => onTouchInput({ left: false })}
            onPointerLeave={() => onTouchInput({ left: false })}
            onPointerCancel={() => onTouchInput({ left: false })}
            className="w-14 h-14 rounded-lg border border-white/20 text-white font-display font-bold text-lg active:bg-white/20"
            style={{ backgroundColor: 'rgba(10, 13, 20, 0.84)' }}
          >
            ◀
          </button>
          <button
            type="button"
            onPointerDown={() => onTouchInput({ right: true })}
            onPointerUp={() => onTouchInput({ right: false })}
            onPointerLeave={() => onTouchInput({ right: false })}
            onPointerCancel={() => onTouchInput({ right: false })}
            className="w-14 h-14 rounded-lg border border-white/20 text-white font-display font-bold text-lg active:bg-white/20"
            style={{ backgroundColor: 'rgba(10, 13, 20, 0.84)' }}
          >
            ▶
          </button>
        </div>

        <div className="hidden md:block text-xs text-slate-300/80 tracking-wide">
          Shift Nitro · Space Drift · C Camera · R Reset
        </div>

        <div className="flex items-end gap-3">
          {/* Mobile Pedal Cluster */}
          <div className="pointer-events-auto flex md:hidden items-center gap-2">
            <button
              type="button"
              onPointerDown={() => onTouchInput({ brake: true })}
              onPointerUp={() => onTouchInput({ brake: false })}
              onPointerLeave={() => onTouchInput({ brake: false })}
              onPointerCancel={() => onTouchInput({ brake: false })}
              className="px-3 h-14 rounded-lg border border-red-400/35 text-red-300 font-display font-bold text-xs active:bg-red-500/30"
              style={{ backgroundColor: 'rgba(10, 13, 20, 0.84)' }}
            >
              BRAKE
            </button>
            <button
              type="button"
              onPointerDown={() => onTouchInput({ throttle: true, nitro: true })}
              onPointerUp={() => onTouchInput({ nitro: false })}
              onPointerLeave={() => onTouchInput({ nitro: false })}
              onPointerCancel={() => onTouchInput({ nitro: false })}
              className="px-3 h-14 rounded-lg border border-sky-400/40 text-sky-300 font-display font-bold text-xs active:bg-sky-500/30"
              style={{ backgroundColor: 'rgba(10, 13, 20, 0.84)' }}
            >
              NITRO
            </button>
            <button
              type="button"
              onPointerDown={() => onTouchInput({ throttle: true })}
              onPointerUp={() => onTouchInput({ throttle: false })}
              onPointerLeave={() => onTouchInput({ throttle: false })}
              onPointerCancel={() => onTouchInput({ throttle: false })}
              className="px-4 h-14 rounded-lg border border-emerald-400/40 text-emerald-300 font-display font-bold text-xs active:bg-emerald-500/30"
              style={{ backgroundColor: 'rgba(10, 13, 20, 0.84)' }}
            >
              GAS
            </button>
          </div>

          {/* Motorsport Digital Cluster */}
          <div
            className="px-4 py-3 rounded-lg border border-white/12 min-w-[215px]"
            style={{ backgroundColor: 'rgba(10, 13, 20, 0.86)' }}
          >
            <div className="flex items-center gap-1 mb-2.5">
              {Array.from({ length: rpmSegments }).map((_, idx) => {
                const isLit = idx < activeSegments;
                const segColor =
                  idx >= 14 ? 'bg-red-500' : idx >= 10 ? 'bg-amber-400' : 'bg-sky-400';
                return <div key={idx} className={`h-2 flex-1 rounded-[1px] ${isLit ? segColor : 'bg-white/10'}`} />;
              })}
            </div>

            <div className="flex items-baseline justify-between gap-4">
              <div className="flex items-baseline gap-1.5">
                <span className="font-display font-bold text-4xl leading-none text-white tabular-nums">
                  {hud.speedKmh}
                </span>
                <span className="text-[11px] font-medium text-slate-400">KM/H</span>
              </div>

              <div className="flex items-baseline gap-1.5">
                <span className="text-[11px] text-slate-400">GEAR</span>
                <span
                  className={`font-display font-bold text-2xl leading-none tabular-nums ${
                    hud.rpmRatio > 0.9 ? 'text-red-400' : 'text-amber-400'
                  }`}
                >
                  {hud.gear === 0 ? 'R' : hud.gear}
                </span>
              </div>
            </div>

            <div className="mt-2.5 pt-2 border-t border-white/10">
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className={`flex items-center gap-1 font-medium ${hud.isBoosting ? 'text-sky-300' : 'text-slate-400'}`}>
                  <Flame className="w-3.5 h-3.5 text-sky-400" />
                  <span>Nitro</span>
                </span>
                <span className="font-mono-num text-slate-300">{hud.nitro}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full transition-[width] duration-75"
                  style={{
                    width: `${hud.nitro}%`,
                    backgroundColor: hud.isBoosting ? '#38bdf8' : hud.nitro > 25 ? '#f59e0b' : '#ef4444',
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
