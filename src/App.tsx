import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RacingEngine } from './game/engine';
import { getLevelById, LevelConfig, LEVELS } from './game/levels';
import {
  AtmosphereId,
  CAR_LIVERIES,
  CarLivery,
  HudSnapshot,
  InputState,
  LevelProgressRecord,
  MinimapPoint,
} from './game/types';
import { TitleOverlay } from './components/TitleOverlay';
import { RaceHud } from './components/RaceHud';
import { FinishModal, PauseModal } from './components/RaceModals';
import { LevelSelectModal } from './components/LevelSelectModal';

const RECORDS_STORAGE_KEY = 'apex_velocity_level_records_v1';
const LAST_LEVEL_STORAGE_KEY = 'apex_velocity_last_level_v1';

function loadLevelRecords(): Record<number, LevelProgressRecord> {
  try {
    const raw = window.localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, LevelProgressRecord>;
    const clean: Record<number, LevelProgressRecord> = {};
    for (const [k, v] of Object.entries(parsed)) {
      const id = Number(k);
      if (Number.isInteger(id) && id >= 1 && id <= LEVELS.length && v) {
        clean[id] = {
          bestPosition: Number(v.bestPosition) || 6,
          bestLap: typeof v.bestLap === 'number' && Number.isFinite(v.bestLap) ? v.bestLap : null,
          completed: Boolean(v.completed),
        };
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function loadInitialLevelId(): number {
  try {
    const raw = window.localStorage.getItem(LAST_LEVEL_STORAGE_KEY);
    const id = Number(raw);
    if (Number.isInteger(id) && id >= 1 && id <= LEVELS.length) return id;
  } catch {
    // ignore
  }
  return 1;
}

function makeInitialHud(level: LevelConfig): HudSnapshot {
  return {
    phase: 'title',
    levelId: level.id,
    levelName: level.name,
    levelLocation: level.location,
    biome: level.biome,
    biomeName: level.biomeName,
    speedKmh: 0,
    rpmRatio: 0.16,
    gear: 1,
    nitro: 100,
    isBoosting: false,
    isDrifting: false,
    driftScore: 0,
    position: 3,
    totalCars: 6,
    lap: 1,
    totalLaps: level.laps,
    lapTime: 0,
    totalTime: 0,
    bestLap: null,
    lastLap: null,
    countdownValue: 3,
    wrongWay: false,
    bannerText: null,
    bannerAccent: 'amber',
    minimapRacers: [],
    standings: [],
    cameraMode: 'chase',
  };
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RacingEngine | null>(null);

  const [currentLevelId, setCurrentLevelId] = useState<number>(() => loadInitialLevelId());
  const currentLevel = useMemo(() => getLevelById(currentLevelId), [currentLevelId]);

  const [hud, setHud] = useState<HudSnapshot>(() => makeInitialHud(getLevelById(loadInitialLevelId())));
  const [minimapTrack, setMinimapTrack] = useState<MinimapPoint[]>([]);
  const [selectedLivery, setSelectedLivery] = useState<CarLivery>(CAR_LIVERIES[0]);
  const [atmosphere, setAtmosphere] = useState<AtmosphereId>('biome');
  const [muted, setMuted] = useState(false);
  const [records, setRecords] = useState<Record<number, LevelProgressRecord>>(() => loadLevelRecords());
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [levelSelectOpen, setLevelSelectOpen] = useState(false);
  const [webglLost, setWebglLost] = useState(false);

  const phaseRef = useRef(hud.phase);
  phaseRef.current = hud.phase;

  const levelSelectOpenRef = useRef(levelSelectOpen);
  levelSelectOpenRef.current = levelSelectOpen;

  const recordsRef = useRef(records);
  recordsRef.current = records;

  const prevFinishedRef = useRef(false);

  const completedCount = useMemo(
    () => Object.values(records).filter((r) => r.completed).length,
    [records],
  );

  // Mount Three.js engine once in isolated ref container
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new RacingEngine(
      mount,
      currentLevelId,
      (snapshot) => {
        setHud(snapshot);

        // Save level completion & personal best lap on finish
        const justFinished = snapshot.phase === 'finished' && !prevFinishedRef.current;
        prevFinishedRef.current = snapshot.phase === 'finished';

        if (justFinished) {
          const lvlId = snapshot.levelId;
          const prev = recordsRef.current[lvlId];
          const bestLapCandidate = snapshot.bestLap;
          let beatBest = false;
          let nextBestLap = prev?.bestLap ?? null;
          if (bestLapCandidate !== null && (nextBestLap === null || bestLapCandidate < nextBestLap)) {
            nextBestLap = bestLapCandidate;
            beatBest = true;
          }
          const nextBestPos = prev ? Math.min(prev.bestPosition, snapshot.position) : snapshot.position;

          const updated: Record<number, LevelProgressRecord> = {
            ...recordsRef.current,
            [lvlId]: {
              bestPosition: nextBestPos,
              bestLap: nextBestLap,
              completed: true,
            },
          };
          recordsRef.current = updated;
          setRecords(updated);
          if (beatBest) setIsNewRecord(true);
          try {
            window.localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(updated));
          } catch {
            // ignore storage errors
          }
        }
      },
      () => {
        setWebglLost(true);
      },
    );

    engineRef.current = engine;
    setMinimapTrack(engine.getMinimapTrackPoints());

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchToLevel = useCallback((levelId: number, startImmediately = false) => {
    const clamped = ((levelId - 1 + LEVELS.length) % LEVELS.length) + 1;
    setCurrentLevelId(clamped);
    setAtmosphere('biome');
    setIsNewRecord(false);
    setLevelSelectOpen(false);
    prevFinishedRef.current = false;
    try {
      window.localStorage.setItem(LAST_LEVEL_STORAGE_KEY, String(clamped));
    } catch {
      // ignore
    }
    const engine = engineRef.current;
    if (engine) {
      const nextMap = engine.loadLevel(clamped, startImmediately);
      setMinimapTrack(nextMap);
    }
  }, []);

  const handleStartRace = useCallback(() => {
    setIsNewRecord(false);
    prevFinishedRef.current = false;
    engineRef.current?.startRace();
  }, []);

  const handleNextLevel = useCallback(() => {
    if (currentLevelId < LEVELS.length) {
      switchToLevel(currentLevelId + 1, true);
    }
  }, [currentLevelId, switchToLevel]);

  const handleStepLevel = useCallback(
    (delta: number) => {
      switchToLevel(currentLevelId + delta, false);
    },
    [currentLevelId, switchToLevel],
  );

  const handleSelectLevelFromModal = useCallback(
    (level: LevelConfig) => {
      switchToLevel(level.id, false);
    },
    [switchToLevel],
  );

  const handleSelectLivery = useCallback((livery: CarLivery) => {
    setSelectedLivery(livery);
    engineRef.current?.setLivery(livery);
  }, []);

  const handleSelectAtmosphere = useCallback((id: AtmosphereId) => {
    setAtmosphere(id);
    engineRef.current?.setAtmosphere(id);
  }, []);

  const handleCycleAtmosphere = useCallback(() => {
    setAtmosphere((prev) => {
      const order: AtmosphereId[] = ['biome', 'sunset', 'night', 'daylight'];
      const next = order[(order.indexOf(prev) + 1) % order.length];
      engineRef.current?.setAtmosphere(next);
      return next;
    });
  }, []);

  const handleCycleCamera = useCallback(() => {
    engineRef.current?.cycleCameraMode();
  }, []);

  const handleToggleMute = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    setMuted(engine.toggleMute());
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.setPaused(true);
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.setPaused(false);
  }, []);

  const handleMainMenu = useCallback(() => {
    setLevelSelectOpen(false);
    engineRef.current?.returnToTitle();
  }, []);

  const handleResetTrack = useCallback(() => {
    engineRef.current?.resetPlayerToTrack();
  }, []);

  const handleTouchInput = useCallback((patch: Partial<InputState>) => {
    engineRef.current?.setInput(patch);
  }, []);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      const code = e.code;

      if (levelSelectOpenRef.current) {
        if (code === 'Escape') {
          setLevelSelectOpen(false);
        }
        return;
      }

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }

      if (!e.repeat) {
        if (phaseRef.current === 'title' && (code === 'Enter' || code === 'Space')) {
          setIsNewRecord(false);
          prevFinishedRef.current = false;
          engine.startRace();
          return;
        }
        if (code === 'Escape') {
          if (phaseRef.current === 'racing') engine.setPaused(true);
          else if (phaseRef.current === 'paused') engine.setPaused(false);
          return;
        }
        if (code === 'KeyC' && (phaseRef.current === 'racing' || phaseRef.current === 'countdown')) {
          engine.cycleCameraMode();
          return;
        }
        if (code === 'KeyR' && phaseRef.current === 'racing') {
          engine.resetPlayerToTrack();
          return;
        }
        if (code === 'KeyM') {
          setMuted(engine.toggleMute());
          return;
        }
      }

      if (code === 'KeyW' || code === 'ArrowUp') engine.setInput({ throttle: true });
      if (code === 'KeyS' || code === 'ArrowDown') engine.setInput({ brake: true });
      if (code === 'KeyA' || code === 'ArrowLeft') engine.setInput({ left: true });
      if (code === 'KeyD' || code === 'ArrowRight') engine.setInput({ right: true });
      if (code === 'Space') engine.setInput({ drift: true });
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyN') engine.setInput({ nitro: true });
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      const code = e.code;
      if (code === 'KeyW' || code === 'ArrowUp') engine.setInput({ throttle: false });
      if (code === 'KeyS' || code === 'ArrowDown') engine.setInput({ brake: false });
      if (code === 'KeyA' || code === 'ArrowLeft') engine.setInput({ left: false });
      if (code === 'KeyD' || code === 'ArrowRight') engine.setInput({ right: false });
      if (code === 'Space') engine.setInput({ drift: false });
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyN') engine.setInput({ nitro: false });
    };

    const onBlur = () => {
      engineRef.current?.clearInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#090b10]">
      {/* Isolated full-bleed WebGL Canvas Container */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full z-0" />

      {/* WebGL Context Lost Fallback */}
      {webglLost && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center p-6 text-center"
          style={{ backgroundColor: '#090b10' }}
        >
          <h1 className="font-display font-bold text-2xl text-white mb-2">Graphics Context Interrupted</h1>
          <p className="text-sm text-slate-400 mb-5 max-w-sm">
            The 3D graphics context was reset by your browser. Reload to restore the circuit.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-5 py-2.5 rounded-md bg-red-600 hover:bg-red-500 text-white text-sm font-semibold cursor-pointer"
          >
            Reload Game
          </button>
        </div>
      )}

      {/* Title Screen over live orbiting 3D supercar in selected level's environment */}
      {hud.phase === 'title' && !webglLost && (
        <TitleOverlay
          currentLevel={currentLevel}
          levelRecord={records[currentLevel.id]}
          completedCount={completedCount}
          selectedLivery={selectedLivery}
          selectedAtmosphere={atmosphere}
          muted={muted}
          onSelectLivery={handleSelectLivery}
          onSelectAtmosphere={handleSelectAtmosphere}
          onStepLevel={handleStepLevel}
          onOpenLevelSelect={() => setLevelSelectOpen(true)}
          onToggleMute={handleToggleMute}
          onStartRace={handleStartRace}
        />
      )}

      {/* Active Race & Countdown HUD */}
      {(hud.phase === 'countdown' || hud.phase === 'racing') && !webglLost && (
        <RaceHud
          hud={hud}
          minimapTrack={minimapTrack}
          atmosphere={atmosphere}
          muted={muted}
          onCycleCamera={handleCycleCamera}
          onCycleAtmosphere={handleCycleAtmosphere}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onResetTrack={handleResetTrack}
          onTouchInput={handleTouchInput}
        />
      )}

      {/* Pause Modal */}
      {hud.phase === 'paused' && !webglLost && (
        <PauseModal
          levelId={hud.levelId}
          levelName={hud.levelName}
          atmosphere={atmosphere}
          onSelectAtmosphere={handleSelectAtmosphere}
          onResume={handleResume}
          onRestart={handleStartRace}
          onOpenLevelSelect={() => setLevelSelectOpen(true)}
          onMainMenu={handleMainMenu}
        />
      )}

      {/* Finish Standings Modal */}
      {hud.phase === 'finished' && !webglLost && (
        <FinishModal
          hud={hud}
          isNewRecord={isNewRecord}
          onNextLevel={handleNextLevel}
          onRaceAgain={handleStartRace}
          onMainMenu={handleMainMenu}
        />
      )}

      {/* 50-Level World Tour Selector Modal */}
      {levelSelectOpen && !webglLost && (
        <LevelSelectModal
          currentLevelId={currentLevelId}
          records={records}
          onSelectLevel={handleSelectLevelFromModal}
          onClose={() => setLevelSelectOpen(false)}
        />
      )}
    </div>
  );
}
