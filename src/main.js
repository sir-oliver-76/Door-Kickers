/**
 * Action Squad 2: Nightfall — Modul-Einstiegspunkt & Controller-Koordination
 * Verbindet InputController, AudioEngine, SpriteLibrary und GameEngine sauber
 * mit der 16:9-TV-Benutzeroberfläche (Fullscreen, TV-Safe-Area, Menüsteuerung).
 */

import { AudioEngine } from './audio.js';
import { InputController } from './controller.js';
import { GameEngine, INTERNAL_H, INTERNAL_W } from './engine.js';
import { CLASSES, LEVELS } from './levels.js';
import { SpriteLibrary } from './sprites.js';

export { CLASSES, INTERNAL_H, INTERNAL_W, LEVELS };

function showFatalError(title, detail) {
  try {
    if (typeof document === 'undefined' || !document.body) return;
    let box = document.getElementById('as2-error-overlay');
    if (!box) {
      box = document.createElement('div');
      box.id = 'as2-error-overlay';
      box.setAttribute(
        'style',
        [
          'position:fixed',
          'inset:16px',
          'z-index:99999',
          'background:#0b1220',
          'color:#f8fafc',
          'border:2px solid #ef4444',
          'border-radius:6px',
          'padding:16px',
          'font-family:ui-monospace,monospace',
          'font-size:13px',
          'line-height:1.45',
          'overflow:auto',
          'white-space:pre-wrap',
          'box-shadow:0 20px 60px rgba(0,0,0,0.75)',
        ].join(';')
      );
      document.body.appendChild(box);
    }
    const heading = document.createElement('div');
    heading.textContent = title;
    heading.setAttribute('style', 'color:#fca5a5;font-weight:700;margin-bottom:8px;');
    const body = document.createElement('div');
    body.textContent = String(detail || 'Unbekannter Fehler');
    box.replaceChildren(heading, body);
  } catch {
    // Fallback nicht möglich
  }
}

if (typeof window !== 'undefined' && !window.__as2ErrorHandlersInstalled) {
  window.__as2ErrorHandlersInstalled = true;
  window.addEventListener('error', (event) => {
    const msg = event?.error?.stack || event?.message || 'Skriptfehler';
    showFatalError('Laufzeitfehler (Action Squad 2: Nightfall)', msg);
  });
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event?.reason;
    const msg = reason?.stack || reason?.message || String(reason || 'Unbehandelte Promise-Ablehnung');
    showFatalError('Lade- / Promise-Fehler (Action Squad 2: Nightfall)', msg);
  });
}

export function createGameSession({
  canvas,
  onHudUpdate,
  onControllerStatus,
  onMenuInput,
  onReady,
}) {
  canvas.width = INTERNAL_W;
  canvas.height = INTERNAL_H;

  const input = new InputController(canvas);
  const audio = new AudioEngine();
  const sprites = new SpriteLibrary();

  const engine = new GameEngine({
    canvas,
    input,
    audio,
    sprites,
    onStateChange: (snapshot) => onHudUpdate?.(snapshot),
    onMenuInput: (menuState, mode) => onMenuInput?.(menuState, mode),
  });

  const unsubscribeStatus = input.onStatusChange((status) => {
    onControllerStatus?.(status);
  });

  input.attach(canvas);

  let disposed = false;
  sprites
    .init('./assets/manifest.json')
    .catch(() => sprites)
    .then(() => {
      if (disposed) return;
      onReady?.({
        usingFallback: sprites.usingFallback,
        loadedCount: sprites.loadedCount,
        sprites,
      });
      engine._emitHud();
    });

  engine.start();

  return {
    engine,
    audio,
    input,
    sprites,
    startMission(classId, levelId) {
      audio.unlock();
      engine.startMission(classId, levelId);
    },
    setSelection(classId, levelId) {
      engine.setSelection(classId, levelId);
    },
    togglePause() {
      engine.togglePause();
    },
    returnToTitle() {
      engine.returnToTitle();
    },
    toggleMute() {
      return audio.toggleMute();
    },
    isMuted() {
      return audio.muted;
    },
    playUi(type) {
      audio.playUi(type);
    },
    setTouchMove(x, y) {
      input.setTouchMove(x, y);
    },
    setTouchAimFire(active, x, y, firing) {
      audio.unlock();
      input.setTouchAimFire(active, x, y, firing);
    },
    setTouchAction(action, pressed) {
      if (pressed) audio.unlock();
      input.setTouchAction(action, pressed);
    },
    resetTouch() {
      input.resetTouch();
    },
    setInputPreference(pref) {
      audio.unlock();
      input.setInputPreference(pref);
    },
    scanGamepads() {
      audio.unlock();
      return input.scanGamepads();
    },
    getGamepadDiagnostics() {
      return input.getGamepadDiagnostics();
    },
    getSpritePreviewDataUrl(classId) {
      try {
        const frame = sprites.getCharacterFrame(classId, 'idle', 0);
        if (!frame) return null;
        if (frame.toDataURL) return frame.toDataURL();
        const tmp = document.createElement('canvas');
        tmp.width = 22;
        tmp.height = 28;
        const c = tmp.getContext('2d');
        c.imageSmoothingEnabled = false;
        c.drawImage(frame, 0, 0, 22, 28);
        return tmp.toDataURL();
      } catch {
        return null;
      }
    },
    dispose() {
      disposed = true;
      engine.stop();
      input.detach();
      unsubscribeStatus();
    },
  };
}

export function toggleFullscreen(element = document.documentElement) {
  try {
    if (!document.fullscreenElement) {
      return element.requestFullscreen?.().catch(() => {});
    }
    return document.exitFullscreen?.().catch(() => {});
  } catch {
    return undefined;
  }
}

export function getSavedTvSafeArea() {
  try {
    return localStorage.getItem('as2_tv_safe') === 'true';
  } catch {
    return false;
  }
}

export function saveTvSafeArea(enabled) {
  try {
    localStorage.setItem('as2_tv_safe', String(Boolean(enabled)));
  } catch {
    // ignore
  }
}

export function detectTouchDevice() {
  try {
    return (
      window.matchMedia?.('(pointer: coarse)')?.matches ||
      'ontouchstart' in window ||
      (navigator.maxTouchPoints || 0) > 0
    );
  } catch {
    return false;
  }
}

