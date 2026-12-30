import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Gamepad2,
  Keyboard,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Smartphone,
  Tv,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TouchControls } from './components/TouchControls.tsx';
import {
  CLASSES,
  LEVELS,
  createGameSession,
  detectTouchDevice,
  getSavedTvSafeArea,
  saveTvSafeArea,
  toggleFullscreen,
} from './main.js';
import type {
  ControllerStatusSnapshot,
  GamepadDiagnostics,
  InputPreference,
  TouchAction,
} from './main.js';

type HudState = {
  mode: 'title' | 'playing' | 'paused' | 'victory' | 'gameover';
  levelId: string;
  levelName: string;
  classId: string;
  className: string;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  shield: number;
  maxShield: number;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  specialCooldown: number;
  specialCharges: number;
  specialName: string;
  hostagesRescued: number;
  hostagesTotal: number;
  enemiesRemaining: number;
  enemiesDefeated: number;
  enemiesTotal: number;
  doorsBreached: number;
  score: number;
  combo: number;
  missionTime: number;
  bestScore: number;
  assetMode: string;
};

type ControllerStatus = ControllerStatusSnapshot;

type MenuInput = {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  confirm: boolean;
  back: boolean;
  pause: boolean;
  alt: boolean;
  lb: boolean;
  rb: boolean;
};

const INITIAL_HUD: HudState = {
  mode: 'title',
  levelId: 'bank',
  levelName: 'Midnight Bank',
  classId: 'assaulter',
  className: 'Assaulter',
  hp: 100,
  maxHp: 100,
  armor: 40,
  maxArmor: 40,
  shield: 0,
  maxShield: 0,
  ammo: 28,
  maxAmmo: 28,
  reloading: false,
  specialCooldown: 0,
  specialCharges: 3,
  specialName: 'Blendgranate',
  hostagesRescued: 0,
  hostagesTotal: 3,
  enemiesRemaining: 9,
  enemiesDefeated: 0,
  enemiesTotal: 9,
  doorsBreached: 0,
  score: 0,
  combo: 0,
  missionTime: 0,
  bestScore: 0,
  assetMode: 'Pixel-Art Fallback',
};

