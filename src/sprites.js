/**
 * Action Squad 2: Nightfall — Asset-Pipeline & 16-Bit-Pixel-Art-Sprite-Generator
 * Lädt optionale externe PNGs über ./assets/manifest.json.
 * Fällt nahtlos und ohne Absturz auf gecachte, detaillierte Offscreen-Pixel-Art zurück.
 */

function createCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function normalizeAssetUrl(url) {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  // Führende Schrägstriche für GitHub-Pages-Unterordner in relative Pfade wandeln
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return `.${trimmed}`;
  }
  return trimmed;
}

function loadImage(url, timeoutMs = 6000) {
  return new Promise((resolve) => {
    const safeUrl = normalizeAssetUrl(url);
    if (!safeUrl) {
      resolve(null);
      return;
    }
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => finish(img);
      img.onerror = () => finish(null);
      img.src = safeUrl;
    } catch {
      finish(null);
    }
  });
}

/**
 * Malt einen detaillierten 16-Bit-Charakter in ein 20x28 Pixel-Raster (Blickrichtung rechts).
 */
function buildCharacterFrame(cfg, pose = 'idle', frame = 0) {
  const { c, ctx } = createCanvas(22, 28);
  const bob = pose === 'walk' ? (frame % 2 === 1 ? -1 : 0) : 0;
  const crouchY = pose === 'crouch' ? 5 : 0;
  const kickPose = pose === 'kick';
  const stunPose = pose === 'stun';
  const rollPose = pose === 'roll';

  // Boden-Schattenanker wird vom Engine-Renderer gezeichnet
  const oy = bob + crouchY;

  if (rollPose) {
    // Kompakte Ausweichrolle
    px(ctx, 5, 13, 12, 10, cfg.armorDark);
    px(ctx, 6, 12, 10, 4, cfg.helmet);
    px(ctx, 7, 15, 8, 6, cfg.vest);
    px(ctx, 8, 13, 5, 2, cfg.visor);
    px(ctx, 4, 17, 4, 5, cfg.boots);
    px(ctx, 13, 18, 4, 4, cfg.boots);
    px(ctx, 6, 19, 10, 1, cfg.accent);
    return c;
  }

  // Beine / Stiefel
  const legA = pose === 'walk' ? [0, 2, 0, -2][frame % 4] : 0;
  const legB = pose === 'walk' ? [0, -2, 0, 2][frame % 4] : 0;

  if (kickPose) {
    // Standbein
    px(ctx, 6, 18, 4, 7, cfg.pants);
    px(ctx, 5, 24, 5, 3, cfg.boots);
    // Ausgestrecktes Tritt-Bein
    px(ctx, 10, 16, 8, 4, cfg.pants);
    px(ctx, 17, 15, 4, 5, cfg.boots);
    px(ctx, 18, 16, 2, 2, '#9ca8b8'); // Stiefelkappe
  } else if (pose === 'crouch') {
    px(ctx, 6, 21, 5, 4, cfg.pants);
    px(ctx, 11, 21, 5, 4, cfg.pants);
    px(ctx, 5, 24, 5, 3, cfg.boots);
    px(ctx, 12, 24, 5, 3, cfg.boots);
  } else {
    // Hinten
    px(ctx, 7 + legB, 19, 3, 6, cfg.pantsDark);
    px(ctx, 6 + legB, 24, 5, 3, cfg.boots);
    // Vorne
    px(ctx, 11 + legA, 19, 4, 6, cfg.pants);
    px(ctx, 11 + legA, 24, 5, 3, cfg.boots);
  }

  // Torso / Schutzweste
  const tx = kickPose ? -2 : 0;
  px(ctx, 6 + tx, 10 + oy, 9, 9, cfg.armorDark);
  px(ctx, 7 + tx, 11 + oy, 7, 7, cfg.vest);
  px(ctx, 7 + tx, 12 + oy, 7, 2, cfg.vestHighlight);
  // Gürtel & Taschen
  px(ctx, 6 + tx, 18 + oy, 9, 2, '#1a1e24');
  px(ctx, 8 + tx, 18 + oy, 2, 2, cfg.belt);
  px(ctx, 12 + tx, 18 + oy, 2, 2, cfg.belt);
  // Schulter-Abzeichen / Akzent
  px(ctx, 6 + tx, 11 + oy, 2, 3, cfg.accent);

  // Kopf & Helm
  const hx = 7 + tx + (stunPose ? -1 : 0);
  const hy = 3 + oy;
  px(ctx, hx, hy + 2, 7, 5, cfg.skin);
  px(ctx, hx, hy + 5, 7, 2, cfg.mask || cfg.skin); // Sturmhaube / Bandana
  px(ctx, hx - 1, hy, 9, 4, cfg.helmet);
  px(ctx, hx, hy - 1, 7, 1, cfg.helmetLight);
  // Helm-Visier / Brille / Nachtsicht
  px(ctx, hx + 3, hy + 3, 4, 2, cfg.visor);
  if (cfg.nvg) {
    px(ctx, hx + 5, hy + 1, 3, 2, '#222b35');
    px(ctx, hx + 7, hy + 1, 2, 2, '#4ee6a0');
  }
  if (cfg.helmetStripe) {
    px(ctx, hx + 2, hy, 3, 2, cfg.helmetStripe);
  }
  if (cfg.beret) {
    px(ctx, hx - 2, hy - 1, 9, 3, cfg.beret);
  }

  // Rücken-Ausrüstung (z.B. Rucksack / Funkgerät)
  if (cfg.pack) {
    px(ctx, 4 + tx, 11 + oy, 2, 6, '#232933');
    px(ctx, 4 + tx, 9 + oy, 1, 3, '#677487'); // Antenne
  }

  // Arme (die eigentliche Waffe wird rotiert im Engine-Renderer gezeichnet)
  if (stunPose) {
    px(ctx, 4, 7 + oy, 3, 6, cfg.vestHighlight);
    px(ctx, 13, 6 + oy, 3, 6, cfg.vestHighlight);
  } else {
    px(ctx, 9 + tx, 12 + oy, 5, 3, cfg.sleeve);
    px(ctx, 13 + tx, 13 + oy, 2, 2, cfg.glove);
  }

  // Integriertes Schild für Shield-Einheiten
  if (cfg.hasShield && !stunPose) {
    px(ctx, 15 + tx, 7 + oy, 3, 17, cfg.shieldEdge);
    px(ctx, 16 + tx, 8 + oy, 2, 15, cfg.shieldBody);
    px(ctx, 15 + tx, 10 + oy, 3, 3, cfg.shieldGlass);
    px(ctx, 16 + tx, 11 + oy, 1, 1, '#dbeafe');
    if (cfg.shieldLabel) {
      px(ctx, 16 + tx, 16 + oy, 1, 4, cfg.shieldLabel);
    }
  }

  return c;
}

