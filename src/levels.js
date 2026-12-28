/**
 * Action Squad 2: Nightfall — Einsatzklassen & 3 mehrstöckige Levels
 * Koordinatensystem: Welt-Höhe 410px, interne Kamera 640x360px (16:9).
 * Etagen-Oberkanten: EG = 376, 1. OG = 288, 2. OG = 200, Dach = 112 (je 88px Höhe).
 */

export const FLOOR_Y = {
  F0: 376,
  F1: 288,
  F2: 200,
  ROOF: 112,
};

export const SLAB_H = 10;
export const DOOR_W = 10;
export const DOOR_H = 44;

export const CLASSES = [
  {
    id: 'assaulter',
    name: 'Assaulter',
    weaponName: 'M4 Sturmgewehr',
    specialName: 'Blendgranate',
    description: 'Ausgewogenes Tempo, präzises Dauerfeuer und Blendgranate zum Sichern von Räumen.',
    accent: '#4f9cf9',
    stats: {
      hp: 100,
      armor: 40,
      speed: 122,
      kickPower: 1,
      shield: 0,
      magSize: 28,
      reloadTime: 1.15,
      fireRate: 0.115,
      damage: 24,
      pellets: 1,
      spread: 0.035,
      bulletSpeed: 540,
      weaponType: 'rifle',
      silenced: false,
      specialCooldown: 5.5,
      specialCharges: 3,
      knockback: 45,
      recoil: 1.8,
    },
    ratings: { fire: 4, armor: 3, speed: 3 },
  },
  {
    id: 'breacher',
    name: 'Breacher',
    weaponName: 'M870 Schrotflinte',
    specialName: 'Rammbock-Tritt',
    description: 'Brachiale Nahkampf-Wucht, bricht verschlossene Türen sofort auf und fegt Räume frei.',
    accent: '#f09d38',
    stats: {
      hp: 120,
      armor: 55,
      speed: 108,
      kickPower: 2,
      shield: 0,
      magSize: 6,
      reloadTime: 1.35,
      fireRate: 0.56,
      damage: 16,
      pellets: 6,
      spread: 0.22,
      bulletSpeed: 470,
      weaponType: 'shotgun',
      silenced: false,
      specialCooldown: 4.0,
      specialCharges: 99,
      knockback: 145,
      recoil: 4.2,
    },
    ratings: { fire: 5, armor: 4, speed: 2 },
  },
  {
    id: 'shield',
    name: 'Shield',
    weaponName: 'Schild + G19 Pistole',
    specialName: 'Schildstoß',
    description: 'Ballistischer Frontschutz blockt gegnerische Treffer und betäubt Gegner im Nahkampf.',
    accent: '#38bdf8',
    stats: {
      hp: 115,
      armor: 75,
      speed: 96,
      kickPower: 1,
      shield: 100,
      magSize: 15,
      reloadTime: 0.95,
      fireRate: 0.21,
      damage: 25,
      pellets: 1,
      spread: 0.03,
      bulletSpeed: 500,
      weaponType: 'pistol',
      silenced: false,
      specialCooldown: 3.5,
      specialCharges: 99,
      knockback: 55,
      recoil: 1.4,
    },
    ratings: { fire: 3, armor: 5, speed: 2 },
  },
  {
    id: 'recon',
    name: 'Recon',
    weaponName: 'MP5SD Schallgedämpft',
    specialName: 'Schattenrolle',
    description: 'Leise Feuerstöße alarmieren keine Nachbarräume. Schnelle Rolle mit kurzer Immunität.',
    accent: '#34d399',
    stats: {
      hp: 88,
      armor: 30,
      speed: 144,
      kickPower: 1,
      shield: 0,
      magSize: 28,
      reloadTime: 0.9,
      fireRate: 0.088,
      damage: 18,
      pellets: 1,
      spread: 0.045,
      bulletSpeed: 530,
      weaponType: 'silenced',
      silenced: true,
      specialCooldown: 2.2,
      specialCharges: 99,
      knockback: 28,
      recoil: 1.0,
    },
    ratings: { fire: 4, armor: 2, speed: 5 },
  },
];

export function getClassById(id) {
  return CLASSES.find((c) => c.id === id) || CLASSES[0];
}

