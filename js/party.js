/* =====================================================================
 * party.js — characters, stats, leveling, inventory, save/load
 * ===================================================================== */
(function () {
  'use strict';
  const FF = (window.FF = window.FF || {});

  const SAVE_KEY = 'ff_crystal_save_v1';

  /* ---------------- Stat helpers ---------------- */
  FF.expNext = (level) => Math.floor(24 * Math.pow(level, 1.7));

  function classOf(c) { return FF.CLASSES[c.cls]; }

  FF.recalc = function (c) {
    const cl = classOf(c);
    const L = c.level - 1;
    c.maxhp = Math.round(cl.base.maxhp + cl.grow.maxhp * L);
    c.maxmp = Math.round(cl.base.maxmp + cl.grow.maxmp * L);
    c.str = Math.round(cl.base.str + cl.grow.str * L);
    c.def = Math.round(cl.base.def + cl.grow.def * L);
    c.mag = Math.round(cl.base.mag + cl.grow.mag * L);
    c.spd = Math.round(cl.base.spd + cl.grow.spd * L);
    if (c.hp == null) c.hp = c.maxhp;
    if (c.mp == null) c.mp = c.maxmp;
    c.hp = FF.clamp(c.hp, 0, c.maxhp);
    c.mp = FF.clamp(c.mp, 0, c.maxmp);
  };

  FF.weaponOf = (c) => (c.weapon ? FF.GEAR[c.weapon] : null);
  FF.armorOf = (c) => (c.armor ? FF.GEAR[c.armor] : null);

  FF.atkOf = function (c) {
    const w = FF.weaponOf(c);
    return c.str + (w ? w.atk || 0 : 0);
  };
  FF.defOf = function (c) {
    const a = FF.armorOf(c);
    return c.def + (a ? a.def || 0 : 0);
  };
  FF.magOf = function (c) {
    const w = FF.weaponOf(c);
    return c.mag + (w ? w.mag || 0 : 0);
  };
  FF.spdOf = (c) => c.spd;
  FF.isAlive = (c) => c.hp > 0;

  FF.spellsKnown = function (c) {
    return (c.spells || []).map((id) => FF.SPELLS[id]).filter(Boolean);
  };

  /* ---------------- Create / level ---------------- */
  FF.makeChar = function (name, clsId, level) {
    const cl = FF.CLASSES[clsId];
    const c = {
      name: name,
      cls: clsId,
      level: level || 1,
      exp: 0,
      hp: null, mp: null,
      weapon: cl.start.weapon || null,
      armor: cl.start.armor || null,
      spells: cl.spells.slice(),
    };
    // learn spells up to current level
    for (const lv in cl.learn) {
      if (c.level >= +lv && !c.spells.includes(cl.learn[lv])) c.spells.push(cl.learn[lv]);
    }
    FF.recalc(c);
    c.hp = c.maxhp;
    c.mp = c.maxmp;
    return c;
  };

  // Grant exp; returns array of {char, level, learned:[names]} level-up infos
  FF.gainExp = function (c, amt) {
    if (!FF.isAlive(c)) return [];
    const cl = classOf(c);
    const ups = [];
    c.exp += amt;
    while (c.exp >= FF.expNext(c.level)) {
      c.exp -= FF.expNext(c.level);
      c.level++;
      const beforeHp = c.maxhp, beforeMp = c.maxmp;
      FF.recalc(c);
      c.hp += c.maxhp - beforeHp; // reward HP gain
      c.mp += c.maxmp - beforeMp;
      const learned = [];
      if (cl.learn[c.level] && !c.spells.includes(cl.learn[c.level])) {
        c.spells.push(cl.learn[c.level]);
        learned.push(FF.SPELLS[cl.learn[c.level]].name);
      }
      ups.push({ name: c.name, level: c.level, learned });
    }
    return ups;
  };

  FF.healChar = function (c, amt) {
    if (!FF.isAlive(c)) return 0;
    const before = c.hp;
    c.hp = FF.clamp(c.hp + amt, 0, c.maxhp);
    return c.hp - before;
  };
  FF.restoreMp = function (c, amt) {
    const before = c.mp;
    c.mp = FF.clamp(c.mp + amt, 0, c.maxmp);
    return c.mp - before;
  };
  FF.reviveChar = function (c, frac) {
    if (FF.isAlive(c)) return false;
    c.hp = Math.max(1, Math.floor(c.maxhp * (frac || 0.5)));
    return true;
  };
  FF.fullHeal = function (c) { c.hp = c.maxhp; c.mp = c.maxmp; };

  /* ---------------- Inventory ---------------- */
  const Inv = (FF.inv = {});
  Inv.addItem = function (id, n) {
    const g = FF.game;
    g.items[id] = (g.items[id] || 0) + (n || 1);
  };
  Inv.removeItem = function (id, n) {
    const g = FF.game;
    g.items[id] = Math.max(0, (g.items[id] || 0) - (n || 1));
    if (g.items[id] === 0) delete g.items[id];
  };
  Inv.count = (id) => FF.game.items[id] || 0;
  Inv.addGear = function (id, n) {
    const g = FF.game;
    g.gear[id] = (g.gear[id] || 0) + (n || 1);
  };
  Inv.removeGear = function (id, n) {
    const g = FF.game;
    g.gear[id] = Math.max(0, (g.gear[id] || 0) - (n || 1));
    if (g.gear[id] === 0) delete g.gear[id];
  };
  Inv.gearCount = (id) => FF.game.gear[id] || 0;

  // list of {id, n} for items / gear bag
  Inv.itemList = function () {
    return Object.keys(FF.game.items).filter((k) => FF.game.items[k] > 0)
      .map((id) => ({ id, n: FF.game.items[id], data: FF.ITEMS[id] }));
  };
  Inv.gearList = function () {
    return Object.keys(FF.game.gear).filter((k) => FF.game.gear[k] > 0)
      .map((id) => ({ id, n: FF.game.gear[id], data: FF.GEAR[id] }));
  };

  /* Can character equip this gear? */
  FF.canEquip = function (c, gear) {
    const cl = classOf(c);
    if (gear.slot === 'weapon') return cl.wtypes.includes(gear.wtype);
    if (gear.slot === 'armor') return cl.atypes.includes(gear.atype);
    return false;
  };

  // Equip gear id onto character; returns previously equipped id (back to bag)
  FF.equip = function (c, gearId) {
    const gear = FF.GEAR[gearId];
    if (!gear || !FF.canEquip(c, gear)) return false;
    const slot = gear.slot;
    const prev = c[slot];
    Inv.removeGear(gearId, 1);
    if (prev) Inv.addGear(prev, 1);
    c[slot] = gearId;
    return true;
  };

  /* ---------------- Game state ---------------- */
  FF.newGame = function () {
    const party = FF.STARTING_PARTY.map((p) => FF.makeChar(p.name, p.cls));
    const ow = FF.MAPS.overworld.start;
    FF.game = {
      version: 1,
      party,
      items: { potion: 5, ether: 1 },
      gear: {},
      gil: 250,
      flags: {},
      map: 'overworld',
      x: ow.x, y: ow.y, dir: ow.dir,
      stepsToEnc: FF.randInt(8, 18),
      playtime: 0,
    };
    return FF.game;
  };

  FF.partyAlive = () => FF.game.party.filter(FF.isAlive);
  FF.partyWiped = () => FF.game.party.every((c) => !FF.isAlive(c));
  FF.leader = () => FF.game.party[0];

  /* ---------------- Save / Load ---------------- */
  FF.hasSave = function () {
    try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; }
  };
  FF.save = function () {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(FF.game));
      return true;
    } catch (e) { return false; }
  };
  FF.load = function () {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const g = JSON.parse(raw);
      if (!g || !g.party) return false;
      // defensive: recalc derived stats
      g.party.forEach((c) => { if (c.hp == null) FF.recalc(c); });
      g.items = g.items || {};
      g.gear = g.gear || {};
      g.flags = g.flags || {};
      FF.game = g;
      return true;
    } catch (e) { return false; }
  };
  FF.clearSave = function () {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  };
})();
