/* =====================================================================
 * battle.js — turn-based battle scene
 * ===================================================================== */
(function () {
  'use strict';
  const FF = (window.FF = window.FF || {});
  const G = FF.gfx;
  const C = FF.COL;
  const DEFAULT_DUR = 0.85;

  const B = (FF.battle = {});

  /* layout */
  const PARTY_X = 274;
  const partySlot = (i) => ({ x: PARTY_X + 8, y: 30 + i * 30 });

  B.enter = function (params) {
    this.params = params || {};
    this.boss = !!params.boss;
    this.onWin = params.onWin || null;
    this.party = FF.game.party;
    this.buildEnemies(params.group || ['imp']);
    this.actions = [];
    this.chosenIdx = [];
    this.turnOrder = [];
    this.queue = [];
    this.popups = [];
    this.cur = null;
    this.msg = this.boss ? 'CHAOS blocks your path!' : monstersMsg(this.enemies);
    this.msgTimer = 0;
    this.state = 'start';
    this.startTimer = 1.1;
    this.ui = { mode: 'cmd', cursor: 0, listLen: 0 };
    this.activeIdx = -1;
    this.targetCursor = 0;
    this.pending = null;
    this.fleeAttempt = false;
    this.shake = 0;
    this.flash = 0;
    this.flashColor = '#fff';
    if (FF.audio) FF.audio.playMusic(this.boss ? 'boss' : 'battle');
  };

  function monstersMsg(enemies) {
    const names = {};
    enemies.forEach((e) => { names[e.ref.name] = (names[e.ref.name] || 0) + 1; });
    const parts = Object.keys(names).map((n) => (names[n] > 1 ? names[n] + ' ' + n + 'S' : 'a ' + n));
    return parts.join(', ') + ' appeared!';
  }

  B.buildEnemies = function (group) {
    const counts = {};
    this.enemies = group.map((id, i) => {
      const ref = FF.ENEMIES[id];
      const spr = G.getSprite(ref.sprite) || { width: 16, height: 16 };
      counts[id] = (counts[id] || 0) + 1;
      const e = {
        ref, id,
        dname: ref.name,
        hp: ref.maxhp, maxhp: ref.maxhp,
        atk: ref.atk, def: ref.def, spd: ref.spd, mag: ref.mag || 0,
        weak: ref.weak || [], resist: ref.resist || [],
        atkElement: ref.atkElement || null,
        boss: !!ref.boss,
        sprite: ref.sprite,
        w: spr.width, h: spr.height,
        flash: 0, shake: 0, dead: false, fade: 1, defending: false,
      };
      return e;
    });
    // assign letters when duplicates
    const total = {};
    group.forEach((id) => { total[id] = (total[id] || 0) + 1; });
    const seen = {};
    this.enemies.forEach((e) => {
      if (total[e.id] > 1) {
        seen[e.id] = (seen[e.id] || 0);
        e.dname = e.ref.name + ' ' + String.fromCharCode(65 + seen[e.id]);
        seen[e.id]++;
      }
    });
    // layout
    if (this.boss) {
      const e = this.enemies[0];
      e.x = 150 - e.w / 2; e.y = 56;
    } else {
      this.enemies.forEach((e, i) => {
        const col = i % 3, row = Math.floor(i / 3);
        e.x = 30 + col * 60 + row * 18;
        e.y = 44 + row * 42 + (col % 2) * 10;
      });
    }
  };

  /* ---------------- queries ---------------- */
  B.aliveEnemies = function () { return this.enemies.filter((e) => e.hp > 0); };
  B.aliveParty = function () { return this.party.filter((c) => FF.isAlive(c)); };
  B.actorAlive = function (a, side) { return side === 'enemy' ? a.hp > 0 : FF.isAlive(a); };
  B.checkEnd = function () {
    if (this.aliveEnemies().length === 0) return 'win';
    if (this.party.every((c) => !FF.isAlive(c))) return 'lose';
    return null;
  };

  /* ---------------- round flow ---------------- */
  B.startRound = function () {
    this.party.forEach((c) => (c.defending = false));
    this.enemies.forEach((e) => (e.defending = false));
    this.actions = [];
    this.chosenIdx = [];
    this.activeIdx = -1;
    this.fleeAttempt = false;
    this.state = 'command';
    this.advanceCommand();
  };

  B.commandList = function (member) {
    const list = ['ATTACK'];
    if (FF.spellsKnown(member).length) list.push('MAGIC');
    if (FF.inv.itemList().some((it) => it.data.battle)) list.push('ITEM');
    list.push('DEFEND', 'RUN');
    return list;
  };

  B.advanceCommand = function () {
    let i = this.activeIdx + 1;
    while (i < this.party.length && !FF.isAlive(this.party[i])) i++;
    if (i >= this.party.length) { this.beginExecute(); return; }
    this.activeIdx = i;
    this.ui.mode = 'cmd';
    this.ui.cursor = 0;
  };

  B.beginExecute = function () {
    if (this.fleeAttempt) { this.resolveFlee(); return; }
    const enemyEntries = this.aliveEnemies().map((e) => ({
      actor: e, side: 'enemy', action: this.enemyAI(e),
    }));
    this.turnOrder = this.actions.concat(enemyEntries);
    this.turnOrder.sort((a, b) => {
      const sa = a.side === 'enemy' ? a.actor.spd : FF.spdOf(a.actor);
      const sb = b.side === 'enemy' ? b.actor.spd : FF.spdOf(b.actor);
      return sb - sa + (Math.random() - 0.5);
    });
    this.turnPos = -1;
    this.state = 'exec';
    this.queue = [];
    this.nextTurn();
  };

  B.resolveFlee = function () {
    const pa = this.aliveParty();
    const avgP = pa.reduce((s, c) => s + FF.spdOf(c), 0) / Math.max(1, pa.length);
    const avgE = this.aliveEnemies().reduce((s, e) => s + e.spd, 0) / Math.max(1, this.aliveEnemies().length);
    let chance = FF.clamp(0.4 + (avgP - avgE) * 0.03, 0.15, 0.92);
    if (this.boss) chance = 0;
    if (Math.random() < chance) {
      this.state = 'fleeing';
      this.msg = 'Got away safely!';
      this.msgTimer = 0.9;
      if (FF.audio) FF.audio.sfx('flee');
    } else {
      // failed — enemies still act
      this.msg = "Couldn't escape!";
      this.msgTimer = 0.9;
      if (FF.audio) FF.audio.sfx('error');
      const enemyEntries = this.aliveEnemies().map((e) => ({ actor: e, side: 'enemy', action: this.enemyAI(e) }));
      this.turnOrder = enemyEntries;
      this.turnPos = -1;
      this.state = 'execAfterMsg';
    }
  };

  B.enemyAI = function (e) {
    if (e.boss) {
      const frac = e.hp / e.maxhp;
      const r = Math.random();
      if (r < 0.32) return { type: 'inferno' };
      if (frac < 0.45 && r < 0.62) return { type: 'doubleAttack' };
      return { type: 'attack' };
    }
    return { type: 'attack' };
  };

  B.nextTurn = function () {
    while (true) {
      this.turnPos++;
      if (this.turnPos >= this.turnOrder.length) { this.endRound(); return; }
      const ent = this.turnOrder[this.turnPos];
      if (!this.actorAlive(ent.actor, ent.side)) continue;
      this.genEvents(ent);
      if (this.queue.length) { this.advance(); return; }
    }
  };

  B.endRound = function () {
    const end = this.checkEnd();
    if (end === 'win') this.win();
    else if (end === 'lose') this.lose();
    else this.startRound();
  };

  /* ---------------- combat math ---------------- */
  function elemMult(target, element) {
    if (!element) return 1;
    if (target.weak && target.weak.includes(element)) return 1.6;
    if (target.resist && target.resist.includes(element)) return 0.45;
    return 1;
  }
  const atkOf = (a, side) => (side === 'enemy' ? a.atk : FF.atkOf(a));
  const defOf = (t, side) => (side === 'enemy' ? t.def : FF.defOf(t));
  const nameOf = (a, side) => (side === 'enemy' ? a.dname : a.name);

  B.physical = function (attacker, aside, target, tside) {
    const base = atkOf(attacker, aside);
    let dmg = base * 2 - defOf(target, tside);
    dmg = Math.max(1, dmg);
    dmg = Math.floor(dmg * (0.85 + Math.random() * 0.3));
    const spd = aside === 'enemy' ? attacker.spd : FF.spdOf(attacker);
    let crit = false;
    if (Math.random() < FF.clamp(0.04 + spd * 0.004, 0.04, 0.25)) { dmg = Math.floor(dmg * 1.6); crit = true; }
    const el = aside === 'enemy' ? attacker.atkElement : (FF.weaponOf(attacker) && FF.weaponOf(attacker).element);
    if (el) dmg = Math.floor(dmg * elemMult(target, el));
    if (target.defending) dmg = Math.ceil(dmg / 2);
    return { dmg: Math.max(1, dmg), crit };
  };

  B.magicDmg = function (caster, cside, target, tside, power, element) {
    let dmg = Math.floor(power * (0.9 + Math.random() * 0.2));
    dmg = Math.floor(dmg * elemMult(target, element));
    if (tside === 'party') dmg = Math.max(1, dmg - Math.floor(FF.defOf(target) * 0.3));
    if (target.defending) dmg = Math.ceil(dmg / 2);
    return Math.max(1, dmg);
  };

  /* apply damage to a target, spawn popup, handle death; returns true if killed */
  B.hurt = function (target, tside, dmg, crit, color) {
    if (tside === 'enemy') target.hp = Math.max(0, target.hp - dmg);
    else target.hp = Math.max(0, target.hp - dmg);
    target.flash = 0.25; target.shake = 0.25;
    this.popup(target, tside, '-' + dmg, crit ? C.yellow : (color || '#fff'));
    if (FF.audio) FF.audio.sfx(crit ? 'crit' : 'hit');
    if (target.hp <= 0) {
      if (tside === 'enemy') target.dead = true;
      return true;
    }
    return false;
  };

  B.popup = function (target, side, text, color) {
    let x, y;
    if (side === 'enemy') { x = target.x + target.w / 2; y = target.y + 4; }
    else { const i = this.party.indexOf(target); const p = partySlot(i); x = p.x + 6; y = p.y; }
    this.popups.push({ x, y, vy: -20, text, color: color || '#fff', t: 0, life: 0.9 });
  };

  /* ---------------- event generation ---------------- */
  B.ev = function (run, dur) { this.queue.push({ run, dur: dur || DEFAULT_DUR }); };

  B.genEvents = function (ent) {
    const actor = ent.actor, side = ent.side, action = ent.action;
    const self = this;
    const t = action.type;

    if (t === 'attack' || t === 'doubleAttack') {
      const hits = t === 'doubleAttack' ? 2 : 1;
      for (let h = 0; h < hits; h++) {
        this.ev(() => {
          const target = self.pickTarget(side === 'party' ? 'enemy' : 'party', action.target);
          if (!target) { self.msg = ''; return; }
          const tside = side === 'party' ? 'enemy' : 'party';
          const r = self.physical(actor, side, target, tside);
          const killed = self.hurt(target, tside, r.dmg, r.crit);
          if (side === 'enemy') { self.shake = 0.25; }
          self.msg = nameOf(actor, side) + (r.crit ? ' lands a critical on ' : ' attacks ') +
            nameOf(target, tside) + '! ' + r.dmg +
            (killed ? (tside === 'enemy' ? ' — defeated!' : ' — KO!') : '');
          if (killed && tside === 'party' && FF.audio) FF.audio.sfx('dead');
        });
      }
      return;
    }

    if (t === 'defend') {
      this.ev(() => { actor.defending = true; self.msg = nameOf(actor, side) + ' takes a defensive stance.'; }, 0.6);
      return;
    }

    if (t === 'inferno') {
      this.ev(() => {
        self.flash = 0.3; self.flashColor = '#f08020';
        if (FF.audio) FF.audio.sfx('magic');
        const power = 26 + actor.mag * 1.1;
        self.aliveParty().forEach((c) => {
          const dmg = self.magicDmg(actor, 'enemy', c, 'party', power, 'fire');
          self.hurt(c, 'party', dmg, false, C.orange);
        });
        self.msg = 'CHAOS unleashes INFERNO on the party!';
      }, 1.0);
      return;
    }

    if (t === 'magic') {
      const spell = FF.SPELLS[action.spell];
      this.ev(() => {
        if (actor.mp != null) actor.mp = Math.max(0, actor.mp - spell.cost);
        if (FF.audio) FF.audio.sfx(spell.kind === 'heal' ? 'heal' : 'magic');
        self.flash = 0.22; self.flashColor = spell.color;
        const power = spell.power + FF.magOf(actor) * spell.scale;
        if (spell.kind === 'heal') {
          const target = self.pickTarget('party', action.target) || actor;
          const amt = Math.floor((spell.power + FF.magOf(actor) * spell.scale) * (0.95 + Math.random() * 0.1));
          const got = FF.healChar(target, amt);
          self.popup(target, 'party', '+' + got, C.hpgood);
          self.msg = actor.name + ' casts ' + spell.name + '! ' + target.name + ' +' + got + ' HP';
        } else if (spell.target === 'enemies') {
          let total = 0;
          self.aliveEnemies().forEach((e) => {
            const dmg = self.magicDmg(actor, 'party', e, 'enemy', power, spell.element);
            self.hurt(e, 'enemy', dmg, false, spell.color); total += dmg;
          });
          self.msg = actor.name + ' casts ' + spell.name + '!';
        } else {
          const target = self.pickTarget('enemy', action.target);
          if (!target) { self.msg = ''; return; }
          const dmg = self.magicDmg(actor, 'party', target, 'enemy', power, spell.element);
          const wk = target.weak && target.weak.includes(spell.element);
          const killed = self.hurt(target, 'enemy', dmg, false, spell.color);
          self.msg = actor.name + ' casts ' + spell.name + '! ' + target.dname + ' ' + dmg +
            (wk ? ' (weak!)' : '') + (killed ? ' — defeated!' : '');
        }
      });
      return;
    }

    if (t === 'item') {
      const item = FF.ITEMS[action.item];
      this.ev(() => {
        if (FF.inv.count(item.id) <= 0) { self.msg = ''; return; }
        FF.inv.removeItem(item.id, 1);
        const target = self.pickTarget('party', action.target, true) || actor;
        if (FF.audio) FF.audio.sfx(item.use === 'heal' || item.use === 'revive' ? 'heal' : 'item');
        if (item.use === 'heal') {
          const got = FF.healChar(target, item.amount);
          self.popup(target, 'party', '+' + got, C.hpgood);
          self.msg = actor.name + ' uses ' + item.name + '. ' + target.name + ' +' + got + ' HP';
        } else if (item.use === 'mp') {
          const got = FF.restoreMp(target, item.amount);
          self.popup(target, 'party', '+' + got, C.mp);
          self.msg = actor.name + ' uses ' + item.name + '. ' + target.name + ' +' + got + ' MP';
        } else if (item.use === 'revive') {
          if (FF.reviveChar(target, item.amount)) {
            self.popup(target, 'party', 'REVIVE', C.cyan);
            self.msg = actor.name + ' uses ' + item.name + '! ' + target.name + ' revives!';
          } else {
            const got = FF.healChar(target, 30);
            self.popup(target, 'party', '+' + got, C.hpgood);
            self.msg = target.name + ' is already up.';
          }
        }
      });
      return;
    }
  };

  // pick a living target on a side; preferred = actor reference if still valid
  B.pickTarget = function (side, preferred, allowDead) {
    if (side === 'enemy') {
      const alive = this.aliveEnemies();
      if (preferred && preferred.hp > 0) return preferred;
      return alive.length ? FF.pick(alive) : null;
    } else {
      if (preferred && (allowDead || FF.isAlive(preferred))) return preferred;
      const list = allowDead ? this.party : this.aliveParty();
      return list.length ? FF.pick(list) : null;
    }
  };

  /* ---------------- victory / defeat ---------------- */
  B.win = function () {
    this.state = 'win';
    this.queue = [];
    const exp = this.enemies.reduce((s, e) => s + (e.ref.exp || 0), 0);
    const gil = this.enemies.reduce((s, e) => s + (e.ref.gil || 0), 0);
    FF.game.gil += gil;
    const ups = [];
    this.party.forEach((c) => { FF.gainExp(c, exp).forEach((u) => ups.push(u)); });
    if (FF.audio) { FF.audio.stopMusic(); FF.audio.sfx('levelup'); }

    this.ev(() => { this.msg = this.boss ? 'CHAOS has been vanquished!' : 'Victory!'; }, 1.2);
    this.ev(() => { this.msg = 'Gained ' + exp + ' EXP and ' + gil + ' GIL!'; }, 1.2);
    ups.forEach((u) => {
      this.ev(() => {
        if (FF.audio) FF.audio.sfx('levelup');
        this.msg = u.name + ' reached Level ' + u.level + '!';
      }, 1.0);
      u.learned.forEach((sp) => this.ev(() => { this.msg = u.name + ' learned ' + sp + '!'; }, 1.0));
    });
    this.advance();
  };

  B.lose = function () {
    this.state = 'lose';
    this.msg = 'The party has fallen...';
    this.msgTimer = 1.8;
    if (FF.audio) { FF.audio.stopMusic(); FF.audio.sfx('dead'); }
  };

  B.finish = function () {
    if (this.boss && this.onWin) { this.onWin(); return; }
    FF.scenes.pop();
  };
  B.gameOver = function () {
    FF.scenes.replace(FF.gameover);
  };

  /* ---------------- input ---------------- */
  B.onAction = function (a) {
    if (this.state === 'start') { if (a === 'confirm') { this.startTimer = 0; } return; }
    if (this.state === 'exec' || this.state === 'win' || this.state === 'execAfterMsg') {
      if (a === 'confirm') { this.msgTimer = 0; }
      return;
    }
    if (this.state === 'lose' || this.state === 'fleeing') return;
    if (this.state !== 'command') return;

    const member = this.party[this.activeIdx];
    const mode = this.ui.mode;

    if (mode === 'cmd') this.cmdInput(a, member);
    else if (mode === 'spell') this.spellInput(a, member);
    else if (mode === 'item') this.itemInput(a, member);
    else if (mode === 'target') this.targetInput(a, member);
  };

  function move(cur, len, a) {
    if (a === 'up' || a === 'left') return (cur - 1 + len) % len;
    if (a === 'down' || a === 'right') return (cur + 1) % len;
    return cur;
  }

  B.cmdInput = function (a, member) {
    const list = this.commandList(member);
    this.ui.listLen = list.length;
    if (a === 'up' || a === 'down') { this.ui.cursor = move(this.ui.cursor, list.length, a); sfxCursor(); return; }
    if (a === 'cancel') {
      if (this.chosenIdx.length) {
        sfxCancel();
        const prev = this.chosenIdx.pop();
        this.actions.pop();
        this.activeIdx = prev;
        this.ui.mode = 'cmd'; this.ui.cursor = 0;
      }
      return;
    }
    if (a !== 'confirm') return;
    const choice = list[this.ui.cursor];
    sfxConfirm();
    if (choice === 'ATTACK') {
      this.pending = { type: 'attack' };
      this.enterTarget('enemy');
    } else if (choice === 'MAGIC') {
      this.ui.mode = 'spell'; this.ui.cursor = 0;
    } else if (choice === 'ITEM') {
      this.ui.mode = 'item'; this.ui.cursor = 0;
    } else if (choice === 'DEFEND') {
      this.finalize({ type: 'defend' });
    } else if (choice === 'RUN') {
      this.fleeAttempt = true;
      this.beginExecute();
    }
  };

  B.spellInput = function (a, member) {
    const spells = FF.spellsKnown(member);
    if (a === 'cancel') { sfxCancel(); this.ui.mode = 'cmd'; this.ui.cursor = 0; return; }
    if (a === 'up' || a === 'down') { this.ui.cursor = move(this.ui.cursor, spells.length, a); sfxCursor(); return; }
    if (a !== 'confirm') return;
    const spell = spells[this.ui.cursor];
    if (!spell) return;
    if (member.mp < spell.cost) { if (FF.audio) FF.audio.sfx('error'); return; }
    sfxConfirm();
    this.pending = { type: 'magic', spell: spell.id };
    if (spell.target === 'enemy') this.enterTarget('enemy');
    else if (spell.target === 'enemies') this.finalize({ type: 'magic', spell: spell.id, targetAll: true });
    else this.enterTarget('ally');
  };

  B.itemInput = function (a, member) {
    const items = FF.inv.itemList().filter((it) => it.data.battle);
    if (a === 'cancel') { sfxCancel(); this.ui.mode = 'cmd'; this.ui.cursor = 0; return; }
    if (a === 'up' || a === 'down') { this.ui.cursor = move(this.ui.cursor, Math.max(1, items.length), a); sfxCursor(); return; }
    if (a !== 'confirm') return;
    const it = items[this.ui.cursor];
    if (!it) return;
    sfxConfirm();
    this.pending = { type: 'item', item: it.id };
    this.enterTarget('ally', it.data.use === 'revive');
  };

  B.enterTarget = function (side, allowDead) {
    this.ui.mode = 'target';
    this.targetSide = side;
    this.targetAllowDead = !!allowDead;
    const list = this.targetList();
    this.targetCursor = 0;
    // if only one valid target, auto-confirm
    if (list.length === 1) { this.confirmTarget(list[0]); }
  };

  B.targetList = function () {
    if (this.targetSide === 'enemy') return this.aliveEnemies();
    return this.targetAllowDead ? this.party.slice() : this.aliveParty();
  };

  B.targetInput = function (a) {
    const list = this.targetList();
    if (!list.length) { this.ui.mode = 'cmd'; return; }
    if (a === 'cancel') {
      sfxCancel();
      this.ui.mode = this.pending.type === 'attack' ? 'cmd' : (this.pending.type === 'magic' ? 'spell' : 'item');
      return;
    }
    if (a === 'up' || a === 'down' || a === 'left' || a === 'right') {
      this.targetCursor = move(this.targetCursor, list.length, a); sfxCursor(); return;
    }
    if (a === 'confirm') { sfxConfirm(); this.confirmTarget(list[this.targetCursor]); }
  };

  B.confirmTarget = function (target) {
    const p = this.pending;
    if (p.type === 'attack') this.finalize({ type: 'attack', target });
    else if (p.type === 'magic') this.finalize({ type: 'magic', spell: p.spell, target });
    else if (p.type === 'item') this.finalize({ type: 'item', item: p.item, target });
  };

  B.finalize = function (action) {
    this.actions.push({ actor: this.party[this.activeIdx], side: 'party', action });
    this.chosenIdx.push(this.activeIdx);
    this.pending = null;
    this.advanceCommand();
  };

  /* ---------------- advance / update ---------------- */
  B.advance = function () {
    if (this.state === 'win') {
      if (this.queue.length) { this.cur = this.queue.shift(); if (this.cur.run) this.cur.run(); this.msgTimer = this.cur.dur; }
      else this.finish();
      return;
    }
    if (this.state === 'fleeing') { this.finish(); return; }
    if (this.state === 'lose') { this.gameOver(); return; }
    if (this.state === 'execAfterMsg') {
      this.state = 'exec'; this.turnPos = -1; this.queue = []; this.nextTurn(); return;
    }
    if (this.state === 'exec') {
      const end = this.checkEnd();
      if (end) { this.endRound(); return; }
      if (this.queue.length) { this.cur = this.queue.shift(); if (this.cur.run) this.cur.run(); this.msgTimer = this.cur.dur; }
      else this.nextTurn();
      return;
    }
  };

  B.update = function (dt) {
    // timers / fx
    if (this.shake > 0) this.shake -= dt;
    if (this.flash > 0) this.flash -= dt;
    this.enemies.forEach((e) => {
      if (e.flash > 0) e.flash -= dt;
      if (e.shake > 0) e.shake -= dt;
      if (e.dead && e.fade > 0) e.fade = Math.max(0, e.fade - dt * 2.2);
    });
    this.party.forEach((c) => { if (c._flash > 0) c._flash -= dt; });
    this.popups.forEach((p) => { p.t += dt; p.y += p.vy * dt; });
    this.popups = this.popups.filter((p) => p.t < p.life);

    if (this.state === 'start') {
      this.startTimer -= dt;
      if (this.startTimer <= 0) this.startRound();
      return;
    }
    if (this.state === 'exec' || this.state === 'win') {
      this.msgTimer -= dt;
      if (this.msgTimer <= 0) this.advance();
      return;
    }
    if (this.state === 'execAfterMsg' || this.state === 'fleeing') {
      this.msgTimer -= dt;
      if (this.msgTimer <= 0) this.advance();
      return;
    }
    if (this.state === 'lose') {
      this.msgTimer -= dt;
      if (this.msgTimer <= 0) this.gameOver();
      return;
    }
  };

  function sfxCursor() { if (FF.audio) FF.audio.sfx('cursor'); }
  function sfxConfirm() { if (FF.audio) FF.audio.sfx('confirm'); }
  function sfxCancel() { if (FF.audio) FF.audio.sfx('cancel'); }

  /* ---------------- render ---------------- */
  B.render = function (ctx) {
    const W = FF.VIEW.W, H = FF.VIEW.H;
    // background
    const top = ctx.createLinearGradient(0, 0, 0, 150);
    if (this.boss) { top.addColorStop(0, '#2a0a20'); top.addColorStop(1, '#5a1020'); }
    else { top.addColorStop(0, '#243a6e'); top.addColorStop(1, '#4a6aa0'); }
    ctx.fillStyle = top; ctx.fillRect(0, 0, W, 150);
    const bot = ctx.createLinearGradient(0, 150, 0, H);
    if (this.boss) { bot.addColorStop(0, '#3a1018'); bot.addColorStop(1, '#1a0810'); }
    else { bot.addColorStop(0, '#3f8a44'); bot.addColorStop(1, '#256030'); }
    ctx.fillStyle = bot; ctx.fillRect(0, 150, W, H - 150);

    const sx = this.shake > 0 ? (Math.random() * 4 - 2) : 0;

    // enemies
    this.enemies.forEach((e, i) => {
      if (e.fade <= 0) return;
      const ex = e.x + (e.shake > 0 ? Math.random() * 4 - 2 : 0) + sx;
      ctx.globalAlpha = e.dead ? e.fade : 1;
      G.sprite(e.sprite, ex, e.y);
      if (e.flash > 0) {
        ctx.globalAlpha = e.flash * 2;
        ctx.fillStyle = '#fff';
        ctx.fillRect(ex, e.y, e.w, e.h);
        // re-stamp sprite edges roughly by redrawing at lower alpha
      }
      ctx.globalAlpha = 1;
    });

    // target cursor over enemy
    if (this.state === 'command' && this.ui.mode === 'target' && this.targetSide === 'enemy') {
      const list = this.targetList();
      const tg = list[this.targetCursor];
      if (tg) {
        G.cursor(tg.x - 8, tg.y + tg.h / 2 - 3, C.yellow);
        G.text(tg.dname, tg.x + tg.w / 2, tg.y - 9, { align: 'center', size: 8, color: C.yellow });
      }
    }

    // party sprites (right column)
    this.party.forEach((c, i) => {
      const p = partySlot(i);
      const active = this.state === 'command' && i === this.activeIdx;
      const dead = !FF.isAlive(c);
      ctx.globalAlpha = dead ? 0.35 : 1;
      const key = FF.CLASSES[c.cls].sprite;
      G.sprite(key, p.x - (active ? 6 : 0), p.y - 8, { flipX: true });
      ctx.globalAlpha = 1;
      if (this.ui.mode === 'target' && this.targetSide === 'party' && this.state === 'command') {
        const list = this.targetList();
        if (list[this.targetCursor] === c) G.cursor(p.x - 12, p.y - 4, C.cyan);
      }
    });

    // popups
    this.popups.forEach((p) => {
      const a = 1 - p.t / p.life;
      ctx.globalAlpha = a;
      G.text(p.text, p.x, p.y, { align: 'center', size: 8, color: p.color });
      ctx.globalAlpha = 1;
    });

    // spell/screen flash
    if (this.flash > 0) {
      ctx.globalAlpha = this.flash;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, W, 150);
      ctx.globalAlpha = 1;
    }

    // message window (top) when not pure command
    const showMsg = this.state !== 'command' || this.msg;
    if (this.state !== 'command') {
      G.box(4, 6, W - 8, 24);
      const lines = G.wrap(this.msg || '', W - 24, 8);
      G.text(lines[0] || '', 12, 14, { size: 8, color: C.cream });
      if (lines[1]) G.text(lines[1], 12, 14, { size: 8 }); // single-line expected
    }

    this.renderBottom(ctx);
  };

  B.renderBottom = function (ctx) {
    const W = FF.VIEW.W, H = FF.VIEW.H;
    const by = 158, bh = H - by - 2;
    // command / submenu box (left)
    const cmdW = 116;
    G.box(4, by, cmdW, bh);
    const member = this.party[this.activeIdx];

    if (this.state === 'command' && member) {
      if (this.ui.mode === 'cmd') {
        const list = this.commandList(member);
        G.text(member.name, 12, by + 4, { size: 8, color: C.cyan });
        list.forEach((c, i) => {
          const yy = by + 18 + i * 12;
          if (i === this.ui.cursor) G.cursor(10, yy + 1, C.white);
          G.text(c, 20, yy, { size: 8 });
        });
      } else if (this.ui.mode === 'spell') {
        const spells = FF.spellsKnown(member);
        G.text('MP ' + member.mp + '/' + member.maxmp, 12, by + 4, { size: 8, color: C.mp });
        spells.forEach((s, i) => {
          const yy = by + 18 + i * 11;
          if (i === this.ui.cursor) G.cursor(10, yy, C.white);
          const col = member.mp >= s.cost ? C.white : C.gray;
          G.text(s.name, 20, yy, { size: 8, color: col });
          G.text(s.cost, cmdW - 8, yy, { size: 8, align: 'right', color: C.mp });
        });
      } else if (this.ui.mode === 'item') {
        const items = FF.inv.itemList().filter((it) => it.data.battle);
        G.text('ITEMS', 12, by + 4, { size: 8, color: C.cyan });
        if (!items.length) G.text('- none -', 20, by + 18, { size: 8, color: C.gray });
        items.forEach((it, i) => {
          const yy = by + 18 + i * 11;
          if (i === this.ui.cursor) G.cursor(10, yy, C.white);
          G.text(it.data.name, 20, yy, { size: 8 });
          G.text('x' + it.n, cmdW - 8, yy, { size: 8, align: 'right', color: C.cream });
        });
      } else if (this.ui.mode === 'target') {
        G.text('SELECT', 12, by + 4, { size: 8, color: C.cyan });
        G.text('TARGET', 12, by + 16, { size: 8, color: C.cyan });
        G.text('< >', 40, by + 40, { size: 8, color: C.gray });
      }
    } else {
      G.text('BATTLE', 12, by + 6, { size: 8, color: C.gray });
    }

    // party status (right)
    const stx = 124, stw = W - stx - 4;
    G.box(stx, by, stw, bh);
    this.party.forEach((c, i) => {
      const yy = by + 5 + i * 18;
      const active = this.state === 'command' && i === this.activeIdx;
      const nameCol = !FF.isAlive(c) ? C.hpcrit : (active ? C.yellow : C.white);
      G.text(c.name, stx + 6, yy, { size: 8, color: nameCol });
      if (!FF.isAlive(c)) {
        G.text('KO', stw + stx - 8, yy, { size: 8, align: 'right', color: C.hpcrit });
      } else {
        const hpCol = c.hp <= c.maxhp * 0.25 ? C.hpcrit : (c.hp <= c.maxhp * 0.5 ? C.hplow : C.hpgood);
        G.text('HP', stx + 6, yy + 9, { size: 8, color: C.gray });
        G.text(c.hp + '/' + c.maxhp, stx + 24, yy + 9, { size: 8, color: hpCol });
        if (c.maxmp > 0) G.text('MP ' + c.mp, stw + stx - 8, yy + 9, { size: 8, align: 'right', color: C.mp });
      }
    });
  };
})();