function buildBankLevel() {
  const F0 = FLOOR_Y.F0;
  const F1 = FLOOR_Y.F1;
  const F2 = FLOOR_Y.F2;
  const ROOF = FLOOR_Y.ROOF;

  return {
    id: 'bank',
    name: 'Midnight Bank',
    subtitle: 'Finanzviertel · 02:14',
    difficulty: 'Normal',
    theme: 'bank',
    worldWidth: 1180,
    worldHeight: 410,
    skyTop: '#060c18',
    skyBottom: '#122038',
    fogColor: 'rgba(14, 24, 42, 0.35)',
    ambientDarkness: 0.52,
    exteriorEnd: 210,
    building: { x: 210, y: ROOF, w: 870, h: F0 - ROOF },
    extractionX: 110,
    spawn: { x: 132, y: F0 },
    cruiserX: 52,
    signText: 'NORDIC TRUST',
    signColor: '#f5b942',
    rooms: [
      // EG
      { id: 'bank_lobby', x: 216, y: F1 + SLAB_H, w: 314, h: F0 - F1 - SLAB_H, lit: true, name: 'Schalterhalle', wall: '#2e2b27', stripe: '#3d362d', floor: '#443d34', style: 'marble' },
      { id: 'bank_teller', x: 530, y: F1 + SLAB_H, w: 280, h: F0 - F1 - SLAB_H, lit: false, name: 'Kassenschalter', wall: '#292c30', stripe: '#383d42', floor: '#383530', style: 'wood' },
      { id: 'bank_back', x: 810, y: F1 + SLAB_H, w: 264, h: F0 - F1 - SLAB_H, lit: false, name: 'Tresor-Vorraum', wall: '#252a30', stripe: '#343c45', floor: '#333a42', style: 'steel' },
      // 1. OG
      { id: 'bank_office', x: 216, y: F2 + SLAB_H, w: 294, h: F1 - F2 - SLAB_H, lit: false, name: 'Direktionsbüro', wall: '#322b26', stripe: '#453a31', floor: '#3c2e24', style: 'wood' },
      { id: 'bank_hall1', x: 510, y: F2 + SLAB_H, w: 300, h: F1 - F2 - SLAB_H, lit: false, name: 'Galerie', wall: '#2c2f36', stripe: '#3b404a', floor: '#3a342c', style: 'marble' },
      { id: 'bank_security', x: 810, y: F2 + SLAB_H, w: 264, h: F1 - F2 - SLAB_H, lit: false, name: 'Überwachung', wall: '#202b30', stripe: '#2c3d45', floor: '#283238', style: 'tile' },
      // 2. OG
      { id: 'bank_board', x: 216, y: ROOF + SLAB_H, w: 344, h: F2 - ROOF - SLAB_H, lit: false, name: 'Konferenzsaal', wall: '#302c2b', stripe: '#423c3a', floor: '#382c24', style: 'wood' },
      { id: 'bank_vault', x: 560, y: ROOF + SLAB_H, w: 514, h: F2 - ROOF - SLAB_H, lit: false, name: 'Haupttresor', wall: '#24292e', stripe: '#333c44', floor: '#2c333a', style: 'steel' },
    ],
    // Solide Wände (Dach, Außenwände, Zwischenwände mit Lücken für Türen/Fenster)
    walls: [
      // Boden-Platten (Dach + 2 Zwischendecken)
      { x: 204, y: ROOF, w: 882, h: SLAB_H, solid: true, kind: 'slab' },
      { x: 210, y: F2, w: 870, h: SLAB_H, solid: true, kind: 'slab' },
      { x: 210, y: F1, w: 870, h: SLAB_H, solid: true, kind: 'slab' },
      { x: 0, y: F0, w: 1180, h: 38, solid: true, kind: 'ground' },
      // Außenwand rechts
      { x: 1072, y: ROOF, w: 12, h: F0 - ROOF, solid: true, kind: 'wall' },
      // Außenwand links mit Türöffnung EG und Fensteröffnungen OG1/OG2
      { x: 208, y: ROOF, w: 10, h: 38, solid: true, kind: 'wall' },
      { x: 208, y: ROOF + 68, w: 10, h: 20, solid: true, kind: 'wall' },
      { x: 208, y: F2, w: 10, h: 38, solid: true, kind: 'wall' },
      { x: 208, y: F2 + 68, w: 10, h: 20, solid: true, kind: 'wall' },
      { x: 208, y: F1, w: 10, h: 44, solid: true, kind: 'wall' },
      // Innenwände EG (mit Türöffnungen von 44px unten)
      { x: 526, y: F1 + SLAB_H, w: 8, h: F0 - F1 - SLAB_H - DOOR_H, solid: true, kind: 'wall' },
      { x: 806, y: F1 + SLAB_H, w: 8, h: F0 - F1 - SLAB_H - DOOR_H, solid: true, kind: 'wall' },
      // Innenwände 1. OG
      { x: 506, y: F2 + SLAB_H, w: 8, h: F1 - F2 - SLAB_H - DOOR_H, solid: true, kind: 'wall' },
      { x: 806, y: F2 + SLAB_H, w: 8, h: F1 - F2 - SLAB_H - DOOR_H, solid: true, kind: 'wall' },
      // Innenwände 2. OG
      { x: 556, y: ROOF + SLAB_H, w: 8, h: F2 - ROOF - SLAB_H - DOOR_H, solid: true, kind: 'wall' },
    ],
    // Leitern / Treppenschächte
    ladders: [
      { x: 472, yTop: F1, yBottom: F0 },
      { x: 960, yTop: F1, yBottom: F0 },
      { x: 320, yTop: F2, yBottom: F1 },
      { x: 750, yTop: F2, yBottom: F1 },
      { x: 1018, yTop: F2, yBottom: F1 },
    ],
    // Türen
    doors: [
      { id: 'd1', x: 208, y: F0 - DOOR_H, w: DOOR_W, h: DOOR_H, type: 'normal', hp: 1, state: 'closed', connects: ['bank_lobby'] },
      { id: 'd2', x: 526, y: F0 - DOOR_H, w: DOOR_W, h: DOOR_H, type: 'normal', hp: 1, state: 'closed', connects: ['bank_lobby', 'bank_teller'] },
      { id: 'd3', x: 806, y: F0 - DOOR_H, w: DOOR_W, h: DOOR_H, type: 'reinforced', hp: 2, state: 'closed', connects: ['bank_teller', 'bank_back'] },
      { id: 'd4', x: 506, y: F1 - DOOR_H, w: DOOR_W, h: DOOR_H, type: 'normal', hp: 1, state: 'closed', connects: ['bank_office', 'bank_hall1'] },
      { id: 'd5', x: 806, y: F1 - DOOR_H, w: DOOR_W, h: DOOR_H, type: 'locked', hp: 2, state: 'closed', connects: ['bank_hall1', 'bank_security'] },
      { id: 'd6', x: 556, y: F2 - DOOR_H, w: DOOR_W, h: DOOR_H, type: 'reinforced', hp: 2, state: 'closed', connects: ['bank_board', 'bank_vault'] },
    ],
    // Zerschießbare Glasfenster
    windows: [
      { id: 'w1', x: 210, y: F2 + 38, w: 6, h: 30, broken: false, connects: ['bank_office'] },
      { id: 'w2', x: 210, y: ROOF + 38, w: 6, h: 30, broken: false, connects: ['bank_board'] },
    ],
    // Möbel & Deckung
    props: [
      // Außen
      { x: 182, y: F0, type: 'bollard' },
      { x: 14, y: F0, type: 'streetlamp' },
      // EG
      { x: 310, y: F0, w: 38, h: 20, type: 'counter', cover: true },
      { x: 392, y: F0, w: 34, h: 18, type: 'sofa', cover: true },
      { x: 256, y: F0, type: 'plant' },
      { x: 590, y: F0, w: 46, h: 22, type: 'counter', cover: true },
      { x: 690, y: F0, w: 36, h: 20, type: 'desk', cover: true },
      { x: 860, y: F0, w: 28, h: 28, type: 'safe', cover: true },
      { x: 910, y: F0, type: 'cabinet' },
      // 1. OG
      { x: 250, y: F1, w: 44, h: 20, type: 'desk', cover: true },
      { x: 400, y: F1, w: 32, h: 18, type: 'sofa', cover: true },
      { x: 580, y: F1, w: 34, h: 22, type: 'planter', cover: true },
      { x: 660, y: F1, w: 36, h: 18, type: 'counter', cover: true },
      { x: 855, y: F1, w: 40, h: 22, type: 'server', cover: true },
      { x: 920, y: F1, w: 36, h: 20, type: 'desk', cover: true },
      // 2. OG
      { x: 290, y: F2, w: 68, h: 18, type: 'desk', cover: true },
      { x: 440, y: F2, w: 28, h: 22, type: 'cabinet', cover: true },
      { x: 620, y: F2, w: 42, h: 24, type: 'crate', cover: true },
      { x: 740, y: F2, w: 34, h: 30, type: 'safe', cover: true },
      { x: 880, y: F2, w: 44, h: 24, type: 'vault_door', cover: false },
      { x: 960, y: F2, w: 32, h: 22, type: 'gold_pallet', cover: true },
    ],
    // Innenlampen
    lights: [
      { x: 290, y: F1 + SLAB_H + 14, color: '#ffcb77', radius: 110, intensity: 0.24, room: 'bank_lobby' },
      { x: 445, y: F1 + SLAB_H + 14, color: '#ffcb77', radius: 100, intensity: 0.22, room: 'bank_lobby' },
      { x: 650, y: F1 + SLAB_H + 14, color: '#ffe0a3', radius: 120, intensity: 0.24, room: 'bank_teller' },
      { x: 920, y: F1 + SLAB_H + 14, color: '#a5d8ff', radius: 110, intensity: 0.22, room: 'bank_back' },
      { x: 350, y: F2 + SLAB_H + 14, color: '#ffb86c', radius: 120, intensity: 0.25, room: 'bank_office' },
      { x: 655, y: F2 + SLAB_H + 14, color: '#ffd98e', radius: 120, intensity: 0.22, room: 'bank_hall1' },
      { x: 930, y: F2 + SLAB_H + 14, color: '#7ee0c6', radius: 110, intensity: 0.22, room: 'bank_security' },
      { x: 380, y: ROOF + SLAB_H + 14, color: '#ffc978', radius: 130, intensity: 0.24, room: 'bank_board' },
      { x: 730, y: ROOF + SLAB_H + 14, color: '#ffd485', radius: 140, intensity: 0.24, room: 'bank_vault' },
      { x: 960, y: ROOF + SLAB_H + 14, color: '#ff9b54', radius: 115, intensity: 0.2, room: 'bank_vault' },
    ],
    // Hintergrundfenster der Bank-Fassade
    bgWindows: [
      { x: 260, y: F1 + 26, w: 28, h: 30 },
      { x: 350, y: F1 + 26, w: 28, h: 30 },
      { x: 440, y: F1 + 26, w: 28, h: 30 },
      { x: 610, y: F1 + 26, w: 28, h: 30 },
      { x: 700, y: F1 + 26, w: 28, h: 30 },
      { x: 270, y: F2 + 24, w: 28, h: 30 },
      { x: 390, y: F2 + 24, w: 28, h: 30 },
      { x: 590, y: F2 + 24, w: 28, h: 30 },
      { x: 690, y: F2 + 24, w: 28, h: 30 },
      { x: 320, y: ROOF + 24, w: 32, h: 28 },
      { x: 430, y: ROOF + 24, w: 32, h: 28 },
    ],
    // Geiseln
    hostages: [
      { id: 'h1', x: 642, y: F0, room: 'bank_teller' },
      { id: 'h2', x: 268, y: F1, room: 'bank_office' },
      { id: 'h3', x: 928, y: F2, room: 'bank_vault' },
    ],
    // Gegner
    enemies: [
      { id: 'e1', type: 'grunt', x: 370, y: F0, facing: -1, patrol: [330, 445], room: 'bank_lobby' },
      { id: 'e2', type: 'grunt', x: 610, y: F0, facing: -1, patrol: [560, 720], room: 'bank_teller' },
      { id: 'e3', type: 'shotgun', x: 910, y: F0, facing: -1, patrol: [850, 990], room: 'bank_back' },
      { id: 'e4', type: 'grunt', x: 380, y: F1, facing: 1, patrol: [290, 460], room: 'bank_office' },
      { id: 'e5', type: 'smg', x: 640, y: F1, facing: -1, patrol: [560, 740], room: 'bank_hall1' },
      { id: 'e6', type: 'shield_enemy', x: 890, y: F1, facing: -1, patrol: [850, 950], room: 'bank_security' },
      { id: 'e7', type: 'smg', x: 390, y: F2, facing: -1, patrol: [280, 490], room: 'bank_board' },
      { id: 'e8', type: 'shotgun', x: 700, y: F2, facing: -1, patrol: [620, 790], room: 'bank_vault' },
      { id: 'e9', type: 'executioner', x: 895, y: F2, facing: 1, patrol: [840, 915], room: 'bank_vault', targetHostage: 'h3' },
    ],
  };
}