function buildHostageFrame(state = 'bound', frame = 0) {
  const { c, ctx } = createCanvas(20, 26);
  const bob = frame % 2 === 1 ? -1 : 0;

  if (state === 'bound') {
    // Kniende gefesselte Geisel
    px(ctx, 5, 19, 10, 4, '#2f3d52'); // Hose
    px(ctx, 3, 21, 5, 3, '#1f2329'); // Schuhe
    px(ctx, 6, 12 + bob, 8, 8, '#d4c3a3'); // Hemd / Mantel
    px(ctx, 7, 13 + bob, 6, 6, '#e2d6bd');
    px(ctx, 5, 15 + bob, 4, 4, '#d4c3a3'); // gefesselte Arme hinten
    px(ctx, 7, 17 + bob, 2, 2, '#f5b942'); // Kabelbinder
    // Kopf
    px(ctx, 7, 6 + bob, 6, 6, '#d9ab8c');
    px(ctx, 6, 5 + bob, 8, 3, '#4e3b2f'); // Haare
    px(ctx, 10, 9 + bob, 3, 2, '#c89b7e'); // Klebeband-Schatten
    px(ctx, 11, 8 + bob, 1, 1, '#1b1d21'); // Auge
    return c;
  }

  // Gerettete rennende Geisel
  const legA = [0, 2, 0, -2][frame % 4];
  const legB = [0, -2, 0, 2][frame % 4];
  px(ctx, 6 + legB, 17, 3, 6, '#2f3d52');
  px(ctx, 10 + legA, 17, 3, 6, '#394b63');
  px(ctx, 6 + legB, 22, 4, 2, '#1c1f24');
  px(ctx, 10 + legA, 22, 4, 2, '#1c1f24');
  px(ctx, 6, 10 + bob, 8, 8, '#c9d7e6');
  px(ctx, 7, 11 + bob, 6, 6, '#e3edf7');
  px(ctx, 5, 11 + bob, 2, 4, '#c9d7e6');
  px(ctx, 13, 9 + bob, 2, 4, '#c9d7e6');
  px(ctx, 7, 4 + bob, 6, 6, '#d9ab8c');
  px(ctx, 6, 3 + bob, 8, 3, '#4e3b2f');
  px(ctx, 11, 6 + bob, 1, 1, '#1b1d21');
  return c;
}

