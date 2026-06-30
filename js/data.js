/* =====================================================================
 * data.js — game content: classes, spells, items, gear, enemies, maps
 * ===================================================================== */
(function () {
  'use strict';
  const FF = (window.FF = window.FF || {});

  /* ---------------- Tile legend ----------------
   * key: sprite name, solid: blocks walking, enc: encounter weight (0 = none)
   */
  FF.TILES = {
    '.': { key: 'grass', enc: 1 },
    f: { key: 'forest', enc: 2 },
    M: { key: 'mountain', solid: true },
    w: { key: 'water', solid: true },
    W: { key: 'deep', solid: true },
    r: { key: 'road', enc: 0 },
    s: { key: 'sand', enc: 1 },
    b: { key: 'bridge', enc: 0 },
    T: { key: 'town', enc: 0 }, // warp tile (overworld)
    C: { key: 'castle', enc: 0 }, // warp tile (overworld)
    '#': { key: 'wall', solid: true },
    o: { key: 'floor', enc: 0 },
    D: { key: 'door', enc: 0 }, // warp
    I: { key: 'inn', solid: true },
    $: { key: 'shop', solid: true },
    p: { key: 'pillar', solid: true },
    H: { key: 'throne', solid: true },
    '>': { key: 'stairs', enc: 0 }, // warp
    L: { key: 'lava', solid: true },
    '%': { key: 'darkfloor', enc: 2 },
    X: { key: 'darkwall', solid: true },
  };

  /* ---------------- Spells ---------------- */
  FF.SPELLS = {
    cure: { id: 'cure', name: 'CURE', school: 'white', cost: 4, kind: 'heal', target: 'ally', power: 22, scale: 1.4, field: true, color: '#7dd66b' },
    cura: { id: 'cura', name: 'CURA', school: 'white', cost: 12, kind: 'heal', target: 'ally', power: 60, scale: 2.0, field: true, color: '#7dd66b' },
    dia: { id: 'dia', name: 'DIA', school: 'white', cost: 6, kind: 'dmg', target: 'enemy', element: 'holy', power: 18, scale: 1.5, color: '#fff0a0' },
    fire: { id: 'fire', name: 'FIRE', school: 'black', cost: 5, kind: 'dmg', target: 'enemy', element: 'fire', power: 16, scale: 1.5, color: '#f08020' },
    blizzard: { id: 'blizzard', name: 'BLIZZARD', school: 'black', cost: 5, kind: 'dmg', target: 'enemy', element: 'ice', power: 16, scale: 1.5, color: '#7fd0ff' },
    thunder: { id: 'thunder', name: 'THUNDER', school: 'black', cost: 5, kind: 'dmg', target: 'enemy', element: 'thunder', power: 18, scale: 1.6, color: '#f4f04a' },
    fira: { id: 'fira', name: 'FIRA', school: 'black', cost: 14, kind: 'dmg', target: 'enemies', element: 'fire', power: 24, scale: 1.5, color: '#f08020' },
  };

  /* ---------------- Items ---------------- */
  FF.ITEMS = {
    potion: { id: 'potion', name: 'POTION', kind: 'item', use: 'heal', amount: 60, price: 40, target: 'ally', field: true, battle: true, desc: 'Restore 60 HP' },
    hipotion: { id: 'hipotion', name: 'HI-POTION', kind: 'item', use: 'heal', amount: 250, price: 200, target: 'ally', field: true, battle: true, desc: 'Restore 250 HP' },
    ether: { id: 'ether', name: 'ETHER', kind: 'item', use: 'mp', amount: 40, price: 120, target: 'ally', field: true, battle: true, desc: 'Restore 40 MP' },
    phoenix: { id: 'phoenix', name: 'PHOENIX DOWN', kind: 'item', use: 'revive', amount: 0.5, price: 300, target: 'ally', field: true, battle: true, desc: 'Revive a fallen ally' },
  };

  /* ---------------- Equipment ---------------- */
  FF.GEAR = {
    // weapons
    dagger: { id: 'dagger', name: 'DAGGER', slot: 'weapon', wtype: 'dagger', atk: 3, price: 50 },
    short_sword: { id: 'short_sword', name: 'SHORT SWORD', slot: 'weapon', wtype: 'sword', atk: 6, price: 120 },
    broadsword: { id: 'broadsword', name: 'BROADSWORD', slot: 'weapon', wtype: 'sword', atk: 13, price: 420 },
    flame_sword: { id: 'flame_sword', name: 'FLAME BLADE', slot: 'weapon', wtype: 'sword', atk: 20, element: 'fire', price: 1200 },
    rapier: { id: 'rapier', name: 'RAPIER', slot: 'weapon', wtype: 'dagger', atk: 10, price: 320 },
    wood_staff: { id: 'wood_staff', name: 'WOOD STAFF', slot: 'weapon', wtype: 'staff', atk: 2, mag: 1, price: 40 },
    oak_staff: { id: 'oak_staff', name: 'OAK STAFF', slot: 'weapon', wtype: 'staff', atk: 4, mag: 3, price: 220 },
    wizard_rod: { id: 'wizard_rod', name: 'WIZARD ROD', slot: 'weapon', wtype: 'staff', atk: 6, mag: 7, price: 700 },
    // armor
    robe: { id: 'robe', name: 'ROBE', slot: 'armor', atype: 'robe', def: 1, price: 20 },
    leather: { id: 'leather', name: 'LEATHER ARMOR', slot: 'armor', atype: 'light', def: 4, price: 60 },
    chain: { id: 'chain', name: 'CHAIN MAIL', slot: 'armor', atype: 'heavy', def: 9, price: 260 },
    plate: { id: 'plate', name: 'PLATE MAIL', slot: 'armor', atype: 'heavy', def: 18, price: 820 },
    silk_robe: { id: 'silk_robe', name: 'SILK ROBE', slot: 'armor', atype: 'robe', def: 6, price: 200 },
    bracer: { id: 'bracer', name: 'IRON BRACER', slot: 'armor', atype: 'light', def: 7, price: 200 },
  };

  /* ---------------- Classes / starting party ---------------- */
  FF.CLASSES = {
    knight: {
      job: 'KNIGHT', sprite: 'hero.knight',
      base: { maxhp: 42, maxmp: 0, str: 12, def: 8, mag: 0, spd: 8 },
      grow: { maxhp: 9, maxmp: 0, str: 2, def: 1.6, mag: 0, spd: 0.6 },
      wtypes: ['sword', 'dagger'], atypes: ['heavy', 'light'],
      spells: [], learn: {},
      start: { weapon: 'short_sword', armor: 'leather' },
    },
    white: {
      job: 'W.MAGE', sprite: 'hero.white',
      base: { maxhp: 28, maxmp: 16, str: 6, def: 5, mag: 12, spd: 9 },
      grow: { maxhp: 6, maxmp: 6, str: 0.8, def: 1.1, mag: 2, spd: 0.8 },
      wtypes: ['staff'], atypes: ['robe', 'light'],
      spells: ['cure'], learn: { 3: 'dia', 5: 'cura' },
      start: { weapon: 'wood_staff', armor: 'robe' },
    },
    black: {
      job: 'B.MAGE', sprite: 'hero.black',
      base: { maxhp: 24, maxmp: 18, str: 5, def: 4, mag: 14, spd: 10 },
      grow: { maxhp: 5, maxmp: 7, str: 0.5, def: 0.9, mag: 2.3, spd: 1 },
      wtypes: ['staff', 'dagger'], atypes: ['robe'],
      spells: ['fire'], learn: { 3: 'blizzard', 5: 'thunder', 7: 'fira' },
      start: { weapon: 'wood_staff', armor: 'robe' },
    },
    thief: {
      job: 'THIEF', sprite: 'hero.thief',
      base: { maxhp: 34, maxmp: 0, str: 10, def: 6, mag: 0, spd: 14 },
      grow: { maxhp: 7, maxmp: 0, str: 1.8, def: 1.2, mag: 0, spd: 1.3 },
      wtypes: ['dagger', 'sword'], atypes: ['light'],
      spells: [], learn: {},
      start: { weapon: 'dagger', armor: 'leather' },
    },
  };

  // Default party roster created on New Game
  FF.STARTING_PARTY = [
    { name: 'ROLAND', cls: 'knight' },
    { name: 'SERA', cls: 'white' },
    { name: 'ZALE', cls: 'black' },
    { name: 'FINN', cls: 'thief' },
  ];

  /* ---------------- Enemies ---------------- */
  FF.ENEMIES = {
    imp: { id: 'imp', name: 'IMP', sprite: 'enemy.imp', maxhp: 14, atk: 7, def: 3, spd: 7, exp: 8, gil: 6 },
    goblin: { id: 'goblin', name: 'GOBLIN', sprite: 'enemy.goblin', maxhp: 22, atk: 9, def: 4, spd: 6, exp: 13, gil: 10 },
    bat: { id: 'bat', name: 'VAMP BAT', sprite: 'enemy.bat', maxhp: 11, atk: 6, def: 2, spd: 16, exp: 7, gil: 5 },
    wolf: { id: 'wolf', name: 'WOLF', sprite: 'enemy.wolf', maxhp: 19, atk: 11, def: 3, spd: 13, exp: 15, gil: 9, weak: ['fire'] },
    ooze: { id: 'ooze', name: 'OOZE', sprite: 'enemy.ooze', maxhp: 28, atk: 8, def: 9, spd: 4, exp: 18, gil: 14, weak: ['fire'], resist: ['ice'] },
    skeleton: { id: 'skeleton', name: 'SKELETON', sprite: 'enemy.skeleton', maxhp: 26, atk: 12, def: 6, spd: 7, exp: 24, gil: 16, weak: ['holy', 'fire'] },
    hound: { id: 'hound', name: 'HELLHOUND', sprite: 'enemy.hound', maxhp: 38, atk: 15, def: 6, spd: 12, exp: 34, gil: 26, weak: ['ice'], resist: ['fire'], atkElement: 'fire' },
    poison: { id: 'poison', name: 'NIGHT OOZE', sprite: 'enemy.poison', maxhp: 40, atk: 12, def: 11, spd: 5, exp: 30, gil: 22, weak: ['fire'] },
    ogre: { id: 'ogre', name: 'OGRE', sprite: 'enemy.ogre', maxhp: 70, atk: 19, def: 9, spd: 6, exp: 70, gil: 60, weak: ['ice'] },
    chaos: {
      id: 'chaos', name: 'CHAOS', sprite: 'boss.chaos', boss: true,
      maxhp: 640, atk: 26, def: 13, spd: 11, mag: 26, exp: 0, gil: 0,
      resist: [], weak: [],
    },
  };

  /* ---------------- Encounter formations ---------------- */
  FF.FORMATIONS = {
    overworld: [
      ['imp'], ['imp', 'imp'], ['imp', 'imp', 'imp'],
      ['bat', 'bat'], ['bat', 'bat', 'bat'],
      ['goblin'], ['goblin', 'imp'], ['goblin', 'goblin'],
      ['wolf'], ['wolf', 'wolf'], ['wolf', 'imp', 'imp'],
      ['ooze'], ['skeleton'], ['goblin', 'goblin', 'imp'],
    ],
    shrine: [
      ['skeleton', 'skeleton'], ['skeleton', 'skeleton', 'skeleton'],
      ['hound'], ['hound', 'hound'], ['hound', 'skeleton'],
      ['poison'], ['poison', 'skeleton'], ['poison', 'poison'],
      ['ogre'], ['ogre', 'skeleton'], ['ogre', 'hound'],
    ],
  };

  /* ---------------- Shops ---------------- */
  FF.SHOPS = {
    town: {
      name: 'CORNELIA SHOP',
      stock: [
        'potion', 'hipotion', 'ether', 'phoenix',
        'short_sword', 'broadsword', 'rapier', 'flame_sword',
        'oak_staff', 'wizard_rod',
        'leather', 'chain', 'plate', 'silk_robe', 'bracer',
      ],
    },
  };

  /* ---------------- Maps ---------------- */
  function rows(str) { return str.replace(/^\n/, '').replace(/\n$/, '').split('\n'); }

  // ---- Town interior (20 x 13) ----
  const TOWN_ROWS = rows(`
####################
#..................#
#.I....p..p.....$..#
#.I.....HH......$..#
#......p..p........#
#..................#
#..................#
#..................#
#..................#
#..................#
#..................#
#..................#
#########DD#########
`);

  // ---- Shrine of Chaos (24 x 18) ----
  const SHRINE_ROWS = rows(`
XXXXXXXXXXXXXXXXXXXXXXXX
X%%%%%%%%%%%%%%%%%%%%%%X
X%%%%%%%%%HHHH%%%%%%%%%X
X%%%%%%%%%%%%%%%%%%%%%%X
X%%%%pp%%%%%%%%%%pp%%%%X
X%%%%%%%%%%%%%%%%%%%%%%X
X%%%LLLL%%%%%%%%LLLL%%%X
X%%%%%%%%%%%%%%%%%%%%%%X
X%%%%%%%%%%%%%%%%%%%%%%X
X%%%%pp%%%%%%%%%%pp%%%%X
X%%%%%%%%%%%%%%%%%%%%%%X
X%%%LLLL%%%%%%%%LLLL%%%X
X%%%%%%%%%%%%%%%%%%%%%%X
X%%%%%%%%%%%%%%%%%%%%%%X
X%%%%pp%%%%%%%%%%pp%%%%X
X%%%%%%%%%%%%%%%%%%%%%%X
X%%%%%%%%%%%%%%%%%%%%%%X
XXXXXXXXXXX>>XXXXXXXXXXX
`);

  // ---- Overworld (generated) ----
  function genOverworld() {
    const W = 44, H = 34;
    const tx = 14, ty = 22; // town tile
    const sx = 28, sy = 6; // shrine tile
    const g = [];
    for (let y = 0; y < H; y++) {
      const row = [];
      for (let x = 0; x < W; x++) {
        const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
        let t;
        if (edge === 0) t = 'W';
        else if (edge === 1) t = 'w';
        else if (edge === 2) t = (FF._noise(x, y) > 0.4 ? 's' : 'w');
        else {
          const n = FF._noise(x * 0.6, y * 0.6);
          const m = FF._noise(x * 0.4 + 50, y * 0.4 + 50);
          if (m > 0.80) t = 'M';
          else if (n > 0.74) t = 'f';
          else t = '.';
        }
        row.push(t);
      }
      g.push(row);
    }
    const set = (x, y, t) => { if (g[y] && g[y][x] !== undefined) g[y][x] = t; };
    const clearArea = (cx, cy, r, t) => {
      for (let y = cy - r; y <= cy + r; y++)
        for (let x = cx - r; x <= cx + r; x++)
          if (g[y] && g[y][x] && g[y][x] !== 'W' && g[y][x] !== 'w') set(x, y, t || '.');
    };
    // road from town up to shrine (stepped path), carved before placing structures
    let cx = tx, cy = ty;
    const carve = (x, y) => { if (g[y] && g[y][x] && g[y][x] !== 'W' && g[y][x] !== 'w') set(x, y, 'r'); };
    while (cy > sy) { carve(cx, cy); cy--; }
    while (cx < sx) { carve(cx, cy); cx++; }
    while (cx > sx) { carve(cx, cy); cx--; }
    carve(sx, sy);
    // clear & place structures
    clearArea(tx, ty, 2, '.');
    clearArea(sx, sy, 2, '.');
    set(tx, ty, 'T');
    set(sx, sy, 'C');
    // make sure the starting area south of town is grass
    clearArea(tx, ty + 2, 1, '.');
    return { tiles: g, W, H, tx, ty, sx, sy };
  }

  // simple value-noise in [0,1]
  FF._noise = function (x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const r = (a, b) => {
      let n = (a * 374761393 + b * 668265263) ^ 0x5bf03635;
      n = (n ^ (n >> 13)) * 1274126177;
      return ((n ^ (n >> 16)) >>> 0) / 4294967295;
    };
    const tl = r(xi, yi), tr = r(xi + 1, yi), bl = r(xi, yi + 1), br = r(xi + 1, yi + 1);
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return tl * (1 - u) * (1 - v) + tr * u * (1 - v) + bl * (1 - u) * v + br * u * v;
  };

  const OW = genOverworld();

  function toGrid(rowsArr) { return rowsArr.map((r) => r.split('')); }

  FF.MAPS = {
    overworld: {
      id: 'overworld', name: 'WORLD MAP',
      tiles: OW.tiles, W: OW.W, H: OW.H,
      music: 'overworld',
      encounter: { rate: [10, 22], groups: 'overworld' },
      warps: [
        { x: OW.tx, y: OW.ty, to: 'town', tx: 10, ty: 11, dir: 'up' },
        { x: OW.sx, y: OW.sy, to: 'shrine', tx: 11, ty: 16, dir: 'up' },
      ],
      npcs: [],
      start: { x: OW.tx, y: OW.ty + 2, dir: 'up' },
    },
    town: {
      id: 'town', name: 'CORNELIA',
      tiles: toGrid(TOWN_ROWS), W: 20, H: 13,
      music: 'town',
      encounter: null,
      warps: [
        { x: 9, y: 12, to: 'overworld', tx: OW.tx, ty: OW.ty + 1, dir: 'down' },
        { x: 10, y: 12, to: 'overworld', tx: OW.tx, ty: OW.ty + 1, dir: 'down' },
      ],
      npcs: [
        { x: 3, y: 3, sprite: 'npc.guard', dir: 'down', talk: { type: 'inn', cost: 30 },
          name: 'INNKEEPER' },
        { x: 16, y: 4, sprite: 'npc.villager', dir: 'down', talk: { type: 'shop', shop: 'town' },
          name: 'MERCHANT' },
        { x: 8, y: 4, sprite: 'npc.king', dir: 'down', name: 'KING',
          talk: { type: 'king' } },
        { x: 5, y: 7, sprite: 'npc.sage', dir: 'down', name: 'SAGE',
          talk: { type: 'dialog', lines: [
            'The CRYSTAL OF LIGHT has gone dark...',
            'The fiend CHAOS dwells in the shrine to the north.',
            'Buy spells of fire and healing, and grow strong before you face it.',
          ] } },
        { x: 13, y: 8, sprite: 'npc.girl', dir: 'down', name: 'GIRL',
          talk: { type: 'dialog', lines: [
            'Be careful out there!',
            'Rest at the INN to heal your wounds.. it only costs a few gil.',
          ] } },
        { x: 10, y: 9, sprite: 'npc.villager', dir: 'left', name: 'OLD MAN',
          talk: { type: 'dialog', lines: [
            'Monsters grow bolder near the shrine.',
            'Equip better weapons and armor at the shop!',
          ] } },
      ],
      start: { x: 10, y: 10, dir: 'up' },
    },
    shrine: {
      id: 'shrine', name: 'SHRINE OF CHAOS', dark: true,
      tiles: toGrid(SHRINE_ROWS), W: 24, H: 18,
      music: 'boss',
      encounter: { rate: [7, 14], groups: 'shrine' },
      warps: [
        { x: 11, y: 17, to: 'overworld', tx: OW.sx, ty: OW.sy + 1, dir: 'down' },
        { x: 12, y: 17, to: 'overworld', tx: OW.sx, ty: OW.sy + 1, dir: 'down' },
      ],
      npcs: [
        { x: 11, y: 3, sprite: 'boss.chaos', dir: 'down', name: 'CHAOS', big: true,
          talk: { type: 'boss' }, hideIfFlag: 'bossDefeated' },
      ],
      start: { x: 11, y: 16, dir: 'up' },
    },
  };

  FF.OVERWORLD_META = { tx: OW.tx, ty: OW.ty, sx: OW.sx, sy: OW.sy };

  /* ---------------- Intro / story text ---------------- */
  FF.STORY = {
    intro: [
      'Long ago, four CRYSTALS lit the world.',
      'But the dark fiend CHAOS has corrupted the CRYSTAL OF LIGHT,',
      'and monsters now roam the land.',
      'Four warriors set out to restore the light...',
      '',
      'Visit CORNELIA to the north, speak with the KING, then storm the SHRINE OF CHAOS!',
    ],
    king: [
      'Brave warriors! You are our last hope.',
      'CHAOS has darkened the CRYSTAL OF LIGHT and corrupted the SHRINE to the north.',
      'Grow strong, arm yourselves at the shop, and rest at the inn.',
      'Then enter the SHRINE and destroy CHAOS! Restore the light to our world!',
    ],
    kingAgain: [
      'The SHRINE lies to the north. Defeat CHAOS and save us all!',
    ],
    bossIntro: [
      'A monstrous presence fills the shrine...',
      'CHAOS: So, the light-bearers come to die. COME!',
    ],
    victory: [
      'CHAOS lets out a final roar and bursts into light...',
      'The CRYSTAL OF LIGHT shines once more!',
      'Peace returns to the world.',
      'Thank you, warriors of light!',
    ],
  };
})();