function buildMetroLevel() {
  const F0 = FLOOR_Y.F0;
  const F1 = FLOOR_Y.F1;
  const F2 = FLOOR_Y.F2;
  const ROOF = FLOOR_Y.ROOF;

  return {
    id: 'metro',
    name: 'Metro Station',
    subtitle: 'U-Bahn-Linie 4 · 03:05',
    difficulty: 'Mittel',
    theme: 'metro',
    worldWidth: 1260,
    worldHeight: 410,
    skyTop: '#050b14',
    skyBottom: '#0f2133',
    fogColor: 'rgba(10, 26, 38, 0.36)',
    ambientDarkness: 0.56,
    exteriorEnd: 195,
    building: { x: 195, y: ROOF, w: 980, h: F0 - ROOF },
    extractionX: 102,
    spawn: { x: 126, y: F0 },
    cruiserX: 46,
    signText: 'METRO CENTRAL',
    signColor: '#38bdf8',
    rooms: [
      // EG: Bahnsteig & Zug
      { id: 'm_plat_l', x: 201, y: F1 + SLAB_H, w: 325, h: F0 - F1 - SLAB_H, lit: true, name: 'Bahnsteig West', wall: '#242e35', stripe: '#314450', floor: '#2f353b', style: 'tile' },
      { id: 'm_train', x: 526, y: F1 + SLAB_H, w: 344, h: F0 - F1 - SLAB_H, lit: false, name: 'Nachtzug', wall: '#272f38', stripe: '#384654', floor: '#343b42', style: 'metro_train' },
      { id: 'm_plat_r', x: 870, y: F1 + SLAB_H, w: 299, h: F0 - F1 - SLAB_H, lit: false, name: 'Bahnsteig Ost', wall: '#232c33', stripe: '#2f414d', floor: '#2d3338', style: 'tile' },
      // 1. OG: Ticket-Halle
      { id: 'm_ticket', x: 201, y: F2 + SLAB_H, w: 315, h: F1 - F2 - SLAB_H, lit: false, name: 'Kassenvorhalle', wall: '#283138', stripe: '#354852', floor: '#363b40', style: 'tile' },
      { id: 'm_concourse', x: 516, y: F2 + SLAB_H, w: 340, h: F1 - F2 - SLAB_H, lit: false, name: 'Passage', wall: '#262d33', stripe: '#3b4752', floor: '#33373d', style: 'tile' },
      { id: 'm_service', x: 856, y: F2 + SLAB_H, w: 313, h: F1 - F2 - SLAB_H, lit: false, name: 'Technikraum', wall: '#22282d', stripe: '#383d42', floor: '#2c3036', style: 'steel' },
      // 2. OG: Leitstand
      { id: 'm_control', x: 201, y: ROOF + SLAB_H, w: 460, h: F2 - ROOF - SLAB_H, lit: false, name: 'Leitwarte', wall: '#1f2b33', stripe: '#2d414d', floor: '#2d363d', style: 'steel' },
      { id: 'm_storage', x: 661, y: ROOF + SLAB_H, w: 508, h: F2 - ROOF - SLAB_H, lit: false, name: 'Depot & Ausgang', wall: '#252a2e', stripe: '#363f47', floor: '#2f3438', style: 'tile' },
    ],
    walls: [
      { x: 189, y: ROOF, w: 992, h: SLAB_H, solid: true, kind: 'slab' },
      { x: 195, y: F2, w: 980, h: SLAB_H, solid: true, kind: 'slab' },
      { x: 195, y: F1, w: 980, h: SLAB_H, solid: true, kind: 'slab' },
      { x: 0, y: F0, w: 1260, h: 38, solid: true, kind: 'ground' },
      { x: 1167, y: ROOF, w: 12, h: F0 - ROOF, solid: true, kind: 'wall' },
      // Außen links
      { x: 193, y: ROOF, w: 10, h: 38, solid: true, kind: 'wall' },
      { x: 193, y: ROOF + 68, w: 10, h: 20, solid: true, kind: 'wall' },
      { x: 193, y: F2, w: 10, h: 38, solid: true, kind: 'wall' },
      { x: 193, y: F2 + 68, w: 10, h: 20, solid: true, kind: 'wall' },
      { x: 193, y: F1, w: 10, h: 44, solid: true, kind: 'wall' },
      // Innenwände EG
      { x: 522, y: F1 + SLAB_H, w: 8, h: F0 - F1 - SLAB_H - DOOR_H, solid: true, kind: 'wall' },
      { x: 866, y: F1 + SLAB_H, w: 8, h: F0 - F1 - SLAB_H - DOOR_H, solid: true, kind: 'wall' },
      // Innenwände 1. OG
      { x: 512, y: F2 + SLAB_H, w: 8, h: F1 - F2 - SLAB_H - DOOR_H, solid: true, kind: 'wall' },
      { x: 852, y: F2 + SLAB_H, w: 8, h: F1 - F2 - SLAB_H - DOOR_H, solid: true, kind: 'wall' },
      // Innenwände 2. OG
      { x: 657, y: ROOF + SLAB_H, w: 8, h: F2 - ROOF - SLAB_H - DOOR_H, solid: true, kind: 'wall' },
    ],
    ladders: [
      { x: 420, yTop: F1, yBottom: F0 },
      { x: 1030, yTop: F1, yBottom: F0 },
      { x: 270, yTop: F2, yBottom: F1 },
      { x: 700, yTop: F2, yBottom: F1 },
      { x: 1090, yTop: F2, yBottom: F1 },
    ],
    doors: [
      { id: 'md1', x: 193, y: F0 - DOOR_H, w: DOOR_W, h: DOOR_H, type: 'normal', hp: 1, state: 'closed', connects: ['m_plat_l'] },
      { id: 'md2', x: 522, y: F0 - DOOR_H, w: DOOR_W, h: DOOR_H, type: 'reinforced', hp: 2, state: 'closed', connects: ['m_plat_l', 'm_train'] },
      { id: 'md3', x: 866, y: F0 - DOOR_H, w: DOOR_W, h: DOOR_H, type: 'normal', hp: 1, state: 'closed', connects: ['m_train', 'm_plat_r'] },
      { id: 'md4', x: 512, y: F1 - DOOR_H, w: DOOR_W, h: DOOR_H, type: 'normal', hp: 1, state: 'closed', connects: ['m_ticket', 'm_concourse'] },
      { id: 'md5', x: 852, y: F1 - DOOR_H, w: DOOR_W, h: DOOR_H, type: 'locked', hp: 2, state: 'closed', connects: ['m_concourse', 'm_service'] },
      { id: 'md6', x: 657, y: F2 - DOOR_H, w: DOOR_W, h: DOOR_H, type: 'reinforced', hp: 2, state: 'closed', connects: ['m_control', 'm_storage'] },
    ],
    windows: [
      { id: 'mw1', x: 195, y: F2 + 38, w: 6, h: 30, broken: false, connects: ['m_ticket'] },
      { id: 'mw2', x: 195, y: ROOF + 38, w: 6, h: 30, broken: false, connects: ['m_control'] },
    ],
    props: [
      { x: 170, y: F0, type: 'bollard' },
      { x: 12, y: F0, type: 'streetlamp' },
      // EG
      { x: 280, y: F0, w: 42, h: 16, type: 'bench', cover: true },
      { x: 356, y: F0, w: 28, h: 28, type: 'vending', cover: true },
      { x: 590, y: F0, w: 40, h: 16, type: 'bench', cover: true },
      { x: 740, y: F0, w: 40, h: 16, type: 'bench', cover: true },
      { x: 920, y: F0, w: 32, h: 24, type: 'crate', cover: true },
      // 1. OG
      { x: 340, y: F1, w: 36, h: 20, type: 'counter', cover: true },
      { x: 428, y: F1, w: 26, h: 20, type: 'turnstile', cover: true },
      { x: 570, y: F1, w: 34, h: 20, type: 'turnstile', cover: true },
      { x: 760, y: F1, w: 28, h: 28, type: 'vending', cover: true },
      { x: 925, y: F1, w: 40, h: 24, type: 'server', cover: true },
      { x: 990, y: F1, w: 30, h: 20, type: 'crate', cover: true },
      // 2. OG
      { x: 310, y: F2, w: 50, h: 20, type: 'desk', cover: true },
      { x: 460, y: F2, w: 40, h: 24, type: 'server', cover: true },
      { x: 560, y: F2, w: 36, h: 18, type: 'desk', cover: true },
      { x: 740, y: F2, w: 44, h: 24, type: 'crate', cover: true },
      { x: 890, y: F2, w: 36, h: 22, type: 'barrel', cover: true },
      { x: 980, y: F2, w: 42, h: 24, type: 'crate', cover: true },
    ],
    lights: [
      { x: 310, y: F1 + SLAB_H + 10, color: '#9ee7ff', radius: 130, intensity: 0.22, room: 'm_plat_l' },
      { x: 640, y: F1 + SLAB_H + 12, color: '#ffe4ad', radius: 130, intensity: 0.24, room: 'm_train' },
      { x: 800, y: F1 + SLAB_H + 12, color: '#ffe4ad', radius: 120, intensity: 0.22, room: 'm_train' },
      { x: 1010, y: F1 + SLAB_H + 10, color: '#9ee7ff', radius: 125, intensity: 0.22, room: 'm_plat_r' },
      { x: 340, y: F2 + SLAB_H + 12, color: '#ffc978', radius: 130, intensity: 0.23, room: 'm_ticket' },
      { x: 685, y: F2 + SLAB_H + 12, color: '#a5f3fc', radius: 135, intensity: 0.2, room: 'm_concourse' },
      { x: 1000, y: F2 + SLAB_H + 12, color: '#fdba74', radius: 125, intensity: 0.22, room: 'm_service' },
      { x: 420, y: ROOF + SLAB_H + 12, color: '#7dd3fc', radius: 145, intensity: 0.23, room: 'm_control' },
      { x: 900, y: ROOF + SLAB_H + 12, color: '#ffd085', radius: 145, intensity: 0.22, room: 'm_storage' },
    ],
    bgWindows: [
      { x: 250, y: F1 + 28, w: 34, h: 24 },
      { x: 950, y: F1 + 28, w: 34, h: 24 },
      { x: 320, y: F2 + 24, w: 32, h: 24 },
      { x: 590, y: F2 + 24, w: 32, h: 24 },
      { x: 360, y: ROOF + 22, w: 48, h: 24 },
      { x: 470, y: ROOF + 22, w: 48, h: 24 },
    ],
    hostages: [
      { id: 'mh1', x: 675, y: F0, room: 'm_train' },
      { id: 'mh2', x: 388, y: F1, room: 'm_ticket' },
      { id: 'mh3', x: 955, y: F1, room: 'm_service' },
      { id: 'mh4', x: 950, y: F2, room: 'm_storage' },
    ],
    enemies: [
      { id: 'me1', type: 'grunt', x: 330, y: F0, facing: -1, patrol: [260, 405], room: 'm_plat_l' },
      { id: 'me2', type: 'smg', x: 615, y: F0, facing: -1, patrol: [560, 725], room: 'm_train' },
      { id: 'me3', type: 'grunt', x: 805, y: F0, facing: -1, patrol: [755, 845], room: 'm_train' },
      { id: 'me4', type: 'shotgun', x: 965, y: F0, facing: -1, patrol: [910, 1080], room: 'm_plat_r' },
      { id: 'me5', type: 'grunt', x: 330, y: F1, facing: 1, patrol: [260, 430], room: 'm_ticket' },
      { id: 'me6', type: 'smg', x: 620, y: F1, facing: -1, patrol: [555, 760], room: 'm_concourse' },
      { id: 'me7', type: 'shield_enemy', x: 810, y: F1, facing: -1, patrol: [740, 835], room: 'm_concourse' },
      { id: 'me8', type: 'shotgun', x: 930, y: F1, facing: -1, patrol: [890, 1040], room: 'm_service' },
      { id: 'me9', type: 'smg', x: 380, y: F2, facing: -1, patrol: [260, 500], room: 'm_control' },
      { id: 'me10', type: 'grunt', x: 560, y: F2, facing: -1, patrol: [480, 620], room: 'm_control' },
      { id: 'me11', type: 'shield_enemy', x: 780, y: F2, facing: -1, patrol: [720, 860], room: 'm_storage' },
      { id: 'me12', type: 'executioner', x: 920, y: F2, facing: 1, patrol: [865, 938], room: 'm_storage', targetHostage: 'mh4' },
    ],
  };
}

