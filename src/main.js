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
  sprites.init('./assets/manifest.json').then(() => {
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

