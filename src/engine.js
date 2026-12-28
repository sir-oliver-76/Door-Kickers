/**
 * Action Squad 2: Nightfall — Core Game Engine (640x360 Nearest-Neighbor Canvas)
 * Verwaltet Game-Loop, Physik, Kollision, Tür-Breaching, KI mit Telegraphs,
 * Geiselbefreiung, dynamische Nachtbeleuchtung, Partikel, Kamera & HUD-Snapshots.
 */

import { CLASSES, FLOOR_Y, SLAB_H, cloneLevel, getClassById } from './levels.js';

export const INTERNAL_W = 640;
export const INTERNAL_H = 360;

const GRAVITY = 680;
const JUMP_VEL = -255;
const CLIMB_SPEED = 96;
const MAX_DT = 0.05;

const ENEMY_DEFS = {
  grunt: {
    hp: 46,
    speed: 44,
    detectRange: 235,
    windup: 0.58,
    cooldown: 1.05,
    burstCount: 1,
    burstDelay: 0.14,
    damage: 11,
    spread: 0.06,
    bulletSpeed: 310,
    score: 100,
    label: 'Bandit',
    weapon: 'pistol',
  },
  smg: {
    hp: 62,
    speed: 52,
    detectRange: 255,
    windup: 0.66,
    cooldown: 1.35,
    burstCount: 3,
    burstDelay: 0.11,
    damage: 8,
    spread: 0.1,
    bulletSpeed: 330,
    score: 150,
    label: 'MP-Söldner',
    weapon: 'rifle',
  },
  shotgun: {
    hp: 76,
    speed: 38,
    detectRange: 195,
    windup: 0.78,
    cooldown: 1.55,
    burstCount: 1,
    pellets: 4,
    burstDelay: 0.1,
    damage: 7,
    spread: 0.24,
    bulletSpeed: 290,
    score: 180,
    label: 'Schrot-Wache',
    weapon: 'shotgun',
  },
  shield_enemy: {
    hp: 82,
    speed: 34,
    detectRange: 220,
    windup: 0.7,
    cooldown: 1.35,
    burstCount: 1,
    damage: 10,
    spread: 0.07,
    bulletSpeed: 300,
    score: 220,
    label: 'Schild-Brute',
    weapon: 'pistol',
    hasShield: true,
  },
  executioner: {
    hp: 68,
    speed: 48,
    detectRange: 250,
    windup: 0.92,
    cooldown: 1.15,
    burstCount: 2,
    burstDelay: 0.16,
    damage: 12,
    spread: 0.05,
    bulletSpeed: 340,
    score: 250,
    label: 'Wächter',
    weapon: 'rifle',
  },
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function segmentIntersectsRect(x1, y1, x2, y2, r) {
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const checks = [
    [-dx, x1 - r.x],
    [dx, r.x + r.w - x1],
    [-dy, y1 - r.y],
    [dy, r.y + r.h - y1],
  ];
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-6) {
      if (q < 0) return false;
    } else {
      const t = q / p;
      if (p < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return true;
}

export class GameEngine {
  constructor({ canvas, input, audio, sprites, onStateChange, onMenuInput }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.ctx.imageSmoothingEnabled = false;
    this.input = input;
    this.audio = audio;
    this.sprites = sprites;
    this.onStateChange = onStateChange || (() => {});
    this.onMenuInput = onMenuInput || (() => {});

    this.mode = 'title'; // 'title' | 'playing' | 'paused' | 'victory' | 'gameover'
    this.selectedClassId = CLASSES[0].id;
    this.selectedLevelId = 'bank';

    this.level = null;
    this.player = null;
    this.enemies = [];
    this.hostages = [];
    this.bullets = [];
    this.grenades = [];
    this.particles = [];
    this.casings = [];
    this.floatingTexts = [];
    this.afterimages = [];
    this.decals = [];

    this.camera = { x: 0, y: 50 };
    this.shake = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.hitstop = 0;
    this.flashOverlay = 0;
    this.damageFlash = 0;
    this.time = 0;
    this.missionTime = 0;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.enemiesDefeated = 0;
    this.enemiesTotal = 0;
    this.hostagesRescued = 0;
    this.hostagesTotal = 0;
    this.doorsBreached = 0;
    this.bestScores = this._loadBestScores();

    this.rain = Array.from({ length: 78 }, () => ({
      x: Math.random() * 760,
      y: Math.random() * 420,
      speed: 250 + Math.random() * 90,
      len: 7 + Math.random() * 6,
    }));

    this.skyline = Array.from({ length: 24 }, (_, i) => ({
      x: i * 56 - 20,
      w: 34 + ((i * 23) % 34),
      h: 95 + ((i * 47) % 135),
      winSeed: (i * 19 + 7) % 11,
    }));

    this.lastFrameTime = 0;
    this.rafId = null;
    this.hudEmitTimer = 0;

    // Initiales Preview-Level für lebendigen Startbildschirm
    this.loadLevelPreview(this.selectedLevelId);
  }

  _loadBestScores() {
    try {
      const raw = localStorage.getItem('as2_best_scores');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  _saveBestScore(levelId, score) {
    if (!this.bestScores[levelId] || score > this.bestScores[levelId]) {
      this.bestScores[levelId] = score;
      try {
        localStorage.setItem('as2_best_scores', JSON.stringify(this.bestScores));
      } catch {
        // ignore
      }
    }
  }

  start() {
    if (this.rafId) return;
    this.lastFrameTime = performance.now();
    const tick = (now) => {
      const rawDt = (now - this.lastFrameTime) / 1000;
      this.lastFrameTime = now;
      const dt = Math.min(Math.max(rawDt, 0), MAX_DT);

      this._update(dt);
      this._render();

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  setSelection(classId, levelId) {
    const levelChanged = levelId && levelId !== this.selectedLevelId;
    if (classId) this.selectedClassId = classId;
    if (levelId) this.selectedLevelId = levelId;
    if (levelChanged && this.mode === 'title') {
      this.loadLevelPreview(this.selectedLevelId);
    }
    this._emitHud();
  }

  loadLevelPreview(levelId) {
    this.level = cloneLevel(levelId);
    this.enemies = this.level.enemies.map((e) => this._createEnemy(e));
    this.hostages = this.level.hostages.map((h) => ({
      ...h,
      freed: false,
      escaped: false,
      vx: 0,
      anim: Math.random() * 4,
      facing: -1,
    }));
    this.bullets = [];
    this.grenades = [];
    this.particles = [];
    this.casings = [];
    this.floatingTexts = [];
    this.afterimages = [];
    this.decals = [];
    this.camera.x = 0;
    this.camera.y = this.level.worldHeight - INTERNAL_H;
  }

  startMission(classId = this.selectedClassId, levelId = this.selectedLevelId) {
    this.audio.unlock();
    this.selectedClassId = classId;
    this.selectedLevelId = levelId;

    const cls = getClassById(classId);
    this.level = cloneLevel(levelId);
    this.mode = 'playing';
    this.missionTime = 0;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.hitstop = 0;
    this.shake = 0;
    this.flashOverlay = 0;
    this.damageFlash = 0;
    this.doorsBreached = 0;

    this.player = {
      classId: cls.id,
      cls,
      x: this.level.spawn.x,
      y: this.level.spawn.y,
      w: 12,
      h: 24,
      vx: 0,
      vy: 0,
      facing: 1,
      aimAngle: 0,
      onGround: true,
      coyoteTimer: 0,
      jumpBuffer: 0,
      climbing: false,
      crouching: false,
      hp: cls.stats.hp,
      maxHp: cls.stats.hp,
      armor: cls.stats.armor,
      maxArmor: cls.stats.armor,
      shield: cls.stats.shield,
      maxShield: cls.stats.shield,
      ammo: cls.stats.magSize,
      maxAmmo: cls.stats.magSize,
      reloading: false,
      reloadTimer: 0,
      fireCooldown: 0,
      kickTimer: 0,
      kickCooldown: 0,
      rollTimer: 0,
      rollCooldown: 0,
      rollDir: 1,
      specialCooldown: 0,
      specialCharges: cls.stats.specialCharges,
      invulnTimer: 0,
      hitFlash: 0,
      muzzleFlash: 0,
      animTime: 0,
      recoilKick: 0,
    };

    this.enemies = this.level.enemies.map((e) => this._createEnemy(e));
    this.enemiesTotal = this.enemies.length;
    this.enemiesDefeated = 0;

    this.hostages = this.level.hostages.map((h) => ({
      ...h,
      freed: false,
      escaped: false,
      vx: 0,
      anim: Math.random() * 4,
      facing: -1,
    }));
    this.hostagesTotal = this.hostages.length;
    this.hostagesRescued = 0;

    this.bullets = [];
    this.grenades = [];
    this.particles = [];
    this.casings = [];
    this.floatingTexts = [];
    this.afterimages = [];
    this.decals = [];

    this.camera.x = 0;
    this.camera.y = clamp(
      this.player.y - INTERNAL_H * 0.68,
      0,
      this.level.worldHeight - INTERNAL_H
    );

    this.audio.playUi('confirm');
    this._emitHud();
  }

  _createEnemy(src) {
    const def = ENEMY_DEFS[src.type] || ENEMY_DEFS.grunt;
    return {
      id: src.id,
      type: src.type,
      def,
      room: src.room,
      x: src.x,
      y: src.y,
      w: 12,
      h: 24,
      vx: 0,
      vy: 0,
      facing: src.facing || -1,
      patrol: src.patrol || [src.x - 40, src.x + 40],
      hp: def.hp,
      maxHp: def.hp,
      state: 'patrol', // 'patrol' | 'alert' | 'windup' | 'burst' | 'stunned' | 'dead'
      alertTimer: 0,
      windupTimer: 0,
      cooldownTimer: 0.35 + Math.random() * 0.4,
      burstLeft: 0,
      burstTimer: 0,
      stunTimer: 0,
      hitFlash: 0,
      muzzleFlash: 0,
      aimAngle: src.facing < 0 ? Math.PI : 0,
      animTime: Math.random() * 4,
      targetHostage: src.targetHostage || null,
      waitTimer: Math.random() * 1.2,
    };
  }

  togglePause() {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this.audio.playUi('move');
      this._emitHud();
    } else if (this.mode === 'paused') {
      this.mode = 'playing';
      this.audio.playUi('confirm');
      this._emitHud();
    }
  }

  returnToTitle() {
    this.mode = 'title';
    this.audio.playUi('back');
    this.loadLevelPreview(this.selectedLevelId);
    this._emitHud();
  }

  _update(dt) {
    this.time += dt;

    // Input lesen (mit Kamera- und Spieler-Mittelpunkt für Mauszielen)
    const pCenter = this.player
      ? { x: this.player.x, y: this.player.y - 14 }
      : null;
    this.input.update(dt, this.camera, pCenter);

    // Regen läuft immer atmosphärisch weiter (außer pausiert)
    if (this.mode !== 'paused') {
      for (const r of this.rain) {
        r.x -= r.speed * 0.2 * dt;
        r.y += r.speed * dt;
        if (r.y > INTERNAL_H + 20) {
          r.y = -20;
          r.x = Math.random() * (INTERNAL_W + 160);
        }
        if (r.x < -30) r.x += INTERNAL_W + 160;
      }
    }

    if (this.mode === 'title') {
      // Menü-Navigation per Xbox-Controller/Tastatur weiterreichen
      this.onMenuInput(this.input.menuState, 'title');
      // Sanfter Live-Kameraschwenk über das nächtliche Einsatzgebäude
      const maxX = Math.max(0, this.level.worldWidth - INTERNAL_W);
      const pan = (Math.sin(this.time * 0.14 - 0.9) * 0.5 + 0.5) * Math.min(maxX, 260);
      this.camera.x = pan;
      this.camera.y = clamp(
        FLOOR_Y.F0 - INTERNAL_H * 0.78 + Math.sin(this.time * 0.2) * 14,
        0,
        this.level.worldHeight - INTERNAL_H
      );
      return;
    }

    if (this.mode === 'paused') {
      this.onMenuInput(this.input.menuState, 'paused');
      if (this.input.state.pausePressed) {
        this.togglePause();
      }
      return;
    }

    if (this.mode === 'victory' || this.mode === 'gameover') {
      this.onMenuInput(this.input.menuState, this.mode);
      this._updateParticles(dt);
      this._updateShake(dt);
      return;
    }

    // Aktives Gameplay
    if (this.input.state.pausePressed) {
      this.togglePause();
      return;
    }

    if (this.hitstop > 0) {
      this.hitstop -= dt;
      this._updateShake(dt);
      return;
    }

    this.missionTime += dt;
    if (this.flashOverlay > 0) this.flashOverlay = Math.max(0, this.flashOverlay - dt * 1.45);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.8);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    this._updatePlayer(dt);
    this._updateEnemies(dt);
    this._updateHostages(dt);
    this._updateBullets(dt);
    this._updateGrenades(dt);
    this._updateParticles(dt);
    this._updateCamera(dt);
    this._updateShake(dt);
    this._checkMissionOutcome();

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.08) {
      this.hudEmitTimer = 0;
      this._emitHud();
    }
  }

  _updatePlayer(dt) {
    const p = this.player;
    const inp = this.input.state;
    const stats = p.cls.stats;

    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    p.kickCooldown = Math.max(0, p.kickCooldown - dt);
    p.kickTimer = Math.max(0, p.kickTimer - dt);
    p.rollCooldown = Math.max(0, p.rollCooldown - dt);
    p.specialCooldown = Math.max(0, p.specialCooldown - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.muzzleFlash = Math.max(0, p.muzzleFlash - dt);
    p.recoilKick = Math.max(0, p.recoilKick - dt * 14);

    // Schildenergie regeneriert sich langsam in Deckung
    if (p.maxShield > 0 && p.shield < p.maxShield) {
      p.shield = Math.min(p.maxShield, p.shield + dt * 6);
    }

    // Nachladen
    if (inp.reloadPressed && !p.reloading && p.ammo < p.maxAmmo) {
      this._startReload();
    }
    if (p.reloading) {
      p.reloadTimer -= dt;
      if (p.reloadTimer <= 0) {
        p.reloading = false;
        p.ammo = p.maxAmmo;
        this._addFloatingText(p.x, p.y - 30, 'BEREIT', '#a5f3fc');
      }
    }

    // Ausweichrolle / Schattenrolle
    if (p.rollTimer > 0) {
      p.rollTimer -= dt;
      const rollSpeed = p.classId === 'recon' ? 275 : 225;
      p.vx = p.rollDir * rollSpeed;
      p.facing = p.rollDir;
      p.crouching = true;
      p.h = 16;
      if (Math.random() < 0.65) {
        this.afterimages.push({
          x: p.x,
          y: p.y,
          facing: p.facing,
          life: 0.14,
          color: p.cls.accent,
        });
      }
      this._moveAndCollideHorizontal(p, p.vx * dt, true);
      p.vy += GRAVITY * dt;
      this._moveAndCollideVertical(p, p.vy * dt);
      return;
    }

    // Rolle auslösen
    if (inp.rollPressed && p.rollCooldown <= 0 && !p.climbing && Math.abs(inp.moveX) > 0.25) {
      p.rollDir = Math.sign(inp.moveX);
      p.rollTimer = p.classId === 'recon' ? 0.26 : 0.24;
      p.rollCooldown = p.classId === 'recon' ? 0.85 : 1.15;
      p.invulnTimer = p.rollTimer + 0.05;
      this.audio.playDash();
      this._spawnDust(p.x, p.y, 5);
      return;
    }

    // Spezialfähigkeit (LB / Q / Rechtsklick)
    if (inp.specialPressed && p.specialCooldown <= 0) {
      this._triggerSpecial();
    }

    // Interaktion: Tür eintreten / Geisel befreien (X / E / F)
    if (inp.interactPressed && p.kickCooldown <= 0) {
      if (!this._tryRescueHostage()) {
        this._performKick(false);
      }
    }

    // Leitern prüfen
    const nearLadder = this.level.ladders.find(
      (l) =>
        Math.abs(p.x - l.x) < 15 &&
        p.y >= l.yTop - 6 &&
        p.y <= l.yBottom + 6
    );

    if (nearLadder && Math.abs(inp.moveY) > 0.45) {
      // Nur einrasten, wenn Bewegung in gültige Leiterrichtung geht
      const canUp = inp.moveY < 0 && p.y > nearLadder.yTop + 2;
      const canDown = inp.moveY > 0 && p.y < nearLadder.yBottom - 2;
      if (canUp || canDown) {
        p.climbing = true;
        p.vx = 0;
        p.x += (nearLadder.x - p.x) * Math.min(1, dt * 16);
      }
    }

    if (p.climbing) {
      if (!nearLadder) {
        p.climbing = false;
      } else {
        p.vy = inp.moveY * CLIMB_SPEED;
        p.y += p.vy * dt;
        p.animTime += Math.abs(inp.moveY) * dt * 6;
        if (Math.abs(inp.moveX) > 0.65 && inp.jumpPressed) {
          p.climbing = false;
          p.vy = JUMP_VEL * 0.72;
          p.vx = Math.sign(inp.moveX) * stats.speed;
        } else if (p.y <= nearLadder.yTop) {
          p.y = nearLadder.yTop;
          p.climbing = false;
          p.onGround = true;
          p.vy = 0;
        } else if (p.y >= nearLadder.yBottom) {
          p.y = nearLadder.yBottom;
          p.climbing = false;
          p.onGround = true;
          p.vy = 0;
        }
        this._updatePlayerAim();
        if (inp.fireHeld || inp.firePressed) this._tryFirePlayer();
        return;
      }
    }

    // Ducken / Deckung
    p.crouching = Boolean(inp.crouchHeld && p.onGround && Math.abs(inp.moveX) < 0.25);
    p.h = p.crouching ? 16 : 24;

    // Horizontale Bewegung
    const speedFactor = p.crouching ? 0.55 : 1;
    const targetVx = inp.moveX * stats.speed * speedFactor;
    const accel = p.onGround ? 14 : 8;
    p.vx += (targetVx - p.vx) * Math.min(1, dt * accel);
    if (Math.abs(p.vx) < 2 && Math.abs(inp.moveX) < 0.1) p.vx = 0;

    if (Math.abs(inp.moveX) > 0.15 && !inp.aimActive) {
      p.facing = Math.sign(inp.moveX);
    }

    this._moveAndCollideHorizontal(p, p.vx * dt, true);

    // Sprung mit Coyote-Time & Input-Buffering
    if (p.onGround) {
      p.coyoteTimer = 0.11;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }
    if (inp.jumpPressed) {
      p.jumpBuffer = 0.12;
    } else {
      p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
    }
    if (p.jumpBuffer > 0 && p.coyoteTimer > 0) {
      p.vy = JUMP_VEL;
      p.onGround = false;
      p.coyoteTimer = 0;
      p.jumpBuffer = 0;
      this._spawnDust(p.x, p.y, 4);
    }

    // Schwerkraft
    p.vy = Math.min(460, p.vy + GRAVITY * dt);
    const wasAirborne = !p.onGround;
    this._moveAndCollideVertical(p, p.vy * dt);
    if (wasAirborne && p.onGround) {
      this._spawnDust(p.x, p.y, 5);
    }

    if (Math.abs(p.vx) > 8 && p.onGround) {
      p.animTime += dt * (Math.abs(p.vx) / 14);
    } else {
      p.animTime = 0;
    }

    // Raum betreten -> Licht aufdecken
    this._revealRoomAt(p.x, p.y - 12);

    // Zielen & Schießen
    this._updatePlayerAim();
    if (
      (stats.weaponType === 'pistol' || stats.weaponType === 'shotgun'
        ? inp.firePressed || inp.fireHeld
        : inp.fireHeld) &&
      !p.reloading
    ) {
      this._tryFirePlayer();
    }
  }

  _updatePlayerAim() {
    const p = this.player;
    const inp = this.input.state;
    if (inp.aimActive) {
      p.aimAngle = Math.atan2(inp.aimY, inp.aimX);
      p.facing = inp.aimX >= 0 ? 1 : -1;
    } else {
      // Natürliches Tasten-/D-Pad-Zielen auch ohne Maus
      const dy = Math.abs(inp.moveY) > 0.35 && Math.abs(inp.moveX) < 0.35 ? Math.sign(inp.moveY) * 0.45 : 0;
      p.aimAngle = Math.atan2(dy, p.facing);
    }
  }

  _startReload() {
    const p = this.player;
    p.reloading = true;
    p.reloadTimer = p.cls.stats.reloadTime;
    this.audio.playReload();
  }

  _tryFirePlayer() {
    const p = this.player;
    const stats = p.cls.stats;
    if (p.fireCooldown > 0 || p.reloading) return;
    if (p.ammo <= 0) {
      this._startReload();
      return;
    }

    p.ammo -= 1;
    p.fireCooldown = stats.fireRate;
    p.muzzleFlash = 0.06;
    p.recoilKick = stats.recoil;

    const muzzleX = p.x + Math.cos(p.aimAngle) * 14;
    const muzzleY = p.y - (p.crouching ? 10 : 14) + Math.sin(p.aimAngle) * 14;

    for (let i = 0; i < stats.pellets; i++) {
      const spread = (Math.random() - 0.5) * stats.spread;
      const angle = p.aimAngle + spread;
      this.bullets.push({
        fromPlayer: true,
        x: muzzleX,
        y: muzzleY,
        prevX: p.x,
        prevY: p.y - (p.crouching ? 10 : 14),
        vx: Math.cos(angle) * stats.bulletSpeed,
        vy: Math.sin(angle) * stats.bulletSpeed,
        damage: stats.damage,
        knockback: stats.knockback,
        life: 1.2,
        heavy: stats.weaponType === 'shotgun',
        color: stats.silenced ? '#a7f3d0' : '#ffd88a',
      });
    }

    // Patronenhülse auswerfen
    this.casings.push({
      x: p.x + Math.cos(p.aimAngle) * 4,
      y: p.y - 14,
      vx: -p.facing * (28 + Math.random() * 28),
      vy: -55 - Math.random() * 35,
      rot: Math.random() * 6,
      vrot: (Math.random() - 0.5) * 14,
      life: 6,
      color: stats.weaponType === 'shotgun' ? '#c93838' : '#eab308',
    });

    this.audio.playShot(stats.weaponType);
    this._addShake(stats.weaponType === 'shotgun' ? 3.2 : stats.silenced ? 0.45 : 1.15);
    this.input.rumble(
      stats.weaponType === 'shotgun' ? 0.45 : 0.14,
      stats.weaponType === 'shotgun' ? 0.25 : 0.1,
      stats.weaponType === 'shotgun' ? 95 : 40
    );

    // Schalldämpfer alarmiert Nachbarräume NICHT!
    if (!stats.silenced) {
      this._alertEnemiesBySound(p.x, p.y, stats.weaponType === 'shotgun' ? 270 : 185);
    }

    if (p.ammo === 0) {
      this._startReload();
    }
  }

  _triggerSpecial() {
    const p = this.player;
    const stats = p.cls.stats;

    if (p.classId === 'assaulter') {
      if (p.specialCharges <= 0) {
        this.audio.playUi('error');
        this._addFloatingText(p.x, p.y - 32, 'LEER', '#f87171');
        return;
      }
      p.specialCharges -= 1;
      p.specialCooldown = stats.specialCooldown;
      const vx = Math.cos(p.aimAngle) * 230 + p.vx * 0.25;
      const vy = Math.sin(p.aimAngle) * 165 - 115;
      this.grenades.push({
        x: p.x + p.facing * 8,
        y: p.y - 16,
        vx,
        vy,
        fuse: 0.72,
      });
      this.audio.playDash();
      this._addFloatingText(p.x, p.y - 32, 'BLENDER!', '#fef08a');
    } else if (p.classId === 'breacher') {
      p.specialCooldown = stats.specialCooldown;
      p.vx = p.facing * 185;
      this._performKick(true);
      this._addFloatingText(p.x, p.y - 32, 'RAMMBOCK!', '#fdba74');
    } else if (p.classId === 'shield') {
      p.specialCooldown = stats.specialCooldown;
      p.shield = Math.min(p.maxShield, p.shield + 35);
      p.vx = p.facing * 150;
      this.audio.playDoorKick(true);
      this._addShake(3.0);
      this._addFloatingText(p.x, p.y - 32, 'SCHILDSTOSS', '#7dd3fc');
      // Gegner direkt vor dem Schild betäuben
      for (const e of this.enemies) {
        if (e.state === 'dead') continue;
        const dx = e.x - p.x;
        const dy = Math.abs(e.y - p.y);
        if (Math.sign(dx) === p.facing && Math.abs(dx) < 52 && dy < 24) {
          this._stunEnemy(e, 2.4, 16);
          e.vx = p.facing * 155;
        }
      }
    } else if (p.classId === 'recon') {
      p.specialCooldown = stats.specialCooldown;
      p.rollDir = Math.abs(this.input.state.moveX) > 0.2 ? Math.sign(this.input.state.moveX) : p.facing;
      p.rollTimer = 0.28;
      p.invulnTimer = 0.36;
      p.ammo = Math.min(p.maxAmmo, p.ammo + 8);
      p.reloading = false;
      this.audio.playDash();
      this._addFloatingText(p.x, p.y - 32, 'SCHATTEN', '#6ee7b7');
    }
  }

  _performKick(isRam = false) {
    const p = this.player;
    p.kickTimer = 0.22;
    p.kickCooldown = isRam ? 0.35 : 0.4;
    const power = isRam ? 3 : p.cls.stats.kickPower;
    const reachX = p.x + p.facing * 20;
    const kickBox = {
      x: Math.min(p.x, reachX) - 6,
      y: p.y - 26,
      w: 36,
      h: 26,
    };

    let hitSomething = false;

    // 1. Türen prüfen
    for (const d of this.level.doors) {
      if (d.state === 'open' || d.state === 'broken') continue;
      if (rectsOverlap(kickBox, d)) {
        hitSomething = true;
        this._damageDoor(d, power, p.facing, true);
      }
    }

    // 2. Glasfenster prüfen
    for (const w of this.level.windows) {
      if (w.broken) continue;
      if (rectsOverlap(kickBox, w)) {
        hitSomething = true;
        this._breakWindow(w, p.facing);
      }
    }

    // 3. Nahkampf-Tritt auf Gegner
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const eBox = { x: e.x - e.w / 2, y: e.y - e.h, w: e.w, h: e.h };
      if (rectsOverlap(kickBox, eBox)) {
        hitSomething = true;
        this._stunEnemy(e, isRam ? 2.5 : 1.7, isRam ? 28 : 16);
        e.vx = p.facing * (isRam ? 175 : 115);
      }
    }

    if (!hitSomething) {
      this._spawnDust(p.x + p.facing * 14, p.y - 6, 3);
      this.audio.playDash();
    }
  }

  _damageDoor(door, power, dir, byKick = false) {
    if (door.state === 'broken' || door.state === 'open') return;
    door.hp -= power;

    if (door.hp <= 0) {
      door.state = 'broken';
      this.doorsBreached += 1;
      this.score += 35;
      this.audio.playDoorKick(true);
      this._addShake(byKick ? 4.2 : 2.5);
      this.hitstop = 0.045;
      this.input.rumble(0.55, 0.3, 120);

      // Holzsplitter-Fontäne
      for (let i = 0; i < 16; i++) {
        this.particles.push({
          x: door.x + door.w / 2,
          y: door.y + Math.random() * door.h,
          vx: dir * (75 + Math.random() * 140),
          vy: -80 + Math.random() * 120,
          size: Math.random() < 0.5 ? 2 : 3,
          color: door.type === 'reinforced' ? '#64748b' : '#8b5e3c',
          life: 0.45 + Math.random() * 0.45,
          gravity: 340,
        });
      }

      // Räume aufdecken
      if (door.connects) {
        for (const rid of door.connects) {
          this._revealRoomById(rid);
        }
      }

      // Gegner direkt hinter der Tür umhauen & betäuben!
      for (const e of this.enemies) {
        if (e.state === 'dead') continue;
        const dx = e.x - door.x;
        const dy = Math.abs(e.y - (door.y + door.h));
        if (Math.abs(dx) < 58 && dy < 18) {
          this._stunEnemy(e, 2.2, 22);
          e.vx = dir * 135;
          this._addFloatingText(e.x, e.y - 30, 'BETÄUBT!', '#fde047');
        }
      }

      this._alertEnemiesBySound(door.x, door.y + door.h / 2, 165);
    } else {
      // Tür wackelt / Schloss widersteht erstem Tritt
      this.audio.playLockedDoor();
      this._addShake(1.8);
      this._spawnDust(door.x + door.w / 2, door.y + door.h / 2, 6);
      this._addFloatingText(
        door.x,
        door.y - 6,
        door.type === 'locked' ? 'NOCHMAL!' : 'STABIL!',
        '#fbbf24'
      );
    }
  }

  _breakWindow(win, dir) {
    if (win.broken) return;
    win.broken = true;
    this.audio.playGlassBreak();
    this._addShake(2.2);
    for (let i = 0; i < 14; i++) {
      this.particles.push({
        x: win.x + win.w / 2,
        y: win.y + Math.random() * win.h,
        vx: dir * (55 + Math.random() * 120) + (Math.random() - 0.5) * 40,
        vy: -50 + Math.random() * 90,
        size: Math.random() < 0.6 ? 2 : 3,
        color: Math.random() < 0.5 ? '#bae6fd' : '#e0f2fe',
        life: 0.5 + Math.random() * 0.45,
        gravity: 360,
      });
    }
    if (win.connects) {
      for (const rid of win.connects) this._revealRoomById(rid);
    }
  }

  _tryRescueHostage() {
    const p = this.player;
    for (const h of this.hostages) {
      if (h.freed) continue;
      if (Math.hypot(p.x - h.x, p.y - h.y) < 38) {
        h.freed = true;
        h.facing = -1;
        this.hostagesRescued += 1;
        this.score += 250;
        p.hp = Math.min(p.maxHp, p.hp + 15);
        this.audio.playHostageRescue();
        this._addFloatingText(h.x, h.y - 30, 'GEISEL BEFREIT +250', '#4ade80');
        for (let i = 0; i < 10; i++) {
          this.particles.push({
            x: h.x,
            y: h.y - 12,
            vx: (Math.random() - 0.5) * 90,
            vy: -40 - Math.random() * 60,
            size: 2,
            color: i % 2 === 0 ? '#4ade80' : '#fef08a',
            life: 0.45,
            gravity: 110,
          });
        }
        return true;
      }
    }
    return false;
  }

  _updateHostages(dt) {
    for (const h of this.hostages) {
      if (!h.freed) {
        h.anim += dt * 2.2;
        continue;
      }
      if (h.escaped) continue;
      h.anim += dt * 9;
      // Gerettete Geisel rennt in Richtung Ausgang / Streifenwagen
      if (h.y > FLOOR_Y.F0 - 2) {
        const dx = this.level.extractionX - h.x;
        if (Math.abs(dx) < 8) {
          h.escaped = true;
        } else {
          h.facing = Math.sign(dx);
          h.x += h.facing * 88 * dt;
        }
      } else {
        // Auf oberen Etagen nach dem Freilassen sicher in Deckung gehen
        const dx = Math.max(this.level.building.x + 28, h.x - 16) - h.x;
        if (Math.abs(dx) > 2) {
          h.x += Math.sign(dx) * 40 * dt;
        } else {
          h.anim = 0;
        }
      }
    }
  }

  _updateEnemies(dt) {
    const p = this.player;

    for (const e of this.enemies) {
      if (e.state === 'dead') continue;

      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.muzzleFlash = Math.max(0, e.muzzleFlash - dt);

      // Reibung & Schwerkraft
      e.vx *= Math.pow(0.001, dt);
      e.vy = Math.min(460, e.vy + GRAVITY * dt);
      this._moveAndCollideHorizontal(e, e.vx * dt, false);
      this._moveAndCollideVertical(e, e.vy * dt);

      if (e.state === 'stunned') {
        e.stunTimer -= dt;
        if (e.stunTimer <= 0) {
          e.state = 'alert';
          e.cooldownTimer = 0.45;
        }
        continue;
      }

      const distX = p.x - e.x;
      const distY = p.y - e.y;
      const sameFloor = Math.abs(distY) < 28;
      const canSeePlayer =
        sameFloor &&
        Math.abs(distX) < e.def.detectRange &&
        this._hasLineOfSight(e.x, e.y - 14, p.x, p.y - 12);

      if (e.state === 'patrol') {
        if (canSeePlayer) {
          e.state = 'alert';
          e.alertTimer = 0.25;
          e.facing = distX >= 0 ? 1 : -1;
          this.audio.playAlert();
          continue;
        }
        // Ruhiges Patrouillieren
        e.waitTimer -= dt;
        if (e.waitTimer <= 0) {
          const [minX, maxX] = e.patrol;
          e.x += e.facing * e.def.speed * 0.52 * dt;
          e.animTime += dt * 4.2;
          if (e.x <= minX) {
            e.x = minX;
            e.facing = 1;
            e.waitTimer = 0.6 + Math.random() * 0.7;
          } else if (e.x >= maxX) {
            e.x = maxX;
            e.facing = -1;
            e.waitTimer = 0.6 + Math.random() * 0.7;
          }
        }
        continue;
      }

      if (e.state === 'alert') {
        e.facing = distX >= 0 ? 1 : -1;
        e.aimAngle = Math.atan2(p.y - 12 - (e.y - 14), p.x - e.x);
        e.alertTimer -= dt;
        e.cooldownTimer -= dt;

        // Abstand halten oder leicht vorrücken
        if (canSeePlayer) {
          if (Math.abs(distX) > 155 && !e.def.hasShield) {
            e.x += e.facing * e.def.speed * 0.7 * dt;
            e.animTime += dt * 5;
          }
          if (e.cooldownTimer <= 0 && e.alertTimer <= 0) {
            e.state = 'windup';
            e.windupTimer = e.def.windup;
          }
        } else {
          // Wenn Spieler weg/hinter Wand: vorsichtig warten
          if (e.cooldownTimer < -2.2) {
            e.state = 'patrol';
          }
        }
        continue;
      }

      if (e.state === 'windup') {
        // Fairer Telegraph: Ziel-Laser wird sichtbar bevor der Schuss fällt!
        e.facing = distX >= 0 ? 1 : -1;
        e.aimAngle = Math.atan2(p.y - (p.crouching ? 9 : 13) - (e.y - 14), p.x - e.x);
        if (!canSeePlayer) {
          e.state = 'alert';
          e.cooldownTimer = 0.4;
          continue;
        }
        e.windupTimer -= dt;
        if (e.windupTimer <= 0) {
          e.state = 'burst';
          e.burstLeft = e.def.burstCount || 1;
          e.burstTimer = 0;
        }
        continue;
      }

      if (e.state === 'burst') {
        e.burstTimer -= dt;
        if (e.burstTimer <= 0 && e.burstLeft > 0) {
          this._fireEnemyWeapon(e);
          e.burstLeft -= 1;
          e.burstTimer = e.def.burstDelay || 0.12;
        }
        if (e.burstLeft <= 0) {
          e.state = 'alert';
          e.cooldownTimer = e.def.cooldown;
        }
      }
    }
  }

  _fireEnemyWeapon(e) {
    const pellets = e.def.pellets || 1;
    e.muzzleFlash = 0.06;
    const mx = e.x + Math.cos(e.aimAngle) * 12;
    const my = e.y - 14 + Math.sin(e.aimAngle) * 12;

    for (let i = 0; i < pellets; i++) {
      const angle = e.aimAngle + (Math.random() - 0.5) * e.def.spread;
      this.bullets.push({
        fromPlayer: false,
        x: mx,
        y: my,
        prevX: e.x,
        prevY: e.y - 14,
        vx: Math.cos(angle) * e.def.bulletSpeed,
        vy: Math.sin(angle) * e.def.bulletSpeed,
        damage: e.def.damage,
        life: 1.4,
        color: '#fb7185',
      });
    }
    this.audio.playShot(e.def.weapon === 'shotgun' ? 'shotgun' : 'enemy');
  }

  _stunEnemy(e, duration, damage = 0) {
    e.state = 'stunned';
    e.stunTimer = Math.max(e.stunTimer, duration);
    e.windupTimer = 0;
    if (damage > 0) {
      this._damageEnemy(e, damage, 0, true);
    }
  }

  _damageEnemy(e, dmg, knockX = 0, ignoreShield = false) {
    if (e.state === 'dead') return;
    e.hp -= dmg;
    e.hitFlash = 0.09;
    e.vx += knockX;
    if (e.state === 'patrol') {
      e.state = 'alert';
      e.alertTimer = 0.2;
    }

    if (e.hp <= 0) {
      e.state = 'dead';
      e.hp = 0;
      this.enemiesDefeated += 1;
      this.combo += 1;
      this.comboTimer = 4.0;
      const bonus = this.combo >= 3 ? Math.round(e.def.score * 0.5) : 0;
      this.score += e.def.score + bonus;
      this.audio.playHit(true);
      this.hitstop = 0.04;
      this._addShake(2.6);
      this._addFloatingText(
        e.x,
        e.y - 28,
        bonus > 0 ? `+${e.def.score + bonus} x${this.combo}` : `+${e.def.score}`,
        '#fef08a'
      );
      // Trefferpartikel
      for (let i = 0; i < 12; i++) {
        this.particles.push({
          x: e.x,
          y: e.y - 12,
          vx: (knockX !== 0 ? Math.sign(knockX) : Math.random() - 0.5) * (40 + Math.random() * 110),
          vy: -60 + Math.random() * 90,
          size: Math.random() < 0.5 ? 2 : 3,
          color: i % 3 === 0 ? '#7f1d1d' : '#dc2626',
          life: 0.4 + Math.random() * 0.35,
          gravity: 300,
        });
      }
      this.decals.push({ x: e.x, y: e.y, w: 12 + Math.random() * 8, kind: 'scorch' });
    } else {
      this.audio.playHit(false);
      if (!ignoreShield) {
        for (let i = 0; i < 4; i++) {
          this.particles.push({
            x: e.x,
            y: e.y - 12,
            vx: (Math.random() - 0.5) * 90,
            vy: -40 + Math.random() * 40,
            size: 2,
            color: '#f87171',
            life: 0.2,
            gravity: 200,
          });
        }
      }
    }
  }

  _damagePlayer(dmg, fromDir) {
    const p = this.player;
    if (p.invulnTimer > 0) return;

    // Ballistischer Front-Schild des Shield-Operators blockt Frontalangriffe!
    const incomingFromFront = fromDir !== 0 && Math.sign(fromDir) === -p.facing;
    if (p.maxShield > 0 && p.shield > 0 && incomingFromFront) {
      p.shield = Math.max(0, p.shield - dmg * 0.8);
      this.audio.playShieldRicochet();
      this._addShake(1.4);
      this._spawnSparks(p.x + p.facing * 9, p.y - 13, 6, '#7dd3fc');
      if (p.shield <= 0) {
        this._addFloatingText(p.x, p.y - 30, 'SCHILD SCHWACH', '#fbbf24');
      }
      return;
    }

    let remaining = dmg;
    if (p.armor > 0) {
      const absorbed = Math.min(p.armor, Math.round(remaining * 0.55));
      p.armor -= absorbed;
      remaining -= absorbed;
    }
    p.hp = Math.max(0, p.hp - remaining);
    p.hitFlash = 0.14;
    this.damageFlash = 0.45;
    this.audio.playPlayerHurt();
    this._addShake(3.6);
    this.input.rumble(0.55, 0.35, 130);

    if (p.hp <= 0) {
      this.mode = 'gameover';
      this.audio.playDefeat();
      this._emitHud();
    }
  }

  _updateBullets(dt) {
    const p = this.player;

    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.prevX = b.x;
      b.prevY = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;

      let remove = b.life <= 0 || b.x < 0 || b.x > this.level.worldWidth || b.y < 0 || b.y > this.level.worldHeight;

      // Wände
      if (!remove) {
        for (const w of this.level.walls) {
          if (segmentIntersectsRect(b.prevX, b.prevY, b.x, b.y, w)) {
            this._spawnSparks(b.x, b.y, 4, '#fde68a');
            remove = true;
            break;
          }
        }
      }

      // Türen
      if (!remove) {
        for (const d of this.level.doors) {
          if (d.state === 'open' || d.state === 'broken') continue;
          if (segmentIntersectsRect(b.prevX, b.prevY, b.x, b.y, d)) {
            this._spawnSparks(b.x, b.y, 5, d.type === 'reinforced' ? '#cbd5e1' : '#a16207');
            if (b.fromPlayer && b.heavy) {
              this._damageDoor(d, 1, Math.sign(b.vx), false);
            }
            remove = true;
            break;
          }
        }
      }

      // Glasfenster zerschießen
      if (!remove) {
        for (const win of this.level.windows) {
          if (win.broken) continue;
          if (segmentIntersectsRect(b.prevX, b.prevY, b.x, b.y, win)) {
            this._breakWindow(win, Math.sign(b.vx) || 1);
          }
        }
      }

      // Treffer auf Gegner
      if (!remove && b.fromPlayer) {
        for (const e of this.enemies) {
          if (e.state === 'dead') continue;
          const eBox = { x: e.x - e.w / 2 - 2, y: e.y - e.h - 2, w: e.w + 4, h: e.h + 2 };
          if (segmentIntersectsRect(b.prevX, b.prevY, b.x, b.y, eBox)) {
            const incomingFromFront = Math.sign(b.vx) === -e.facing;
            if (e.def.hasShield && e.state !== 'stunned' && incomingFromFront && !b.heavy) {
              // Gegner-Schild blockt!
              this.audio.playShieldRicochet();
              this._spawnSparks(b.x, b.y, 5, '#fca5a5');
              e.vx += Math.sign(b.vx) * 20;
            } else {
              this._damageEnemy(
                e,
                b.damage,
                Math.sign(b.vx) * (b.knockback || 40),
                b.heavy
              );
            }
            remove = true;
            break;
          }
        }
      }

      // Treffer auf Spieler
      if (!remove && !b.fromPlayer) {
        const pBox = { x: p.x - p.w / 2, y: p.y - p.h, w: p.w, h: p.h };
        if (segmentIntersectsRect(b.prevX, b.prevY, b.x, b.y, pBox)) {
          // Niedrige Deckung schützt geduckte Spieler!
          const inCover =
            p.crouching &&
            this.level.props.some(
              (pr) =>
                pr.cover &&
                p.x >= pr.x - 10 &&
                p.x <= pr.x + (pr.w || 28) + 10 &&
                Math.abs(p.y - pr.y) < 4
            );
          if (inCover) {
            this._spawnSparks(b.x, b.y, 4, '#cbd5e1');
          } else {
            this._damagePlayer(b.damage, Math.sign(b.vx));
          }
          remove = true;
        }
      }

      if (remove) this.bullets.splice(i, 1);
    }
  }

  _updateGrenades(dt) {
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.fuse -= dt;
      g.vy += 420 * dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;

      // Einfacher Boden-/Wand-Abpraller
      for (const w of this.level.walls) {
        if (g.x > w.x && g.x < w.x + w.w && g.y > w.y && g.y < w.y + w.h) {
          if (Math.abs(g.y - w.y) < 10 && g.vy > 0) {
            g.y = w.y - 1;
            g.vy *= -0.45;
            g.vx *= 0.65;
          } else {
            g.vx *= -0.5;
            g.x -= g.vx * dt * 2;
          }
        }
      }
      for (const d of this.level.doors) {
        if (d.state === 'open' || d.state === 'broken') continue;
        if (g.x > d.x && g.x < d.x + d.w && g.y > d.y && g.y < d.y + d.h) {
          g.vx *= -0.45;
        }
      }

      if (g.fuse <= 0) {
        this._detonateFlashbang(g.x, g.y);
        this.grenades.splice(i, 1);
      }
    }
  }

  _detonateFlashbang(x, y) {
    this.flashOverlay = 0.72;
    this.audio.playFlashbang();
    this._addShake(6.0);
    this.hitstop = 0.055;
    this.input.rumble(0.85, 0.55, 220);

    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 140;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 20,
        size: Math.random() < 0.5 ? 2 : 4,
        color: i % 2 === 0 ? '#ffffff' : '#fef08a',
        life: 0.35 + Math.random() * 0.25,
        gravity: 90,
      });
    }

    // Räume in Nähe erleuchten
    this._revealRoomAt(x, y);

    // Gegner im Radius blenden & betäuben
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      if (Math.hypot(e.x - x, e.y - y) < 165) {
        this._stunEnemy(e, 3.8, 12);
        this._addFloatingText(e.x, e.y - 30, 'GEBLENDET!', '#fef9c3');
      }
    }

    // Nahe Türen leicht erschüttern
    for (const d of this.level.doors) {
      if (d.state !== 'broken' && d.state !== 'open' && Math.hypot(d.x - x, d.y + 20 - y) < 42) {
        this._damageDoor(d, 1, Math.sign(d.x - x) || 1, false);
      }
    }
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vy += (pt.gravity || 0) * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.y > FLOOR_Y.F0) {
        pt.y = FLOOR_Y.F0;
        pt.vy *= -0.25;
        pt.vx *= 0.65;
      }
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.casings.length - 1; i >= 0; i--) {
      const c = this.casings[i];
      c.life -= dt;
      c.vy += 320 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vrot * dt;
      for (const w of this.level.walls) {
        if ((w.kind === 'slab' || w.kind === 'ground') && c.x >= w.x && c.x <= w.x + w.w && c.y >= w.y && c.y <= w.y + 10 && c.vy > 0) {
          c.y = w.y - 1;
          c.vy *= -0.4;
          c.vx *= 0.6;
          c.vrot *= 0.5;
        }
      }
      if (c.life <= 0) this.casings.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const t = this.floatingTexts[i];
      t.life -= dt;
      t.y -= 24 * dt;
      if (t.life <= 0) this.floatingTexts.splice(i, 1);
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }
  }

  _updateCamera(dt) {
    const p = this.player;
    const lookX = this.input.state.aimActive
      ? Math.cos(p.aimAngle) * 44
      : p.facing * 36;
    const targetX = clamp(
      p.x + lookX - INTERNAL_W * 0.45,
      0,
      Math.max(0, this.level.worldWidth - INTERNAL_W)
    );
    const targetY = clamp(
      p.y - INTERNAL_H * 0.68,
      0,
      Math.max(0, this.level.worldHeight - INTERNAL_H)
    );

    this.camera.x += (targetX - this.camera.x) * Math.min(1, dt * 6.5);
    this.camera.y += (targetY - this.camera.y) * Math.min(1, dt * 5.2);
  }

  _addShake(amount) {
    this.shake = Math.max(this.shake, amount);
  }

  _updateShake(dt) {
    if (this.shake > 0.05) {
      this.shakeX = (Math.random() - 0.5) * this.shake * 2;
      this.shakeY = (Math.random() - 0.5) * this.shake * 2;
      this.shake *= Math.pow(0.002, dt);
    } else {
      this.shake = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }
  }

  _checkMissionOutcome() {
    const aliveEnemies = this.enemies.some((e) => e.state !== 'dead');
    const boundHostages = this.hostages.some((h) => !h.freed);
    if (!aliveEnemies && !boundHostages) {
      const timeBonus = Math.max(0, Math.round((180 - this.missionTime) * 5));
      const hpBonus = Math.round(this.player.hp * 4);
      this.score += timeBonus + hpBonus;
      this._saveBestScore(this.level.id, this.score);
      this.mode = 'victory';
      this.audio.playVictory();
      this._emitHud();
    }
  }

  _moveAndCollideHorizontal(ent, dx, stopAtDoors = true) {
    ent.x += dx;
    const box = { x: ent.x - ent.w / 2, y: ent.y - ent.h + 1, w: ent.w, h: ent.h - 2 };

    for (const w of this.level.walls) {
      if (w.kind === 'ground') continue;
      if (rectsOverlap(box, w)) {
        if (dx > 0) ent.x = w.x - ent.w / 2;
        else if (dx < 0) ent.x = w.x + w.w + ent.w / 2;
        box.x = ent.x - ent.w / 2;
      }
    }

    if (stopAtDoors) {
      for (const d of this.level.doors) {
        if (d.state === 'open' || d.state === 'broken') continue;
        if (rectsOverlap(box, d)) {
          if (dx > 0) ent.x = d.x - ent.w / 2;
          else if (dx < 0) ent.x = d.x + d.w + ent.w / 2;
          box.x = ent.x - ent.w / 2;
        }
      }
    }

    ent.x = clamp(ent.x, 18, this.level.worldWidth - 18);
  }

  _moveAndCollideVertical(ent, dy) {
    const prevY = ent.y;
    ent.y += dy;
    ent.onGround = false;

    for (const w of this.level.walls) {
      if (w.kind === 'wall') continue;
      const withinX = ent.x + ent.w / 2 > w.x + 1 && ent.x - ent.w / 2 < w.x + w.w - 1;
      if (!withinX) continue;
      if (dy >= 0 && prevY <= w.y + 3 && ent.y >= w.y) {
        ent.y = w.y;
        ent.vy = 0;
        ent.onGround = true;
      }
    }
  }

  _hasLineOfSight(x1, y1, x2, y2) {
    for (const w of this.level.walls) {
      if (segmentIntersectsRect(x1, y1, x2, y2, w)) return false;
    }
    for (const d of this.level.doors) {
      if (d.state === 'open' || d.state === 'broken') continue;
      if (segmentIntersectsRect(x1, y1, x2, y2, d)) return false;
    }
    return true;
  }

  _alertEnemiesBySound(x, y, radius) {
    for (const e of this.enemies) {
      if (e.state !== 'patrol') continue;
      if (Math.hypot(e.x - x, e.y - y) <= radius) {
        e.state = 'alert';
        e.facing = x >= e.x ? 1 : -1;
        e.alertTimer = 0.35;
      }
    }
  }

  _revealRoomAt(x, y) {
    for (const r of this.level.rooms) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        r.lit = true;
      }
    }
  }

  _revealRoomById(id) {
    const r = this.level.rooms.find((rm) => rm.id === id);
    if (r) r.lit = true;
  }

  _spawnSparks(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 140,
        vy: -40 - Math.random() * 80,
        size: 1.5,
        color,
        life: 0.16 + Math.random() * 0.12,
        gravity: 280,
      });
    }
  }

  _spawnDust(x, y, count) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y - 2,
        vx: (Math.random() - 0.5) * 40,
        vy: -15 - Math.random() * 25,
        size: 2,
        color: '#94a3b8',
        life: 0.25 + Math.random() * 0.2,
        gravity: -10,
      });
    }
  }

  _addFloatingText(x, y, text, color) {
    this.floatingTexts.push({ x, y, text, color, life: 0.95 });
  }

  _emitHud() {
    const p = this.player;
    this.onStateChange({
      mode: this.mode,
      levelId: this.level?.id || this.selectedLevelId,
      levelName: this.level?.name || '',
      classId: this.selectedClassId,
      className: p?.cls.name || getClassById(this.selectedClassId).name,
      hp: p ? Math.ceil(p.hp) : 100,
      maxHp: p ? p.maxHp : 100,
      armor: p ? Math.ceil(p.armor) : 0,
      maxArmor: p ? p.maxArmor : 40,
      shield: p ? Math.ceil(p.shield) : 0,
      maxShield: p ? p.maxShield : 0,
      ammo: p ? p.ammo : 0,
      maxAmmo: p ? p.maxAmmo : 0,
      reloading: p ? p.reloading : false,
      specialCooldown: p ? Math.max(0, p.specialCooldown) : 0,
      specialCharges: p ? p.specialCharges : 0,
      specialName: p ? p.cls.specialName : '',
      hostagesRescued: this.hostagesRescued,
      hostagesTotal: this.hostagesTotal,
      enemiesRemaining: this.enemies.filter((e) => e.state !== 'dead').length,
      enemiesDefeated: this.enemiesDefeated,
      enemiesTotal: this.enemiesTotal,
      doorsBreached: this.doorsBreached,
      score: this.score,
      combo: this.combo,
      missionTime: this.missionTime,
      bestScore: this.bestScores[this.level?.id || this.selectedLevelId] || 0,
      assetMode: this.sprites.usingFallback ? 'Pixel-Art Fallback' : 'PNG-Spritesheet',
    });
  }

  // ==================== RENDERING (640x360 Nearest-Neighbor) ====================

  _render() {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    const lv = this.level;
    if (!lv) return;

    const camX = Math.round(this.camera.x + this.shakeX);
    const camY = Math.round(this.camera.y + this.shakeY);

    // 1. Nachthimmel-Gradient
    const sky = ctx.createLinearGradient(0, 0, 0, INTERNAL_H);
    sky.addColorStop(0, lv.skyTop);
    sky.addColorStop(1, lv.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, INTERNAL_W, INTERNAL_H);

    // 2. Parallax Skyline & Mond
    ctx.fillStyle = '#dce7f5';
    ctx.fillRect(520, 32, 16, 16);
    ctx.fillStyle = lv.skyTop;
    ctx.fillRect(524, 30, 14, 12);

    ctx.fillStyle = '#0c1524';
    for (const s of this.skyline) {
      const sx = Math.round(s.x - camX * 0.22);
      const sy = INTERNAL_H - s.h - 24;
      if (sx + s.w < -20 || sx > INTERNAL_W + 20) continue;
      ctx.fillStyle = '#0b1422';
      ctx.fillRect(sx, sy, s.w, s.h + 40);
      // Winzige Nachtfenster
      ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
      for (let wy = sy + 8; wy < sy + s.h - 20; wy += 12) {
        for (let wx = sx + 5; wx < sx + s.w - 6; wx += 9) {
          if (((wx + wy + s.winSeed) % 7) < 2) {
            ctx.fillRect(wx, wy, 3, 4);
          }
        }
      }
    }

    ctx.save();
    ctx.translate(-camX, -camY);

    // 3. Außen-Straße & Einsatzfahrzeug
    this._renderExterior(ctx, lv);

    // 4. Gebäude-Außenhülle & Räume
    this._renderRooms(ctx, lv);

    // 5. Leitern & Treppenschächte
    this._renderLadders(ctx, lv);

    // 6. Möbel & Deckung
    this._renderProps(ctx, lv);

    // 7. Wände & Bodenplatten
    this._renderWalls(ctx, lv);

    // 8. Fenster & Türen
    this._renderWindows(ctx, lv);
    this._renderDoors(ctx, lv);

    // 9. Boden-Decals & Patronenhülsen
    for (const dec of this.decals) {
      ctx.fillStyle = 'rgba(12, 8, 8, 0.45)';
      ctx.fillRect(Math.round(dec.x - dec.w / 2), Math.round(dec.y - 2), Math.round(dec.w), 3);
    }
    for (const c of this.casings) {
      ctx.fillStyle = c.color;
      ctx.fillRect(Math.round(c.x), Math.round(c.y), 2, 1);
    }

    // 10. Geiseln
    this._renderHostages(ctx);

    // 11. Gegner inkl. Ziel-Telegraphs
    this._renderEnemies(ctx);

    // 12. Spieler & Nachbilder
    if (this.player) {
      this._renderAfterimages(ctx);
      this._renderPlayer(ctx);
    }

    // 13. Projektile & Blendgranaten
    this._renderBulletsAndGrenades(ctx);

    // 14. Partikel
    for (const pt of this.particles) {
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), Math.ceil(pt.size), Math.ceil(pt.size));
    }

    // 15. Warme Innenlicht-Kegel & dynamisches Blaulicht draußen
    this._renderLighting(ctx, lv);

    // 16. Interaktions-Hinweise & schwebende Texte
    this._renderWorldPrompts(ctx);
    for (const t of this.floatingTexts) {
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillText(t.text, Math.round(t.x) + 1, Math.round(t.y) + 1);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, Math.round(t.x), Math.round(t.y));
    }

    // 17. Fadenkreuz im Spielmodus bei Maus/Stick-Zielen
    if (this.mode === 'playing' && this.player && this.input.state.aimActive) {
      const dist = this.input.state.pointerWorld ? 0 : 48;
      const cx = this.input.state.pointerWorld
        ? this.input.state.pointerWorld.x
        : this.player.x + Math.cos(this.player.aimAngle) * dist;
      const cy = this.input.state.pointerWorld
        ? this.input.state.pointerWorld.y
        : this.player.y - 13 + Math.sin(this.player.aimAngle) * dist;
      ctx.strokeStyle = 'rgba(245, 185, 66, 0.9)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy);
      ctx.lineTo(cx - 2, cy);
      ctx.moveTo(cx + 2, cy);
      ctx.lineTo(cx + 5, cy);
      ctx.moveTo(cx, cy - 5);
      ctx.lineTo(cx, cy - 2);
      ctx.moveTo(cx, cy + 2);
      ctx.lineTo(cx, cy + 5);
      ctx.stroke();
    }

    ctx.restore();

    // 18. Diagonaler Nachtregen (Screen-Space)
    ctx.strokeStyle = 'rgba(180, 210, 245, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const r of this.rain) {
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x - r.len * 0.22, r.y + r.len);
    }
    ctx.stroke();

    // 19. Flashbang- & Schadens-Overlay
    if (this.flashOverlay > 0) {
      ctx.fillStyle = `rgba(255, 252, 232, ${clamp(this.flashOverlay, 0, 0.92)})`;
      ctx.fillRect(0, 0, INTERNAL_W, INTERNAL_H);
    }
    if (this.damageFlash > 0) {
      ctx.fillStyle = `rgba(200, 35, 35, ${clamp(this.damageFlash * 0.55, 0, 0.45)})`;
      ctx.fillRect(0, 0, INTERNAL_W, INTERNAL_H);
    }

    // 20. Leichte Vignette für Kino-Kontrast
    const vig = ctx.createRadialGradient(
      INTERNAL_W / 2,
      INTERNAL_H / 2,
      140,
      INTERNAL_W / 2,
      INTERNAL_H / 2,
      390
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(3,6,12,0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, INTERNAL_W, INTERNAL_H);
  }

  _renderExterior(ctx, lv) {
    // Bordstein & nasser Asphalt
    ctx.fillStyle = '#1b222e';
    ctx.fillRect(0, FLOOR_Y.F0, lv.worldWidth, 40);
    ctx.fillStyle = '#2d3748';
    ctx.fillRect(0, FLOOR_Y.F0, lv.worldWidth, 3);
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, FLOOR_Y.F0 + 18, 190, 2);

    // Absperrband / Exfiltrationszone
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(lv.extractionX - 18, FLOOR_Y.F0 - 2, 36, 2);

    // Polizeiwagen (SWAT Cruiser)
    const cx = lv.cruiserX;
    const cy = FLOOR_Y.F0;
    const flashRed = Math.floor(this.time * 6.5) % 2 === 0;
    // Schatten
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(cx - 2, cy - 2, 74, 4);
    // Karosserie
    ctx.fillStyle = '#111827';
    ctx.fillRect(cx, cy - 17, 70, 12);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(cx + 12, cy - 27, 42, 11);
    ctx.fillStyle = '#cbd5e1'; // Weiße Tür
    ctx.fillRect(cx + 22, cy - 17, 24, 11);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cx + 27, cy - 13, 14, 2);
    // Fenster
    ctx.fillStyle = '#334155';
    ctx.fillRect(cx + 15, cy - 25, 16, 7);
    ctx.fillRect(cx + 34, cy - 25, 16, 7);
    // Blaulichtbalken
    ctx.fillStyle = flashRed ? '#ef4444' : '#450a0a';
    ctx.fillRect(cx + 25, cy - 30, 8, 3);
    ctx.fillStyle = !flashRed ? '#3b82f6' : '#172554';
    ctx.fillRect(cx + 33, cy - 30, 8, 3);
    // Scheinwerfer
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(cx + 68, cy - 15, 3, 4);
    // Räder
    ctx.fillStyle = '#090d14';
    ctx.fillRect(cx + 10, cy - 7, 11, 7);
    ctx.fillRect(cx + 48, cy - 7, 11, 7);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(cx + 13, cy - 5, 5, 3);
    ctx.fillRect(cx + 51, cy - 5, 5, 3);

    // Leuchtschrift auf dem Dach
    const signX = lv.building.x + 18;
    const signY = lv.building.y - 18;
    ctx.fillStyle = '#11161f';
    ctx.fillRect(signX - 6, signY, 112, 16);
    ctx.fillStyle = lv.signColor;
    ctx.fillRect(signX - 6, signY, 112, 1);
    ctx.fillRect(signX - 6, signY + 15, 112, 1);
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(lv.signText, signX + 2, signY + 11);

    // Dach-Antenne / Lüfter
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(lv.building.x + lv.building.w - 110, lv.building.y - 16, 48, 16);
    ctx.fillRect(lv.building.x + lv.building.w - 220, lv.building.y - 34, 3, 34);
    ctx.fillStyle = Math.floor(this.time * 2) % 2 === 0 ? '#ef4444' : '#7f1d1d';
    ctx.fillRect(lv.building.x + lv.building.w - 220, lv.building.y - 36, 3, 3);
  }

  _renderRooms(ctx, lv) {
    for (const r of lv.rooms) {
      ctx.fillStyle = r.wall;
      ctx.fillRect(r.x, r.y, r.w, r.h);

      // Wandstruktur je nach Stil
      ctx.fillStyle = r.stripe;
      if (r.style === 'marble') {
        for (let x = r.x + 28; x < r.x + r.w; x += 48) {
          ctx.fillRect(x, r.y, 4, r.h);
        }
        ctx.fillRect(r.x, r.y + r.h - 14, r.w, 14);
      } else if (r.style === 'tile') {
        for (let y = r.y + 12; y < r.y + r.h; y += 12) {
          ctx.fillRect(r.x, y, r.w, 1);
        }
        for (let x = r.x + 16; x < r.x + r.w; x += 16) {
          ctx.fillRect(x, r.y, 1, r.h);
        }
      } else if (r.style === 'metro_train') {
        // Geparkter U-Bahn-Zug im Hintergrund!
        const tx = r.x + 12;
        const ty = r.y + 16;
        const tw = r.w - 24;
        const th = r.h - 16;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(tx, ty, tw, th);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(tx, ty + 28, tw, 4);
        for (let wx = tx + 16; wx < tx + tw - 28; wx += 44) {
          ctx.fillStyle = 'rgba(254, 240, 138, 0.28)';
          ctx.fillRect(wx, ty + 10, 26, 14);
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(wx + 12, ty + 10, 2, 14);
        }
      } else if (r.style === 'steel') {
        for (let x = r.x + 10; x < r.x + r.w; x += 24) {
          ctx.fillRect(x, r.y, 2, r.h);
        }
      } else if (r.style === 'wood') {
        ctx.fillRect(r.x, r.y + r.h - 20, r.w, 20);
        for (let x = r.x + 12; x < r.x + r.w; x += 14) {
          ctx.fillStyle = 'rgba(0,0,0,0.14)';
          ctx.fillRect(x, r.y + r.h - 20, 1, 20);
        }
      } else {
        // Concrete
        for (let x = r.x + 40; x < r.x + r.w; x += 64) {
          ctx.fillRect(x, r.y, 3, r.h);
        }
      }

      // Bodenleiste
      ctx.fillStyle = r.floor;
      ctx.fillRect(r.x, r.y + r.h - 4, r.w, 4);
    }

    // Hintergrundfenster
    for (const w of lv.bgWindows) {
      ctx.fillStyle = '#0b1424';
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.fillStyle = 'rgba(96, 165, 250, 0.16)';
      ctx.fillRect(w.x + 2, w.y + 2, w.w - 4, w.h - 4);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(w.x + w.w / 2 - 1, w.y, 2, w.h);
      ctx.fillRect(w.x, w.y + w.h / 2 - 1, w.w, 2);
    }
  }

  _renderLadders(ctx, lv) {
    for (const l of lv.ladders) {
      const lx = Math.round(l.x - 6);
      // Schacht-Hintergrund
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(lx - 2, l.yTop, 16, l.yBottom - l.yTop);
      // Holme
      ctx.fillStyle = '#64748b';
      ctx.fillRect(lx, l.yTop, 2, l.yBottom - l.yTop);
      ctx.fillRect(lx + 10, l.yTop, 2, l.yBottom - l.yTop);
      // Sprossen
      ctx.fillStyle = '#94a3b8';
      for (let y = l.yTop + 6; y < l.yBottom; y += 9) {
        ctx.fillRect(lx + 2, y, 8, 2);
      }
      // Subtiler Pfeil oben/unten als Lesbarkeitshilfe
      ctx.fillStyle = 'rgba(245, 185, 66, 0.55)';
      ctx.fillRect(lx + 5, l.yTop - 4, 2, 2);
    }
  }

  _renderProps(ctx, lv) {
    for (const pr of lv.props) {
      const y = pr.y;
      const w = pr.w || 28;
      const h = pr.h || 20;

      switch (pr.type) {
        case 'counter':
          ctx.fillStyle = '#473628';
          ctx.fillRect(pr.x, y - h, w, h);
          ctx.fillStyle = '#8b7355';
          ctx.fillRect(pr.x - 2, y - h, w + 4, 4);
          break;
        case 'desk':
          ctx.fillStyle = '#3b2b20';
          ctx.fillRect(pr.x + 2, y - h + 4, 3, h - 4);
          ctx.fillRect(pr.x + w - 5, y - h + 4, 3, h - 4);
          ctx.fillStyle = '#5c4332';
          ctx.fillRect(pr.x, y - h, w, 5);
          // Monitor
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(pr.x + w - 12, y - h - 7, 8, 6);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(pr.x + w - 11, y - h - 6, 6, 4);
          break;
        case 'sofa':
          ctx.fillStyle = '#3f2e36';
          ctx.fillRect(pr.x, y - h, w, h);
          ctx.fillStyle = '#5c434f';
          ctx.fillRect(pr.x + 3, y - h + 6, w - 6, 6);
          break;
        case 'safe':
          ctx.fillStyle = '#334155';
          ctx.fillRect(pr.x, y - h, w, h);
          ctx.fillStyle = '#475569';
          ctx.fillRect(pr.x + 3, y - h + 3, w - 6, h - 6);
          ctx.fillStyle = '#f5b942';
          ctx.fillRect(pr.x + w - 9, y - h / 2 - 2, 4, 4);
          break;
        case 'server':
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(pr.x, y - h, w, h);
          for (let sy = y - h + 4; sy < y - 3; sy += 5) {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(pr.x + 3, sy, w - 6, 3);
            ctx.fillStyle = Math.sin(this.time * 5 + sy) > 0 ? '#22c55e' : '#38bdf8';
            ctx.fillRect(pr.x + 5, sy + 1, 2, 1);
          }
          break;
        case 'crate':
          ctx.fillStyle = '#5c4329';
          ctx.fillRect(pr.x, y - h, w, h);
          ctx.fillStyle = '#785a38';
          ctx.fillRect(pr.x + 2, y - h + 2, w - 4, h - 4);
          ctx.fillStyle = '#45311d';
          ctx.fillRect(pr.x + 2, y - h / 2, w - 4, 2);
          break;
        case 'container_box':
          ctx.fillStyle = '#2d4a5c';
          ctx.fillRect(pr.x, y - h, w, h);
          ctx.fillStyle = '#3b6078';
          for (let bx = pr.x + 4; bx < pr.x + w - 4; bx += 7) {
            ctx.fillRect(bx, y - h + 2, 3, h - 4);
          }
          break;
        case 'barrel':
          ctx.fillStyle = '#7c2d12';
          ctx.fillRect(pr.x, y - h, w, h);
          ctx.fillStyle = '#9a3412';
          ctx.fillRect(pr.x + 2, y - h + 3, w - 4, 4);
          ctx.fillRect(pr.x + 2, y - 9, w - 4, 4);
          break;
        case 'gold_pallet':
          ctx.fillStyle = '#4a3520';
          ctx.fillRect(pr.x, y - 4, w, 4);
          ctx.fillStyle = '#eab308';
          ctx.fillRect(pr.x + 3, y - 14, w - 6, 10);
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(pr.x + 5, y - 12, 8, 3);
          ctx.fillRect(pr.x + 15, y - 12, 8, 3);
          break;
        case 'vault_door':
          ctx.fillStyle = '#475569';
          ctx.fillRect(pr.x, y - 48, 44, 48);
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(pr.x + 6, y - 42, 32, 36);
          ctx.fillStyle = '#f5b942';
          ctx.fillRect(pr.x + 18, y - 28, 8, 8);
          break;
        case 'vending':
          ctx.fillStyle = '#1e3a5f';
          ctx.fillRect(pr.x, y - h, w, h);
          ctx.fillStyle = '#7dd3fc';
          ctx.fillRect(pr.x + 4, y - h + 4, w - 12, h - 14);
          break;
        case 'bench':
          ctx.fillStyle = '#475569';
          ctx.fillRect(pr.x + 4, y - 8, 3, 8);
          ctx.fillRect(pr.x + w - 7, y - 8, 3, 8);
          ctx.fillStyle = '#785a38';
          ctx.fillRect(pr.x, y - h + 6, w, 5);
          break;
        case 'turnstile':
          ctx.fillStyle = '#475569';
          ctx.fillRect(pr.x, y - h, 8, h);
          ctx.fillRect(pr.x + w - 8, y - h, 8, h);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(pr.x + 8, y - h + 6, w - 16, 3);
          break;
        case 'cabinet':
          ctx.fillStyle = '#334155';
          ctx.fillRect(pr.x, y - 24, 24, 24);
          ctx.fillStyle = '#64748b';
          ctx.fillRect(pr.x + 6, y - 18, 12, 2);
          ctx.fillRect(pr.x + 6, y - 10, 12, 2);
          break;
        case 'plant':
        case 'planter':
          ctx.fillStyle = '#5c4033';
          ctx.fillRect(pr.x, y - 10, 12, 10);
          ctx.fillStyle = '#15803d';
          ctx.fillRect(pr.x - 2, y - 22, 16, 12);
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(pr.x + 1, y - 24, 10, 6);
          break;
        case 'bollard':
          ctx.fillStyle = '#475569';
          ctx.fillRect(pr.x, y - 14, 5, 14);
          ctx.fillStyle = '#f5b942';
          ctx.fillRect(pr.x, y - 12, 5, 3);
          break;
        case 'streetlamp':
          ctx.fillStyle = '#334155';
          ctx.fillRect(pr.x, y - 78, 4, 78);
          ctx.fillRect(pr.x, y - 78, 18, 3);
          ctx.fillStyle = '#fef3c7';
          ctx.fillRect(pr.x + 12, y - 75, 6, 3);
          break;
        default:
          ctx.fillStyle = '#334155';
          ctx.fillRect(pr.x, y - h, w, h);
      }
    }
  }

  _renderWalls(ctx, lv) {
    for (const w of lv.walls) {
      if (w.kind === 'ground') continue;
      if (w.kind === 'slab') {
        ctx.fillStyle = '#151922';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.fillStyle = '#343c4a';
        ctx.fillRect(w.x, w.y, w.w, 2);
      } else {
        ctx.fillStyle = '#191e27';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.fillStyle = '#2c3442';
        ctx.fillRect(w.x, w.y, 1, w.h);
      }
    }
  }

  _renderWindows(ctx, lv) {
    for (const w of lv.windows) {
      if (w.broken) {
        ctx.fillStyle = '#bae6fd';
        ctx.fillRect(w.x, w.y, w.w, 3);
        ctx.fillRect(w.x, w.y + w.h - 3, w.w, 3);
      } else {
        ctx.fillStyle = 'rgba(125, 211, 252, 0.55)';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.fillRect(w.x + 1, w.y + 4, 2, 8);
      }
    }
  }

  _renderDoors(ctx, lv) {
    for (const d of lv.doors) {
      if (d.state === 'open' || d.state === 'broken') {
        // Zersplitterter Rahmenrest
        ctx.fillStyle = '#5c4033';
        ctx.fillRect(d.x, d.y, d.w, 3);
        continue;
      }

      if (d.type === 'reinforced') {
        ctx.fillStyle = '#475569';
        ctx.fillRect(d.x, d.y, d.w, d.h);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(d.x + 2, d.y + 4, d.w - 4, 2);
        ctx.fillRect(d.x + 2, d.y + d.h - 8, d.w - 4, 2);
      } else if (d.type === 'locked') {
        ctx.fillStyle = '#3f2e24';
        ctx.fillRect(d.x, d.y, d.w, d.h);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(d.x + 2, d.y + 18, 6, 8);
        ctx.fillStyle = '#111827';
        ctx.fillRect(d.x + 4, d.y + 21, 2, 3);
      } else {
        ctx.fillStyle = '#6d4c33';
        ctx.fillRect(d.x, d.y, d.w, d.h);
        ctx.fillStyle = '#8b6243';
        ctx.fillRect(d.x + 2, d.y + 3, d.w - 4, 15);
        ctx.fillRect(d.x + 2, d.y + 23, d.w - 4, 15);
        ctx.fillStyle = '#f5b942';
        ctx.fillRect(d.x + 2, d.y + 22, 2, 3);
      }
    }
  }

  _renderHostages(ctx) {
    for (const h of this.hostages) {
      if (h.escaped) continue;
      const frame = Math.floor(h.anim);
      const sprite = this.sprites.getHostageFrame(h.freed, frame);
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.fillRect(Math.round(h.x - 6), Math.round(h.y - 2), 12, 3);
      ctx.translate(Math.round(h.x), Math.round(h.y));
      ctx.scale(h.facing, 1);
      ctx.drawImage(sprite, -10, -25);
      ctx.restore();

      if (!h.freed) {
        const pulse = Math.sin(this.time * 5.2) * 2;
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(Math.round(h.x - 2), Math.round(h.y - 34 + pulse), 4, 5);
        ctx.fillRect(Math.round(h.x - 1), Math.round(h.y - 28 + pulse), 2, 2);
      }
    }
  }

  _renderEnemies(ctx) {
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;

      const pose =
        e.state === 'stunned'
          ? 'stun'
          : Math.abs(e.vx) > 6 || e.state === 'patrol'
          ? 'walk'
          : 'idle';
      const sprite = this.sprites.getCharacterFrame(
        `enemy_${e.type}`,
        pose,
        Math.floor(e.animTime)
      );

      // Ziel-Telegraph-Laser im Windup!
      if (e.state === 'windup' && this.player) {
        const progress = 1 - clamp(e.windupTimer / e.def.windup, 0, 1);
        ctx.save();
        ctx.strokeStyle =
          progress > 0.7
            ? 'rgba(255, 80, 80, 0.95)'
            : `rgba(248, 113, 113, ${0.3 + progress * 0.5})`;
        ctx.lineWidth = progress > 0.75 ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y - 14);
        ctx.lineTo(
          e.x + Math.cos(e.aimAngle) * 185,
          e.y - 14 + Math.sin(e.aimAngle) * 185
        );
        ctx.stroke();
        ctx.restore();
      }

      // Bodenschatten
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.fillRect(Math.round(e.x - 7), Math.round(e.y - 2), 14, 3);

      ctx.save();
      ctx.translate(Math.round(e.x), Math.round(e.y));
      ctx.scale(e.facing, 1);
      ctx.drawImage(sprite, -11, -27);
      if (e.hitFlash > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.fillRect(-6, -24, 12, 22);
      }
      ctx.restore();

      // Waffe
      if (e.state !== 'stunned') {
        this._renderWeapon(
          ctx,
          e.x,
          e.y - 13,
          e.aimAngle,
          e.def.weapon,
          e.muzzleFlash > 0
        );
      }

      // Status-Symbole über Gegner
      if (e.state === 'stunned') {
        const spin = Math.floor(this.time * 8) % 3;
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(Math.round(e.x - 5 + spin * 4), Math.round(e.y - 33), 2, 2);
        ctx.fillRect(Math.round(e.x + 3 - spin * 3), Math.round(e.y - 31), 2, 2);
      } else if (e.state === 'alert' && e.alertTimer > 0) {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(Math.round(e.x - 1), Math.round(e.y - 36), 3, 6);
        ctx.fillRect(Math.round(e.x - 1), Math.round(e.y - 29), 3, 2);
      }

      // Mini-HP-Balken bei verwundeten Gegnern
      if (e.hp < e.maxHp) {
        const ratio = clamp(e.hp / e.maxHp, 0, 1);
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(Math.round(e.x - 8), Math.round(e.y - 31), 16, 3);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(Math.round(e.x - 7), Math.round(e.y - 30), Math.round(14 * ratio), 1);
      }
    }
  }

  _renderAfterimages(ctx) {
    for (const a of this.afterimages) {
      ctx.save();
      ctx.globalAlpha = clamp(a.life * 4, 0, 0.45);
      ctx.fillStyle = a.color;
      ctx.fillRect(Math.round(a.x - 6), Math.round(a.y - 16), 12, 16);
      ctx.restore();
    }
  }

  _renderPlayer(ctx) {
    const p = this.player;
    const pose =
      p.rollTimer > 0
        ? 'roll'
        : p.kickTimer > 0
        ? 'kick'
        : p.crouching
        ? 'crouch'
        : Math.abs(p.vx) > 8 || p.climbing
        ? 'walk'
        : 'idle';
    const sprite = this.sprites.getCharacterFrame(
      p.classId,
      pose,
      Math.floor(p.animTime)
    );

    // Bodenschatten
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(Math.round(p.x - 7), Math.round(p.y - 2), 14, 3);

    ctx.save();
    ctx.translate(Math.round(p.x), Math.round(p.y));
    ctx.scale(p.facing, 1);
    ctx.drawImage(sprite, -11, -27);
    if (p.hitFlash > 0) {
      ctx.fillStyle = 'rgba(255, 110, 110, 0.55)';
      ctx.fillRect(-6, -24, 12, 22);
    }
    ctx.restore();

    if (p.rollTimer <= 0 && p.kickTimer <= 0) {
      this._renderWeapon(
        ctx,
        p.x - Math.cos(p.aimAngle) * p.recoilKick,
        p.y - (p.crouching ? 9 : 13) - Math.sin(p.aimAngle) * p.recoilKick,
        p.aimAngle,
        p.cls.stats.weaponType,
        p.muzzleFlash > 0
      );
    }

    // Nachlade-Balken direkt über dem Spieler
    if (p.reloading) {
      const ratio = 1 - clamp(p.reloadTimer / p.cls.stats.reloadTime, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.8)';
      ctx.fillRect(Math.round(p.x - 10), Math.round(p.y - 33), 20, 3);
      ctx.fillStyle = '#f5b942';
      ctx.fillRect(Math.round(p.x - 9), Math.round(p.y - 32), Math.round(18 * ratio), 1);
    }
  }

  _renderWeapon(ctx, x, y, angle, type, flash) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(angle);
    if (Math.cos(angle) < 0) {
      ctx.scale(1, -1);
    }

    if (type === 'shotgun') {
      ctx.fillStyle = '#4a3525';
      ctx.fillRect(-2, -1, 6, 3);
      ctx.fillStyle = '#334155';
      ctx.fillRect(3, -1, 10, 2);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(6, 1, 4, 2);
    } else if (type === 'silenced') {
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(-1, -1, 9, 3);
      ctx.fillStyle = '#475569';
      ctx.fillRect(8, -1, 6, 2);
    } else if (type === 'pistol') {
      ctx.fillStyle = '#334155';
      ctx.fillRect(1, -1, 7, 2);
      ctx.fillStyle = '#111827';
      ctx.fillRect(1, 1, 2, 2);
    } else {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-2, -1, 11, 3);
      ctx.fillStyle = '#475569';
      ctx.fillRect(9, -1, 4, 1);
    }

    if (flash) {
      const tipX = type === 'shotgun' || type === 'silenced' ? 14 : type === 'pistol' ? 9 : 13;
      ctx.fillStyle = type === 'silenced' ? 'rgba(167, 243, 208, 0.7)' : '#fef08a';
      ctx.fillRect(tipX, -3, type === 'shotgun' ? 8 : 5, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(tipX, -1, 3, 2);
    }

    ctx.restore();
  }

  _renderBulletsAndGrenades(ctx) {
    for (const b of this.bullets) {
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.heavy ? 2 : 1.5;
      ctx.beginPath();
      ctx.moveTo(b.prevX, b.prevY);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    for (const g of this.grenades) {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(Math.round(g.x - 2), Math.round(g.y - 2), 4, 4);
      ctx.fillStyle = Math.floor(this.time * 16) % 2 === 0 ? '#fef08a' : '#f97316';
      ctx.fillRect(Math.round(g.x - 1), Math.round(g.y - 3), 2, 2);
    }
  }

  _renderLighting(ctx, lv) {
    // 1. Subtiles Abdunkeln unbetretener Räume (taktisches Fog-of-War, leicht lesbar)
    for (const r of lv.rooms) {
      if (!r.lit) {
        ctx.fillStyle = `rgba(6, 10, 18, ${lv.ambientDarkness})`;
        ctx.fillRect(r.x, r.y, r.w, r.h);
      }
    }

    // 2. Additive warme Lichtkegel & Blaulicht-Reflexion draußen
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (const lt of lv.lights) {
      const room = lv.rooms.find((r) => r.id === lt.room);
      const scale = room && !room.lit ? 0.35 : 1;
      const g = ctx.createRadialGradient(lt.x, lt.y, 4, lt.x, lt.y, lt.radius);
      g.addColorStop(0, this._hexToRgba(lt.color, lt.intensity * scale));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(lt.x - lt.radius, lt.y - lt.radius, lt.radius * 2, lt.radius * 2);

      // Leuchtender Lampenkörper
      ctx.fillStyle = this._hexToRgba(lt.color, 0.85 * scale);
      ctx.fillRect(lt.x - 6, lt.y - 14, 12, 2);
    }

    // Blitzendes Polizei-Blaulicht & Rotlicht an der Außenfassade
    const flashRed = Math.floor(this.time * 6.5) % 2 === 0;
    const lx = lv.cruiserX + 33;
    const ly = FLOOR_Y.F0 - 29;
    const pGrad = ctx.createRadialGradient(lx, ly, 4, lx, ly, 165);
    pGrad.addColorStop(0, flashRed ? 'rgba(239, 68, 68, 0.28)' : 'rgba(59, 130, 246, 0.32)');
    pGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pGrad;
    ctx.fillRect(lx - 165, ly - 165, 330, 330);

    // Straßenlaterne Lichtkegel
    const lamp = lv.props.find((p) => p.type === 'streetlamp');
    if (lamp) {
      const sg = ctx.createRadialGradient(lamp.x + 15, FLOOR_Y.F0 - 72, 4, lamp.x + 15, FLOOR_Y.F0 - 30, 95);
      sg.addColorStop(0, 'rgba(255, 214, 138, 0.22)');
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(lamp.x - 80, FLOOR_Y.F0 - 110, 190, 130);
    }

    ctx.restore();
  }

  _renderWorldPrompts(ctx) {
    if (this.mode !== 'playing' || !this.player) return;
    const p = this.player;
    const btnLabel = this.input.activeInputMode === 'gamepad' ? 'X' : 'E';

    for (const d of this.level.doors) {
      if (d.state === 'open' || d.state === 'broken') continue;
      if (Math.hypot(p.x - d.x, p.y - (d.y + d.h)) < 46) {
        const tag = d.type === 'locked' ? `[${btnLabel}] AUFBR.` : `[${btnLabel}] TRITT`;
        this._drawPromptBadge(ctx, d.x + 5, d.y - 8, tag, '#f5b942');
      }
    }

    for (const h of this.hostages) {
      if (h.freed) continue;
      if (Math.hypot(p.x - h.x, p.y - h.y) < 46) {
        this._drawPromptBadge(ctx, h.x, h.y - 38, `[${btnLabel}] RETTEN`, '#4ade80');
      }
    }
  }

  _drawPromptBadge(ctx, x, y, text, color) {
    ctx.font = 'bold 7px monospace';
    const w = ctx.measureText(text).width + 8;
    ctx.fillStyle = 'rgba(8, 12, 20, 0.88)';
    ctx.fillRect(Math.round(x - w / 2), Math.round(y - 8), Math.round(w), 11);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(x - w / 2) + 0.5, Math.round(y - 8) + 0.5, Math.round(w) - 1, 10);
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.fillText(text, Math.round(x), Math.round(y));
  }

  _hexToRgba(hex, alpha) {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
}
