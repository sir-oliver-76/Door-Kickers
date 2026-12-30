/**
 * Action Squad 2: Nightfall — Input & Xbox-Controller Manager
 * Unterstützt Gamepad API (Standard / Xbox-Mapping) inkl. Deadzones,
 * Menü-Navigation mit Repeat, sowie vollständiges Tastatur-/Maus-Fallback.
 */

const DEADZONE = 0.22;
const AIM_DEADZONE = 0.26;
const MENU_REPEAT_INITIAL = 0.34;
const MENU_REPEAT_RATE = 0.13;

function applyDeadzone(val, dz = DEADZONE) {
  const abs = Math.abs(val);
  if (abs < dz) return 0;
  const norm = (abs - dz) / (1 - dz);
  return Math.sign(val) * Math.min(1, norm);
}

export class InputController {
  constructor(canvas = null) {
    this.canvas = canvas;
    this.keys = new Set();
    this.prevKeys = new Set();

    this.mouseScreen = { x: 0, y: 0, active: false, movedAt: 0 };
    this.mouseButtons = new Set();
    this.prevMouseButtons = new Set();

    this.gamepadIndex = null;
    this.gamepadName = '';
    this.gamepadConnected = false;
    this.gamepadBlocked = false;
    this.gamepadCount = 0;
    this.lastPadActivityAt = 0;
    this.prevPadButtons = [];
    this.inputPreference = this._loadPreference(); // 'auto' | 'gamepad' | 'keyboard' | 'touch'
    this.activeInputMode =
      this.inputPreference === 'auto' ? 'keyboard' : this.inputPreference;
    this.lastTouchAt = 0;
    this.lastPadDebug = '';

    // Touch-Steuerung (Handy / Tablet)
    this.touchInput = {
      moveX: 0,
      moveY: 0,
      aimX: 0,
      aimY: 0,
      aimActive: false,
      fireHeld: false,
      jumpHeld: false,
      crouchHeld: false,
    };
    this.touchQueued = {
      firePressed: false,
      jumpPressed: false,
      interactPressed: false,
      rollPressed: false,
      specialPressed: false,
      reloadPressed: false,
      pausePressed: false,
    };

    // Richtungs-Repeat für komfortable TV-/Menü-Steuerung
    this.menuDirHold = { x: 0, y: 0, timer: 0, firedInitial: false };
    this.lastAimAngle = 0;

    // Event-Listener Referenzen zum sauberen Aufräumen
    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onKeyUp = this._handleKeyUp.bind(this);
    this._onBlur = this._handleBlur.bind(this);
    this._onMouseMove = this._handleMouseMove.bind(this);
    this._onMouseDown = this._handleMouseDown.bind(this);
    this._onMouseUp = this._handleMouseUp.bind(this);
    this._onTouchStart = this._handleTouchStart.bind(this);
    this._onContextMenu = (e) => e.preventDefault();
    this._onGamepadConnected = this._handleGamepadConnected.bind(this);
    this._onGamepadDisconnected = this._handleGamepadDisconnected.bind(this);

    this.listeners = new Set();

    this.state = this._createEmptyState();
    this.menuState = this._createEmptyMenuState();
  }

  _createEmptyState() {
    return {
      moveX: 0,
      moveY: 0,
      aimX: 1,
      aimY: 0,
      aimActive: false, // true bei Maus oder rechtem Analogstick
      pointerWorld: null,
      fireHeld: false,
      firePressed: false,
      jumpPressed: false,
      jumpHeld: false,
      interactPressed: false,
      rollPressed: false,
      crouchHeld: false,
      specialPressed: false,
      reloadPressed: false,
      pausePressed: false,
      tacticalPressed: false,
    };
  }

  _createEmptyMenuState() {
    return {
      left: false,
      right: false,
      up: false,
      down: false,
      confirm: false,
      back: false,
      pause: false,
      alt: false,
      lb: false,
      rb: false,
    };
  }

  attach(canvas = null) {
    if (canvas) this.canvas = canvas;
    window.addEventListener('keydown', this._onKeyDown, { passive: false });
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('touchstart', this._onTouchStart, { passive: true });
    window.addEventListener('contextmenu', this._onContextMenu);
    window.addEventListener('gamepadconnected', this._onGamepadConnected);
    window.addEventListener('gamepaddisconnected', this._onGamepadDisconnected);

    this._scanExistingGamepads();
  }