function buildWarehouseLevel() {
  const F0 = FLOOR_Y.F0;
  const F1 = FLOOR_Y.F1;
  const F2 = FLOOR_Y.F2;
  const ROOF = FLOOR_Y.ROOF;

  return {
    id: 'warehouse',
    name: 'Harbor Warehouse',
    subtitle: 'Containerhafen Pier 9 · 04:18',
    difficulty: 'Hart',
    theme: 'warehouse',
    worldWidth: 1320,
    worldHeight: 410,
    skyTop: '#060a12',
    skyBottom: '#152230',
    fogColor: 'rgba(18, 28, 38, 0.38)',
    ambientDarkness: 0.58,
    exteriorEnd: 205,
    building: { x: 205, y: ROOF, w: 1030, h: F0 - ROOF },
    extractionX: 108,
    spawn: { x: 130, y: F0 },
    cruiserX: 48,
    signText: 'PIER 9 FREIGHT',
    signColor: '#f97316',
    rooms: [
      // EG: Laderampe
      { id: 'w_bay', x: 211, y: F1 + SLAB_H, w: 345, h: F0 - F1 - SLAB_H, lit: true, name: 'Laderampe', wall: '#282625', stripe: '#38332f', floor: '#33312e', style: 'concrete' },
      { id: 'w_cargo', x: 556, y: F1 + SLAB_H, w: 340, h: F0 - F1 - SLAB_H, lit: false, name: 'Containerhalle', wall: '#22282d', stripe: '#2e3a42', floor: '#2f3235', style: 'steel' },
      { id: 'w_dock', x: 896, y: F1 + SLAB_H, w: 333, h: F0 - F1 - SLAB_H, lit: false, name: 'Gefahrgutlager', wall: '#2c2522', stripe: '#40342e', floor: '#302c29', style: 'concrete' },
      // 1. OG: Laufstege
      { id: 'w_cat_l', x: 211, y: F2 + SLAB_H, w: 345, h: F1 - F2 - SLAB_H, lit: false, name: 'Laufsteg West', wall: '#25292e', stripe: '#353d45', floor: '#383b3f', style: 'steel' },
      { id: 'w_office', x: 556, y: F2 + SLAB_H, w: 340, h: F1 - F2 - SLAB_H, lit: false, name: 'Lagerleitung', wall: '#2d2925', stripe: '#423b34', floor: '#3a332a', style: 'wood' },
      { id: 'w_cat_r', x: 896, y: F2 + SLAB_H, w: 333, h: F1 - F2 - SLAB_H, lit: false, name: 'Kranbühne', wall: '#23282e', stripe: '#323c47', floor: '#32363b', style: 'steel' },
      // 2. OG: Zwischendeck
      { id: 'w_mezz_l', x: 211, y: ROOF + SLAB_H, w: 500, h: F2 - ROOF - SLAB_H, lit: false, name: 'Waffenlager', wall: '#292422', stripe: '#3d332e', floor: '#332e2c', style: 'concrete' },
      { id: 'w_mezz_r', x: 711, y: ROOF + SLAB_H, w: 518, h: F2 - ROOF - SLAB_H, lit: false, name: 'Syndikat-Büro', wall: '#22262c', stripe: '#333a45', floor: '#2f3238', style: 'steel' },
    ],
    walls: [
      { x: 199, y: ROOF, w: 1042, h: SLAB_H, solid: true, kind: 'slab' },
      { x: 205, y: F2, w: 1030, h: SLAB_H, solid: true, kind: 'slab' },
      { x: 205, y: F1, w: 1030, h: SLAB_H, solid: true, kind: 'slab' },
      { x: 0, y: F0, w: 1320, h: 38, solid: true, kind: 'ground' },
      { x: 1227, y: ROOF, w: 12, h: F0 - ROOF, solid: true, kind: 'wall' },
      // Außen links
      { x: 203, y: ROOF, w: 10, h: 38, solid: true, kind: 'wall' },
      { x: 203, y: ROOF + 68, w: 10, h: 20, solid: true, kind: 'wall' },
      { x: 203, y: F2, w: 10, h: 38, solid: true, kind: 'wall' },
      { x: 203, y: F2 + 68, w: 10, h: 20, solid: true, kind: 'wall' },
      { x: 203, y: F1, w: 10, h: 44, solid: true, kind: 'wall' },
      // Innenwände EG
      { x: 552, y: F1 + SLAB_H, w: 8, h: F0 - F1 - SLAB_H - DOOR_H, solid: true, kind: 'wall' },
      { x: 892, y: F1 + SLAB_H, w: 8, h: F0 - F1 - SLAB_H - DOOR_H, solid: true, kind: 'wall' },
      // Innenwände 1. OG
      { x: 552, y: F2 + SLAB_H, w: 8, h: F1 - F2 - SLAB_H - DOOR_H, solid: true, kind: 'wall' },
      { x: 892, y: F2 + SLAB_H, w: 8, h: F1 - F2 - SLAB_H - DOOR_H, solid: true, kind: 'wall' },
      // Innenwände 2. OG
      { x: 707, y: ROOF + SLAB_H, w: 8, h: F2 - ROOF - SLAB_H - DOOR_H, solid: true, kind: 'wall' },
    ],
    ladders: [
      { x: 465, yTop: F1, yBottom: F0 },
      { x: 1120, yTop: F1, yBottom: F0 },
      { x: 295, yTop: F2, yBottom: F1 },
      { x: 790, yTop: F2, yBottom: F1 },
      { x: 1150, yTop: F2, yBottom: F1 },
    ],
    doors: [
      { id: 'wd1', x: 203, y: F0 - DOOR_H, w: DOOR_W, h: DOOR_H, type: 'reinforced', hp: 2, state: 'closed', connects: ['w_bay'] },
      { id: 'wd2', x: 552, y: F0 - DOOR_H, w: DOOR_W, h: DOOR_H, type: 'normal', hp: 1, state: 'closed', connects: ['w_bay', 'w_cargo'] },
      { id: 'wd3', x: 892, y: F0 - DOOR_H, w: DOOR_W, h: DOOR_H, type: 'locked', hp: 2, state: 'closed', connects: ['w_cargo', 'w_dock'] },
      { id: 'wd4', x: 552, y: F1 - DOOR_H, w: DOOR_W, h: DOOR_H, type: 'reinforced', hp: 2, state: 'closed', connects: ['w_cat_l', 'w_office'] },
      { id: 'wd5', x: 892, y: F1 - DOOR_H, w: DOOR_W, h: DOOR_H, type: 'locked', hp: 2, state: 'closed', connects: ['w_office', 'w_cat_r'] },
      { id: 'wd6', x: 707, y: F2 - DOOR_H, w: DOOR_W, h: DOOR_H, type: 'reinforced', hp: 2, state: 'closed', connects: ['w_mezz_l', 'w_mezz_r'] },
    ],
    windows: [
      { id: 'ww1', x: 205, y: F2 + 38, w: 6, h: 30, broken: false, connects: ['w_cat_l'] },
      { id: 'ww2', x: 205, y: ROOF + 38, w: 6, h: 30, broken: false, connects: ['w_mezz_l'] },
    ],
    props: [
      { x: 174, y: F0, type: 'bollard' },
      { x: 16, y: F0, type: 'streetlamp' },
      // EG
      { x: 290, y: F0, w: 42, h: 24, type: 'crate', cover: true },
      { x: 380, y: F0, w: 28, h: 22, type: 'barrel', cover: true },
      { x: 615, y: F0, w: 56, h: 28, type: 'container_box', cover: true },
      { x: 745, y: F0, w: 42, h: 24, type: 'crate', cover: true },
      { x: 960, y: F0, w: 30, h: 22, type: 'barrel', cover: true },
      { x: 1030, y: F0, w: 44, h: 24, type: 'crate', cover: true },
      // 1. OG
      { x: 365, y: F1, w: 42, h: 24, type: 'crate', cover: true },
      { x: 460, y: F1, w: 28, h: 22, type: 'barrel', cover: true },
      { x: 610, y: F1, w: 46, h: 20, type: 'desk', cover: true },
      { x: 710, y: F1, w: 32, h: 24, type: 'cabinet', cover: true },
      { x: 960, y: F1, w: 42, h: 24, type: 'crate', cover: true },
      { x: 1050, y: F1, w: 34, h: 22, type: 'barrel', cover: true },
      // 2. OG
      { x: 300, y: F2, w: 46, h: 24, type: 'crate', cover: true },
      { x: 440, y: F2, w: 54, h: 26, type: 'container_box', cover: true },
      { x: 590, y: F2, w: 38, h: 22, type: 'barrel', cover: true },
      { x: 820, y: F2, w: 44, h: 20, type: 'desk', cover: true },
      { x: 940, y: F2, w: 36, h: 28, type: 'safe', cover: true },
      { x: 1055, y: F2, w: 44, h: 24, type: 'crate', cover: true },
    ],
    lights: [
      { x: 340, y: F1 + SLAB_H + 10, color: '#ffae52', radius: 135, intensity: 0.24, room: 'w_bay' },
      { x: 720, y: F1 + SLAB_H + 10, color: '#ffc266', radius: 140, intensity: 0.22, room: 'w_cargo' },
      { x: 1050, y: F1 + SLAB_H + 10, color: '#fb923c', radius: 135, intensity: 0.24, room: 'w_dock' },
      { x: 370, y: F2 + SLAB_H + 10, color: '#fbbf24', radius: 135, intensity: 0.22, room: 'w_cat_l' },
      { x: 720, y: F2 + SLAB_H + 10, color: '#fde68a', radius: 135, intensity: 0.24, room: 'w_office' },
      { x: 1050, y: F2 + SLAB_H + 10, color: '#93c5fd', radius: 135, intensity: 0.22, room: 'w_cat_r' },
      { x: 460, y: ROOF + SLAB_H + 10, color: '#fb923c', radius: 155, intensity: 0.24, room: 'w_mezz_l' },
      { x: 980, y: ROOF + SLAB_H + 10, color: '#fda4af', radius: 155, intensity: 0.23, room: 'w_mezz_r' },
    ],
    bgWindows: [
      { x: 270, y: F1 + 22, w: 36, h: 20 },
      { x: 400, y: F1 + 22, w: 36, h: 20 },
      { x: 650, y: F1 + 22, w: 40, h: 20 },
      { x: 630, y: F2 + 22, w: 38, h: 22 },
      { x: 740, y: F2 + 22, w: 38, h: 22 },
      { x: 340, y: ROOF + 20, w: 42, h: 18 },
      { x: 840, y: ROOF + 20, w: 42, h: 18 },
    ],
    hostages: [
      { id: 'wh1', x: 705, y: F0, room: 'w_cargo' },
      { id: 'wh2', x: 1090, y: F0, room: 'w_dock' },
      { id: 'wh3', x: 670, y: F1, room: 'w_office' },
      { id: 'wh4', x: 380, y: F2, room: 'w_mezz_l' },
      { id: 'wh5', x: 1010, y: F2, room: 'w_mezz_r' },
    ],
    enemies: [
      { id: 'we1', type: 'grunt', x: 340, y: F0, facing: -1, patrol: [260, 440], room: 'w_bay' },
      { id: 'we2', type: 'smg', x: 445, y: F0, facing: -1, patrol: [370, 520], room: 'w_bay' },
      { id: 'we3', type: 'shotgun', x: 675, y: F0, facing: -1, patrol: [600, 810], room: 'w_cargo' },
      { id: 'we4', type: 'shield_enemy', x: 830, y: F0, facing: -1, patrol: [760, 875], room: 'w_cargo' },
      { id: 'we5', type: 'smg', x: 990, y: F0, facing: -1, patrol: [930, 1080], room: 'w_dock' },
      { id: 'we6', type: 'executioner', x: 1060, y: F0, facing: 1, patrol: [1020, 1075], room: 'w_dock', targetHostage: 'wh2' },
      { id: 'we7', type: 'grunt', x: 390, y: F1, facing: 1, patrol: [310, 500], room: 'w_cat_l' },
      { id: 'we8', type: 'shotgun', x: 640, y: F1, facing: -1, patrol: [590, 760], room: 'w_office' },
      { id: 'we9', type: 'smg', x: 980, y: F1, facing: -1, patrol: [930, 1100], room: 'w_cat_r' },
      { id: 'we10', type: 'shield_enemy', x: 1080, y: F1, facing: -1, patrol: [1000, 1140], room: 'w_cat_r' },
      { id: 'we11', type: 'smg', x: 340, y: F2, facing: -1, patrol: [260, 490], room: 'w_mezz_l' },
      { id: 'we12', type: 'shotgun', x: 560, y: F2, facing: -1, patrol: [480, 670], room: 'w_mezz_l' },
      { id: 'we13', type: 'grunt', x: 780, y: F2, facing: -1, patrol: [730, 880], room: 'w_mezz_r' },
      { id: 'we14', type: 'shield_enemy', x: 910, y: F2, facing: -1, patrol: [840, 975], room: 'w_mezz_r' },
      { id: 'we15', type: 'executioner', x: 985, y: F2, facing: 1, patrol: [940, 1000], room: 'w_mezz_r', targetHostage: 'wh5' },
    ],
  };
}

export const LEVELS = [
  buildBankLevel(),
  buildMetroLevel(),
  buildWarehouseLevel(),
];

export function cloneLevel(levelId) {
  const src = LEVELS.find((l) => l.id === levelId) || LEVELS[0];
  return JSON.parse(JSON.stringify(src));
}