const CHARACTER_CONFIGS = {
  assaulter: {
    helmet: '#22334a',
    helmetLight: '#3b587d',
    helmetStripe: '#5690e0',
    visor: '#89c4ff',
    skin: '#d8aa88',
    mask: '#1a202c',
    armorDark: '#1b2636',
    vest: '#2b3e57',
    vestHighlight: '#3f5775',
    pants: '#253345',
    pantsDark: '#192330',
    sleeve: '#2e4159',
    glove: '#15191f',
    boots: '#11151a',
    belt: '#4b5563',
    accent: '#4f9cf9',
    pack: true,
  },
  breacher: {
    helmet: '#2e3138',
    helmetLight: '#4e5461',
    helmetStripe: '#e59a38',
    visor: '#f5be67',
    skin: '#c99371',
    mask: '#1d1f24',
    armorDark: '#23201e',
    vest: '#3b3733',
    vestHighlight: '#544e48',
    pants: '#2c2f36',
    pantsDark: '#1e2024',
    sleeve: '#3a3f47',
    glove: '#1a1816',
    boots: '#121316',
    belt: '#6b5c49',
    accent: '#f09d38',
    pack: true,
  },
  shield: {
    helmet: '#1f2b38',
    helmetLight: '#384c63',
    helmetStripe: '#38bdf8',
    visor: '#93c5fd',
    skin: '#d6a584',
    mask: '#151c24',
    armorDark: '#18222e',
    vest: '#25364a',
    vestHighlight: '#38506b',
    pants: '#202b38',
    pantsDark: '#161e29',
    sleeve: '#29394d',
    glove: '#11161c',
    boots: '#0e1318',
    belt: '#52657a',
    accent: '#38bdf8',
    hasShield: true,
    shieldEdge: '#475569',
    shieldBody: '#1e293b',
    shieldGlass: '#67e8f9',
    shieldLabel: '#e2e8f0',
  },
  recon: {
    helmet: '#1f292e',
    helmetLight: '#34444d',
    visor: '#34d399',
    nvg: true,
    skin: '#d4a688',
    mask: '#141a1d',
    armorDark: '#161d21',
    vest: '#253138',
    vestHighlight: '#35454f',
    pants: '#1e262b',
    pantsDark: '#141a1e',
    sleeve: '#27343b',
    glove: '#111517',
    boots: '#0f1214',
    belt: '#3f5259',
    accent: '#34d399',
  },
  enemy_grunt: {
    helmet: '#3d332e',
    helmetLight: '#594b44',
    beret: '#47362e',
    visor: '#f87171',
    skin: '#d49f81',
    mask: '#2a2220',
    armorDark: '#2c2220',
    vest: '#523b34',
    vestHighlight: '#6e5047',
    pants: '#2b2d33',
    pantsDark: '#1f2024',
    sleeve: '#4a3731',
    glove: '#211c1a',
    boots: '#171413',
    belt: '#57463e',
    accent: '#c94a44',
  },
  enemy_smg: {
    helmet: '#3a2224',
    helmetLight: '#593336',
    helmetStripe: '#dc4545',
    visor: '#fca5a5',
    skin: '#c48e70',
    mask: '#1f1718',
    armorDark: '#21191a',
    vest: '#3f2c2e',
    vestHighlight: '#593e41',
    pants: '#232024',
    pantsDark: '#181619',
    sleeve: '#362729',
    glove: '#141112',
    boots: '#100d0e',
    belt: '#5c4043',
    accent: '#ef4444',
    pack: true,
  },
  enemy_shotgun: {
    helmet: '#29211d',
    helmetLight: '#4a3b34',
    helmetStripe: '#f97316',
    visor: '#fdba74',
    skin: '#b88266',
    mask: '#1c1816',
    armorDark: '#1e1916',
    vest: '#4d3a2c',
    vestHighlight: '#6b523f',
    pants: '#2e2a27',
    pantsDark: '#1f1c1a',
    sleeve: '#423328',
    glove: '#181412',
    boots: '#120f0e',
    belt: '#7c5d3a',
    accent: '#f97316',
  },
  enemy_shield: {
    helmet: '#2e2226',
    helmetLight: '#4d3a40',
    helmetStripe: '#ef4444',
    visor: '#fecaca',
    skin: '#c28f76',
    mask: '#1c1618',
    armorDark: '#1f191b',
    vest: '#3b2d32',
    vestHighlight: '#544047',
    pants: '#242024',
    pantsDark: '#171417',
    sleeve: '#362a2e',
    glove: '#141112',
    boots: '#100e0f',
    belt: '#524045',
    accent: '#ef4444',
    hasShield: true,
    shieldEdge: '#523c3f',
    shieldBody: '#2b2022',
    shieldGlass: '#f87171',
    shieldLabel: '#fca5a5',
  },
  enemy_executioner: {
    helmet: '#1a1518',
    helmetLight: '#382a31',
    helmetStripe: '#e11d48',
    visor: '#fb7185',
    skin: '#cfa082',
    mask: '#120e10',
    armorDark: '#171214',
    vest: '#3b1f26',
    vestHighlight: '#592e39',
    pants: '#1c191b',
    pantsDark: '#121012',
    sleeve: '#2e1b20',
    glove: '#0f0c0d',
    boots: '#0c0a0b',
    belt: '#69343f',
    accent: '#fb7185',
    pack: true,
  },
};