  detach() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    window.removeEventListener('mousemove', this._onMouseMove);
    window.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
    window.removeEventListener('touchstart', this._onTouchStart);
    window.removeEventListener('contextmenu', this._onContextMenu);
    window.removeEventListener('gamepadconnected', this._onGamepadConnected);
    window.removeEventListener('gamepaddisconnected', this._onGamepadDisconnected);
  }

  setTouchMove(x, y) {
    this.lastTouchAt = performance.now();
    this.touchInput.moveX = Math.max(-1, Math.min(1, x));
    this.touchInput.moveY = Math.max(-1, Math.min(1, y));
    if (this.activeInputMode !== 'touch') {
      this.activeInputMode = 'touch';
      this._emitStatus();
    }
  }

  setTouchAimFire(active, x = 0, y = 0, firing = false) {
    this.lastTouchAt = performance.now();
    const mag = Math.hypot(x, y);
    if (active && mag > 0.22) {
      this.touchInput.aimX = x / mag;
      this.touchInput.aimY = y / mag;
      this.touchInput.aimActive = true;
    } else if (!active) {
      this.touchInput.aimActive = false;
    }
    if (firing && !this.touchInput.fireHeld) {
      this.touchQueued.firePressed = true;
    }
    this.touchInput.fireHeld = Boolean(firing);
    if (this.activeInputMode !== 'touch') {
      this.activeInputMode = 'touch';
      this._emitStatus();
    }
  }

  setTouchAction(action, pressed) {
    this.lastTouchAt = performance.now();
    if (this.activeInputMode !== 'touch') {
      this.activeInputMode = 'touch';
      this._emitStatus();
    }
    if (action === 'jump') {
      if (pressed && !this.touchInput.jumpHeld) this.touchQueued.jumpPressed = true;
      this.touchInput.jumpHeld = Boolean(pressed);
    } else if (action === 'crouch') {
      if (pressed && !this.touchInput.crouchHeld) this.touchQueued.rollPressed = true;
      this.touchInput.crouchHeld = Boolean(pressed);
    } else if (action === 'interact' && pressed) {
      this.touchQueued.interactPressed = true;
    } else if (action === 'special' && pressed) {
      this.touchQueued.specialPressed = true;
    } else if (action === 'reload' && pressed) {
      this.touchQueued.reloadPressed = true;
    } else if (action === 'pause' && pressed) {
      this.touchQueued.pausePressed = true;
    }
  }

  resetTouch() {
    this.touchInput.moveX = 0;
    this.touchInput.moveY = 0;
    this.touchInput.aimX = 0;
    this.touchInput.aimY = 0;
    this.touchInput.aimActive = false;
    this.touchInput.fireHeld = false;
    this.touchInput.jumpHeld = false;
    this.touchInput.crouchHeld = false;
  }

  _loadPreference() {
    try {
      const v = localStorage.getItem('as2_input_pref');
      if (v === 'gamepad' || v === 'keyboard' || v === 'touch' || v === 'auto') {
        return v;
      }
    } catch {
      // ignore
    }
    return 'auto';
  }

  setInputPreference(pref = 'auto') {
    const valid =
      pref === 'gamepad' || pref === 'keyboard' || pref === 'touch' || pref === 'auto'
        ? pref
        : 'auto';
    this.inputPreference = valid;
    try {
      localStorage.setItem('as2_input_pref', valid);
    } catch {
      // ignore
    }

    if (valid === 'gamepad') {
      this.mouseScreen.active = false;
      this.mouseButtons.clear();
      this.activeInputMode = 'gamepad';
      this._scanExistingGamepads();
      this._emitStatus();
    } else if (valid === 'keyboard') {
      this.resetTouch();
      this.activeInputMode = 'keyboard';
      this._emitStatus();
    } else if (valid === 'touch') {
      this.mouseScreen.active = false;
      this.mouseButtons.clear();
      this.activeInputMode = 'touch';
      this._emitStatus();
    } else {
      if (this.gamepadConnected) {
        this.activeInputMode = 'gamepad';
      }
      this._scanExistingGamepads();
      this._emitStatus();
    }
  }

  scanGamepads() {
    this._scanExistingGamepads();
    if (this.gamepadConnected && this.inputPreference !== 'keyboard' && this.inputPreference !== 'touch') {
      this.activeInputMode = 'gamepad';
    }
    this._emitStatus();
    return this.getStatus();
  }

  getGamepadDiagnostics() {
    const pads = this._readGamepadsSafe();
    const connected = pads.filter((p) => p && p.connected);
    const active =
      connected.find((p) => p.index === this.gamepadIndex) || connected[0] || null;
    if (!active) {
      return {
        supported: typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function',
        blocked: this.gamepadBlocked,
        count: 0,
        id: '',
        mapping: '',
        axes: [0, 0, 0, 0],
        pressedButtons: [],
      };
    }
    const pressedButtons = [];
    active.buttons.forEach((b, idx) => {
      if (b && (b.pressed || b.value > 0.25)) pressedButtons.push(idx);
    });
    return {
      supported: true,
      blocked: this.gamepadBlocked,
      count: connected.length,
      id: active.id,
      mapping: active.mapping || 'unknown',
      axes: active.axes.slice(0, 4).map((v) => Math.round(v * 100) / 100),
      pressedButtons,
    };
  }

  setCanvas(canvas) {
    this.canvas = canvas;
  }

  onStatusChange(fn) {
    this.listeners.add(fn);
    fn(this.getStatus());
    return () => this.listeners.delete(fn);
  }

  _emitStatus() {
    const status = this.getStatus();
    for (const fn of this.listeners) fn(status);
  }

  getStatus() {
    return {
      connected: this.gamepadConnected,
      name: this.gamepadName || 'Kein Controller',
      mode: this.activeInputMode,
      preference: this.inputPreference,
      blocked: this.gamepadBlocked,
      padCount: this.gamepadCount,
      debug: this.lastPadDebug,
    };
  }

  _readGamepadsSafe() {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return [];
    try {
      const raw = navigator.getGamepads();
      this.gamepadBlocked = false;
      return raw ? Array.from(raw) : [];
    } catch {
      this.gamepadBlocked = true;
      return [];
    }
  }

  _scanExistingGamepads() {
    const pads = this._readGamepadsSafe();
    const connectedPads = pads.filter((p) => p && p.connected);
    this.gamepadCount = connectedPads.length;

    if (connectedPads.length > 0) {
      const pad =
        connectedPads.find((p) => p.index === this.gamepadIndex) || connectedPads[0];
      this.gamepadIndex = pad.index;
      this.gamepadConnected = true;
      this.gamepadName = this._formatPadName(pad.id);
      if (this.inputPreference === 'auto' || this.inputPreference === 'gamepad') {
        this.activeInputMode = 'gamepad';
      }
      this._emitStatus();
    } else if (this.gamepadConnected) {
      this.gamepadIndex = null;
      this.gamepadConnected = false;
      this.gamepadName = '';
      this._emitStatus();
    }
  }

  _formatPadName(id = '') {
    if (/xbox|xinput|microsoft|045e/i.test(id)) return 'Xbox Controller';
    if (/dualsense|dualshock|playstation|sony|054c/i.test(id)) return 'PlayStation Controller';
    if (/nintendo|pro controller|switch|057e/i.test(id)) return 'Switch Controller';
    return id.split('(')[0].trim().slice(0, 22) || 'Gamepad';
  }

  _handleGamepadConnected(e) {
    this.gamepadIndex = e.gamepad.index;
    this.gamepadConnected = true;
    this.gamepadCount = Math.max(1, this.gamepadCount);
    this.gamepadName = this._formatPadName(e.gamepad.id);
    if (this.inputPreference === 'auto' || this.inputPreference === 'gamepad') {
      this.activeInputMode = 'gamepad';
    }
    this._emitStatus();
  }

  _handleGamepadDisconnected(e) {
    if (this.gamepadIndex === e.gamepad.index) {
      this.gamepadIndex = null;
      this.gamepadConnected = false;
      this.gamepadName = '';
      this.prevPadButtons = [];
      this._scanExistingGamepads();
      if (!this.gamepadConnected && this.inputPreference === 'auto') {
        this.activeInputMode = 'keyboard';
      }
      this._emitStatus();
    }
  }

  _handleKeyDown(e) {
    const code = e.code;
    if (
      [
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'Space',
        'Tab',
      ].includes(code)
    ) {
      e.preventDefault();
    }
    this.keys.add(code);
    if (this.inputPreference === 'auto' && this.activeInputMode !== 'keyboard') {
      // Nur bei echter Tastatureingabe wechseln (nicht wenn ein aktiver Controller gerade gedrückt wurde)
      if (performance.now() - this.lastPadActivityAt > 400) {
        this.activeInputMode = 'keyboard';
        this._emitStatus();
      }
    }
  }

  _handleKeyUp(e) {
    this.keys.delete(e.code);
  }

  _handleBlur() {
    this.keys.clear();
    this.mouseButtons.clear();
    this.mouseScreen.active = false;
    this.resetTouch();
  }

  _handleTouchStart() {
    this.lastTouchAt = performance.now();
    this.mouseScreen.active = false;
    this.mouseButtons.clear();
    if (this.inputPreference === 'auto' || this.inputPreference === 'touch') {
      if (this.activeInputMode !== 'touch') {
        this.activeInputMode = 'touch';
        this._emitStatus();
      }
    }
  }

  _handleMouseMove(e) {
    if (performance.now() - this.lastTouchAt < 700) return;
    // Wenn Xbox-Controller-Modus gewählt ist oder Stick aktiv war, verhindert dies,
    // dass virtuelle Stick-Mauszeiger den Modus zurück auf Maus schalten.
    if (this.inputPreference === 'gamepad' || this.inputPreference === 'touch') return;
    if (
      this.inputPreference === 'auto' &&
      this.gamepadConnected &&
      performance.now() - this.lastPadActivityAt < 2000
    ) {
      return;
    }
    this.mouseScreen.x = e.clientX;
    this.mouseScreen.y = e.clientY;
    this.mouseScreen.active = true;
    this.mouseScreen.movedAt = performance.now();
    if (this.activeInputMode !== 'keyboard') {
      this.activeInputMode = 'keyboard';
      this._emitStatus();
    }
  }

  _handleMouseDown(e) {
    if (performance.now() - this.lastTouchAt < 700) return;
    if (this.inputPreference === 'gamepad' || this.inputPreference === 'touch') return;
    if (
      this.inputPreference === 'auto' &&
      this.gamepadConnected &&
      performance.now() - this.lastPadActivityAt < 1200
    ) {
      return;
    }
    this.mouseButtons.add(e.button);
    this.mouseScreen.x = e.clientX;
    this.mouseScreen.y = e.clientY;
    this.mouseScreen.active = true;
    this.mouseScreen.movedAt = performance.now();
    if (this.activeInputMode !== 'keyboard') {
      this.activeInputMode = 'keyboard';
      this._emitStatus();
    }
  }

  _handleMouseUp(e) {
    this.mouseButtons.delete(e.button);
  }

  _keyJustPressed(codes) {
    for (const c of codes) {
      if (this.keys.has(c) && !this.prevKeys.has(c)) return true;
    }
    return false;
  }

  _keyHeld(codes) {
    for (const c of codes) {
      if (this.keys.has(c)) return true;
    }
    return false;
  }

  _getActiveGamepad() {
    const pads = this._readGamepadsSafe();
    const connectedPads = pads.filter((p) => p && p.connected);
    if (connectedPads.length !== this.gamepadCount) {
      this.gamepadCount = connectedPads.length;
      if (connectedPads.length === 0 && this.gamepadConnected) {
        this.gamepadConnected = false;
        this.gamepadIndex = null;
        this.gamepadName = '';
        this._emitStatus();
      }
    }
    if (this.gamepadIndex !== null) {
      const current = connectedPads.find((p) => p.index === this.gamepadIndex);
      if (current) return current;
    }
    if (connectedPads.length > 0) {
      const first = connectedPads[0];
      this.gamepadIndex = first.index;
      this.gamepadConnected = true;
      this.gamepadName = this._formatPadName(first.id);
      if (this.inputPreference === 'auto' || this.inputPreference === 'gamepad') {
        this.activeInputMode = 'gamepad';
      }
      this._emitStatus();
      return first;
    }
    return null;
  }

  /**
   * Muss einmal pro Frame vor dem Lesen von `state` oder `menuState` aufgerufen werden.
   */
  update(dt, camera = null, playerCenter = null) {
    const pad = this._getActiveGamepad();

    // Tastatur-Achsen
    let kbX = 0;
    let kbY = 0;
    if (this._keyHeld(['KeyA', 'ArrowLeft'])) kbX -= 1;
    if (this._keyHeld(['KeyD', 'ArrowRight'])) kbX += 1;
    if (this._keyHeld(['KeyW', 'ArrowUp'])) kbY -= 1;
    if (this._keyHeld(['KeyS', 'ArrowDown'])) kbY += 1;

    // Gamepad-Werte lesen (Standard Xbox Mapping)
    let padX = 0;
    let padY = 0;
    let padAimX = 0;
    let padAimY = 0;
    let padBtns = [];
    let padFireHeld = false;
    let padFirePressed = false;
    let padSpecialPressed = false;
    let padInteractPressed = false;
    let padJumpPressed = false;
    let padJumpHeld = false;
    let padRollPressed = false;
    let padCrouchHeld = false;
    let padReloadPressed = false;
    let padPausePressed = false;
    let padLB = false;
    let padRB = false;
    let padConfirm = false;
    let padBack = false;
    let padAlt = false;

    if (pad) {
      const btn = (idx) => {
        const b = pad.buttons[idx];
        return Boolean(b && (b.pressed || b.value > 0.45));
      };
      const btnVal = (idx) => {
        const b = pad.buttons[idx];
        return b ? b.value : 0;
      };
      const prev = (idx) => Boolean(this.prevPadButtons[idx]);

      padBtns = pad.buttons.map((b) => Boolean(b && (b.pressed || b.value > 0.45)));

      const lx = applyDeadzone(pad.axes[0] || 0);
      const ly = applyDeadzone(pad.axes[1] || 0);

      // D-Pad Standard (Buttons 12-15) + Fallback für Android/TV-Controller (Axes 6/7)
      let dLeft = btn(14) ? -1 : 0;
      let dRight = btn(15) ? 1 : 0;
      let dUp = btn(12) ? -1 : 0;
      let dDown = btn(13) ? 1 : 0;
      if (dLeft + dRight === 0 && pad.axes.length >= 7) {
        if (pad.axes[6] < -0.5) dLeft = -1;
        else if (pad.axes[6] > 0.5) dRight = 1;
      }
      if (dUp + dDown === 0 && pad.axes.length >= 8) {
        if (pad.axes[7] < -0.5) dUp = -1;
        else if (pad.axes[7] > 0.5) dDown = 1;
      }

      padX = dLeft + dRight !== 0 ? dLeft + dRight : lx;
      padY = dUp + dDown !== 0 ? dUp + dDown : ly;

      const rx = applyDeadzone(pad.axes[2] || 0, AIM_DEADZONE);
      const ry = applyDeadzone(pad.axes[3] || 0, AIM_DEADZONE);
      padAimX = rx;
      padAimY = ry;

      // RT (Button 7 oder Fallback Axis 5) bzw. RB (Button 5) = Schießen
      const rtAxisHeld = pad.mapping !== 'standard' && pad.axes.length >= 6 && pad.axes[5] > 0.25;
      const rtHeld = btnVal(7) > 0.25 || btn(7) || rtAxisHeld;
      const rbHeld = btn(5);
      padFireHeld = rtHeld || rbHeld;
      const prevRt = prev(7);
      const prevRb = prev(5);
      padFirePressed = (rtHeld && !prevRt) || (rbHeld && !prevRb);
      if (rtAxisHeld) padBtns[7] = true;

      padJumpHeld = btn(0); // A
      padJumpPressed = btn(0) && !prev(0);
      padConfirm = padJumpPressed;

      padCrouchHeld = btn(1); // B
      padRollPressed = btn(1) && !prev(1);
      padBack = padRollPressed;

      padInteractPressed = btn(2) && !prev(2); // X
      padReloadPressed = btn(3) && !prev(3); // Y
      padAlt = padReloadPressed;

      padSpecialPressed = btn(4) && !prev(4); // LB
      padLB = padSpecialPressed;
      padRB = btn(5) && !prev(5);

      padPausePressed = (btn(9) && !prev(9)) || (btn(8) && !prev(8)); // Start / Select

      // Automatische Umschaltung auf Gamepad-Anzeige bei Input
      const anyPadInput =
        Math.abs(padX) > 0.25 ||
        Math.abs(padY) > 0.25 ||
        Math.abs(padAimX) > 0.25 ||
        Math.abs(padAimY) > 0.25 ||
        padFireHeld ||
        padBtns.some(Boolean);
      if (anyPadInput) {
        this.lastPadActivityAt = performance.now();
        this.mouseScreen.active = false;
        if (this.inputPreference !== 'keyboard' && this.activeInputMode !== 'gamepad') {
          this.activeInputMode = 'gamepad';
          this._emitStatus();
        }
      }
    }

    // Gameplay-State kombinieren (Tastatur, Gamepad & Touch)
    let moveX = Math.abs(padX) > Math.abs(kbX) ? padX : kbX;
    let moveY = Math.abs(padY) > Math.abs(kbY) ? padY : kbY;
    if (Math.abs(this.touchInput.moveX) > Math.abs(moveX)) {
      moveX = this.touchInput.moveX;
    }
    if (Math.abs(this.touchInput.moveY) > Math.abs(moveY)) {
      moveY = this.touchInput.moveY;
    }

    const mouseFireHeld = this.mouseButtons.has(0);
    const mouseFirePressed = this.mouseButtons.has(0) && !this.prevMouseButtons.has(0);
    const kbFireHeld = this._keyHeld(['KeyJ']);
    const kbFirePressed = this._keyJustPressed(['KeyJ']);
    const touchFireHeld = this.touchInput.fireHeld;
    const touchFirePressed = this.touchQueued.firePressed;

    const aimMag = Math.hypot(padAimX, padAimY);
    let aimX = Math.cos(this.lastAimAngle);
    let aimY = Math.sin(this.lastAimAngle);
    let aimActive = false;
    let pointerWorld = null;

    if (this.touchInput.aimActive) {
      aimX = this.touchInput.aimX;
      aimY = this.touchInput.aimY;
      aimActive = true;
      this.lastAimAngle = Math.atan2(aimY, aimX);
    } else if (aimMag > 0.1) {
      aimX = padAimX / aimMag;
      aimY = padAimY / aimMag;
      aimActive = true;
      this.lastAimAngle = Math.atan2(aimY, aimX);
    } else if (
      this.activeInputMode === 'keyboard' &&
      this.mouseScreen.active &&
      this.canvas &&
      camera &&
      playerCenter
    ) {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const lx = ((this.mouseScreen.x - rect.left) / rect.width) * 640;
        const ly = ((this.mouseScreen.y - rect.top) / rect.height) * 360;
        pointerWorld = { x: lx + camera.x, y: ly + camera.y };
        const dx = pointerWorld.x - playerCenter.x;
        const dy = pointerWorld.y - playerCenter.y;
        const d = Math.hypot(dx, dy);
        if (d > 4) {
          aimX = dx / d;
          aimY = dy / d;
          aimActive = true;
          this.lastAimAngle = Math.atan2(aimY, aimX);
        }
      }
    }

    this.state = {
      moveX,
      moveY,
      aimX,
      aimY,
      aimActive,
      pointerWorld,
      fireHeld: padFireHeld || mouseFireHeld || kbFireHeld || touchFireHeld,
      firePressed: padFirePressed || mouseFirePressed || kbFirePressed || touchFirePressed,
      jumpHeld: padJumpHeld || this._keyHeld(['Space']) || this.touchInput.jumpHeld,
      jumpPressed: padJumpPressed || this._keyJustPressed(['Space']) || this.touchQueued.jumpPressed,
      interactPressed: padInteractPressed || this._keyJustPressed(['KeyE', 'KeyF']) || this.touchQueued.interactPressed,
      rollPressed:
        padRollPressed || this._keyJustPressed(['ShiftLeft', 'ShiftRight']) || this.touchQueued.rollPressed,
      crouchHeld:
        padCrouchHeld || this._keyHeld(['ShiftLeft', 'ShiftRight', 'KeyC', 'ControlLeft']) || this.touchInput.crouchHeld,
      specialPressed:
        padSpecialPressed || this._keyJustPressed(['KeyQ']) || (this.mouseButtons.has(2) && !this.prevMouseButtons.has(2)) || this.touchQueued.specialPressed,
      reloadPressed: padReloadPressed || this._keyJustPressed(['KeyR']) || this.touchQueued.reloadPressed,
      pausePressed:
        padPausePressed || this._keyJustPressed(['Escape', 'KeyP']) || this.touchQueued.pausePressed,
      tacticalPressed: this._keyJustPressed(['Tab']),
    };

    // Einmalige Touch-Impulse zurücksetzen
    this.touchQueued.firePressed = false;
    this.touchQueued.jumpPressed = false;
    this.touchQueued.interactPressed = false;
    this.touchQueued.rollPressed = false;
    this.touchQueued.specialPressed = false;
    this.touchQueued.reloadPressed = false;
    this.touchQueued.pausePressed = false;

    // Menü-Navigation (inkl. Repeat für gehaltenen Stick / D-Pad / Pfeile)
    const dirX = Math.abs(moveX) > 0.55 ? Math.sign(moveX) : 0;
    const dirY = Math.abs(moveY) > 0.55 ? Math.sign(moveY) : 0;
    let navLeft = false;
    let navRight = false;
    let navUp = false;
    let navDown = false;

    if (dirX !== this.menuDirHold.x || dirY !== this.menuDirHold.y) {
      this.menuDirHold.x = dirX;
      this.menuDirHold.y = dirY;
      this.menuDirHold.timer = 0;
      this.menuDirHold.firedInitial = false;
      if (dirX < 0) navLeft = true;
      if (dirX > 0) navRight = true;
      if (dirY < 0) navUp = true;
      if (dirY > 0) navDown = true;
    } else if (dirX !== 0 || dirY !== 0) {
      this.menuDirHold.timer += dt;
      const threshold = this.menuDirHold.firedInitial
        ? MENU_REPEAT_RATE
        : MENU_REPEAT_INITIAL;
      if (this.menuDirHold.timer >= threshold) {
        this.menuDirHold.timer = 0;
        this.menuDirHold.firedInitial = true;
        if (dirX < 0) navLeft = true;
        if (dirX > 0) navRight = true;
        if (dirY < 0) navUp = true;
        if (dirY > 0) navDown = true;
      }
    }

    this.menuState = {
      left: navLeft,
      right: navRight,
      up: navUp,
      down: navDown,
      confirm:
        padConfirm || this._keyJustPressed(['Enter', 'Space']),
      back:
        padBack || this._keyJustPressed(['Escape', 'Backspace']),
      pause: padPausePressed || this._keyJustPressed(['Escape', 'KeyP']),
      alt: padAlt || this._keyJustPressed(['KeyR', 'KeyE']),
      lb: padLB || this._keyJustPressed(['KeyQ', 'BracketLeft']),
      rb: padRB || this._keyJustPressed(['KeyE', 'BracketRight']),
    };

    // Vorherige Zustände sichern
    this.prevKeys = new Set(this.keys);
    this.prevMouseButtons = new Set(this.mouseButtons);
    this.prevPadButtons = padBtns;
  }

  /** Sanfte Controller-Vibration für Schüsse, Tritte und Explosionen */
  rumble(strong = 0.35, weak = 0.2, durationMs = 90) {
    const pad = this._getActiveGamepad();
    if (!pad || !pad.vibrationActuator || !pad.vibrationActuator.playEffect) return;
    try {
      pad.vibrationActuator.playEffect('dual-rumble', {
        startDelay: 0,
        duration: durationMs,
        weakMagnitude: Math.min(1, weak),
        strongMagnitude: Math.min(1, strong),
      });
    } catch {
      // Einige TV-Browser blockieren Vibration ohne Fehlerabbruch
    }
  }
}