function formatTime(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sessionRef = useRef<ReturnType<typeof createGameSession> | null>(null);

  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [ctrl, setCtrl] = useState<ControllerStatus>({
    connected: false,
    name: 'Kein Controller',
    mode: 'keyboard',
    preference: 'auto',
    blocked: false,
    padCount: 0,
  });
  const [diag, setDiag] = useState<GamepadDiagnostics | null>(null);
  const [selectedClassIdx, setSelectedClassIdx] = useState(0);
  const [selectedLevelIdx, setSelectedLevelIdx] = useState(0);
  // 0 = Klasse, 1 = Einsatz/Level, 2 = Einsatz starten
  const [menuRow, setMenuRow] = useState(2);
  const [pauseIdx, setPauseIdx] = useState(0);
  const [showControls, setShowControls] = useState(false);
  const [muted, setMuted] = useState(false);
  const [tvSafe, setTvSafe] = useState<boolean>(() => getSavedTvSafeArea());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [showTouch, setShowTouch] = useState<boolean>(() => detectTouchDevice());

  // Refs für frische Werte im RequestAnimationFrame-Callback
  const uiRef = useRef({
    selectedClassIdx,
    selectedLevelIdx,
    menuRow,
    pauseIdx,
    showControls,
  });
  uiRef.current = {
    selectedClassIdx,
    selectedLevelIdx,
    menuRow,
    pauseIdx,
    showControls,
  };

  const handleStartMission = useCallback((clsIdx?: number, lvlIdx?: number) => {
    const c = CLASSES[clsIdx ?? uiRef.current.selectedClassIdx] || CLASSES[0];
    const l = LEVELS[lvlIdx ?? uiRef.current.selectedLevelIdx] || LEVELS[0];
    setShowControls(false);
    sessionRef.current?.startMission(c.id, l.id);
  }, []);

  const handleSelectClass = useCallback((idx: number) => {
    const wrapped = (idx + CLASSES.length) % CLASSES.length;
    setSelectedClassIdx(wrapped);
    sessionRef.current?.playUi('move');
    sessionRef.current?.setSelection(
      CLASSES[wrapped].id,
      LEVELS[uiRef.current.selectedLevelIdx].id
    );
  }, []);

  const handleSelectLevel = useCallback((idx: number) => {
    const wrapped = (idx + LEVELS.length) % LEVELS.length;
    setSelectedLevelIdx(wrapped);
    sessionRef.current?.playUi('move');
    sessionRef.current?.setSelection(
      CLASSES[uiRef.current.selectedClassIdx].id,
      LEVELS[wrapped].id
    );
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const session = createGameSession({
      canvas,
      onHudUpdate: (snapshot: HudState) => setHud(snapshot),
      onControllerStatus: (status: ControllerStatus) => setCtrl(status),
      onReady: () => {
        const map: Record<string, string> = {};
        for (const cls of CLASSES) {
          const url = session.getSpritePreviewDataUrl(cls.id);
          if (url) map[cls.id] = url;
        }
        setPreviews(map);
      },
      onMenuInput: (menu: MenuInput, mode: string) => {
        const st = uiRef.current;

        if (mode === 'title') {
          if (st.showControls) {
            if (menu.back || menu.confirm || menu.alt) {
              setShowControls(false);
              session.playUi('back');
            }
            return;
          }
          if (menu.alt) {
            setShowControls(true);
            session.playUi('move');
            return;
          }
          if (menu.up) {
            setMenuRow((r) => (r + 2) % 3);
            session.playUi('move');
          } else if (menu.down) {
            setMenuRow((r) => (r + 1) % 3);
            session.playUi('move');
          } else if (menu.lb) {
            handleSelectClass(st.selectedClassIdx - 1);
          } else if (menu.rb) {
            handleSelectClass(st.selectedClassIdx + 1);
          } else if (menu.left) {
            if (st.menuRow === 0) handleSelectClass(st.selectedClassIdx - 1);
            else if (st.menuRow === 1) handleSelectLevel(st.selectedLevelIdx - 1);
          } else if (menu.right) {
            if (st.menuRow === 0) handleSelectClass(st.selectedClassIdx + 1);
            else if (st.menuRow === 1) handleSelectLevel(st.selectedLevelIdx + 1);
          } else if (menu.confirm) {
            if (st.menuRow === 2) {
              handleStartMission(st.selectedClassIdx, st.selectedLevelIdx);
            } else {
              setMenuRow(2);
              session.playUi('confirm');
            }
          }
          return;
        }

        if (mode === 'paused') {
          if (menu.up) {
            setPauseIdx((p) => (p + 2) % 3);
            session.playUi('move');
          } else if (menu.down) {
            setPauseIdx((p) => (p + 1) % 3);
            session.playUi('move');
          } else if (menu.confirm) {
            if (st.pauseIdx === 0) session.togglePause();
            else if (st.pauseIdx === 1)
              handleStartMission(st.selectedClassIdx, st.selectedLevelIdx);
            else session.returnToTitle();
          } else if (menu.back) {
            session.togglePause();
          }
          return;
        }

        if (mode === 'victory' || mode === 'gameover') {
          if (menu.confirm) {
            if (mode === 'victory') {
              const nextIdx = (st.selectedLevelIdx + 1) % LEVELS.length;
              setSelectedLevelIdx(nextIdx);
              handleStartMission(st.selectedClassIdx, nextIdx);
            } else {
              handleStartMission(st.selectedClassIdx, st.selectedLevelIdx);
            }
          } else if (menu.back) {
            session.returnToTitle();
          }
        }
      },
    });

    sessionRef.current = session;
    setMuted(session.isMuted());

    return () => {
      session.dispose();
      sessionRef.current = null;
    };
  }, [handleSelectClass, handleSelectLevel, handleStartMission]);

  const activeClass = CLASSES[selectedClassIdx] || CLASSES[0];
  const activeLevel = LEVELS[selectedLevelIdx] || LEVELS[0];

  const handleToggleMute = () => {
    const next = sessionRef.current?.toggleMute();
    if (typeof next === 'boolean') setMuted(next);
  };

  const handleToggleTvSafe = () => {
    setTvSafe((prev) => {
      const next = !prev;
      saveTvSafeArea(next);
      return next;
    });
    sessionRef.current?.playUi('move');
  };

  const handleToggleFullscreen = () => {
    toggleFullscreen(document.documentElement);
    sessionRef.current?.playUi('move');
  };

  const handleTouchMove = useCallback((x: number, y: number) => {
    sessionRef.current?.setTouchMove(x, y);
  }, []);

  const handleTouchAimFire = useCallback(
    (active: boolean, x: number, y: number, firing: boolean) => {
      sessionRef.current?.setTouchAimFire(active, x, y, firing);
    },
    []
  );

  const handleTouchAction = useCallback((action: TouchAction, pressed: boolean) => {
    sessionRef.current?.setTouchAction(action, pressed);
  }, []);

  const handleTouchReset = useCallback(() => {
    sessionRef.current?.resetTouch();
  }, []);

  // Automatisch Touch-Buttons einblenden, sobald Touch benutzt wird (nicht wenn Xbox-Modus gewählt)
  useEffect(() => {
    if (ctrl.mode === 'touch' && ctrl.preference !== 'gamepad') {
      setShowTouch(true);
    }
  }, [ctrl.mode, ctrl.preference]);

  // Live-Gamepad-Diagnose im Steuerungs-Fenster aktualisieren
  useEffect(() => {
    if (!showControls) return;
    const poll = () => {
      const d = sessionRef.current?.getGamepadDiagnostics();
      if (d) setDiag(d);
    };
    poll();
    const id = window.setInterval(poll, 140);
    return () => window.clearInterval(id);
  }, [showControls]);

  const handleSetInputPreference = useCallback((pref: InputPreference) => {
    sessionRef.current?.setInputPreference(pref);
    sessionRef.current?.playUi('confirm');
    if (pref === 'touch') {
      setShowTouch(true);
    } else if (pref === 'gamepad' || pref === 'keyboard') {
      setShowTouch(false);
    }
    canvasRef.current?.focus();
  }, []);

  const handleToggleXboxMode = useCallback(() => {
    const isXboxLocked = ctrl.preference === 'gamepad';
    const nextPref: InputPreference = isXboxLocked ? 'auto' : 'gamepad';
    sessionRef.current?.setInputPreference(nextPref);
    const scanned = sessionRef.current?.scanGamepads();
    sessionRef.current?.playUi('confirm');
    if (nextPref === 'gamepad') {
      setShowTouch(false);
      // Wenn noch kein Controller geweckt wurde, direkt die Steuerungs-Hilfe mit Live-Test öffnen
      if (scanned && !scanned.connected) {
        setShowControls(true);
      }
    }
  }, [ctrl.preference]);

  return (
    <div
      className="relative flex h-[100dvh] w-screen items-center justify-center overflow-hidden bg-[#05080e] tv-safe-frame"
      data-tv-safe={tvSafe ? 'true' : 'false'}
    >
      {/* 16:9 Canvas-Bühne (640x360 intern, nearest-neighbor skaliert) */}
      <div className="relative aspect-video w-full max-w-[calc(100dvh*16/9)] max-h-[calc(100vw*9/16)] overflow-hidden bg-[#070c14] shadow-[0_0_80px_rgba(0,0,0,0.85)]">
        <canvas
          ref={canvasRef}
          width={640}
          height={360}
          tabIndex={-1}
          className="pixelated block h-full w-full cursor-crosshair focus:outline-none"
        />

        {/* ==================== TITLE SCREEN ==================== */}
        {hud.mode === 'title' && (
          <div className="absolute inset-0 flex flex-col justify-between overflow-y-auto bg-gradient-to-r from-[#060a13]/92 via-[#060a13]/72 to-[#060a13]/18 p-4 sm:p-8 lg:p-10">
            {/* Obere Status-Leiste: Controller & TV-Optionen */}
            <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4">
              <div className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm text-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    sessionRef.current?.scanGamepads();
                    setShowControls(true);
                    sessionRef.current?.playUi('move');
                  }}
                  title="Eingabemodus & Controller-Diagnose öffnen"
                  className="inline-flex items-center gap-1.5 sm:gap-2 font-medium whitespace-nowrap hover:text-[#f5b942] transition-colors cursor-pointer"
                >
                  {ctrl.connected || ctrl.mode === 'gamepad' ? (
                    <Gamepad2
                      className={`h-4 w-4 ${
                        ctrl.connected ? 'text-[#4ade80]' : 'text-[#f5b942]'
                      }`}
                    />
                  ) : ctrl.mode === 'touch' || showTouch ? (
                    <Smartphone className="h-4 w-4 text-[#f5b942]" />
                  ) : (
                    <Keyboard className="h-4 w-4 text-slate-400" />
                  )}
                  <span
                    className={
                      ctrl.connected
                        ? 'text-[#bbf7d0]'
                        : ctrl.preference === 'gamepad'
                        ? 'text-[#fde68a]'
                        : 'text-slate-300'
                    }
                  >
                    {ctrl.connected
                      ? `${ctrl.name} aktiv`
                      : ctrl.preference === 'gamepad'
                      ? 'Xbox-Modus (Taste drücken)'
                      : ctrl.mode === 'touch' || showTouch
                      ? 'Touch-Steuerung aktiv'
                      : 'Tastatur & Maus aktiv'}
                  </span>
                </button>
                <span className="text-slate-500 hidden sm:inline" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    setShowControls((s) => !s);
                    sessionRef.current?.playUi('move');
                  }}
                  className="text-slate-300 hover:text-[#f5b942] transition-colors whitespace-nowrap focus-ring cursor-pointer"
                >
                  Steuerung
                </button>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={handleToggleXboxMode}
                  title="Xbox / Gamepad-Steuerung aktivieren"
                  className={`inline-flex items-center gap-1 rounded px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap focus-ring cursor-pointer ${
                    ctrl.preference === 'gamepad' || ctrl.mode === 'gamepad'
                      ? 'bg-[#4ade80]/20 text-[#bbf7d0] ring-1 ring-[#4ade80]/50'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <Gamepad2 className="h-3.5 w-3.5" />
                  <span>Xbox / Pad</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !showTouch;
                    setShowTouch(next);
                    sessionRef.current?.setInputPreference(next ? 'touch' : 'auto');
                    sessionRef.current?.playUi('move');
                  }}
                  title="Touch-Steuerung ein-/ausblenden"
                  className={`inline-flex items-center gap-1 rounded px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap focus-ring cursor-pointer ${
                    showTouch
                      ? 'bg-[#f5b942]/20 text-[#fde68a]'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Touch</span>
                </button>
                <button
                  type="button"
                  onClick={handleToggleTvSafe}
                  title="TV-Sicherheitsrand (Overscan)"
                  className={`inline-flex items-center gap-1 rounded px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap focus-ring cursor-pointer ${
                    tvSafe
                      ? 'bg-[#f5b942]/20 text-[#fde68a]'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <Tv className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">TV-Rand</span>
                </button>
                <button
                  type="button"
                  onClick={handleToggleMute}
                  title={muted ? 'Ton einschalten' : 'Ton stummschalten'}
                  className="inline-flex items-center justify-center rounded bg-white/5 p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors focus-ring cursor-pointer"
                >
                  {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  title={isFullscreen ? 'Vollbild beenden' : 'Vollbild'}
                  className="inline-flex items-center gap-1.5 rounded bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors whitespace-nowrap focus-ring cursor-pointer"
                >
                  {isFullscreen ? (
                    <Minimize2 className="h-3.5 w-3.5" />
                  ) : (
                    <Maximize2 className="h-3.5 w-3.5" />
                  )}
                  Vollbild
                </button>
              </div>
            </div>

            {/* Zentrum: Maßgeschneiderter SVG-Titel + Klassen & Einsatzwahl */}
            <div className="my-auto flex max-w-[600px] flex-col gap-4 sm:gap-5">
              {/* Bespoke Inline SVG Title Lockup */}
              <div className="flex flex-col gap-1">
                <svg
                  viewBox="0 0 460 76"
                  className="w-[300px] sm:w-[400px] lg:w-[440px] h-auto"
                  aria-label="Action Squad 2: Nightfall"
                >
                  <rect x="0" y="6" width="5" height="62" fill="#f5b942" />
                  <text
                    x="18"
                    y="38"
                    fill="#f1f5f9"
                    fontFamily="'Barlow Condensed', sans-serif"
                    fontWeight="700"
                    fontSize="40"
                    letterSpacing="2.5"
                  >
                    ACTION SQUAD 2
                  </text>
                  <text
                    x="19"
                    y="66"
                    fill="#f5b942"
                    fontFamily="'Barlow Condensed', sans-serif"
                    fontWeight="700"
                    fontSize="26"
                    letterSpacing="9"
                  >
                    NIGHTFALL
                  </text>
                </svg>
              </div>

              {/* Klassenwahl */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Einsatzklasse wählen</span>
                  <span>{activeClass.weaponName} · {activeClass.specialName}</span>
                </div>
                <div
                  className={`grid grid-cols-4 gap-2 rounded-md p-1 transition-colors ${
                    menuRow === 0 ? 'bg-white/6 ring-1 ring-[#f5b942]/70' : 'bg-black/25'
                  }`}
                >
                  {CLASSES.map((cls, idx) => {
                    const active = idx === selectedClassIdx;
                    return (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => {
                          setMenuRow(0);
                          handleSelectClass(idx);
                        }}
                        className={`flex flex-col items-center gap-1 rounded px-2 py-2 text-center transition-colors focus-ring cursor-pointer ${
                          active
                            ? 'bg-slate-800/95 text-white ring-1 ring-[#f5b942]'
                            : 'bg-slate-900/55 text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                        }`}
                      >
                        {previews[cls.id] ? (
                          <img
                            src={previews[cls.id]}
                            alt={cls.name}
                            className="pixelated h-9 w-7 object-contain"
                          />
                        ) : (
                          <div
                            className="h-9 w-7 rounded-sm opacity-80"
                            style={{ backgroundColor: cls.accent }}
                          />
                        )}
                        <span className="font-display text-sm font-semibold tracking-wide whitespace-nowrap">
                          {cls.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-slate-300/90 leading-snug">
                  {activeClass.description}
                </p>
              </div>

              {/* Einsatzort / Levelwahl */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Einsatzort</span>
                  <span className="font-mono-tabular">
                    {activeLevel.hostages.length} Geiseln · {activeLevel.enemies.length} Gegner · {activeLevel.difficulty}
                  </span>
                </div>
                <div
                  className={`grid grid-cols-3 gap-2 rounded-md p-1 transition-colors ${
                    menuRow === 1 ? 'bg-white/6 ring-1 ring-[#f5b942]/70' : 'bg-black/25'
                  }`}
                >
                  {LEVELS.map((lvl, idx) => {
                    const active = idx === selectedLevelIdx;
                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        onClick={() => {
                          setMenuRow(1);
                          handleSelectLevel(idx);
                        }}
                        className={`flex flex-col items-start rounded px-3 py-2 text-left transition-colors focus-ring cursor-pointer ${
                          active
                            ? 'bg-slate-800/95 text-white ring-1 ring-[#f5b942]'
                            : 'bg-slate-900/55 text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                        }`}
                      >
                        <span className="font-display text-base font-semibold tracking-wide leading-tight whitespace-nowrap truncate w-full">
                          {lvl.name}
                        </span>
                        <span className="text-[11px] text-slate-400 truncate w-full">
                          {lvl.subtitle}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Start-Aktion */}
              <div className="flex items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => handleStartMission(selectedClassIdx, selectedLevelIdx)}
                  className={`inline-flex items-center gap-2.5 rounded bg-[#f5b942] px-6 py-2.5 font-display text-lg font-bold tracking-wider text-[#0b0f18] hover:bg-[#fbca63] transition-colors whitespace-nowrap focus-ring cursor-pointer ${
                    menuRow === 2 ? 'ring-2 ring-white ring-offset-2 ring-offset-[#060a13]' : ''
                  }`}
                >
                  <Play className="h-4 w-4 fill-current" />
                  Einsatz starten
                </button>
                <span className="text-xs text-slate-400 font-mono-tabular">
                  {hud.bestScore > 0 ? `Bestwert ${hud.bestScore}` : 'Bereit'}
                </span>
              </div>
            </div>

            {/* Untere kompakte Steuerungshinweis-Zeile */}
            <div className="flex items-center justify-between gap-4 text-[11px] sm:text-xs text-slate-400 pt-2">
              <span className="truncate">
                {ctrl.mode === 'gamepad'
                  ? 'Stick/D-Pad Bewegen · Rechter Stick Zielen · RT/RB Schießen · X Tür/Geisel · A Sprung · B Rolle · LB Spezial · Start Pause'
                  : ctrl.mode === 'touch' || showTouch
                  ? 'Links bewegen & klettern · Rechts FEUER drücken/ziehen zum Zielen · TRITT Tür/Geisel · ROLLE Deckung · Q Spezial'
                  : 'WASD Bewegen · Maus Zielen & Schießen · E/F Tür/Geisel · Leertaste Sprung · Shift Rolle · Q Spezial · R Nachladen · Esc Pause'}
              </span>
              <span className="hidden md:inline text-slate-500 whitespace-nowrap">
                {hud.assetMode}
              </span>
            </div>

            {/* Modal für Eingabemodus, Controller-Diagnose & Tastenbelegung */}
            {showControls && (
              <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/85 p-3 sm:p-6">
                <div className="w-full max-w-2xl max-h-full overflow-y-auto rounded-md bg-[#0c121e] p-4 sm:p-6 ring-1 ring-white/15">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="font-display text-2xl font-bold tracking-wide text-white">
                      Steuerung & Eingabemodus
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowControls(false)}
                      className="rounded bg-white/10 px-3 py-1 text-xs font-medium text-white hover:bg-white/20 cursor-pointer"
                    >
                      Schließen
                    </button>
                  </div>

                  {/* 4-Wege Eingabe-Umschalter */}
                  <div className="mb-4 rounded bg-black/35 p-3 ring-1 ring-white/10">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-200">Eingabemodus wählen</span>
                      <button
                        type="button"
                        onClick={() => {
                          sessionRef.current?.scanGamepads();
                          const d = sessionRef.current?.getGamepadDiagnostics();
                          if (d) setDiag(d);
                          sessionRef.current?.playUi('confirm');
                        }}
                        className="rounded bg-[#f5b942]/18 px-2.5 py-1 text-[11px] font-medium text-[#fde68a] hover:bg-[#f5b942]/30 cursor-pointer"
                      >
                        Controller jetzt suchen
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {(
                        [
                          { id: 'auto', label: 'Automatisch' },
                          { id: 'gamepad', label: 'Xbox / Controller' },
                          { id: 'keyboard', label: 'Tastatur & Maus' },
                          { id: 'touch', label: 'Touch (Handy)' },
                        ] as Array<{ id: InputPreference; label: string }>
                      ).map((opt) => {
                        const selected = ctrl.preference === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleSetInputPreference(opt.id)}
                            className={`rounded px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                              selected
                                ? 'bg-[#f5b942] text-[#0b0f18]'
                                : 'bg-white/6 text-slate-300 hover:bg-white/12'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* Live-Diagnose */}
                    <div className="mt-2.5 text-[11px] leading-snug text-slate-300">
                      {diag?.blocked ? (
                        <span className="text-[#fca5a5]">
                          Die Browser-Gamepad-API ist hier blockiert (eingebetteter Frame). Öffne das Spiel direkt in einem eigenen Browser-Tab oder über den GitHub-Pages-Link.
                        </span>
                      ) : diag && diag.count > 0 ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[#bbf7d0]">
                          <span>
                            Erkannt: <strong>{ctrl.name}</strong> ({diag.mapping})
                          </span>
                          <span className="font-mono-tabular text-[10px] text-slate-300">
                            Stick [{diag.axes[0]}, {diag.axes[1]}] · Tasten:{' '}
                            {diag.pressedButtons.length > 0
                              ? diag.pressedButtons.join(', ')
                              : '–'}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[#fde68a]">
                          Noch kein Controller vom Browser erkannt – drücke einmal <strong>A</strong> oder einen <strong>Trigger (RT)</strong> auf dem Xbox-Controller.
                        </span>
                      )}
                      <p className="mt-1.5 text-slate-400">
                        Bewegt der Stick nur den Mauszeiger? Schalte im Browser/TV den Cursor-Modus aus (Xbox Edge: Menü-Taste → „Spielsteuerelemente verwenden“; Google/Android TV-Browser: virtuellen Mauszeiger deaktivieren) und wähle oben „Xbox / Controller“.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 text-xs">
                    <div className="space-y-2">
                      <div className="font-semibold text-[#f5b942] flex items-center gap-1.5">
                        <Gamepad2 className="h-4 w-4" /> Xbox Controller
                      </div>
                      <dl className="space-y-1 text-slate-300">
                        <div className="flex justify-between"><span>Bewegen / Menüs</span><span className="font-mono-tabular text-white">Linker Stick / D-Pad</span></div>
                        <div className="flex justify-between"><span>Zielen</span><span className="font-mono-tabular text-white">Rechter Stick</span></div>
                        <div className="flex justify-between"><span>Schießen</span><span className="font-mono-tabular text-white">RT / RB</span></div>
                        <div className="flex justify-between"><span>Tür eintreten / Retten</span><span className="font-mono-tabular text-white">X</span></div>
                        <div className="flex justify-between"><span>Springen / Bestätigen</span><span className="font-mono-tabular text-white">A</span></div>
                        <div className="flex justify-between"><span>Rolle / Deckung / Zurück</span><span className="font-mono-tabular text-white">B</span></div>
                        <div className="flex justify-between"><span>Nachladen</span><span className="font-mono-tabular text-white">Y</span></div>
                        <div className="flex justify-between"><span>Spezialfähigkeit</span><span className="font-mono-tabular text-white">LB</span></div>
                        <div className="flex justify-between"><span>Pause / Taktik</span><span className="font-mono-tabular text-white">Start</span></div>
                      </dl>
                    </div>
                    <div className="space-y-2">
                      <div className="font-semibold text-[#f5b942] flex items-center gap-1.5">
                        <Keyboard className="h-4 w-4" /> Tastatur & Maus
                      </div>
                      <dl className="space-y-1 text-slate-300">
                        <div className="flex justify-between"><span>Bewegen / Klettern</span><span className="font-mono-tabular text-white">WASD / Pfeile</span></div>
                        <div className="flex justify-between"><span>Zielen & Schießen</span><span className="font-mono-tabular text-white">Maus + Links</span></div>
                        <div className="flex justify-between"><span>Tür eintreten / Retten</span><span className="font-mono-tabular text-white">E / F</span></div>
                        <div className="flex justify-between"><span>Springen</span><span className="font-mono-tabular text-white">Leertaste</span></div>
                        <div className="flex justify-between"><span>Ausweichrolle / Ducken</span><span className="font-mono-tabular text-white">Shift / C</span></div>
                        <div className="flex justify-between"><span>Nachladen</span><span className="font-mono-tabular text-white">R</span></div>
                        <div className="flex justify-between"><span>Spezialfähigkeit</span><span className="font-mono-tabular text-white">Q / Rechtsklick</span></div>
                        <div className="flex justify-between"><span>Pause / Taktik</span><span className="font-mono-tabular text-white">Esc / P</span></div>
                      </dl>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== PLAYING HUD (Low Occlusion, no backdrop-filter) ==================== */}
        {hud.mode === 'playing' && (
          <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-1.5 sm:p-2 lg:absolute lg:p-3.5">
            {/* Obere Perimeter-Leiste */}
            <div className="flex items-start justify-between gap-1.5 lg:gap-4">
              {/* Links: Gesundheit, Panzerung, Schild */}
              <div className="flex flex-col gap-0.5 lg:gap-1 bg-[#060a13]/62 px-2 py-1 lg:px-3 lg:py-1.5 rounded-sm">
                <div className="flex items-center gap-1.5 lg:gap-2 text-[10px] lg:text-xs font-display font-semibold tracking-wider text-slate-200 leading-none">
                  <span className="hidden lg:inline">{hud.className}</span>
                  <span className="hidden lg:inline text-slate-500">·</span>
                  <span className="font-mono-tabular text-[#4ade80]">
                    <span className="hidden sm:inline">HP </span>{hud.hp}/{hud.maxHp}
                  </span>
                  {hud.armor > 0 && (
                    <span className="font-mono-tabular text-[#93c5fd] hidden sm:inline">
                      <span className="hidden lg:inline">RÜST </span>{hud.armor}
                    </span>
                  )}
                </div>
                <div className="h-1 lg:h-1.5 w-16 sm:w-24 lg:w-36 bg-black/70 overflow-hidden">
                  <div
                    className="h-full transition-all duration-100"
                    style={{
                      width: `${Math.max(0, (hud.hp / hud.maxHp) * 100)}%`,
                      backgroundColor: hud.hp > 35 ? '#4ade80' : '#ef4444',
                    }}
                  />
                </div>
                {hud.maxShield > 0 && (
                  <div className="flex items-center gap-1">
                    <Shield className="h-2.5 w-2.5 lg:h-3 lg:w-3 text-[#38bdf8]" />
                    <div className="h-1 lg:h-1.5 w-12 sm:w-20 lg:w-28 bg-black/70 overflow-hidden">
                      <div
                        className="h-full bg-[#38bdf8] transition-all duration-100"
                        style={{ width: `${(hud.shield / hud.maxShield) * 100}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Mitte: Einsatzziel (kompakt auf Handy, ausführlich auf TV) */}
              <div className="flex items-center gap-2 lg:gap-3.5 bg-[#060a13]/62 px-2 py-1 lg:px-3 lg:py-1.5 rounded-sm font-mono-tabular text-[10px] lg:text-xs leading-none">
                <span className="inline-flex items-center gap-1 text-[#4ade80] whitespace-nowrap">
                  <Users className="h-3 w-3 lg:h-3.5 lg:w-3.5" />
                  {hud.hostagesRescued}/{hud.hostagesTotal}
                  <span className="hidden lg:inline"> Geiseln</span>
                </span>
                <span className="text-slate-500">·</span>
                <span className="text-[#fca5a5] whitespace-nowrap">
                  {hud.enemiesRemaining}
                  <span className="hidden lg:inline"> Ziele</span>
                  <span className="lg:hidden"> G</span>
                </span>
                <span className="text-slate-500 hidden md:inline">·</span>
                <span className="text-slate-200 hidden md:inline whitespace-nowrap">
                  {formatTime(hud.missionTime)}
                </span>
              </div>

              {/* Rechts: Score & Pause */}
              <div className="flex items-center gap-1.5 lg:gap-2 bg-[#060a13]/62 px-2 py-1 lg:px-3 lg:py-1.5 rounded-sm leading-none">
                <div className="text-right">
                  <div className="font-mono-tabular text-[10px] lg:text-xs font-bold text-[#f5b942]">
                    {hud.score}
                  </div>
                  {hud.combo >= 2 && (
                    <div className="font-mono-tabular text-[9px] lg:text-[10px] text-[#fef08a] hidden sm:block">
                      x{hud.combo}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => sessionRef.current?.togglePause()}
                  className="pointer-events-auto rounded bg-white/10 p-1 lg:p-1.5 text-slate-200 hover:bg-white/20 cursor-pointer"
                  aria-label="Pause"
                >
                  <Pause className="h-3 w-3 lg:h-3.5 lg:w-3.5" />
                </button>
              </div>
            </div>

            {/* Untere Perimeter-Leiste: Munition & Spezialfähigkeit */}
            <div
              className={`flex items-end gap-2 ${
                showTouch ? 'justify-center pb-0.5' : 'justify-between'
              }`}
            >
              <div className="flex items-center gap-2 bg-[#060a13]/62 px-2 py-1 lg:px-3 lg:py-1.5 rounded-sm font-mono-tabular text-[10px] lg:text-xs text-slate-200 leading-none">
                <span>
                  {ctrl.mode === 'gamepad' ? 'LB' : 'Q'}
                  <span className="hidden lg:inline"> · {hud.specialName}</span>
                </span>
                <span className={hud.specialCooldown > 0 ? 'text-slate-400' : 'text-[#f5b942]'}>
                  {hud.specialCooldown > 0
                    ? `${hud.specialCooldown.toFixed(1)}s`
                    : hud.specialCharges < 50
                    ? `x${hud.specialCharges}`
                    : 'OK'}
                </span>
              </div>

              <div className="flex items-center gap-1.5 lg:gap-2.5 bg-[#060a13]/62 px-2 py-1 lg:px-3 lg:py-1.5 rounded-sm font-mono-tabular leading-none">
                <span className="text-[10px] lg:text-xs text-slate-400 hidden sm:inline">
                  {hud.reloading ? 'Lädt...' : 'Magazin'}
                </span>
                <span className="text-xs lg:text-sm font-bold text-white">
                  {hud.ammo}
                  <span className="text-[10px] lg:text-xs font-normal text-slate-400">/{hud.maxAmmo}</span>
                </span>
              </div>
            </div>
          </div>
        )}

        {/* ==================== PAUSE / TAKTIK-MODUS ==================== */}
        {hud.mode === 'paused' && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#04070d]/72 p-6">
            <div className="w-full max-w-md rounded-md bg-[#0b1220] p-6 ring-1 ring-white/15">
              <div className="mb-1 text-xs text-[#f5b942]">Taktik-Pause</div>
              <h2 className="font-display text-3xl font-bold tracking-wide text-white">
                {hud.levelName}
              </h2>
              <p className="mt-1 mb-5 text-xs font-mono-tabular text-slate-300">
                {hud.hostagesRescued}/{hud.hostagesTotal} Geiseln gerettet · {hud.enemiesRemaining} Gegner aktiv · {formatTime(hud.missionTime)}
              </p>

              <div className="flex flex-col gap-2">
                {[
                  { label: 'Fortsetzen', action: () => sessionRef.current?.togglePause() },
                  {
                    label: 'Einsatz neu starten',
                    action: () => handleStartMission(selectedClassIdx, selectedLevelIdx),
                  },
                  { label: 'Zurück zum Menü', action: () => sessionRef.current?.returnToTitle() },
                ].map((item, idx) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={item.action}
                    className={`w-full rounded px-4 py-2.5 text-left font-display text-lg font-semibold tracking-wide transition-colors cursor-pointer ${
                      pauseIdx === idx
                        ? 'bg-[#f5b942] text-[#0b0f18]'
                        : 'bg-white/6 text-slate-200 hover:bg-white/12'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  className="inline-flex items-center gap-1.5 hover:text-white cursor-pointer"
                >
                  {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                  {muted ? 'Ton aus' : 'Ton an'}
                </button>
                <button
                  type="button"
                  onClick={handleToggleXboxMode}
                  className={`inline-flex items-center gap-1.5 hover:text-white cursor-pointer ${
                    ctrl.preference === 'gamepad' ? 'text-[#bbf7d0]' : ''
                  }`}
                >
                  <Gamepad2 className="h-3.5 w-3.5" />
                  Xbox-Pad {ctrl.preference === 'gamepad' ? 'an' : 'auto'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !showTouch;
                    setShowTouch(next);
                    sessionRef.current?.setInputPreference(next ? 'touch' : 'auto');
                    sessionRef.current?.playUi('move');
                  }}
                  className="inline-flex items-center gap-1.5 hover:text-white cursor-pointer"
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  Touch {showTouch ? 'an' : 'aus'}
                </button>
                <button
                  type="button"
                  onClick={handleToggleTvSafe}
                  className="inline-flex items-center gap-1.5 hover:text-white cursor-pointer"
                >
                  <Tv className="h-3.5 w-3.5" />
                  TV-Rand {tvSafe ? 'an' : 'aus'}
                </button>
                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  className="inline-flex items-center gap-1.5 hover:text-white cursor-pointer"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  Vollbild
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ==================== VICTORY / GAME OVER ==================== */}
        {(hud.mode === 'victory' || hud.mode === 'gameover') && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#04070d]/78 p-6">
            <div className="w-full max-w-md rounded-md bg-[#0b1220] p-7 ring-1 ring-white/15">
              <div
                className={`text-xs font-semibold ${
                  hud.mode === 'victory' ? 'text-[#4ade80]' : 'text-[#f87171]'
                }`}
              >
                {hud.mode === 'victory' ? 'Einsatz erfolgreich' : 'Einsatz fehlgeschlagen'}
              </div>
              <h2 className="mt-1 font-display text-4xl font-bold tracking-wide text-white">
                {hud.levelName}
              </h2>

              <dl className="mt-5 grid grid-cols-2 gap-y-2.5 gap-x-4 border-y border-white/10 py-4 text-xs">
                <div>
                  <dt className="text-slate-400">Punkte</dt>
                  <dd className="font-mono-tabular text-lg font-bold text-[#f5b942]">{hud.score}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Bestwert</dt>
                  <dd className="font-mono-tabular text-lg font-bold text-white">{hud.bestScore}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Geiseln befreit</dt>
                  <dd className="font-mono-tabular text-sm font-semibold text-[#4ade80]">
                    {hud.hostagesRescued}/{hud.hostagesTotal}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Gegner neutralisiert</dt>
                  <dd className="font-mono-tabular text-sm font-semibold text-white">
                    {hud.enemiesDefeated}/{hud.enemiesTotal}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Eingetretene Türen</dt>
                  <dd className="font-mono-tabular text-sm font-semibold text-slate-200">
                    {hud.doorsBreached}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Einsatzzeit</dt>
                  <dd className="font-mono-tabular text-sm font-semibold text-slate-200">
                    {formatTime(hud.missionTime)}
                  </dd>
                </div>
              </dl>

              <div className="mt-5 flex items-center gap-3">
                {hud.mode === 'victory' ? (
                  <button
                    type="button"
                    onClick={() => {
                      const nextIdx = (selectedLevelIdx + 1) % LEVELS.length;
                      setSelectedLevelIdx(nextIdx);
                      handleStartMission(selectedClassIdx, nextIdx);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded bg-[#f5b942] px-4 py-2.5 font-display text-lg font-bold text-[#0b0f18] hover:bg-[#fbca63] cursor-pointer"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    Nächster Einsatz
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleStartMission(selectedClassIdx, selectedLevelIdx)}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded bg-[#f5b942] px-4 py-2.5 font-display text-lg font-bold text-[#0b0f18] hover:bg-[#fbca63] cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Nochmal spielen
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => sessionRef.current?.returnToTitle()}
                  className="rounded bg-white/10 px-4 py-2.5 font-display text-lg font-semibold text-white hover:bg-white/20 cursor-pointer"
                >
                  Menü
                </button>
              </div>
              <p className="mt-3 text-center text-[11px] text-slate-400">
                {ctrl.mode === 'gamepad'
                  ? 'A Weiter / Neustart · B Menü'
                  : 'Enter Weiter / Neustart · Esc Menü'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Multi-Touch-Steuerung für Smartphones & Tablets */}
      {hud.mode === 'playing' && showTouch && (
        <TouchControls
          onMove={handleTouchMove}
          onAimFire={handleTouchAimFire}
          onAction={handleTouchAction}
          onReset={handleTouchReset}
          specialLabel={hud.specialName}
          specialReady={hud.specialCooldown <= 0}
          specialCharges={hud.specialCharges}
          reloading={hud.reloading}
        />
      )}
    </div>
  );
}