export class SpriteLibrary {
  constructor() {
    this.manifest = null;
    this.externalImages = {};
    this.cache = new Map();
    this.usingFallback = true;
    this.loadedCount = 0;
  }

  async init(manifestUrl = './assets/manifest.json') {
    this._buildFallbackCache();

    try {
      const safeManifestUrl = normalizeAssetUrl(manifestUrl) || './assets/manifest.json';
      const res = await fetch(safeManifestUrl, { cache: 'no-cache' });
      if (!res.ok) return this;

      const contentType = res.headers.get('content-type') || '';
      if (contentType && !contentType.includes('json') && !contentType.includes('text/plain')) {
        return this;
      }

      const rawText = await res.text();
      if (!rawText || rawText.trimStart().startsWith('<')) {
        return this;
      }
      this.manifest = JSON.parse(rawText);

      if (this.manifest?.useExternalAssets && this.manifest?.sprites) {
        const entries = Object.entries(this.manifest.sprites).filter(
          ([, url]) => typeof url === 'string' && url.trim().length > 0
        );
        const results = await Promise.all(
          entries.map(async ([key, url]) => {
            try {
              return { key, img: await loadImage(url) };
            } catch {
              return { key, img: null };
            }
          })
        );
        let count = 0;
        for (const r of results) {
          if (r.img) {
            this.externalImages[r.key] = r.img;
            count++;
          }
        }
        this.loadedCount = count;
        this.usingFallback = count === 0;
      }
    } catch {
      // Graceful fallback ohne Konsolen-Crash oder Hänger
      this.usingFallback = true;
    }

    return this;
  }

  _buildFallbackCache() {
    for (const [key, cfg] of Object.entries(CHARACTER_CONFIGS)) {
      this.cache.set(`${key}_idle_0`, buildCharacterFrame(cfg, 'idle', 0));
      for (let f = 0; f < 4; f++) {
        this.cache.set(`${key}_walk_${f}`, buildCharacterFrame(cfg, 'walk', f));
      }
      this.cache.set(`${key}_crouch_0`, buildCharacterFrame(cfg, 'crouch', 0));
      this.cache.set(`${key}_kick_0`, buildCharacterFrame(cfg, 'kick', 0));
      this.cache.set(`${key}_roll_0`, buildCharacterFrame(cfg, 'roll', 0));
      this.cache.set(`${key}_stun_0`, buildCharacterFrame(cfg, 'stun', 0));
    }

    this.cache.set('hostage_bound_0', buildHostageFrame('bound', 0));
    this.cache.set('hostage_bound_1', buildHostageFrame('bound', 1));
    for (let f = 0; f < 4; f++) {
      this.cache.set(`hostage_run_${f}`, buildHostageFrame('run', f));
    }
  }

  getCharacterFrame(key, pose = 'idle', frame = 0) {
    const ext = this.externalImages[key];
    if (ext) return ext;
    const idx = pose === 'walk' ? frame % 4 : pose === 'hostage_bound' ? frame % 2 : 0;
    const cacheKey = `${key}_${pose}_${idx}`;
    return (
      this.cache.get(cacheKey) ||
      this.cache.get(`${key}_idle_0`) ||
      this.cache.get('assaulter_idle_0')
    );
  }

  getHostageFrame(freed, frame = 0) {
    const ext = this.externalImages.hostage;
    if (ext) return ext;
    if (freed) return this.cache.get(`hostage_run_${frame % 4}`);
    return this.cache.get(`hostage_bound_${frame % 2}`);
  }
}
